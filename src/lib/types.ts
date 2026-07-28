export type Sex = "male" | "female";

export type UnitSystem = "metric" | "imperial";

export type Goal = "cut" | "maintain" | "bulk";

export type SplitPresetId =
  | "full_body"
  | "upper_lower"
  | "push_pull_legs"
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
  zone2MinPerWeek: number;
  zone2Intensity: "easy" | "steady" | "brisk";
}

export interface TrainingInput {
  sessionsPerWeek: number;
  avgDurationMin: number;
  splitId: SplitPresetId;
  customDays: TrainingDay[];
  experienceYears: number;
}

export type CompoundId =
  | "test_e"
  | "test_c"
  | "test_p"
  | "eq"
  | "npp"
  | "deca"
  | "primo"
  | "mast_e"
  | "custom";

export interface PedCompound {
  id: string;
  compoundId: CompoundId;
  name: string;
  weeklyMg: number;
  halfLifeDays: number;
  aromatizable: boolean;
  frontLoadWeeks: number;
  frontLoadMg: number | null;
}

export interface HormoneInput {
  enabled: boolean;
  compounds: PedCompound[];
  weeksOn: number;
}

export interface CalculatorState {
  units: UnitSystem;
  body: BodyInput;
  activity: ActivityInput;
  training: TrainingInput;
  hormones: HormoneInput;
  goal: Goal;
}

export interface Breakdown {
  bmr: number;
  neat: number;
  stepsKcal: number;
  zone2KcalDaily: number;
  liftingKcalDaily: number;
  epocDaily: number;
  tef: number;
  hormoneModifierPct: number;
  hormoneBmrBump: number;
  tdee: number;
  goalCalories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
}

export interface FrontLoadPlan {
  compoundName: string;
  weeklyMg: number;
  halfLifeDays: number;
  recommendedFrontLoadMg: number;
  week1Schedule: { day: number; doseMg: number; note: string }[];
  steadyStateWeeks: number;
  estrogenNotes: string[];
  warnings: string[];
}
