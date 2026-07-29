/**
 * Refeed / cheat planner regression checks.
 * Run: npx tsx scripts/assert-refeed.ts
 */
import {
  buildRefeedPlan,
  computeBreakdown,
  specialDayIndices,
  emptyRefeedInput,
  defaultRefeedInput,
} from "../src/lib/tdee";
import { createCompoundFromTemplate } from "../src/lib/esters";
import type {
  ActivityInput,
  BodyInput,
  HormoneInput,
  TrainingInput,
} from "../src/lib/types";

let failed = 0;
function check(name: string, ok: boolean, detail: string) {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
  if (!ok) failed++;
}

check(
  "weekly = 4 special days / 28",
  specialDayIndices("weekly", 6).length === 4,
  `${specialDayIndices("weekly", 6).length}`,
);
check(
  "biweekly = 2 special days / 28",
  specialDayIndices("biweekly", 6).length === 2,
  `${specialDayIndices("biweekly", 6).length}`,
);
check(
  "monthly = 1 special day / 28",
  specialDayIndices("monthly", 6).length === 1,
  `${specialDayIndices("monthly", 6).length}`,
);
check(
  "twice weekly = 8 special days / 28",
  specialDayIndices("twice_weekly", 6).length === 8,
  `${specialDayIndices("twice_weekly", 6).length}`,
);

const diet = { proteinG: 200, carbsG: 200, fatG: 40 };
const cutPlan = buildRefeedPlan(
  2800,
  2200,
  "cut",
  { enabled: true, kind: "refeed", frequency: "weekly", weekday: 6 },
  75,
  diet,
);
check("cut refeed enabled", cutPlan.enabled && cutPlan.kind === "refeed", cutPlan.summary);
check(
  "refeed special ≥ TDEE-ish",
  cutPlan.specialDayCalories >= 2800,
  `special ${cutPlan.specialDayCalories}`,
);
check(
  "refeed carbs > diet carbs",
  cutPlan.specialMacros.carbsG > diet.carbsG,
  `C ${cutPlan.specialMacros.carbsG} vs ${diet.carbsG}`,
);
check(
  "weekly avg between diet and special",
  cutPlan.weeklyAverageCalories > cutPlan.dietDayCalories &&
    cutPlan.weeklyAverageCalories < cutPlan.specialDayCalories,
  `avg ${cutPlan.weeklyAverageCalories}`,
);
check("calendar has 28 days", cutPlan.calendar.length === 28, `${cutPlan.calendar.length}`);
check(
  "4 Saturday refeeds",
  cutPlan.calendar.filter((d) => d.type === "refeed").length === 4,
  `${cutPlan.calendar.filter((d) => d.type === "refeed").length}`,
);

const cheat = buildRefeedPlan(
  3000,
  3200,
  "slow_lean_bulk",
  { enabled: true, kind: "cheat", frequency: "monthly", weekday: 0 },
  75,
  diet,
);
check("cheat monthly 1 day", cheat.specialDaysPer28 === 1, `${cheat.specialDaysPer28}`);
check(
  "cheat calories > diet",
  cheat.specialDayCalories > cheat.dietDayCalories,
  `${cheat.specialDayCalories} > ${cheat.dietDayCalories}`,
);

const off = buildRefeedPlan(3000, 3000, "maintain", emptyRefeedInput(), 75, diet);
check("off plan", !off.enabled && off.calendar.length === 0, off.summary);

const body: BodyInput = {
  sex: "male",
  age: 28,
  heightCm: 173,
  weightKg: 75,
  bodyFatPct: 12,
};
const activity: ActivityInput = {
  dailySteps: 10000,
  stepPace: "normal",
  zone2MinPerWeek: 120,
  zone2Modality: "stairmaster",
  zone2Intensity: "steady",
  stairmasterLevel: 7,
};
const training: TrainingInput = {
  sessionsPerWeek: 5,
  avgDurationMin: 70,
  experienceYears: 3,
  splitId: "ppl_ul",
  customDays: [],
};
const hormones: HormoneInput = {
  enabled: true,
  weeksOn: 6,
  compounds: [
    createCompoundFromTemplate("test_c", { weeklyMg: 300, frontLoadWeeks: 0 }),
  ],
};
const bd = computeBreakdown(
  body,
  activity,
  training,
  hormones,
  "cut",
  defaultRefeedInput("cut"),
);
check(
  "breakdown exposes refeed summary on cut",
  Boolean(bd.refeedSummary && bd.refeedSpecialKcal && bd.refeedCalendar.length >= 1),
  bd.refeedSummary ?? "null",
);

check(
  "default cut refeed is weekly",
  defaultRefeedInput("cut").enabled &&
    defaultRefeedInput("cut").kind === "refeed" &&
    defaultRefeedInput("cut").frequency === "weekly",
  JSON.stringify(defaultRefeedInput("cut")),
);

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log("\nAll refeed assertions passed.");
