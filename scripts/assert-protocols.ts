/**
 * Dose-band / cycle-protocol regression checks.
 * Run: npx tsx scripts/assert-protocols.ts
 */
import {
  analyzeCompoundDose,
  buildCycleProtocol,
  computeBreakdown,
  goalCalories,
  macroTargets,
  resolveDoseBand,
  findProtocolProfile,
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

const body: BodyInput = {
  sex: "male",
  age: 28,
  heightCm: 178,
  weightKg: 90,
  bodyFatPct: 12,
};

const activity: ActivityInput = {
  dailySteps: 10000,
  stepPace: "normal",
  zone2MinPerWeek: 150,
  zone2Modality: "stairmaster",
  zone2Intensity: "steady",
  stairmasterLevel: 8,
};

const training: TrainingInput = {
  sessionsPerWeek: 6,
  avgDurationMin: 70,
  experienceYears: 5,
  splitId: "push_pull_legs",
  customDays: [],
};

// --- Per-family dose bands ---
const testProf = findProtocolProfile("test_c", "testosterone");
check("test_c profile exists", Boolean(testProf), testProf?.displayName ?? "missing");
if (testProf) {
  check(
    "test 400 → moderate",
    resolveDoseBand(testProf, 400).id === "moderate",
    resolveDoseBand(testProf, 400).label,
  );
  check(
    "test 150 → cruise",
    resolveDoseBand(testProf, 150).id === "cruise",
    resolveDoseBand(testProf, 150).label,
  );
  check(
    "test 600 → high",
    resolveDoseBand(testProf, 600).id === "high",
    resolveDoseBand(testProf, 600).label,
  );
}

const eqProf = findProtocolProfile("eq", "boldenone");
check("eq profile exists", Boolean(eqProf), eqProf?.displayName ?? "missing");
if (eqProf) {
  check(
    "eq 400 → moderate lean bulk",
    resolveDoseBand(eqProf, 400).id === "moderate",
    resolveDoseBand(eqProf, 400).label,
  );
}

const nppProf = findProtocolProfile("npp", "19nor");
check("npp profile exists", Boolean(nppProf), nppProf?.displayName ?? "missing");
if (nppProf) {
  check(
    "npp 300 → moderate lean bulk",
    resolveDoseBand(nppProf, 300).id === "moderate",
    resolveDoseBand(nppProf, 300).label,
  );
}

// --- Classic Test C + EQ + NPP slow lean bulk ---
const leanStack: HormoneInput = {
  enabled: true,
  weeksOn: 10,
  compounds: [
    createCompoundFromTemplate("test_c", {
      weeklyMg: 400,
      frontLoadWeeks: 0,
      frontLoadMg: null,
    }),
    createCompoundFromTemplate("eq", {
      weeklyMg: 400,
      frontLoadWeeks: 0,
      frontLoadMg: null,
    }),
    createCompoundFromTemplate("npp", {
      weeklyMg: 300,
      frontLoadWeeks: 0,
      frontLoadMg: null,
    }),
  ],
};

const protocol = buildCycleProtocol(leanStack, "slow_lean_bulk");
check(
  "archetype test_eq_nandro_lean",
  protocol.archetype === "test_eq_nandro_lean",
  protocol.archetype,
);
check(
  "3 dose insights",
  protocol.insights.length === 3,
  `n=${protocol.insights.length}`,
);
check(
  "protocol elevates protein bump",
  protocol.proteinPerKgBump >= 0.14,
  `bump=${protocol.proteinPerKgBump}`,
);
check(
  "protocol carb-biased",
  protocol.carbBias >= 0.75,
  `carbBias=${protocol.carbBias}`,
);
check(
  "EQ lifts zone2 factor",
  protocol.zone2Factor >= 1.04,
  `z2=${protocol.zone2Factor}`,
);
check(
  "nutrient notes mention compounds",
  protocol.nutrientNotes.some((n) => n.includes("Test")) &&
    protocol.nutrientNotes.some((n) => /EQ|Boldenone|Equipoise/i.test(n) || n.includes("eq")) &&
    protocol.nutrientNotes.some((n) => /NPP|Nandrolone/i.test(n)),
  protocol.nutrientNotes.slice(0, 4).join(" | "),
);
check(
  "training notes for lean bulk",
  protocol.trainingNotes.some((n) => /PPL|Upper\/Lower|lean bulk/i.test(n)),
  protocol.trainingNotes[0] ?? "",
);

const insightEq = analyzeCompoundDose(leanStack.compounds[1]!);
check(
  "EQ insight band moderate",
  insightEq?.band.id === "moderate",
  insightEq?.band.label ?? "null",
);

const macros = macroTargets(2900, 90, "slow_lean_bulk", "male", {
  hormones: leanStack,
  bodyFatPct: 12,
  ffmKg: 79.2,
});
const fatCal = macros.fatG * 9;
const pcCal = macros.proteinG * 4 + macros.carbsG * 4;
check(
  "Test+EQ+NPP lean bulk fat ≤18% cals",
  fatCal / 2900 <= 0.18,
  `fat ${macros.fatG}g (${Math.round((fatCal / 2900) * 100)}%)`,
);
check(
  "P+C majority",
  pcCal > fatCal,
  `PC ${pcCal} vs F ${fatCal}`,
);
check(
  "macro note names cycle",
  /Test \+ EQ \+ Nandrolone|Enhanced/i.test(macros.note),
  macros.note.slice(0, 120),
);

const surplus = goalCalories(3200, "slow_lean_bulk", leanStack) - 3200;
check(
  "lean stack surplus still 150–250",
  surplus >= 150 && surplus <= 250,
  `+${surplus}`,
);

const bd = computeBreakdown(
  body,
  activity,
  training,
  leanStack,
  "slow_lean_bulk",
);
check(
  "breakdown cycleTitle set",
  Boolean(bd.cycleTitle?.includes("EQ")),
  bd.cycleTitle ?? "null",
);
check(
  "breakdown trainingNotes nonempty",
  (bd.trainingNotes?.length ?? 0) > 0,
  `n=${bd.trainingNotes?.length ?? 0}`,
);
check(
  "stackNotes include dose bands",
  bd.stackNotes.some((n) => /mg\/wk|moderate|lean/i.test(n)),
  bd.stackNotes.slice(0, 2).join(" | "),
);

// Test-only archetype
const testOnly: HormoneInput = {
  enabled: true,
  weeksOn: 8,
  compounds: [
    createCompoundFromTemplate("test_e", {
      weeklyMg: 500,
      frontLoadWeeks: 0,
    }),
  ],
};
check(
  "test-only archetype",
  buildCycleProtocol(testOnly, "bulk").archetype === "test_only",
  buildCycleProtocol(testOnly, "bulk").archetype,
);

// Tren archetype
const tren: HormoneInput = {
  enabled: true,
  weeksOn: 6,
  compounds: [
    createCompoundFromTemplate("test_c", { weeklyMg: 300, frontLoadWeeks: 0 }),
    createCompoundFromTemplate("tren_a", { weeklyMg: 280, frontLoadWeeks: 0 }),
  ],
};
const trenProto = buildCycleProtocol(tren, "slow_lean_bulk");
check(
  "tren archetype",
  trenProto.archetype === "test_tren",
  trenProto.archetype,
);
check(
  "tren zone2 factor ≥ lean stack",
  trenProto.zone2Factor >= protocol.zone2Factor - 0.01,
  `tren ${trenProto.zone2Factor} vs lean ${protocol.zone2Factor}`,
);
const trenOnlyFat = analyzeCompoundDose(
  createCompoundFromTemplate("tren_a", { weeklyMg: 280, frontLoadWeeks: 0 }),
);
const testOnlyFat = analyzeCompoundDose(
  createCompoundFromTemplate("test_c", { weeklyMg: 300, frontLoadWeeks: 0 }),
);
check(
  "tren band fat delta < test band fat delta",
  (trenOnlyFat?.fatPerKgDelta ?? 0) < (testOnlyFat?.fatPerKgDelta ?? 0),
  `tren ${trenOnlyFat?.fatPerKgDelta} vs test ${testOnlyFat?.fatPerKgDelta}`,
);
check(
  "tren band carb bias > test band",
  (trenOnlyFat?.carbBias ?? 0) > (testOnlyFat?.carbBias ?? 0),
  `tren ${trenOnlyFat?.carbBias} vs test ${testOnlyFat?.carbBias}`,
);

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log("\nAll protocol assertions passed.");
