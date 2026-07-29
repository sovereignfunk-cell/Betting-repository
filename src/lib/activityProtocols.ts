/**
 * Steps + Zone 2 cardio protocols: every pace, step band, modality, intensity × goal.
 * Educational — Compendium METs / walking EE anchors; not medical advice.
 */

import type { ActivityInput, Goal } from "./types";

export type StepBandId =
  | "sedentary"
  | "low"
  | "moderate"
  | "active"
  | "high"
  | "very_high";

export interface StepBand {
  id: StepBandId;
  label: string;
  minSteps: number;
  maxSteps: number;
}

export const STEP_BANDS: StepBand[] = [
  { id: "sedentary", label: "Sedentary", minSteps: 0, maxSteps: 3999 },
  { id: "low", label: "Low NEAT", minSteps: 4000, maxSteps: 6999 },
  { id: "moderate", label: "Moderate", minSteps: 7000, maxSteps: 9999 },
  { id: "active", label: "Active", minSteps: 10000, maxSteps: 12499 },
  { id: "high", label: "High NEAT", minSteps: 12500, maxSteps: 14999 },
  { id: "very_high", label: "Very high", minSteps: 15000, maxSteps: 50000 },
];

/** kcal / 1000 steps at ~70 kg (scaled by mass in tdee.stepsCalories). */
export const STEP_PACE_PROFILES: Record<
  ActivityInput["stepPace"],
  {
    label: string;
    kcalPerThousandAt70kg: number;
    blurb: string;
    bestFor: Goal[];
  }
> = {
  leisure: {
    label: "Leisure",
    kcalPerThousandAt70kg: 35,
    blurb: "Easy stroll — recoverable NEAT; good on hard training days or cuts when fatigue is high.",
    bestFor: ["aggressive_cut", "cut", "recomp"],
  },
  normal: {
    label: "Normal",
    kcalPerThousandAt70kg: 45,
    blurb: "Default walking pace — sustainable daily NEAT for most goals.",
    bestFor: ["maintain", "slow_lean_bulk", "recomp", "cut"],
  },
  brisk: {
    label: "Brisk",
    kcalPerThousandAt70kg: 60,
    blurb: "Faster walk — more kcal/step; useful for cuts/recomp without formal cardio; don’t steal recovery from legs.",
    bestFor: ["aggressive_cut", "cut", "recomp", "maintain"],
  },
};

type GoalFit = Record<
  Goal,
  { score: 1 | 2 | 3 | 4 | 5; useCase: string; targetStepsHint: string }
>;

const STEP_GOAL_FIT: Record<StepBandId, GoalFit> = {
  sedentary: {
    aggressive_cut: {
      score: 1,
      useCase: "Too little NEAT for aggressive fat loss — bump steps before more diet cuts.",
      targetStepsHint: "Aim ≥8–10k",
    },
    cut: {
      score: 2,
      useCase: "Low NEAT slows fat loss; raise steps before crashing calories harder.",
      targetStepsHint: "Aim 8–12k",
    },
    recomp: {
      score: 2,
      useCase: "Recomp needs daily movement; sedentary undercuts partitioning.",
      targetStepsHint: "Aim 8–12k",
    },
    maintain: {
      score: 3,
      useCase: "OK short-term if desk-bound; health still favors more steps.",
      targetStepsHint: "Aim 7–10k",
    },
    slow_lean_bulk: {
      score: 3,
      useCase: "Can help minimize accidental deficit, but hurts insulin sensitivity / health.",
      targetStepsHint: "Keep 7–10k for health",
    },
    bulk: {
      score: 4,
      useCase: "Easier surplus when NEAT is low — watch fat gain.",
      targetStepsHint: "Still walk 6–8k+",
    },
    aggressive_bulk: {
      score: 4,
      useCase: "Supports large surplus; fat gain risk rises fast.",
      targetStepsHint: "Keep some walking for health",
    },
  },
  low: {
    aggressive_cut: {
      score: 2,
      useCase: "Better than sedentary but still soft for aggressive cuts.",
      targetStepsHint: "Push toward 10–12k",
    },
    cut: {
      score: 3,
      useCase: "Usable; combine with Zone 2 or raise to active band.",
      targetStepsHint: "8–12k ideal",
    },
    recomp: {
      score: 3,
      useCase: "Acceptable baseline; more steps help lean look.",
      targetStepsHint: "8–12k",
    },
    maintain: {
      score: 4,
      useCase: "Fine for maintain if training is solid.",
      targetStepsHint: "6–10k",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Good lean-bulk NEAT — enough for health, not burning surplus.",
      targetStepsHint: "7–10k",
    },
    bulk: {
      score: 4,
      useCase: "Supports controlled surplus.",
      targetStepsHint: "6–9k",
    },
    aggressive_bulk: {
      score: 3,
      useCase: "OK; very low NEAT can add unnecessary fat.",
      targetStepsHint: "6–8k+",
    },
  },
  moderate: {
    aggressive_cut: {
      score: 4,
      useCase: "Solid cut NEAT without wrecking recovery.",
      targetStepsHint: "8–12k",
    },
    cut: {
      score: 5,
      useCase: "Sweet spot for most cuts with lifting.",
      targetStepsHint: "8–12k",
    },
    recomp: {
      score: 5,
      useCase: "Ideal daily movement for recomp.",
      targetStepsHint: "8–12k",
    },
    maintain: {
      score: 5,
      useCase: "Excellent maintain band.",
      targetStepsHint: "7–10k",
    },
    slow_lean_bulk: {
      score: 5,
      useCase: "Best lean-bulk NEAT — burn some fluff without needing huge surplus.",
      targetStepsHint: "8–11k",
    },
    bulk: {
      score: 4,
      useCase: "Still fine; account for step kcal in surplus.",
      targetStepsHint: "7–10k",
    },
    aggressive_bulk: {
      score: 3,
      useCase: "May require extra food to stay in surplus.",
      targetStepsHint: "6–9k if appetite limited",
    },
  },
  active: {
    aggressive_cut: {
      score: 5,
      useCase: "High NEAT accelerates fat loss; watch leg recovery.",
      targetStepsHint: "10–14k",
    },
    cut: {
      score: 5,
      useCase: "Excellent cut NEAT.",
      targetStepsHint: "10–13k",
    },
    recomp: {
      score: 5,
      useCase: "Strong recomp signal with diet adherence.",
      targetStepsHint: "10–13k",
    },
    maintain: {
      score: 4,
      useCase: "Great health; may need slight calorie bump vs desk days.",
      targetStepsHint: "10–12k",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Keeps gains lean; ensure surplus still lands.",
      targetStepsHint: "9–12k",
    },
    bulk: {
      score: 3,
      useCase: "Burns surplus — eat up or drop steps slightly.",
      targetStepsHint: "8–11k",
    },
    aggressive_bulk: {
      score: 2,
      useCase: "Hard to stay aggressively surplus with this much NEAT.",
      targetStepsHint: "Lower toward 7–9k if needed",
    },
  },
  high: {
    aggressive_cut: {
      score: 5,
      useCase: "Very high NEAT for fast cuts — prioritize sleep/protein.",
      targetStepsHint: "12–15k",
    },
    cut: {
      score: 4,
      useCase: "Effective but recovery tax rises.",
      targetStepsHint: "12–14k",
    },
    recomp: {
      score: 4,
      useCase: "Works if lifting intensity stays high.",
      targetStepsHint: "11–14k",
    },
    maintain: {
      score: 3,
      useCase: "High for pure maintain — fuel accordingly.",
      targetStepsHint: "10–12k maybe enough",
    },
    slow_lean_bulk: {
      score: 3,
      useCase: "Lean but can erase small surplus — track weight weekly.",
      targetStepsHint: "10–12k max for lean bulk",
    },
    bulk: {
      score: 2,
      useCase: "Often fights bulk surplus.",
      targetStepsHint: "Drop toward 8–10k",
    },
    aggressive_bulk: {
      score: 1,
      useCase: "Conflicts with aggressive surplus goals.",
      targetStepsHint: "Reduce steps",
    },
  },
  very_high: {
    aggressive_cut: {
      score: 4,
      useCase: "Max NEAT cut tool — risk of overtraining / cortisol if diet is severe.",
      targetStepsHint: "Cap if sleep/HRV crash",
    },
    cut: {
      score: 3,
      useCase: "Use in short blocks; prefer Zone 2 quality over endless steps.",
      targetStepsHint: "12–15k often enough",
    },
    recomp: {
      score: 3,
      useCase: "Diminishing returns vs recovery.",
      targetStepsHint: "10–13k preferred",
    },
    maintain: {
      score: 2,
      useCase: "Unnecessarily high for maintain.",
      targetStepsHint: "Lower",
    },
    slow_lean_bulk: {
      score: 2,
      useCase: "Usually erases lean surplus.",
      targetStepsHint: "8–11k",
    },
    bulk: {
      score: 1,
      useCase: "Poor fit for bulking.",
      targetStepsHint: "Reduce",
    },
    aggressive_bulk: {
      score: 1,
      useCase: "Conflicts with max surplus.",
      targetStepsHint: "Reduce",
    },
  },
};

export type CardioModality = ActivityInput["zone2Modality"];
export type CardioIntensity = ActivityInput["zone2Intensity"];

export interface CardioModalityProfile {
  id: CardioModality;
  label: string;
  blurb: string;
  /** Approximate Zone 2 MET at steady (matches tdee ZONE2 / StairMaster mid). */
  steadyMet: number;
  impact: "low" | "moderate" | "high";
  byIntensity: Record<
    CardioIntensity,
    { label: string; useCase: string; metHint: string }
  >;
  goalFit: Record<Goal, { score: 1 | 2 | 3 | 4 | 5; useCase: string; weeklyMinHint: string }>;
}

export const CARDIO_PROTOCOLS: CardioModalityProfile[] = [
  {
    id: "walk",
    label: "Walking Zone 2",
    blurb: "Lowest impact aerobic — stacks well with lifting and PED recovery.",
    steadyMet: 4.3,
    impact: "low",
    byIntensity: {
      easy: {
        label: "Easy walk",
        useCase: "Recovery days, evening NEAT, cut adherence.",
        metHint: "~3.5 MET",
      },
      steady: {
        label: "Steady walk",
        useCase: "Classic Zone 2 talk-test pace.",
        metHint: "~4.3 MET",
      },
      brisk: {
        label: "Brisk walk",
        useCase: "Upper Z2 / low Z3 edge — more kcal, still joint-friendly.",
        metHint: "~5.0 MET",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 5,
        useCase: "Best cut cardio — high adherence, low recovery cost.",
        weeklyMinHint: "150–240 min",
      },
      cut: {
        score: 5,
        useCase: "Primary cardio choice for most cuts.",
        weeklyMinHint: "120–180 min",
      },
      recomp: {
        score: 5,
        useCase: "Supports recomp without interfering with lifts.",
        weeklyMinHint: "90–150 min",
      },
      maintain: {
        score: 5,
        useCase: "Health + NEAT insurance.",
        weeklyMinHint: "90–150 min",
      },
      slow_lean_bulk: {
        score: 5,
        useCase: "Keeps insulin sensitivity / conditioning during lean bulk.",
        weeklyMinHint: "90–150 min",
      },
      bulk: {
        score: 4,
        useCase: "Still useful; don’t overdo if appetite is limited.",
        weeklyMinHint: "60–120 min",
      },
      aggressive_bulk: {
        score: 3,
        useCase: "Light walk only — protect surplus.",
        weeklyMinHint: "45–90 min",
      },
    },
  },
  {
    id: "bike",
    label: "Bike / cycle",
    blurb: "Low impact, easy to hold true Zone 2; great with EQ/work-capacity stacks.",
    steadyMet: 5.8,
    impact: "low",
    byIntensity: {
      easy: {
        label: "Easy spin",
        useCase: "Active recovery / blood flow.",
        metHint: "~4.3 MET",
      },
      steady: {
        label: "Steady Z2",
        useCase: "Primary aerobic builder.",
        metHint: "~5.8 MET",
      },
      brisk: {
        label: "Brisk / tempo edge",
        useCase: "Upper aerobic — more kcal; watch legs before squat days.",
        metHint: "~6.8 MET",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 5,
        useCase: "High kcal, joint-friendly cut tool.",
        weeklyMinHint: "120–200 min",
      },
      cut: {
        score: 5,
        useCase: "Excellent cut + conditioning.",
        weeklyMinHint: "100–160 min",
      },
      recomp: {
        score: 5,
        useCase: "Pairs well with enhanced recomp.",
        weeklyMinHint: "90–150 min",
      },
      maintain: {
        score: 4,
        useCase: "Solid health cardio.",
        weeklyMinHint: "75–120 min",
      },
      slow_lean_bulk: {
        score: 5,
        useCase: "Ideal lean-bulk Z2 (esp. with EQ).",
        weeklyMinHint: "90–150 min",
      },
      bulk: {
        score: 3,
        useCase: "Keep moderate so surplus holds.",
        weeklyMinHint: "60–100 min",
      },
      aggressive_bulk: {
        score: 2,
        useCase: "Minimize duration.",
        weeklyMinHint: "40–80 min",
      },
    },
  },
  {
    id: "run",
    label: "Easy run / jog",
    blurb: "Higher impact — efficient kcal but recovery cost vs heavy lower days.",
    steadyMet: 7.0,
    impact: "high",
    byIntensity: {
      easy: {
        label: "Easy jog",
        useCase: "True easy aerobic if form/joints allow.",
        metHint: "~6.0 MET",
      },
      steady: {
        label: "Steady jog",
        useCase: "Typical Z2 run — monitor joints on AAS (esp. dry compounds).",
        metHint: "~7.0 MET",
      },
      brisk: {
        label: "Brisk / threshold edge",
        useCase: "Often above Z2 — use sparingly on cuts.",
        metHint: "~8.0 MET",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 3,
        useCase: "Effective kcal but injury/recovery risk — prefer walk/bike if joints complain.",
        weeklyMinHint: "60–120 min",
      },
      cut: {
        score: 3,
        useCase: "OK if experienced runner; else walk/bike.",
        weeklyMinHint: "60–100 min",
      },
      recomp: {
        score: 3,
        useCase: "Conditional — don’t steal from lifting.",
        weeklyMinHint: "45–90 min",
      },
      maintain: {
        score: 3,
        useCase: "Fine for runners maintaining.",
        weeklyMinHint: "60–100 min",
      },
      slow_lean_bulk: {
        score: 2,
        useCase: "Impact + surplus goals often clash; bike/walk better.",
        weeklyMinHint: "40–80 min",
      },
      bulk: {
        score: 2,
        useCase: "Usually skip for bulk.",
        weeklyMinHint: "optional 30–60",
      },
      aggressive_bulk: {
        score: 1,
        useCase: "Poor fit.",
        weeklyMinHint: "prefer walk",
      },
    },
  },
  {
    id: "row",
    label: "Rowing",
    blurb: "Full-body aerobic — higher systemic fatigue; excellent conditioning.",
    steadyMet: 6.0,
    impact: "moderate",
    byIntensity: {
      easy: {
        label: "Easy row",
        useCase: "Technique + blood flow.",
        metHint: "~4.8 MET",
      },
      steady: {
        label: "Steady Z2 row",
        useCase: "Strong aerobic stimulus.",
        metHint: "~6.0 MET",
      },
      brisk: {
        label: "Brisk row",
        useCase: "Upper aerobic / power-endurance — schedule away from heavy pulls.",
        metHint: "~7.0 MET",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 4,
        useCase: "High burn; manage back/pull fatigue.",
        weeklyMinHint: "90–150 min",
      },
      cut: {
        score: 4,
        useCase: "Great cut cardio if not competing with pull volume.",
        weeklyMinHint: "75–120 min",
      },
      recomp: {
        score: 4,
        useCase: "Works for recomp conditioning.",
        weeklyMinHint: "60–100 min",
      },
      maintain: {
        score: 4,
        useCase: "Solid maintain cardio.",
        weeklyMinHint: "60–100 min",
      },
      slow_lean_bulk: {
        score: 4,
        useCase: "Good lean-bulk Z2 alternative to bike.",
        weeklyMinHint: "60–100 min",
      },
      bulk: {
        score: 3,
        useCase: "Moderate volume only.",
        weeklyMinHint: "45–75 min",
      },
      aggressive_bulk: {
        score: 2,
        useCase: "Keep short.",
        weeklyMinHint: "30–60 min",
      },
    },
  },
  {
    id: "stairmaster",
    label: "StairMaster / Stepmill",
    blurb: "Console levels map to METs (~4–14.5). Stack-aware level recommendation in engine.",
    steadyMet: 8.2,
    impact: "moderate",
    byIntensity: {
      easy: {
        label: "Easy stairs",
        useCase: "Lower levels — true Z2 for many.",
        metHint: "MET −0.5 vs level table",
      },
      steady: {
        label: "Steady stairs",
        useCase: "Match recommended level to 60–70% HRmax.",
        metHint: "Level table MET",
      },
      brisk: {
        label: "Brisk stairs",
        useCase: "Upper Z2/Z3 — more kcal, quads tax.",
        metHint: "MET +0.6 vs level",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 5,
        useCase: "Highly effective cut modality — watch knee/quad recovery.",
        weeklyMinHint: "90–150 min",
      },
      cut: {
        score: 5,
        useCase: "Excellent cut Z2 when level is truly aerobic.",
        weeklyMinHint: "75–120 min",
      },
      recomp: {
        score: 4,
        useCase: "Good recomp tool; don’t spike level into red zone.",
        weeklyMinHint: "60–100 min",
      },
      maintain: {
        score: 4,
        useCase: "Fine maintain conditioning.",
        weeklyMinHint: "60–90 min",
      },
      slow_lean_bulk: {
        score: 4,
        useCase: "Pairs well with EQ lean bulk — keep conversational.",
        weeklyMinHint: "60–120 min",
      },
      bulk: {
        score: 3,
        useCase: "Moderate; account for kcal in surplus.",
        weeklyMinHint: "45–75 min",
      },
      aggressive_bulk: {
        score: 2,
        useCase: "Short easy sessions only.",
        weeklyMinHint: "30–60 min",
      },
    },
  },
  {
    id: "mixed",
    label: "Mixed Zone 2",
    blurb: "Walk + bike + machine blend — flexible adherence.",
    steadyMet: 5.5,
    impact: "moderate",
    byIntensity: {
      easy: {
        label: "Easy mix",
        useCase: "Variety for adherence.",
        metHint: "~4.5 MET",
      },
      steady: {
        label: "Steady mix",
        useCase: "Default mixed aerobic.",
        metHint: "~5.5 MET",
      },
      brisk: {
        label: "Brisk mix",
        useCase: "Higher average intensity across modes.",
        metHint: "~6.5 MET",
      },
    },
    goalFit: {
      aggressive_cut: {
        score: 4,
        useCase: "Flexible cut cardio.",
        weeklyMinHint: "120–180 min",
      },
      cut: {
        score: 5,
        useCase: "Great adherence option.",
        weeklyMinHint: "90–150 min",
      },
      recomp: {
        score: 5,
        useCase: "Supports recomp variety.",
        weeklyMinHint: "90–150 min",
      },
      maintain: {
        score: 5,
        useCase: "Sustainable health cardio.",
        weeklyMinHint: "75–120 min",
      },
      slow_lean_bulk: {
        score: 5,
        useCase: "Excellent lean-bulk conditioning mix.",
        weeklyMinHint: "90–150 min",
      },
      bulk: {
        score: 3,
        useCase: "Keep volume moderate.",
        weeklyMinHint: "60–100 min",
      },
      aggressive_bulk: {
        score: 2,
        useCase: "Light only.",
        weeklyMinHint: "40–70 min",
      },
    },
  },
];

export function resolveStepBand(dailySteps: number): StepBand {
  const s = Math.max(0, dailySteps);
  for (const b of STEP_BANDS) {
    if (s >= b.minSteps && s <= b.maxSteps) return b;
  }
  return STEP_BANDS[STEP_BANDS.length - 1]!;
}

export interface ActivityProtocolBriefing {
  stepBand: StepBand;
  stepPace: ActivityInput["stepPace"];
  stepPaceProfile: (typeof STEP_PACE_PROFILES)[ActivityInput["stepPace"]];
  stepGoalFit: GoalFit[Goal];
  cardio: CardioModalityProfile;
  cardioIntensity: CardioIntensity;
  cardioIntensityProfile: CardioModalityProfile["byIntensity"][CardioIntensity];
  cardioGoalFit: CardioModalityProfile["goalFit"][Goal];
  notes: string[];
  efficacySummary: string;
}

export function buildActivityProtocol(
  activity: ActivityInput,
  goal: Goal,
): ActivityProtocolBriefing {
  const stepBand = resolveStepBand(activity.dailySteps);
  const stepPaceProfile = STEP_PACE_PROFILES[activity.stepPace];
  const stepGoalFit = STEP_GOAL_FIT[stepBand.id][goal];
  const cardio =
    CARDIO_PROTOCOLS.find((c) => c.id === activity.zone2Modality) ??
    CARDIO_PROTOCOLS.find((c) => c.id === "mixed")!;
  const cardioIntensity = activity.zone2Intensity;
  const cardioIntensityProfile = cardio.byIntensity[cardioIntensity];
  const cardioGoalFit = cardio.goalFit[goal];

  const notes = [
    `Steps: ${activity.dailySteps.toLocaleString()}/day → ${stepBand.label} band · ${stepPaceProfile.label} pace (~${stepPaceProfile.kcalPerThousandAt70kg} kcal/1k @70kg).`,
    `Steps × ${goal.replace(/_/g, " ")} (score ${stepGoalFit.score}/5): ${stepGoalFit.useCase} Hint: ${stepGoalFit.targetStepsHint}.`,
    `Cardio: ${cardio.label} · ${cardioIntensityProfile.label} (${cardioIntensityProfile.metHint}). ${cardioIntensityProfile.useCase}`,
    `${cardio.label} × ${goal.replace(/_/g, " ")} (score ${cardioGoalFit.score}/5): ${cardioGoalFit.useCase} Weekly Z2 hint: ${cardioGoalFit.weeklyMinHint} (you entered ${activity.zone2MinPerWeek} min).`,
  ];

  if (activity.zone2Modality === "stairmaster") {
    notes.push(
      `StairMaster level ${activity.stairmasterLevel}: use engine recommendation to stay ~60–70% HRmax; higher levels drift out of Zone 2.`,
    );
  }

  const efficacySummary = `NEAT ${stepGoalFit.score}/5 · ${cardio.label} ${cardioGoalFit.score}/5 for ${goal.replace(/_/g, " ")}`;

  return {
    stepBand,
    stepPace: activity.stepPace,
    stepPaceProfile,
    stepGoalFit,
    cardio,
    cardioIntensity,
    cardioIntensityProfile,
    cardioGoalFit,
    notes,
    efficacySummary,
  };
}

/** Exhaustive catalog for tests / UI — every pace × step band × modality × intensity × goal. */
export function enumerateActivityCatalog(): {
  stepCombos: number;
  cardioCombos: number;
} {
  const goals: Goal[] = [
    "aggressive_cut",
    "cut",
    "recomp",
    "maintain",
    "slow_lean_bulk",
    "bulk",
    "aggressive_bulk",
  ];
  let stepCombos = 0;
  for (const band of STEP_BANDS) {
    for (const pace of Object.keys(STEP_PACE_PROFILES) as ActivityInput["stepPace"][]) {
      for (const g of goals) {
        void STEP_GOAL_FIT[band.id][g];
        void STEP_PACE_PROFILES[pace];
        stepCombos++;
      }
    }
  }
  let cardioCombos = 0;
  for (const c of CARDIO_PROTOCOLS) {
    for (const intensity of ["easy", "steady", "brisk"] as CardioIntensity[]) {
      for (const g of goals) {
        void c.byIntensity[intensity];
        void c.goalFit[g];
        cardioCombos++;
      }
    }
  }
  return { stepCombos, cardioCombos };
}
