/**
 * Macro / goal calorie regression checks — especially enhanced lean bulk.
 * Run: npx tsx scripts/assert-macros.ts
 */
import {
  computeBreakdown,
  goalCalories,
  isEnhanced,
  macroTargets,
  weeklyAndrogenLoad,
  stairmasterMet,
  zone2Breakdown,
  recommendStairmasterLevel,
  SPLIT_PRESETS,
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
  zone2MinPerWeek: 120,
  zone2Modality: "stairmaster",
  zone2Intensity: "steady",
  stairmasterLevel: 7,
};

const training: TrainingInput = {
  sessionsPerWeek: 5,
  avgDurationMin: 70,
  experienceYears: 4,
  splitId: "push_pull_legs",
  customDays: [],
};

const natural: HormoneInput = { enabled: false, weeksOn: 0, compounds: [] };

const enhancedStack: HormoneInput = {
  enabled: true,
  weeksOn: 8,
  compounds: [
    createCompoundFromTemplate("test_e", {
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

check(
  "enhanced detection",
  isEnhanced(enhancedStack) && !isEnhanced(natural),
  `load=${weeklyAndrogenLoad(enhancedStack)}`,
);

// Slow lean bulk surplus bands
const tdeeHi = 3400;
const natLean = goalCalories(tdeeHi, "slow_lean_bulk", natural);
const enhLean = goalCalories(tdeeHi, "slow_lean_bulk", enhancedStack);
const natSurplus = natLean - tdeeHi;
const enhSurplus = enhLean - tdeeHi;
check(
  "natural lean bulk surplus band",
  natSurplus >= 175 && natSurplus <= 300,
  `+${natSurplus} (expect 175–300)`,
);
check(
  "enhanced lean bulk tighter surplus",
  enhSurplus >= 150 && enhSurplus <= 250 && enhSurplus <= natSurplus,
  `enhanced +${enhSurplus} vs natural +${natSurplus}`,
);

const tdeeLo = 2200;
const leanLo = goalCalories(tdeeLo, "slow_lean_bulk", enhancedStack) - tdeeLo;
check(
  "low TDEE still gets min lean surplus",
  leanLo >= 150,
  `+${leanLo} (expect ≥150)`,
);

// Macros: enhanced lean bulk — ~40g fat, ~55% carbs, rest protein
const enhMacros = macroTargets(2800, 75, "slow_lean_bulk", "male", {
  hormones: enhancedStack,
  bodyFatPct: 12,
  ffmKg: 75 * 0.88,
});
const natMacros = macroTargets(2800, 75, "slow_lean_bulk", "male", {
  hormones: natural,
  bodyFatPct: 12,
  ffmKg: 75 * 0.88,
});
const enhKcal =
  enhMacros.proteinG * 4 + enhMacros.fatG * 9 + enhMacros.carbsG * 4;
check(
  "enhanced lean bulk fat ≈ 40g at 75kg",
  enhMacros.fatG >= 38 && enhMacros.fatG <= 42,
  `fat ${enhMacros.fatG}g`,
);
check(
  "macros ≈ calorie target (±60 kcal)",
  Math.abs(enhKcal - 2800) <= 60,
  `macros ${enhKcal} vs 2800`,
);
const enhCarbCal = enhMacros.carbsG * 4;
const enhFatCal = enhMacros.fatG * 9;
const enhProtCal = enhMacros.proteinG * 4;
const carbPct = enhCarbCal / 2800;
check(
  "enhanced lean bulk carbs ≈ 55%",
  carbPct >= 0.52 && carbPct <= 0.58,
  `C ${Math.round(carbPct * 100)}% (${enhMacros.carbsG}g)`,
);
check(
  "protein is the remainder (not crushed by fat floor)",
  enhMacros.proteinG >= 150 && enhProtCal > enhFatCal,
  `P ${enhMacros.proteinG}g (${Math.round((enhProtCal / 2800) * 100)}%)`,
);
check(
  "natural lean bulk still differs from enhanced partition",
  natMacros.fatG !== enhMacros.fatG || natMacros.carbsG !== enhMacros.carbsG,
  `nat F${natMacros.fatG}/C${natMacros.carbsG} vs enh F${enhMacros.fatG}/C${enhMacros.carbsG}`,
);

// User body 5'8 165 lb → fat 40g
const userLean = macroTargets(3000, 74.84, "slow_lean_bulk", "male", {
  hormones: enhancedStack,
  ffmKg: 74.84 * 0.88,
});
check(
  "165 lb enhanced lean bulk fat = 40g",
  userLean.fatG === 40,
  `fat ${userLean.fatG}g`,
);
check(
  "165 lb carbs ~55%",
  Math.abs((userLean.carbsG * 4) / 3000 - 0.55) <= 0.03,
  `C ${userLean.carbsG}g = ${Math.round(((userLean.carbsG * 4) / 3000) * 100)}%`,
);

// Tren stack still enhanced lean partition when goal is slow lean bulk
const trenStack: HormoneInput = {
  enabled: true,
  weeksOn: 6,
  compounds: [
    createCompoundFromTemplate("test_e", { weeklyMg: 300, frontLoadWeeks: 0 }),
    createCompoundFromTemplate("tren_e", { weeklyMg: 200, frontLoadWeeks: 0 }),
  ],
};
const trenMacros = macroTargets(3000, 75, "slow_lean_bulk", "male", {
  hormones: trenStack,
  ffmKg: 66,
});
check(
  "tren lean bulk also ~40g fat / 55% carbs",
  trenMacros.fatG >= 38 &&
    trenMacros.fatG <= 42 &&
    Math.abs((trenMacros.carbsG * 4) / 3000 - 0.55) <= 0.03,
  `F ${trenMacros.fatG} C ${trenMacros.carbsG}`,
);
check(
  "tren note present",
  trenMacros.note.toLowerCase().includes("lean bulk") ||
    computeBreakdown(body, activity, training, trenStack, "slow_lean_bulk").stackNotes.some((n) =>
      n.toLowerCase().includes("tren"),
    ),
  trenMacros.note,
);

// Zone 2 accuracy: StairMaster L7 ~8.2 MET; 120 min/wk @ 90 kg
const metL7 = stairmasterMet(7, "steady");
check("stair L7 MET ~8.2", Math.abs(metL7 - 8.2) < 0.15, `met=${metL7}`);

// User-validated anchor: 5'8" (172.72 cm), 165 lb (74.84 kg) → level 7 Zone 2
const body58 = {
  sex: "male" as const,
  age: 28,
  heightCm: 172.72,
  weightKg: 74.84,
  bodyFatPct: 12,
};
const stairNat = recommendStairmasterLevel(body58, natural);
check(
  "5'8 165 lb natural → StairMaster L7",
  stairNat.level === 7,
  `level=${stairNat.level}`,
);
const stairEnh = recommendStairmasterLevel(body58, enhancedStack);
check(
  "5'8 165 enhanced Zone2 still ~L7 (HR-based, not capacity-based)",
  stairEnh.level === 7,
  `level=${stairEnh.level}`,
);

const z2 = zone2Breakdown(90, activity, natural);
const expectWeekly = (metL7 - 1) * 90 * (120 / 60);
check(
  "zone2 weekly net matches MET math",
  Math.abs(z2.weeklyKcal - expectWeekly) < 1,
  `got ${z2.weeklyKcal} expect ${expectWeekly}`,
);

const z2Enh = zone2Breakdown(90, activity, enhancedStack);
check(
  "enhanced zone2 ≥ natural (stack factor)",
  z2Enh.weeklyKcal >= z2.weeklyKcal,
  `enh ${z2Enh.weeklyKcal} vs nat ${z2.weeklyKcal}`,
);

check(
  "PPL + PPLUL + upper/lower presets exist",
  Boolean(
    SPLIT_PRESETS.push_pull_legs &&
      SPLIT_PRESETS.ppl_ul &&
      SPLIT_PRESETS.upper_lower,
  ),
  `PPL ${SPLIT_PRESETS.push_pull_legs.days.length}d PPLUL ${SPLIT_PRESETS.ppl_ul.days.length}d UL ${SPLIT_PRESETS.upper_lower.days.length}d`,
);
check(
  "PPLUL is 5 days Push→Pull→Legs→Upper→Lower",
  SPLIT_PRESETS.ppl_ul.days.map((d) => d.focus).join(",") ===
    "push,pull,legs,upper,lower",
  SPLIT_PRESETS.ppl_ul.days.map((d) => d.label).join(" · "),
);

// Full breakdown uses user stack doses
const bdNat = computeBreakdown(body, activity, training, natural, "slow_lean_bulk");
const bdEnh = computeBreakdown(
  body,
  activity,
  training,
  enhancedStack,
  "slow_lean_bulk",
);
check(
  "enhanced TDEE ≥ natural when weeksOn>0 (FFM bump)",
  bdEnh.tdee >= bdNat.tdee,
  `enh ${bdEnh.tdee} vs nat ${bdNat.tdee} bump=${bdEnh.hormoneBmrBump}`,
);
check(
  "enhanced lean surplus still minimal",
  bdEnh.deficitOrSurplus >= 150 && bdEnh.deficitOrSurplus <= 250,
  `surplus ${bdEnh.deficitOrSurplus}`,
);
check(
  "goal calories match surplus math",
  bdEnh.goalCalories === bdEnh.tdee + bdEnh.deficitOrSurplus,
  `${bdEnh.goalCalories} = ${bdEnh.tdee} + ${bdEnh.deficitOrSurplus}`,
);
check(
  "macro note mentions Enhanced",
  bdEnh.macroNote.includes("Enhanced"),
  bdEnh.macroNote,
);
check(
  "breakdown exposes zone2 weekly + MET",
  bdEnh.zone2WeeklyKcal > 0 && bdEnh.zone2Met > 0,
  `wk ${bdEnh.zone2WeeklyKcal} met ${bdEnh.zone2Met}`,
);

// Aggressive cut macros must not exceed calories
const cutMacros = macroTargets(1600, 90, "aggressive_cut", "male", {
  hormones: enhancedStack,
  ffmKg: 79,
});
const cutKcal = cutMacros.proteinG * 4 + cutMacros.fatG * 9 + cutMacros.carbsG * 4;
check(
  "cut macros fit under target",
  cutKcal <= 1600 + 40,
  `macros ${cutKcal} vs 1600`,
);

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log("\nAll macro assertions passed.");
