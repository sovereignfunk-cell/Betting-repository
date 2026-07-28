import type {
  ActivityInput,
  BodyInput,
  Breakdown,
  Goal,
  HormoneInput,
  PedCompound,
  SessionFocus,
  SplitPresetId,
  TrainingDay,
  TrainingInput,
} from "./types";

/** Mifflin–St Jeor (kcal/day). Preferred when body fat is unknown. */
export function mifflinStJeor(body: BodyInput): number {
  const { weightKg, heightCm, age, sex } = body;
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

/** Katch–McArdle using lean body mass. More accurate when BF% is known. */
export function katchMcArdle(weightKg: number, bodyFatPct: number): number {
  const lbm = weightKg * (1 - bodyFatPct / 100);
  return 370 + 21.6 * lbm;
}

export function calculateBmr(body: BodyInput): number {
  if (body.bodyFatPct != null && body.bodyFatPct > 0 && body.bodyFatPct < 60) {
    return katchMcArdle(body.weightKg, body.bodyFatPct);
  }
  return mifflinStJeor(body);
}

/**
 * Step energy — scales with body mass.
 * Anchored ~0.045 kcal/step at 70 kg (walking literature / Fitbit-class models).
 * Baseline ~3,500 steps are already loosely captured in sedentary living;
 * we credit steps above a quiet-day floor to avoid double-counting.
 */
export function stepsCalories(weightKg: number, dailySteps: number): number {
  const kcalPerStep = 0.045 * (weightKg / 70);
  const floor = 2500;
  const credited = Math.max(0, dailySteps - floor);
  const floorCredit = Math.min(dailySteps, floor) * kcalPerStep * 0.35;
  return credited * kcalPerStep + floorCredit;
}

const ZONE2_MET: Record<ActivityInput["zone2Intensity"], number> = {
  easy: 4.5,
  steady: 5.5,
  brisk: 6.5,
};

/** Zone 2: MET × kg × hours. Convert weekly minutes → daily average. */
export function zone2DailyKcal(
  weightKg: number,
  minPerWeek: number,
  intensity: ActivityInput["zone2Intensity"],
): number {
  const met = ZONE2_MET[intensity];
  const weeklyHours = minPerWeek / 60;
  return (met * weightKg * weeklyHours) / 7;
}

const LIFT_MET: Record<TrainingDay["intensity"], number> = {
  easy: 3.5,
  moderate: 5.0,
  hard: 6.0,
};

const FOCUS_VOLUME_FACTOR: Record<SessionFocus, number> = {
  legs: 1.15,
  lower: 1.12,
  full: 1.1,
  push: 1.0,
  pull: 1.0,
  upper: 1.0,
  back: 1.05,
  chest: 0.95,
  shoulders: 0.9,
  arms: 0.85,
  rest: 0,
};

export const SPLIT_PRESETS: Record<
  Exclude<SplitPresetId, "custom">,
  { label: string; blurb: string; days: Omit<TrainingDay, "id">[] }
> = {
  full_body: {
    label: "Full Body",
    blurb: "3×/week compound-focused sessions",
    days: [
      { label: "Full A", focus: "full", durationMin: 60, intensity: "hard" },
      { label: "Full B", focus: "full", durationMin: 60, intensity: "hard" },
      { label: "Full C", focus: "full", durationMin: 55, intensity: "moderate" },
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
  // Fallback: generic sessions from frequency + duration
  return Array.from({ length: training.sessionsPerWeek }, (_, i) => ({
    id: `gen-${i}`,
    label: `Session ${i + 1}`,
    focus: "full" as const,
    durationMin: training.avgDurationMin,
    intensity: "moderate" as const,
  }));
}

/**
 * Resistance training kcal + short-term EPOC.
 * Session cost: MET × kg × hours × focus factor.
 * EPOC ~6–12% of session expenditure for hard lifting (24–48h excess).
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
    const session = met * weightKg * hours * factor;
    const epocRate =
      day.intensity === "hard" ? 0.12 : day.intensity === "moderate" ? 0.08 : 0.05;
    weeklyLift += session;
    weeklyEpoc += session * epocRate;
  }

  // Experienced lifters move heavier loads → slight efficiency upward on MET effective
  const expBoost = 1 + Math.min(0.08, training.experienceYears * 0.01);

  return {
    lifting: (weeklyLift * expBoost) / 7,
    epoc: (weeklyEpoc * expBoost) / 7,
    sessions: days.length,
  };
}

/**
 * Educational hormone/PED metabolic modifier.
 *
 * Evidence summary (conservative):
 * - Physiological TRT (~100–150 mg/wk test) mainly raises expenditure via lean mass,
 *   not acute thermogenesis. RMR shifts of ~2–5% are common once LBM changes.
 * - Supraphysiological AAS primarily act through faster LBM accrual over weeks;
 *   acute "metabolism boost" claims are overstated.
 * - We model a modest BMR bump scaled by androgen load vs TRT reference and time on,
 *   capped to avoid fantasy numbers.
 */
export function hormoneMetabolicAdjustment(
  bmr: number,
  hormones: HormoneInput,
  body: BodyInput,
): { pct: number; bump: number } {
  if (!hormones.enabled || hormones.compounds.length === 0) {
    return { pct: 0, bump: 0 };
  }

  const trtReferenceMg = 125; // weekly testosterone-equivalent reference
  let androgenLoad = 0;

  for (const c of hormones.compounds) {
    androgenLoad += androgenWeight(c) * c.weeklyMg;
  }

  const relative = androgenLoad / trtReferenceMg;
  // Time-on ramp: LBM / RMR effects accumulate over ~8–12 weeks
  const timeFactor = Math.min(1, hormones.weeksOn / 10);
  // Cap relative contribution; diminishing returns above ~4× TRT
  const effective = Math.min(4, relative) * timeFactor;

  // ~1.5% BMR at TRT steady-state, up to ~6% at high load after ramp
  let pct = 1.5 * effective;
  pct = Math.min(6, pct);

  // Slight sex-aware lean accrual bias (males typically more responsive to androgens)
  if (body.sex === "female") pct *= 0.55;

  return { pct, bump: bmr * (pct / 100) };
}

function androgenWeight(c: PedCompound): number {
  switch (c.compoundId) {
    case "test_e":
    case "test_c":
    case "test_p":
      return 1;
    case "eq":
      return 0.55; // milder androgenicity vs test mg-for-mg
    case "npp":
      return 0.85;
    case "deca":
      return 0.8;
    case "primo":
      return 0.65;
    case "mast_e":
      return 0.7;
    case "custom":
      return 0.75;
    default: {
      const _exhaustive: never = c.compoundId;
      return _exhaustive;
    }
  }
}

export function goalCalories(tdee: number, goal: Goal): number {
  switch (goal) {
    case "cut":
      return Math.round(tdee * 0.8);
    case "maintain":
      return Math.round(tdee);
    case "bulk":
      return Math.round(tdee * 1.12);
    default: {
      const _exhaustive: never = goal;
      return _exhaustive;
    }
  }
}

export function macroTargets(
  calories: number,
  weightKg: number,
  goal: Goal,
  sex: BodyInput["sex"],
): { proteinG: number; fatG: number; carbsG: number } {
  const proteinPerKg = goal === "cut" ? 2.2 : goal === "bulk" ? 1.8 : 2.0;
  const proteinG = Math.round(weightKg * proteinPerKg);
  const fatPerKg = sex === "male" ? 0.8 : 0.9;
  const fatG = Math.round(weightKg * fatPerKg);
  const remaining = calories - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(0, Math.round(remaining / 4));
  return { proteinG, fatG, carbsG };
}

export function computeBreakdown(
  body: BodyInput,
  activity: ActivityInput,
  training: TrainingInput,
  hormones: HormoneInput,
  goal: Goal,
): Breakdown {
  const bmr = calculateBmr(body);
  const stepsKcal = stepsCalories(body.weightKg, activity.dailySteps);
  const zone2KcalDaily = zone2DailyKcal(
    body.weightKg,
    activity.zone2MinPerWeek,
    activity.zone2Intensity,
  );
  const { lifting, epoc } = liftingDailyBreakdown(body.weightKg, training);
  const { pct, bump } = hormoneMetabolicAdjustment(bmr, hormones, body);

  const adjustedBmr = bmr + bump;
  const activitySum = stepsKcal + zone2KcalDaily + lifting + epoc;
  // TEF ~10% of total energy throughput for mixed omnivorous diets
  const subtotal = adjustedBmr + activitySum;
  const tef = subtotal * 0.1;
  const tdee = subtotal + tef;
  const target = goalCalories(tdee, goal);
  const macros = macroTargets(target, body.weightKg, goal, body.sex);

  return {
    bmr: Math.round(bmr),
    neat: Math.round(stepsKcal),
    stepsKcal: Math.round(stepsKcal),
    zone2KcalDaily: Math.round(zone2KcalDaily),
    liftingKcalDaily: Math.round(lifting),
    epocDaily: Math.round(epoc),
    tef: Math.round(tef),
    hormoneModifierPct: Math.round(pct * 10) / 10,
    hormoneBmrBump: Math.round(bump),
    tdee: Math.round(tdee),
    goalCalories: target,
    ...macros,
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
