/**
 * Exhaustive coverage: every library PED × dose band × goal,
 * every step band × pace × goal, every cardio modality × intensity × goal.
 * Run: npx tsx scripts/assert-coverage.ts
 */
import {
  allGoals,
  buildActivityProtocol,
  buildCycleProtocol,
  CARDIO_PROTOCOLS,
  COMPOUND_PROTOCOLS,
  coverageReport,
  enumerateActivityCatalog,
  evaluateGoalEfficacy,
  findProtocolProfile,
  resolveDoseBand,
  STEP_BANDS,
  STEP_PACE_PROFILES,
  computeBreakdown,
} from "../src/lib/tdee";
import { COMPOUND_LIBRARY } from "../src/lib/compounds";
import { createCompoundFromTemplate } from "../src/lib/esters";
import type { ActivityInput, BodyInput, HormoneInput, TrainingInput } from "../src/lib/types";

let failed = 0;
function check(name: string, ok: boolean, detail: string) {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
  if (!ok) failed++;
}

const cov = coverageReport();
check(
  "all library compounds have protocol profiles",
  cov.missing.length === 0,
  cov.missing.length ? `missing: ${cov.missing.join(",")}` : `covered ${cov.covered.length}`,
);

const goals = allGoals();
let pedCombos = 0;
for (const tmpl of COMPOUND_LIBRARY) {
  if (tmpl.id === "custom") continue;
  const profile = findProtocolProfile(tmpl.id, tmpl.family);
  if (!profile) continue;
  for (const band of profile.bands) {
    const mid = Math.round((band.minMg + Math.min(band.maxMg, band.minMg + 50)) / 2);
    for (const goal of goals) {
      const e = evaluateGoalEfficacy(tmpl.id, tmpl.family, band.id, goal);
      if (!(e.score >= 1 && e.score <= 5 && e.useCase.length > 10)) {
        check(`efficacy ${tmpl.id} ${band.id} ${goal}`, false, JSON.stringify(e));
      }
      pedCombos++;
    }
  }
}
check(
  "PED × band × goal efficacy matrix populated",
  pedCombos >= 500,
  `${pedCombos} combos`,
);

const act = enumerateActivityCatalog();
check(
  "step band × pace × goal combos",
  act.stepCombos === STEP_BANDS.length * 3 * goals.length,
  `${act.stepCombos}`,
);
check(
  "cardio modality × intensity × goal combos",
  act.cardioCombos === CARDIO_PROTOCOLS.length * 3 * goals.length,
  `${act.cardioCombos}`,
);

// Spot-check activity briefing
const activity: ActivityInput = {
  dailySteps: 11000,
  stepPace: "brisk",
  zone2MinPerWeek: 150,
  zone2Modality: "stairmaster",
  zone2Intensity: "steady",
  stairmasterLevel: 8,
};
const brief = buildActivityProtocol(activity, "slow_lean_bulk");
check(
  "activity briefing scores",
  brief.stepGoalFit.score >= 1 && brief.cardioGoalFit.score >= 1,
  brief.efficacySummary,
);
check("activity notes length", brief.notes.length >= 4, `n=${brief.notes.length}`);

// Full stack still works
const leanStack: HormoneInput = {
  enabled: true,
  weeksOn: 10,
  compounds: [
    createCompoundFromTemplate("test_c", { weeklyMg: 400, frontLoadWeeks: 0 }),
    createCompoundFromTemplate("eq", { weeklyMg: 400, frontLoadWeeks: 0 }),
    createCompoundFromTemplate("npp", { weeklyMg: 300, frontLoadWeeks: 0 }),
  ],
};
const proto = buildCycleProtocol(leanStack, "slow_lean_bulk");
check(
  "lean stack efficacy notes",
  proto.efficacyNotes.length === 3 && proto.meanGoalScore >= 4,
  `score=${proto.meanGoalScore} n=${proto.efficacyNotes.length}`,
);

const body: BodyInput = {
  sex: "male",
  age: 28,
  heightCm: 178,
  weightKg: 90,
  bodyFatPct: 12,
};
const training: TrainingInput = {
  sessionsPerWeek: 6,
  avgDurationMin: 70,
  experienceYears: 5,
  splitId: "push_pull_legs",
  customDays: [],
};
const bd = computeBreakdown(body, activity, training, leanStack, "slow_lean_bulk");
check(
  "breakdown exposes activity + efficacy",
  (bd.activityNotes?.length ?? 0) >= 3 && (bd.efficacyNotes?.length ?? 0) >= 2,
  `act=${bd.activityNotes?.length} eff=${bd.efficacyNotes?.length}`,
);

// Every pace profile exists
for (const pace of ["leisure", "normal", "brisk"] as const) {
  check(`pace profile ${pace}`, Boolean(STEP_PACE_PROFILES[pace]), pace);
}

// Protocol profiles count
check(
  "compound protocol families registered",
  COMPOUND_PROTOCOLS.length >= 8,
  `n=${COMPOUND_PROTOCOLS.length}`,
);

// Resolve mid-band for every profile
for (const p of COMPOUND_PROTOCOLS) {
  const b = resolveDoseBand(p, p.bands[2]!.minMg + 1);
  check(`resolve ${p.displayName}`, Boolean(b.id), b.label);
}

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log(`\nAll coverage assertions passed (${pedCombos} PED combos).`);
