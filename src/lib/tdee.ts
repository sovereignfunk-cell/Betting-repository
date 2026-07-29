/**
 * Research-backed energy equations for ForgeTDEE.
 *
 * Key sources (see RESEARCH.md):
 * - Mifflin et al. 1990 — general-population RMR
 * - Cunningham 1980 — RMR = 500 + 22×FFM (athletes / accurate FFM)
 * - Katch–McArdle — RMR = 370 + 21.6×LBM
 * - ten Haaf & Weijs 2014 — recreational-athlete weight-based REE
 * - Frankenfield et al. 2005 — Mifflin preferred clinically when no FFM
 * - 2024 Adult Compendium of Physical Activities — METs
 * - Walking net cost ~40–60 kcal / 1000 steps (mass-scaled)
 * - EPOC after resistance: typically ~20–100+ kcal / session
 * - Welle et al. 1992 — testosterone ↑BMR largely via ↑LBM (~7–10%)
 */

import type {
  ActivityInput,
  BodyInput,
  Breakdown,
  Goal,
  HormoneInput,
  SessionFocus,
  SplitPresetId,
  TrainingDay,
  TrainingInput,
} from "./types";
import {
  analyzeStackEffects,
  isEnhanced,
} from "./stackEffects";
import { buildActivityProtocol } from "./activityProtocols";
import {
  buildRefeedPlan,
  emptyRefeedInput,
  type RefeedInput,
} from "./refeedPlanner";

export type { RefeedInput } from "./refeedPlanner";
export {
  buildRefeedPlan,
  emptyRefeedInput,
  defaultRefeedInput,
  suggestRefeedForGoal,
  REFEED_FREQUENCY_OPTIONS,
  WEEKDAY_OPTIONS,
  specialDayIndices,
} from "./refeedPlanner";

export {
  analyzeStackEffects,
  isEnhanced,
  weeklyAndrogenLoad,
} from "./stackEffects";

export {
  buildCycleProtocol,
  analyzeCompoundDose,
  resolveDoseBand,
  findProtocolProfile,
  coverageReport,
  COMPOUND_PROTOCOLS,
} from "./pedProtocols";

export {
  buildActivityProtocol,
  enumerateActivityCatalog,
  STEP_BANDS,
  CARDIO_PROTOCOLS,
  STEP_PACE_PROFILES,
} from "./activityProtocols";

export { evaluateGoalEfficacy, allGoals } from "./pedGoalEfficacy";

export type BmrMethod =
  | "cunningham"
  | "katch_mcardle"
  | "ten_haaf"
  | "mifflin";

const KJ_TO_KCAL = 1 / 4.184;

/** Mifflin–St Jeor (kcal/day). Default when no reliable FFM. */
export function mifflinStJeor(body: BodyInput): number {
  const base = 10 * body.weightKg + 6.25 * body.heightCm - 5 * body.age;
  return body.sex === "male" ? base + 5 : base - 161;
}

/** Cunningham 1980: RMR = 500 + 22 × FFM (kg). Best with accurate FFM. */
export function cunningham(ffmKg: number): number {
  return 500 + 22 * ffmKg;
}

/** Katch–McArdle: BMR = 370 + 21.6 × LBM. */
export function katchMcArdle(ffmKg: number): number {
  return 370 + 21.6 * ffmKg;
}

/**
 * ten Haaf & Weijs 2014 weight-based REE for recreational athletes (kJ → kcal).
 * REE(kJ) = 49.940·wt + 2459.053·ht(m) − 34.014·age + 799.257·sex + 122.502
 */
export function tenHaaf(body: BodyInput): number {
  const sex = body.sex === "male" ? 1 : 0;
  const kj =
    49.94 * body.weightKg +
    2459.053 * (body.heightCm / 100) -
    34.014 * body.age +
    799.257 * sex +
    122.502;
  return kj * KJ_TO_KCAL;
}

export function fatFreeMassKg(body: BodyInput): number | null {
  if (body.bodyFatPct == null || body.bodyFatPct <= 0 || body.bodyFatPct >= 60) {
    return null;
  }
  return body.weightKg * (1 - body.bodyFatPct / 100);
}

/**
 * Auto-select RMR equation:
 * - Accurate BF% + athletic → Cunningham (meta-analyses favor FFM equations in athletes)
 * - Accurate BF% → average Cunningham / Katch as cross-check, prefer Cunningham
 * - Trains ≥3×/wk, no BF% → ten Haaf (athlete weight-based)
 * - Else → Mifflin–St Jeor (AND / clinical default)
 */
export function selectBmr(
  body: BodyInput,
  training: TrainingInput,
): { bmr: number; method: BmrMethod; ffmKg: number | null } {
  const ffm = fatFreeMassKg(body);
  const athletic =
    training.sessionsPerWeek >= 3 ||
    training.experienceYears >= 2 ||
    (body.bodyFatPct != null &&
      ((body.sex === "male" && body.bodyFatPct <= 15) ||
        (body.sex === "female" && body.bodyFatPct <= 23)));

  if (ffm != null) {
    return { bmr: cunningham(ffm), method: "cunningham", ffmKg: ffm };
  }
  if (athletic) {
    return { bmr: tenHaaf(body), method: "ten_haaf", ffmKg: null };
  }
  return { bmr: mifflinStJeor(body), method: "mifflin", ffmKg: null };
}

/**
 * Step / walking NEAT.
 * Literature: net walking cost ≈ 40 kcal/1000 steps at normal pace for ~average adult,
 * ≈ 60 kcal/1000 at brisk (ACSM / walking EE abstracts). Scale linearly with mass vs 70 kg.
 * BMR is true rest, so full step cost is additive NEAT (no activity-factor double count).
 */
export function stepsCalories(
  weightKg: number,
  dailySteps: number,
  pace: ActivityInput["stepPace"] = "normal",
): number {
  const basePerThousand = pace === "brisk" ? 60 : pace === "leisure" ? 35 : 45;
  const scaled = basePerThousand * (weightKg / 70);
  return (dailySteps / 1000) * scaled;
}

/** 2024 Compendium-aligned Zone 2 METs by modality + effort band. */
const ZONE2_MET: Record<
  Exclude<ActivityInput["zone2Modality"], "stairmaster">,
  Record<ActivityInput["zone2Intensity"], number>
> = {
  walk: { easy: 3.5, steady: 4.3, brisk: 5.0 },
  bike: { easy: 4.3, steady: 5.8, brisk: 6.8 },
  run: { easy: 6.0, steady: 7.0, brisk: 8.0 },
  row: { easy: 4.8, steady: 6.0, brisk: 7.0 },
  mixed: { easy: 4.5, steady: 5.5, brisk: 6.5 },
};

/**
 * Approximate Stepmill / StairMaster MET from console level.
 * Anchored to 2024 Compendium stair-treadmill / stepmill ranges (~4–14 MET).
 * Gym machines vary — educational estimate.
 */
const STAIRMASTER_MET_BY_LEVEL: Record<number, number> = {
  1: 4.0,
  2: 4.7,
  3: 5.4,
  4: 6.1,
  5: 6.8,
  6: 7.5,
  7: 8.2,
  8: 8.9,
  9: 9.6,
  10: 10.3,
  11: 11.0,
  12: 11.6,
  13: 12.2,
  14: 12.8,
  15: 13.3,
  16: 13.7,
  17: 14.0,
  18: 14.2,
  19: 14.4,
  20: 14.5,
};

export function stairmasterMet(
  level: number,
  intensity: ActivityInput["zone2Intensity"] = "steady",
): number {
  const lvl = Math.min(20, Math.max(1, Math.round(level)));
  const base = STAIRMASTER_MET_BY_LEVEL[lvl] ?? 3.3 + lvl * 0.7;
  const nudge = intensity === "easy" ? -0.5 : intensity === "brisk" ? 0.6 : 0;
  return Math.min(15, Math.max(3.5, base + nudge));
}

/** Weekly testosterone-equivalent androgen load — re-exported from stackEffects. */
// (see import / export at top of file)

/**
 * Recommend StairMaster/Stepmill level to land in Zone 2 (~60–70% HRmax).
 * Zone 2 is HR / talk-test defined — AAS work capacity must not push you into Z3+.
 *
 * Validated anchor: ~level 7 at 5'8" (173 cm), 165 lb (75 kg), age ~28–30, natural.
 */
export function recommendStairmasterLevel(
  body: BodyInput,
  hormones: HormoneInput,
): {
  level: number;
  targetHrLow: number;
  targetHrHigh: number;
  hrMax: number;
  notes: string;
} {
  const age = Math.max(14, body.age || 30);
  const heightCm = Math.max(140, body.heightCm || 173);
  const heightM = heightCm / 100;
  const weightKg = Math.max(40, body.weightKg || 75);
  const bmi = weightKg / (heightM * heightM);
  const effects = analyzeStackEffects(hormones);

  // Tanaka et al. HRmax
  const hrMax = 208 - 0.7 * age;
  const targetHrLow = Math.round(hrMax * 0.6);
  const targetHrHigh = Math.round(hrMax * 0.7);

  const androgen = effects.androgenLoad;
  const pedFactor = Math.min(2.5, androgen / 500);

  // Soft body adjustments around the 5'8" / 165 lb / L7 anchor.
  // Heavier → slightly lower level for same HR; older → slightly lower.
  let level =
    7.0 -
    (age - 29) * 0.07 -
    (bmi - 25.1) * 0.12 +
    (heightCm - 173) * 0.01;

  // Enhanced: tiny nudge only (usually stays same level). Zone 2 is HR/talk-test —
  // a blast does not mean you should jump from L7 → L9 on the StairMaster.
  if (effects.enhanced) {
    level += Math.min(0.45, 0.1 + pedFactor * 0.08 + effects.stairLevelBump * 0.1);
  }

  level = Math.round(Math.min(12, Math.max(3, level)));

  const notes = [
    `Tanaka HRmax ≈ ${Math.round(hrMax)} → Zone 2 target ${targetHrLow}–${targetHrHigh} bpm.`,
    `Level ${level} (~${stairmasterMet(level).toFixed(1)} MET) from age ${age}, ${Math.round(weightKg)} kg, ${Math.round(heightCm)} cm${
      effects.enhanced ? `, stack ~${Math.round(androgen)} mg/wk androgen-eq (≤+1 level nudge)` : ""
    }.`,
    "Confirm with a strap — machines and genetics vary. Stay nasal-breathing / talk-test; drop a level if you can’t speak in full sentences.",
  ].join(" ");

  return { level, targetHrLow, targetHrHigh, hrMax: Math.round(hrMax), notes };
}

export interface Zone2Breakdown {
  dailyKcal: number;
  weeklyKcal: number;
  met: number;
  sessionKcal: number | null;
}

/**
 * Gross MET includes resting metabolism. Net exercise kcal ≈ (MET − 1) × kg × h
 * so we don't double-count RMR. Stack factor scales enhanced work capacity slightly.
 */
export function zone2DailyKcal(
  weightKg: number,
  activity: ActivityInput,
  hormones?: HormoneInput,
): number {
  return zone2Breakdown(weightKg, activity, hormones).dailyKcal;
}

export function zone2Breakdown(
  weightKg: number,
  activity: ActivityInput,
  hormones?: HormoneInput,
): Zone2Breakdown {
  const effects = hormones
    ? analyzeStackEffects(hormones)
    : analyzeStackEffects({ enabled: false, weeksOn: 0, compounds: [] });

  let met: number;
  if (activity.zone2Modality === "stairmaster") {
    met = stairmasterMet(activity.stairmasterLevel || 6, activity.zone2Intensity);
  } else {
    met = ZONE2_MET[activity.zone2Modality][activity.zone2Intensity];
  }

  met *= effects.zone2Factor;

  const weeklyHours = Math.max(0, activity.zone2MinPerWeek) / 60;
  const weeklyNet = Math.max(0, met - 1) * weightKg * weeklyHours;
  const sessions =
    activity.zone2MinPerWeek >= 20
      ? Math.max(1, Math.round(activity.zone2MinPerWeek / 40))
      : null;
  const sessionKcal =
    sessions && sessions > 0 ? weeklyNet / sessions : null;

  return {
    dailyKcal: weeklyNet / 7,
    weeklyKcal: weeklyNet,
    met: Math.round(met * 100) / 100,
    sessionKcal: sessionKcal != null ? Math.round(sessionKcal) : null,
  };
}

/**
 * If Zone 2 is walking, those steps are already in Z2 METs — trim NEAT so we
 * don't double-count the same walking bout.
 */
export function adjustedStepsCalories(
  weightKg: number,
  activity: ActivityInput,
): number {
  const base = stepsCalories(weightKg, activity.dailySteps, activity.stepPace);
  if (activity.zone2Modality !== "walk" || activity.zone2MinPerWeek <= 0) {
    return base;
  }
  // ~95–110 steps/min conversational walk; use 100
  const dailyZ2WalkSteps = (activity.zone2MinPerWeek / 7) * 100;
  const overlap = Math.min(activity.dailySteps, dailyZ2WalkSteps);
  const overlapKcal = stepsCalories(weightKg, overlap, activity.stepPace);
  return Math.max(0, base - overlapKcal);
}

/** 2024 Compendium resistance METs. */
const LIFT_MET: Record<TrainingDay["intensity"], number> = {
  easy: 3.5, // 02054 multiple exercises 8–15 reps
  moderate: 5.0, // 02052 squats/deadlift effort
  hard: 6.0, // 02050 vigorous free-weight / bodybuilding
};

const FOCUS_VOLUME_FACTOR: Record<SessionFocus, number> = {
  legs: 1.12,
  lower: 1.1,
  full: 1.08,
  back: 1.05,
  push: 1.0,
  pull: 1.0,
  upper: 1.0,
  chest: 0.95,
  shoulders: 0.9,
  arms: 0.85,
  rest: 0,
};

export const SPLIT_PRESETS: Record<
  Exclude<SplitPresetId, "custom">,
  { label: string; blurb: string; days: Omit<TrainingDay, "id">[] }
> = {
  push_pull_legs: {
    label: "Push / Pull / Legs",
    blurb: "6×/week high-frequency hypertrophy",
    days: [
      { label: "Push", focus: "push", durationMin: 75, intensity: "hard" },
      { label: "Pull", focus: "pull", durationMin: 75, intensity: "hard" },
      { label: "Legs", focus: "legs", durationMin: 80, intensity: "hard" },
      { label: "Push", focus: "push", durationMin: 70, intensity: "moderate" },
      { label: "Pull", focus: "pull", durationMin: 70, intensity: "moderate" },
      { label: "Legs", focus: "legs", durationMin: 75, intensity: "hard" },
    ],
  },
  ppl_ul: {
    label: "PPLUL",
    blurb: "5×/week Push · Pull · Legs · Upper · Lower hybrid",
    days: [
      { label: "Push", focus: "push", durationMin: 75, intensity: "hard" },
      { label: "Pull", focus: "pull", durationMin: 75, intensity: "hard" },
      { label: "Legs", focus: "legs", durationMin: 80, intensity: "hard" },
      { label: "Upper", focus: "upper", durationMin: 70, intensity: "moderate" },
      { label: "Lower", focus: "lower", durationMin: 70, intensity: "hard" },
    ],
  },
  upper_lower: {
    label: "Upper / Lower",
    blurb: "4×/week strength split",
    days: [
      { label: "Upper A", focus: "upper", durationMin: 70, intensity: "hard" },
      { label: "Lower A", focus: "lower", durationMin: 70, intensity: "hard" },
      { label: "Upper B", focus: "upper", durationMin: 65, intensity: "moderate" },
      { label: "Lower B", focus: "lower", durationMin: 65, intensity: "hard" },
    ],
  },
  full_body: {
    label: "Full Body",
    blurb: "3×/week compound-focused sessions",
    days: [
      { label: "Full A", focus: "full", durationMin: 60, intensity: "hard" },
      { label: "Full B", focus: "full", durationMin: 60, intensity: "hard" },
      { label: "Full C", focus: "full", durationMin: 55, intensity: "moderate" },
    ],
  },
  bro_split: {
    label: "Bro Split",
    blurb: "5×/week body-part focus",
    days: [
      { label: "Chest", focus: "chest", durationMin: 60, intensity: "hard" },
      { label: "Back", focus: "back", durationMin: 70, intensity: "hard" },
      { label: "Shoulders", focus: "shoulders", durationMin: 55, intensity: "moderate" },
      { label: "Legs", focus: "legs", durationMin: 75, intensity: "hard" },
      { label: "Arms", focus: "arms", durationMin: 50, intensity: "moderate" },
    ],
  },
};

function resolveTrainingDays(training: TrainingInput): TrainingDay[] {
  if (training.splitId === "custom" && training.customDays.length > 0) {
    return training.customDays.filter((d) => d.focus !== "rest");
  }
  if (training.splitId !== "custom") {
    const preset = SPLIT_PRESETS[training.splitId];
    return preset.days.map((d, i) => ({
      ...d,
      id: `preset-${i}`,
      durationMin: training.avgDurationMin || d.durationMin,
    }));
  }
  return Array.from({ length: Math.max(0, training.sessionsPerWeek) }, (_, i) => ({
    id: `gen-${i}`,
    label: `Session ${i + 1}`,
    focus: "full" as const,
    durationMin: training.avgDurationMin,
    intensity: "moderate" as const,
  }));
}

/**
 * Resistance EE: net MET × kg × h × focus factor.
 * EPOC: literature often finds ~20–100 kcal absolute after hard lifting;
 * we use a modest fraction of session net cost capped to realistic bands.
 */
export function liftingDailyBreakdown(
  weightKg: number,
  training: TrainingInput,
): { lifting: number; epoc: number; sessions: number } {
  const days = resolveTrainingDays(training);
  let weeklyLift = 0;
  let weeklyEpoc = 0;

  for (const day of days) {
    const met = LIFT_MET[day.intensity];
    const hours = day.durationMin / 60;
    const factor = FOCUS_VOLUME_FACTOR[day.focus];
    const sessionNet = Math.max(0, met - 1) * weightKg * hours * factor;
    // EPOC fraction: hard ~12% of session, moderate ~8%, easy ~5%; clamp 15–90 kcal
    const frac =
      day.intensity === "hard" ? 0.12 : day.intensity === "moderate" ? 0.08 : 0.05;
    const epoc = Math.min(90, Math.max(15, sessionNet * frac));
    weeklyLift += sessionNet;
    weeklyEpoc += epoc;
  }

  return {
    lifting: weeklyLift / 7,
    epoc: weeklyEpoc / 7,
    sessions: days.length,
  };
}

/**
 * Androgen → TDEE pathway (research-aligned):
 * Acute testosterone does NOT raise REE independent of composition
 * (short-term suppression studies). Pharmacologic test ↑BMR ~7–10% over months,
 * mostly explained by ↑LBM (Welle 1992).
 *
 * We estimate cumulative FFM gain from androgen load vs TRT reference, then
 * recompute Cunningham on (baseline FFM + gained FFM).
 */
export function projectedFfmGainKg(
  hormones: HormoneInput,
  body: BodyInput,
): number {
  if (!hormones.enabled || hormones.compounds.length === 0) return 0;

  const trtRef = 125; // mg/wk testosterone-equivalent reference
  let weeklyAndrogenEq = 0;
  for (const c of hormones.compounds) {
    weeklyAndrogenEq += c.androgenWeight * c.weeklyMg;
  }

  // Relative to TRT; diminishing returns above ~4×
  const relative = Math.min(4, weeklyAndrogenEq / trtRef);
  // Natural trainee FFM accrual on TRT ~0.15–0.25 kg/wk early, slowing;
  // supra higher. Cap total gain modeled for calculator horizon.
  const sexScale = body.sex === "male" ? 1 : 0.45;
  const weeklyGain = 0.12 * relative * sexScale; // kg FFM / week at effective dose
  const weeks = Math.min(24, Math.max(0, hormones.weeksOn));
  // Diminishing: integral of decaying rate ≈ weeklyGain * weeks * (1 - weeks/48)
  const gain = weeklyGain * weeks * (1 - weeks / 60);
  return Math.max(0, Math.min(12, gain)); // hard cap 12 kg modeled FFM
}

export const GOAL_OPTIONS: {
  id: Goal;
  label: string;
  blurb: string;
  tdeeMult: number;
}[] = [
  {
    id: "aggressive_cut",
    label: "Aggressive cut",
    blurb: "−25% TDEE — short phases, high protein",
    tdeeMult: 0.75,
  },
  {
    id: "cut",
    label: "Cut",
    blurb: "−20% TDEE — standard fat-loss",
    tdeeMult: 0.8,
  },
  {
    id: "recomp",
    label: "PEDs recomp",
    blurb: "−5% TDEE — slight deficit while enhanced",
    tdeeMult: 0.95,
  },
  {
    id: "maintain",
    label: "Maintain",
    blurb: "Match TDEE",
    tdeeMult: 1,
  },
  {
    id: "slow_lean_bulk",
    label: "Slow lean bulk",
    blurb: "Small surplus (~150–300 kcal) — minimal fat gain; tighter when enhanced",
    tdeeMult: 1.05,
  },
  {
    id: "bulk",
    label: "Bulk",
    blurb: "+10% TDEE — standard surplus",
    tdeeMult: 1.1,
  },
  {
    id: "aggressive_bulk",
    label: "Aggressive bulk",
    blurb: "+20% TDEE — max surplus",
    tdeeMult: 1.2,
  },
];

/** Meaningful AAS androgen load (mg/wk testosterone-equivalent). */
// isEnhanced / weeklyAndrogenLoad live in stackEffects (re-exported above).

/**
 * Goal calories from the user's TDEE + goal.
 * Slow lean bulk uses an absolute surplus band (not blind %) so high-TDEE
 * users don’t overshoot fat gain, and enhanced athletes stay in a tighter
 * surplus (~150–250 kcal) for minimal fat gain.
 */
export function goalCalories(
  tdee: number,
  goal: Goal,
  hormones?: HormoneInput,
): number {
  const enhanced = hormones ? isEnhanced(hormones) : false;
  const effects = hormones
    ? analyzeStackEffects(hormones, goal)
    : null;
  const surplusBias = effects?.surplusBiasKcal ?? 0;
  const opt = GOAL_OPTIONS.find((g) => g.id === goal);
  const mult = opt?.tdeeMult ?? 1;

  if (goal === "slow_lean_bulk") {
    // Prefer ~5% but clamp to lean-gain band. Enhanced: tighter ceiling.
    // Cycle protocols (e.g. Test+EQ+NPP) nudge surplus via surplusBiasKcal.
    const pctSurplus = Math.round(tdee * 0.05);
    const minSurplus = enhanced ? 150 : 175;
    const maxSurplus = enhanced ? 250 : 300;
    let surplus = Math.min(maxSurplus, Math.max(minSurplus, pctSurplus));
    if (enhanced && surplusBias !== 0) {
      surplus = Math.min(
        maxSurplus,
        Math.max(minSurplus, surplus + Math.round(surplusBias * 0.35)),
      );
    }
    return Math.round(tdee + surplus);
  }

  if (goal === "bulk" && enhanced) {
    // Enhanced standard bulk: still grow well with ~8–10% — cap wasteful surplus
    let surplus = Math.min(450, Math.max(250, Math.round(tdee * 0.09)));
    if (surplusBias !== 0) {
      surplus = Math.min(500, Math.max(200, surplus + Math.round(surplusBias * 0.5)));
    }
    return Math.round(tdee + surplus);
  }

  if (goal === "recomp" && !enhanced) {
    // Recomp label is PED-oriented; naturals get true maintain if they pick it
    return Math.round(tdee);
  }

  return Math.round(tdee * mult);
}

export interface MacroTargetResult {
  proteinG: number;
  fatG: number;
  carbsG: number;
  proteinPerKg: number;
  fatPerKg: number;
  note: string;
}

/**
 * Macros from the calorie target and the user's stack.
 *
 * Enhanced slow lean bulk (user-validated partition):
 *   fat ≈ 40 g (anchored at 75 kg / 165 lb), carbs 55% of calories, protein fills the rest.
 * Other enhanced goals: high P+C, low fat (EFA floor), compound dose-band biases.
 * Natural: physiologic fat + ISSN-style protein, carbs fill.
 */
export function macroTargets(
  calories: number,
  weightKg: number,
  goal: Goal,
  sex: BodyInput["sex"],
  opts?: {
    hormones?: HormoneInput;
    bodyFatPct?: number | null;
    ffmKg?: number | null;
  },
): MacroTargetResult {
  const hormones = opts?.hormones ?? {
    enabled: false,
    weeksOn: 0,
    compounds: [],
  };
  const effects = analyzeStackEffects(hormones, goal);
  const enhanced = effects.enhanced;
  const ffm =
    opts?.ffmKg != null && opts.ffmKg > 0
      ? opts.ffmKg
      : opts?.bodyFatPct != null &&
          opts.bodyFatPct > 0 &&
          opts.bodyFatPct < 60
        ? weightKg * (1 - opts.bodyFatPct / 100)
        : null;

  // —— Enhanced slow lean bulk: fixed partition (40g fat · 55% carbs · rest protein) ——
  if (enhanced && goal === "slow_lean_bulk") {
    // Anchor 40 g at 75 kg (165 lb); scale gently so larger athletes aren’t stuck at 40.
    const fatG = Math.round(
      Math.min(55, Math.max(35, 40 * (weightKg / 75))),
    );
    const carbCal = Math.round(calories * 0.55);
    let carbsG = Math.max(0, Math.round(carbCal / 4));
    let proteinFinal = Math.max(
      Math.round(weightKg * 1.8),
      Math.round((calories - fatG * 9 - carbsG * 4) / 4),
    );
    // Reconcile rounding so P×4 + C×4 + F×9 ≈ calories (nudge carbs)
    let used = proteinFinal * 4 + carbsG * 4 + fatG * 9;
    if (Math.abs(used - calories) > 8) {
      carbsG = Math.max(0, Math.round((calories - proteinFinal * 4 - fatG * 9) / 4));
      used = proteinFinal * 4 + carbsG * 4 + fatG * 9;
      if (used > calories + 20) {
        proteinFinal = Math.max(
          Math.round(weightKg * 1.8),
          Math.floor((calories - fatG * 9 - carbsG * 4) / 4),
        );
      }
    }

    const proteinPerKgOut =
      Math.round((proteinFinal / Math.max(1, weightKg)) * 100) / 100;
    const fatPerKgOut = Math.round((fatG / Math.max(1, weightKg)) * 100) / 100;
    const carbPct = Math.round(((carbsG * 4) / Math.max(1, calories)) * 100);
    const protPct = Math.round(((proteinFinal * 4) / Math.max(1, calories)) * 100);
    const fatPct = Math.round(((fatG * 9) / Math.max(1, calories)) * 100);

    const note = [
      "Enhanced lean bulk · 40g fat · 55% carbs · rest protein",
      effects.cycleTitle && effects.cycleTitle !== "Natural"
        ? effects.cycleTitle
        : null,
      `P ${protPct}% · C ${carbPct}% · F ${fatPct}%`,
      `protein ${proteinFinal}g (${proteinPerKgOut} g/kg)`,
      `fat ${fatG}g`,
      `carbs ${carbsG}g (55% target)`,
    ]
      .filter(Boolean)
      .join(" · ");

    return {
      proteinG: proteinFinal,
      fatG,
      carbsG,
      proteinPerKg: proteinPerKgOut,
      fatPerKg: fatPerKgOut,
      note,
    };
  }

  let proteinPerKgBw = 2.0;
  let proteinPerKgFfm: number | null = null;

  switch (goal) {
    case "aggressive_cut":
      proteinPerKgBw = enhanced ? 2.4 : 2.3;
      proteinPerKgFfm = enhanced ? 3.1 : 2.8;
      break;
    case "cut":
      proteinPerKgBw = enhanced ? 2.3 : 2.2;
      proteinPerKgFfm = enhanced ? 3.0 : 2.6;
      break;
    case "recomp":
      proteinPerKgBw = enhanced ? 2.3 : 2.2;
      proteinPerKgFfm = enhanced ? 3.0 : 2.6;
      break;
    case "maintain":
      proteinPerKgBw = enhanced ? 2.2 : 2.0;
      proteinPerKgFfm = enhanced ? 2.7 : 2.4;
      break;
    case "slow_lean_bulk":
      proteinPerKgBw = enhanced ? 2.4 : 2.1;
      proteinPerKgFfm = enhanced ? 2.9 : 2.5;
      break;
    case "bulk":
      proteinPerKgBw = enhanced ? 2.2 : 1.9;
      proteinPerKgFfm = enhanced ? 2.6 : 2.3;
      break;
    case "aggressive_bulk":
      proteinPerKgBw = enhanced ? 2.1 : 1.8;
      proteinPerKgFfm = enhanced ? 2.5 : 2.2;
      break;
    default: {
      const _e: never = goal;
      void _e;
    }
  }

  proteinPerKgBw += effects.proteinPerKgBump;
  if (proteinPerKgFfm != null) {
    proteinPerKgFfm += effects.proteinPerKgBump * 1.15;
  }

  let proteinG: number;
  let proteinBasis: string;
  if (ffm != null && proteinPerKgFfm != null) {
    proteinG = Math.round(ffm * proteinPerKgFfm);
    proteinBasis = `${Math.round(proteinPerKgFfm * 100) / 100} g/kg FFM`;
  } else {
    proteinG = Math.round(weightKg * proteinPerKgBw);
    proteinBasis = `${Math.round(proteinPerKgBw * 100) / 100} g/kg BW`;
  }

  // Fat: enhanced → minimal (exogenous hormones); natural keeps physiologic range
  let fatPerKg = sex === "male" ? 0.8 : 0.9;
  if (enhanced) {
    // Majority P+C: start ~0.4–0.5 g/kg then apply compound deltas
    fatPerKg = (sex === "male" ? 0.45 : 0.55) + effects.fatPerKgDelta;
  } else {
    switch (goal) {
      case "slow_lean_bulk":
        fatPerKg = sex === "male" ? 0.7 : 0.8;
        break;
      case "bulk":
        fatPerKg = sex === "male" ? 0.8 : 0.9;
        break;
      case "aggressive_bulk":
        fatPerKg = sex === "male" ? 0.85 : 0.95;
        break;
      case "aggressive_cut":
      case "cut":
        fatPerKg = sex === "male" ? 0.7 : 0.8;
        break;
      case "recomp":
      case "maintain":
        break;
      default: {
        const _e: never = goal;
        void _e;
      }
    }
  }

  // Essential fatty acid floor
  const minFatG = Math.round(weightKg * (enhanced ? 0.3 : 0.4));
  let fatG = Math.round(weightKg * Math.max(enhanced ? 0.3 : 0.5, fatPerKg));

  // Soft ceiling: fat shouldn't eat carb majority when enhanced
  const maxFatFromPct = Math.floor((calories * effects.maxFatCaloriePct) / 9);
  if (enhanced) {
    fatG = Math.min(fatG, Math.max(minFatG, maxFatFromPct));
  }

  const proteinCal = proteinG * 4;
  if (proteinCal + fatG * 9 > calories) {
    const maxFatFromCals = Math.floor((calories - proteinCal) / 9);
    fatG = Math.max(minFatG, Math.min(fatG, maxFatFromCals));
  }

  let proteinFinal = proteinG;
  if (proteinFinal * 4 + fatG * 9 > calories) {
    proteinFinal = Math.max(
      Math.round(weightKg * 1.6),
      Math.floor((calories - fatG * 9) / 4),
    );
  }

  // Remaining → carbs (majority when enhanced)
  let carbsG = Math.max(0, Math.round((calories - proteinFinal * 4 - fatG * 9) / 4));

  // If carbs still aren't the plurality when enhanced + surplus goals, trim fat further
  if (enhanced && effects.carbBias >= 0.7) {
    const pCal = proteinFinal * 4;
    const cCal = carbsG * 4;
    if (cCal < pCal && calories > pCal + minFatG * 9) {
      const targetFat = Math.max(minFatG, Math.round(weightKg * 0.3));
      fatG = Math.min(fatG, targetFat);
      carbsG = Math.max(0, Math.round((calories - proteinFinal * 4 - fatG * 9) / 4));
    }
  }

  const proteinPerKgOut =
    Math.round((proteinFinal / Math.max(1, weightKg)) * 100) / 100;
  const fatPerKgOut = Math.round((fatG / Math.max(1, weightKg)) * 100) / 100;
  const carbPct = Math.round(((carbsG * 4) / Math.max(1, calories)) * 100);
  const protPct = Math.round(((proteinFinal * 4) / Math.max(1, calories)) * 100);
  const fatPct = Math.round(((fatG * 9) / Math.max(1, calories)) * 100);

  const compoundHint = effects.notes
    .filter((n) => n.includes("@") || n.includes(":"))
    .slice(0, 2);
  const note = [
    enhanced ? "Enhanced · high P+C / min fat" : "Natural",
    effects.cycleTitle && effects.cycleTitle !== "Natural"
      ? effects.cycleTitle
      : null,
    `P ${protPct}% · C ${carbPct}% · F ${fatPct}%`,
    `protein ${proteinBasis} → ${proteinFinal}g`,
    `fat ${fatPerKgOut} g/kg → ${fatG}g`,
    `carbs ${carbsG}g fill`,
    ...compoundHint,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    proteinG: proteinFinal,
    fatG,
    carbsG,
    proteinPerKg: proteinPerKgOut,
    fatPerKg: fatPerKgOut,
    note,
  };
}

export function computeBreakdown(
  body: BodyInput,
  activity: ActivityInput,
  training: TrainingInput,
  hormones: HormoneInput,
  goal: Goal,
  refeed: RefeedInput = emptyRefeedInput(),
): Breakdown {
  const selected = selectBmr(body, training);
  const ffmGain = projectedFfmGainKg(hormones, body);

  let bmr = selected.bmr;
  let hormoneBmrBump = 0;
  let method = selected.method;

  if (ffmGain > 0) {
    const baseFfm =
      selected.ffmKg ??
      body.weightKg * (body.sex === "male" ? 0.85 : 0.75);
    const adjusted = cunningham(baseFfm + ffmGain);
    if (selected.ffmKg != null) {
      hormoneBmrBump = adjusted - selected.bmr;
      bmr = adjusted;
      method = "cunningham";
    } else {
      hormoneBmrBump = 22 * ffmGain;
      bmr = selected.bmr + hormoneBmrBump;
    }
  }

  const stepsKcal = adjustedStepsCalories(body.weightKg, activity);
  const z2 = zone2Breakdown(body.weightKg, activity, hormones);
  const zone2KcalDaily = z2.dailyKcal;
  const { lifting, epoc } = liftingDailyBreakdown(body.weightKg, training);
  const stair = recommendStairmasterLevel(body, hormones);
  const effects = analyzeStackEffects(hormones, goal);

  const activitySum = stepsKcal + zone2KcalDaily + lifting + epoc;
  const subtotal = bmr + activitySum;
  const tef = subtotal * 0.1;
  const tdee = subtotal + tef;
  const target = goalCalories(tdee, goal, hormones);
  const baseFfmForMacros =
    selected.ffmKg != null ? selected.ffmKg + ffmGain : fatFreeMassKg(body);
  const macros = macroTargets(target, body.weightKg, goal, body.sex, {
    hormones,
    bodyFatPct: body.bodyFatPct,
    ffmKg: baseFfmForMacros != null ? baseFfmForMacros : null,
  });

  const hormonePct = bmr > 0 ? (hormoneBmrBump / (bmr - hormoneBmrBump || bmr)) * 100 : 0;

  const stackNotes = effects.notes.slice(0, 6);
  const activityBrief = buildActivityProtocol(activity, goal);
  const plan = buildRefeedPlan(
    Math.round(tdee),
    target,
    goal,
    refeed,
    body.weightKg,
    {
      proteinG: macros.proteinG,
      carbsG: macros.carbsG,
      fatG: macros.fatG,
    },
  );

  return {
    bmr: Math.round(bmr - hormoneBmrBump),
    bmrMethod: method,
    neat: Math.round(stepsKcal),
    stepsKcal: Math.round(stepsKcal),
    zone2KcalDaily: Math.round(zone2KcalDaily),
    zone2WeeklyKcal: Math.round(z2.weeklyKcal),
    zone2Met: z2.met,
    liftingKcalDaily: Math.round(lifting),
    epocDaily: Math.round(epoc),
    tef: Math.round(tef),
    hormoneModifierPct: Math.round(hormonePct * 10) / 10,
    hormoneBmrBump: Math.round(hormoneBmrBump),
    projectedFfmGainKg: Math.round(ffmGain * 10) / 10,
    tdee: Math.round(tdee),
    goalCalories: target,
    deficitOrSurplus: target - Math.round(tdee),
    recommendedStairmasterLevel: stair.level,
    zone2TargetHrLow: stair.targetHrLow,
    zone2TargetHrHigh: stair.targetHrHigh,
    proteinG: macros.proteinG,
    fatG: macros.fatG,
    carbsG: macros.carbsG,
    macroNote: macros.note,
    stackNotes,
    cycleTitle: effects.enhanced ? effects.cycleTitle : null,
    cycleSummary: effects.enhanced ? effects.cycleSummary : null,
    trainingNotes: effects.trainingNotes.slice(0, 5),
    efficacyNotes: effects.efficacyNotes.slice(0, 8),
    meanGoalScore: effects.enhanced ? effects.meanGoalScore : null,
    activityNotes: activityBrief.notes,
    activityEfficacySummary: activityBrief.efficacySummary,
    refeedSummary: plan.enabled ? plan.summary : null,
    refeedDietKcal: plan.enabled ? plan.dietDayCalories : null,
    refeedSpecialKcal: plan.enabled ? plan.specialDayCalories : null,
    refeedAvgKcal: plan.enabled ? plan.weeklyAverageCalories : null,
    refeedSpecialProteinG: plan.enabled ? plan.specialMacros.proteinG : null,
    refeedSpecialCarbsG: plan.enabled ? plan.specialMacros.carbsG : null,
    refeedSpecialFatG: plan.enabled ? plan.specialMacros.fatG : null,
    refeedNotes: plan.notes,
    refeedCalendar: plan.enabled
      ? plan.calendar
          .filter((d) => d.type !== "diet")
          .map((d) => ({
            week: d.week,
            weekdayLabel: d.weekdayLabel,
            type: d.type,
            calories: d.calories,
          }))
      : [],
  };
}

export function kgFromLb(lb: number): number {
  return lb * 0.453592;
}
export function lbFromKg(kg: number): number {
  return kg / 0.453592;
}
export function cmFromIn(inches: number): number {
  return inches * 2.54;
}
export function inFromCm(cm: number): number {
  return cm / 2.54;
}
export function cmFromFtIn(ft: number, inches: number): number {
  return cmFromIn(ft * 12 + inches);
}

export function bmrMethodLabel(method: BmrMethod): string {
  switch (method) {
    case "cunningham":
      return "Cunningham (500 + 22×FFM)";
    case "katch_mcardle":
      return "Katch–McArdle";
    case "ten_haaf":
      return "ten Haaf athlete (weight-based)";
    case "mifflin":
      return "Mifflin–St Jeor";
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
}
