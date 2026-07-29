/**
 * Refeed / cheat-day planner.
 * Cuts → structured high-carb refeeds; any goal can schedule cheat days
 * (weekly / biweekly / monthly / twice weekly).
 * Educational — not medical advice.
 */

import type { Goal } from "./types";

export type RefeedKind = "off" | "refeed" | "cheat";

export type RefeedFrequency =
  | "twice_weekly"
  | "weekly"
  | "biweekly"
  | "monthly";

export interface RefeedInput {
  enabled: boolean;
  kind: "refeed" | "cheat";
  frequency: RefeedFrequency;
  /** Preferred weekday 0=Sun … 6=Sat for the special day (first of week if twice). */
  weekday: number;
}

export const REFEED_FREQUENCY_OPTIONS: {
  id: RefeedFrequency;
  label: string;
  blurb: string;
  daysPer28: number;
}[] = [
  {
    id: "twice_weekly",
    label: "Twice a week",
    blurb: "2 special days / week — aggressive adherence tool; watch average intake",
    daysPer28: 8,
  },
  {
    id: "weekly",
    label: "Once a week",
    blurb: "Classic weekly refeed / cheat — most common on cuts",
    daysPer28: 4,
  },
  {
    id: "biweekly",
    label: "Once every 2 weeks",
    blurb: "Biweekly — good for moderate cuts or lean bulk treats",
    daysPer28: 2,
  },
  {
    id: "monthly",
    label: "Once a month",
    blurb: "Monthly — social meals / diet breaks lite",
    daysPer28: 1,
  },
];

export const WEEKDAY_OPTIONS = [
  { id: 0, label: "Sunday" },
  { id: 1, label: "Monday" },
  { id: 2, label: "Tuesday" },
  { id: 3, label: "Wednesday" },
  { id: 4, label: "Thursday" },
  { id: 5, label: "Friday" },
  { id: 6, label: "Saturday" },
] as const;

export function defaultRefeedInput(goal: Goal): RefeedInput {
  const isCut = goal === "cut" || goal === "aggressive_cut";
  return {
    enabled: isCut,
    kind: isCut ? "refeed" : "cheat",
    frequency: isCut ? "weekly" : "biweekly",
    weekday: 6, // Saturday default
  };
}

export function emptyRefeedInput(): RefeedInput {
  return {
    enabled: false,
    kind: "refeed",
    frequency: "weekly",
    weekday: 6,
  };
}

export interface PlannedDay {
  dayIndex: number; // 0–27 in a 4-week window
  week: number; // 1–4
  weekday: number;
  weekdayLabel: string;
  type: "diet" | "refeed" | "cheat";
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface RefeedPlanResult {
  enabled: boolean;
  kind: RefeedKind;
  frequency: RefeedFrequency | null;
  dietDayCalories: number;
  specialDayCalories: number;
  weeklyAverageCalories: number;
  dietMacros: { proteinG: number; carbsG: number; fatG: number };
  specialMacros: { proteinG: number; carbsG: number; fatG: number };
  calendar: PlannedDay[];
  specialDaysPer28: number;
  notes: string[];
  summary: string;
}

function specialDayCaloriesFor(
  kind: "refeed" | "cheat",
  tdee: number,
  dietCalories: number,
  goal: Goal,
): number {
  if (kind === "refeed") {
    // High-carb refeed: sit at TDEE (or slight surplus if diet is deep)
    const floor = Math.round(tdee);
    const fromDiet = Math.round(dietCalories + Math.max(300, tdee * 0.15));
    return Math.max(floor, Math.min(Math.round(tdee * 1.05), fromDiet));
  }
  // Cheat: more flexible — TDEE + buffer, higher on bulk goals
  const bump =
    goal === "aggressive_bulk" || goal === "bulk"
      ? Math.round(tdee * 0.25)
      : goal === "slow_lean_bulk"
        ? Math.round(tdee * 0.18)
        : Math.round(tdee * 0.2);
  return Math.round(Math.max(tdee + 250, dietCalories + bump));
}

function specialMacros(
  kind: "refeed" | "cheat",
  calories: number,
  weightKg: number,
  dietProteinG: number,
): { proteinG: number; carbsG: number; fatG: number } {
  // Keep protein steady; dump extras into carbs (refeed) or carbs+fat (cheat)
  const proteinG = Math.max(dietProteinG, Math.round(weightKg * 1.8));
  const fatG =
    kind === "refeed"
      ? Math.round(Math.min(50, Math.max(30, weightKg * 0.45)))
      : Math.round(Math.min(90, Math.max(50, weightKg * 0.8)));
  const carbsG = Math.max(
    0,
    Math.round((calories - proteinG * 4 - fatG * 9) / 4),
  );
  return { proteinG, carbsG, fatG };
}

/** Which day indices (0–27) are special in a 4-week planner. */
export function specialDayIndices(
  frequency: RefeedFrequency,
  weekday: number,
): number[] {
  const wd = ((weekday % 7) + 7) % 7;
  const out: number[] = [];
  for (let week = 0; week < 4; week++) {
    const base = week * 7 + wd;
    switch (frequency) {
      case "weekly":
        out.push(base);
        break;
      case "twice_weekly": {
        out.push(base);
        // Second day ~3 days earlier (or +3 if would be negative week)
        const second = week * 7 + ((wd + 3) % 7);
        out.push(second);
        break;
      }
      case "biweekly":
        if (week % 2 === 0) out.push(base);
        break;
      case "monthly":
        if (week === 0) out.push(base);
        break;
      default: {
        const _e: never = frequency;
        void _e;
      }
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export function buildRefeedPlan(
  tdee: number,
  dietCalories: number,
  goal: Goal,
  refeed: RefeedInput,
  weightKg: number,
  dietMacros: { proteinG: number; carbsG: number; fatG: number },
): RefeedPlanResult {
  if (!refeed.enabled) {
    return {
      enabled: false,
      kind: "off",
      frequency: null,
      dietDayCalories: dietCalories,
      specialDayCalories: dietCalories,
      weeklyAverageCalories: dietCalories,
      dietMacros,
      specialMacros: dietMacros,
      calendar: [],
      specialDaysPer28: 0,
      notes: ["Refeed / cheat planner off — every day uses your diet target."],
      summary: "No refeed/cheat days scheduled",
    };
  }

  const kind = refeed.kind === "cheat" ? "cheat" : "refeed";
  const freq = refeed.frequency;
  const specialCals = specialDayCaloriesFor(kind, tdee, dietCalories, goal);
  const specialMac = specialMacros(
    kind,
    specialCals,
    weightKg,
    dietMacros.proteinG,
  );
  const indices = specialDayIndices(freq, refeed.weekday);
  const freqMeta = REFEED_FREQUENCY_OPTIONS.find((f) => f.id === freq)!;
  const specialCount = indices.length;
  const dietCount = 28 - specialCount;
  const avg28 =
    (dietCalories * dietCount + specialCals * specialCount) / 28;
  const weeklyAverageCalories = Math.round(avg28);

  const calendar: PlannedDay[] = [];
  for (let i = 0; i < 28; i++) {
    const isSpecial = indices.includes(i);
    const weekday = i % 7;
    const type = isSpecial ? kind : "diet";
    const cals = isSpecial ? specialCals : dietCalories;
    const mac = isSpecial ? specialMac : dietMacros;
    calendar.push({
      dayIndex: i,
      week: Math.floor(i / 7) + 1,
      weekday,
      weekdayLabel: WEEKDAY_OPTIONS[weekday]!.label,
      type,
      calories: cals,
      proteinG: mac.proteinG,
      carbsG: mac.carbsG,
      fatG: mac.fatG,
    });
  }

  const notes: string[] = [];
  if (kind === "refeed") {
    notes.push(
      "Refeed day: calories near TDEE, carbs high, fat controlled, protein held — classic cut adherence / leptin signal tool.",
    );
  } else {
    notes.push(
      "Cheat day: higher calories with more flexible fat + carbs — still hit protein; don’t stack multiple cheat days back-to-back unless planned.",
    );
  }
  notes.push(
    `Frequency: ${freqMeta.label} (${specialCount} special day(s) in a 4-week window). Preferred: ${WEEKDAY_OPTIONS[refeed.weekday % 7]!.label}.`,
  );
  notes.push(
    `Diet days ${dietCalories} kcal · Special days ${specialCals} kcal · 4-week average ~${weeklyAverageCalories} kcal/day.`,
  );
  if (goal === "cut" || goal === "aggressive_cut") {
    notes.push(
      "On cuts, prefer refeeds over unstructured cheats if fat-loss rate stalls or training performance drops.",
    );
  }

  const summary = `${kind === "refeed" ? "Refeed" : "Cheat"} ${freqMeta.label.toLowerCase()} · diet ${dietCalories} / special ${specialCals} · avg ~${weeklyAverageCalories} kcal`;

  return {
    enabled: true,
    kind,
    frequency: freq,
    dietDayCalories: dietCalories,
    specialDayCalories: specialCals,
    weeklyAverageCalories,
    dietMacros,
    specialMacros: specialMac,
    calendar,
    specialDaysPer28: specialCount,
    notes,
    summary,
  };
}

/** Suggested planner defaults when goal changes. */
export function suggestRefeedForGoal(goal: Goal): Partial<RefeedInput> {
  switch (goal) {
    case "aggressive_cut":
      return { enabled: true, kind: "refeed", frequency: "weekly", weekday: 6 };
    case "cut":
      return { enabled: true, kind: "refeed", frequency: "weekly", weekday: 6 };
    case "recomp":
      return { enabled: true, kind: "refeed", frequency: "biweekly", weekday: 6 };
    case "maintain":
      return { enabled: false, kind: "cheat", frequency: "monthly", weekday: 6 };
    case "slow_lean_bulk":
      return { enabled: false, kind: "cheat", frequency: "biweekly", weekday: 6 };
    case "bulk":
    case "aggressive_bulk":
      return { enabled: false, kind: "cheat", frequency: "weekly", weekday: 6 };
    default: {
      const _e: never = goal;
      void _e;
      return {};
    }
  }
}
