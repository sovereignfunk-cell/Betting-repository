export type Sex = "male" | "female";
export type UnitSystem = "metric" | "imperial";
export type Goal =
  | "aggressive_cut"
  | "cut"
  | "recomp"
  | "maintain"
  | "slow_lean_bulk"
  | "bulk"
  | "aggressive_bulk";

export type SplitPresetId =
  | "full_body"
  | "upper_lower"
  | "push_pull_legs"
  | "ppl_ul"
  | "bro_split"
  | "custom";

export type SessionFocus =
  | "push"
  | "pull"
  | "legs"
  | "upper"
  | "lower"
  | "full"
  | "arms"
  | "shoulders"
  | "chest"
  | "back"
  | "rest";

export interface TrainingDay {
  id: string;
  label: string;
  focus: SessionFocus;
  durationMin: number;
  intensity: "easy" | "moderate" | "hard";
}

export interface BodyInput {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  bodyFatPct: number | null;
}

export interface ActivityInput {
  dailySteps: number;
  /** Walking pace used for step → kcal conversion. */
  stepPace: "leisure" | "normal" | "brisk";
  zone2MinPerWeek: number;
  zone2Intensity: "easy" | "steady" | "brisk";
  zone2Modality: "walk" | "bike" | "run" | "row" | "stairmaster" | "mixed";
  /** Stepmill / StairMaster console level (1–20). Used when modality is stairmaster. */
  stairmasterLevel: number;
}

export interface TrainingInput {
  sessionsPerWeek: number;
  avgDurationMin: number;
  splitId: SplitPresetId;
  customDays: TrainingDay[];
  experienceYears: number;
}

export type CompoundId = string;

export interface PedCompound {
  id: string;
  compoundId: CompoundId;
  name: string;
  family: string;
  weeklyMg: number;
  halfLifeDays: number;
  activeFraction: number;
  aromatizable: boolean;
  aromatizationRelativeToTest: number;
  androgenWeight: number;
  frontLoadWeeks: number;
  frontLoadMg: number | null;
  injectionsPerWeek: number;
  scheduleId: string;
  intervalDays: number;
  /** Oil concentration (mg/ml) for syringe volume math. */
  concentrationMgMl: number;
  /** Max fill per stick — default 1 ml insulin / tuberculin syringe. */
  syringeMaxMl: number;
  /**
   * mg already injected on the first FL pin (catch-up).
   * e.g. pinned 311 yesterday → next pin gets remaining FL + logic.
   */
  alreadyPinnedMg: number;
  /** Calendar weekday for Day 1 (0=Sun … 6=Sat). */
  startWeekday: number;
}

export interface HormoneInput {
  enabled: boolean;
  compounds: PedCompound[];
  weeksOn: number;
}

export interface Breakdown {
  bmr: number;
  bmrMethod: string;
  neat: number;
  stepsKcal: number;
  zone2KcalDaily: number;
  zone2WeeklyKcal: number;
  zone2Met: number;
  liftingKcalDaily: number;
  epocDaily: number;
  tef: number;
  hormoneModifierPct: number;
  hormoneBmrBump: number;
  projectedFfmGainKg: number;
  tdee: number;
  goalCalories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  /** How protein/fat/carbs were chosen (g/kg, enhanced vs natural). */
  macroNote: string;
  /** Compound-specific macro / cardio notes. */
  stackNotes: string[];
  /** Detected cycle archetype title (e.g. Test + EQ + Nandrolone lean bulk). */
  cycleTitle: string | null;
  cycleSummary: string | null;
  /** Dose-band training tips for the selected stack + goal. */
  trainingNotes: string[];
  /** Compound × goal efficacy (1–5) use-case lines. */
  efficacyNotes: string[];
  meanGoalScore: number | null;
  /** Steps + cardio modality × goal protocol notes. */
  activityNotes: string[];
  activityEfficacySummary: string | null;
  deficitOrSurplus: number;
  recommendedStairmasterLevel: number | null;
  zone2TargetHrLow: number | null;
  zone2TargetHrHigh: number | null;
  /** Refeed / cheat planner summary (null if off). */
  refeedSummary: string | null;
  refeedDietKcal: number | null;
  refeedSpecialKcal: number | null;
  refeedAvgKcal: number | null;
  refeedSpecialProteinG: number | null;
  refeedSpecialCarbsG: number | null;
  refeedSpecialFatG: number | null;
  refeedNotes: string[];
  refeedCalendar: {
    week: number;
    weekdayLabel: string;
    type: "diet" | "refeed" | "cheat";
    calories: number;
  }[];
}

export interface FrontLoadPlan {
  compoundName: string;
  weeklyMg: number;
  halfLifeDays: number;
  injectionsPerWeek: number;
  simpleFrontLoadMg: number;
  pkFrontLoadMg: number;
  recommendedFrontLoadMg: number;
  weekSchedule: { day: number; doseMg: number; note: string }[];
  steadyStateWeeks: number;
  relativeLevelByWeek: number[];
  estrogenNotes: string[];
  warnings: string[];
  formulaNotes: string[];
}
