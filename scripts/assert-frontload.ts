/**
 * Front-load regression checks vs Bill Roberts / steroidplanner examples.
 * Run: npx tsx scripts/assert-frontload.ts
 */
import {
  billRobertsFrontLoad,
  buildInjectionProtocol,
  buildStackPinCalendar,
  clampConcentration,
  createCompoundFromTemplate,
  doseToSyringePlan,
  effectiveFrontLoadHalfLife,
  pkFrontLoad,
  splitFrontLoadAcrossPins,
  weekdayForPin,
} from "../src/lib/esters";
import { COMPOUND_LIBRARY } from "../src/lib/compounds";

type Case = {
  name: string;
  weekly: number;
  halfLife: number;
  interval: number;
  expect: number;
  tol?: number;
};

const cases: Case[] = [
  { name: "Test E 600 @3× t½5 (Roberts exact)", weekly: 600, halfLife: 5, interval: 7 / 3, expect: 625, tol: 10 },
  { name: "Test E 500 @2× t½5", weekly: 500, halfLife: 5, interval: 3.5, expect: 600, tol: 10 },
  { name: "Test E 500 @2× t½4.5 (planner)", weekly: 500, halfLife: 4.5, interval: 3.5, expect: 575, tol: 5 },
  { name: "Test C 500 @2× t½5", weekly: 500, halfLife: 5, interval: 3.5, expect: 600, tol: 10 },
  { name: "EQ 150 @2× t½14", weekly: 150, halfLife: 14, interval: 3.5, expect: 375, tol: 0 },
  { name: "EQ 400 @2× t½14", weekly: 400, halfLife: 14, interval: 3.5, expect: 1000, tol: 0 },
  { name: "Deca 400 @1× t½7.5", weekly: 400, halfLife: 7.5, interval: 7, expect: 825, tol: 5 },
  { name: "Primo E 600 @2× t½4.5", weekly: 600, halfLife: 4.5, interval: 3.5, expect: 675, tol: 15 },
  { name: "Tren Hex 300 @1× t½8", weekly: 300, halfLife: 8, interval: 7, expect: 650, tol: 10 },
  { name: "Mast E 400 @2× t½4.5", weekly: 400, halfLife: 4.5, interval: 3.5, expect: 450, tol: 15 },
  { name: "NPP 300 @EOD t½1.5 — borderline/no FL", weekly: 300, halfLife: 1.5, interval: 2, expect: 150, tol: 20 },
];

let failed = 0;

for (const c of cases) {
  const got = billRobertsFrontLoad(c.weekly, c.halfLife, c.interval);
  const tol = c.tol ?? 0;
  const ok = Math.abs(got - c.expect) <= tol;
  const pk = pkFrontLoad(c.weekly, c.halfLife, c.interval);
  console.log(
    `${ok ? "PASS" : "FAIL"} ${c.name}: got ${got} (expect ${c.expect}±${tol}) · PK≈${pk}`,
  );
  if (!ok) failed++;
}

const planner: Record<string, { hl: number; act: number }> = {
  test_e: { hl: 4.5, act: 0.7 },
  test_c: { hl: 5.0, act: 0.69 },
  eq: { hl: 14, act: 0.61 },
  deca: { hl: 7.5, act: 0.64 },
  npp: { hl: 1.5, act: 0.67 },
  tren_hex: { hl: 8, act: 0.66 },
  tren_e: { hl: 4.5, act: 0.7 },
  primo: { hl: 4.5, act: 0.7 },
  mast_e: { hl: 4.5, act: 0.7 },
};

for (const [id, exp] of Object.entries(planner)) {
  const t = COMPOUND_LIBRARY.find((x) => x.id === id);
  if (!t) {
    console.log(`FAIL missing compound ${id}`);
    failed++;
    continue;
  }
  const ok = t.halfLifeDays === exp.hl && Math.abs(t.activeFraction - exp.act) < 0.005;
  console.log(
    `${ok ? "PASS" : "FAIL"} library ${id}: t½=${t.halfLifeDays} act=${t.activeFraction} (expect ${exp.hl}/${exp.act})`,
  );
  if (!ok) failed++;
}

const sustEff = effectiveFrontLoadHalfLife("sustanon", 0.8);
const sustOk = sustEff === 4.5;
console.log(`${sustOk ? "PASS" : "FAIL"} Sustanon FL half-life override: ${sustEff} (expect 4.5)`);
if (!sustOk) failed++;

// Bill Roberts ASAP: EQ 375 @ 200 mg/ml / 1 ml → 200 + 175, then usual
const parts = splitFrontLoadAcrossPins(375, 200, 1, 4);
const splitOk = parts.length === 2 && parts[0] === 200 && parts[1] === 175;
console.log(
  `${splitOk ? "PASS" : "FAIL"} EQ ASAP syringe split @200mg/ml: ${parts.join("+")} (expect 200+175)`,
);
if (!splitOk) failed++;

// Fresh EQ: Day-1 FL ASAP then every pin day shows usual 75 mg for weeks
const eqFresh = createCompoundFromTemplate("eq", {
  weeklyMg: 150,
  scheduleId: "e3_5d",
  intervalDays: 3.5,
  frontLoadWeeks: 1,
  frontLoadMg: 375,
  concentrationMgMl: 200,
  syringeMaxMl: 1,
  alreadyPinnedMg: 0,
  startWeekday: 1,
});
const freshProto = buildInjectionProtocol(eqFresh);
const flPins = freshProto.pins.filter((p) => p.phase === "frontload");
const maintPins = freshProto.pins.filter((p) => p.phase === "maintenance");
const freshOk =
  flPins.length === 2 &&
  flPins[0]?.doseMg === 200 &&
  flPins[1]?.doseMg === 175 &&
  maintPins.length >= 8 &&
  maintPins.every((p) => p.doseMg === 75) &&
  weekdayForPin(1, 4.5) === "Thu";
console.log(
  `${freshOk ? "PASS" : "FAIL"} EQ Roberts protocol: FL=${flPins.map((p) => p.doseMg).join("+")} maintPins=${maintPins.length} all75=${maintPins.every((p) => p.doseMg === 75)} wd4.5=${weekdayForPin(1, 4.5)}`,
);
if (!freshOk) failed++;

// FL off still lists every pin day's mg
const eqOff = createCompoundFromTemplate("eq", {
  weeklyMg: 150,
  scheduleId: "e3_5d",
  intervalDays: 3.5,
  frontLoadWeeks: 0,
  frontLoadMg: null,
  concentrationMgMl: 200,
});
const offProto = buildInjectionProtocol(eqOff);
const offOk =
  offProto.pins.length >= 10 &&
  offProto.pins.every((p) => p.doseMg === 75 && p.phase === "maintenance");
console.log(
  `${offOk ? "PASS" : "FAIL"} FL-off still shows pin mg calendar: ${offProto.pins.length} pins @75`,
);
if (!offOk) failed++;

// Catch-up: already pinned 311 of 375 → next pin 64, then maintenance 75
const eq = createCompoundFromTemplate("eq", {
  weeklyMg: 150,
  scheduleId: "e3_5d",
  intervalDays: 3.5,
  frontLoadWeeks: 1,
  frontLoadMg: 375,
  concentrationMgMl: 200,
  syringeMaxMl: 1,
  alreadyPinnedMg: 311,
  startWeekday: 3,
});
const proto = buildInjectionProtocol(eq);
const nextCatch = proto.pins.find((p) => p.phase === "catchup");
const maint = proto.pins.find((p) => p.phase === "maintenance");
const catchOk =
  proto.remainingFrontLoadMg === 64 &&
  nextCatch?.doseMg === 64 &&
  maint?.doseMg === 75 &&
  proto.pins.some((p) => p.doseMg === 311);
console.log(
  `${catchOk ? "PASS" : "FAIL"} EQ catch-up after 311: remaining=${proto.remainingFrontLoadMg} next=${nextCatch?.doseMg} maint=${maint?.doseMg}`,
);
if (!catchOk) failed++;

const clamped = clampConcentration(200350);
const syr = doseToSyringePlan(75, clamped, 1);
const clampOk = clamped === 500 && syr.ml > 0 && syr.units > 0;
console.log(
  `${clampOk ? "PASS" : "FAIL"} conc clamp 200350→${clamped}, 75mg draw ${syr.units}u / ${syr.ml}ml`,
);
if (!clampOk) failed++;

const npp = createCompoundFromTemplate("npp", {
  weeklyMg: 300,
  scheduleId: "eod",
  intervalDays: 2,
  frontLoadWeeks: 1,
  concentrationMgMl: 100,
  alreadyPinnedMg: 0,
});
const nppProto = buildInjectionProtocol(npp);
const nppUsualOk = Math.abs(nppProto.usualInjectionMg - 86) <= 2 || Math.abs(nppProto.usualInjectionMg - 85) <= 2;
const nppFlOk = Math.abs(nppProto.totalFrontLoadMg - 150) <= 30;
console.log(
  `${nppUsualOk && nppFlOk ? "PASS" : "FAIL"} NPP per-compound: usual=${nppProto.usualInjectionMg} FL=${nppProto.totalFrontLoadMg}`,
);
if (!nppUsualOk || !nppFlOk) failed++;

// 150 mg/wk ED → 150/7 ≈ 21.43 → nearest 1 mg = 21 (not nearest-5 → 20)
const micro = createCompoundFromTemplate("test_p", {
  weeklyMg: 150,
  scheduleId: "ed",
  intervalDays: 1,
  frontLoadWeeks: 0,
});
const microUsual = buildInjectionProtocol(micro).usualInjectionMg;
const microOk = microUsual === 21;
console.log(
  `${microOk ? "PASS" : "FAIL"} 150 mg/wk ED usual pin: ${microUsual} (expect 21)`,
);
if (!microOk) failed++;

// Stack calendar lists each compound's mg on shared / own pin days
const testE = createCompoundFromTemplate("test_e", {
  weeklyMg: 500,
  scheduleId: "e3_5d",
  intervalDays: 3.5,
  frontLoadWeeks: 1,
  startWeekday: 1,
  concentrationMgMl: 250,
});
const stack = buildStackPinCalendar([testE, npp]);
const day1 = stack.find((d) => d.dayNumber === 1);
const stackOk =
  stack.length >= 10 &&
  (day1?.entries.length ?? 0) >= 2 &&
  day1!.entries.some((e) => e.name.includes("Test") || e.compoundId === "test_e") &&
  day1!.entries.some((e) => e.compoundId === "npp");
console.log(
  `${stackOk ? "PASS" : "FAIL"} stack calendar day1 compounds=${day1?.entries.map((e) => `${e.compoundId}:${e.doseMg}`).join(",")}`,
);
if (!stackOk) failed++;

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log("\nAll front-load assertions passed.");
