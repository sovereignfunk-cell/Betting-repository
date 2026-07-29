/**
 * Front-load engine — Bill Roberts (MESO-Rx) + steroidplanner PK curve.
 *
 * AUTHORITATIVE FORMULA (Bill Roberts — applies to EVERY long ester, not EQ-only):
 *
 *   FL = (weekly_mg × half_life_days / 7) + usual_injection_mg
 *   usual_injection_mg = weekly_mg × (interval_days / 7)
 *
 * Worked examples:
 *   Test E 600 mg/wk, 200 mg E~2.33d (3×/wk), t½=5
 *     → (600×5/7)+200 = 429+200 = 629 ≈ 600 (Roberts rounded)
 *   Test E 500 mg/wk, 250 mg E3.5D, t½=5 → 357+250 = 607
 *   Test E 500 mg/wk, 250 mg E3.5D, t½=4.5 (steroidplanner) → 321+250 = 571 → 575
 *   EQ 150 mg/wk, 75 mg E3.5D, t½=14 → 300+75 = 375
 *   Deca 400 mg/wk, 400 mg E7D, t½=7.5 → 429+400 = 829 → 825
 *   Tren Hex 300 mg/wk, 300 mg E7D, t½=8 → 343+300 = 643 → 650
 *   Primo E 600 mg/wk, 300 mg E3.5D, t½=4.5 → 386+300 = 686 → 675
 *
 * Half-lives / active fractions: https://www.steroidplanner.com/api/data
 * Release(t) = Dose × activeFraction × e^(−t·λ) × λ , λ = ln(2)/halfLife
 */

import {
  COMPOUND_LIBRARY,
  DOSE_SCHEDULES,
  getCompound,
  getSchedule,
  type CompoundId,
  type CompoundTemplate,
  type DoseScheduleId,
} from "./compounds";
import type { FrontLoadPlan, PedCompound } from "./types";

export { COMPOUND_LIBRARY, DOSE_SCHEDULES, getCompound, getSchedule };
export type { CompoundTemplate, DoseScheduleId };

const FL_MIN_HALF_LIFE = 1.5; // below this, skip ester front-load

/** Sustanon’s planner t½ is prop (0.8 d); FL should use composite ~4.5 d. */
export function effectiveFrontLoadHalfLife(
  compoundId: string,
  halfLifeDays: number,
): number {
  if (compoundId === "sustanon" && halfLifeDays < 2) return 4.5;
  return halfLifeDays;
}

export function intervalDoseMg(weeklyMg: number, intervalDays: number): number {
  return weeklyMg * (intervalDays / 7);
}

export function pinsPerWeek(intervalDays: number): number {
  return 7 / Math.max(0.5, intervalDays);
}

/** Amount taken on average during one half-life. */
export function amountPerHalfLife(weeklyMg: number, halfLifeDays: number): number {
  return (weeklyMg * halfLifeDays) / 7;
}

/**
 * Bill Roberts front-load (THE formula for all long esters):
 * FL = amount_per_half_life + usual_injection
 */
export function billRobertsFrontLoad(
  weeklyMg: number,
  halfLifeDays: number,
  intervalDays: number,
): number {
  if (halfLifeDays < FL_MIN_HALF_LIFE) return 0;
  const perHalf = amountPerHalfLife(weeklyMg, halfLifeDays);
  const usual = intervalDoseMg(weeklyMg, intervalDays);
  return roundDose(perHalf + usual);
}

/** PK intermittent peak-match: MD / (1 − e^(−kel·τ)) */
export function pkFrontLoad(
  weeklyMg: number,
  halfLifeDays: number,
  intervalDays: number,
): number {
  if (halfLifeDays < FL_MIN_HALF_LIFE) return 0;
  const md = intervalDoseMg(weeklyMg, intervalDays);
  const kel = Math.LN2 / halfLifeDays;
  const denom = 1 - Math.exp(-kel * intervalDays);
  if (denom < 0.02) return roundDose(md * 40);
  return roundDose(md / denom);
}

export function weeksToSteadyState(halfLifeDays: number): number {
  return Math.max(1, Math.ceil((5 * halfLifeDays) / 7));
}

export function daysToSteadyState(halfLifeDays: number): number {
  return Math.round(5 * halfLifeDays);
}

export const steadyStateDays = daysToSteadyState;

function roundDose(mg: number): number {
  if (mg <= 0) return 0;
  // Small pins (e.g. 150 mg/wk ED → 21.43): nearest 1 mg, not nearest 5 (which wrongly → 20).
  if (mg < 50) return Math.round(mg);
  if (mg < 150) return Math.round(mg / 5) * 5;
  return Math.round(mg / 25) * 25;
}

export function pinDayList(intervalDays: number, weeks: number): number[] {
  const days: number[] = [];
  const end = weeks * 7;
  for (let d = 1; d <= end + 0.01; d += intervalDays) {
    days.push(Math.round(d * 10) / 10);
  }
  return days;
}

export interface FrontLoadBreakdown {
  halfLifeDays: number;
  intervalDays: number;
  weeklyMg: number;
  usualInjectionMg: number;
  reservoirMg: number;
  frontLoadMg: number;
  pkCrossCheckMg: number;
  formula: string;
}

/** Exact arithmetic shown in the UI for every compound. */
export function frontLoadBreakdown(c: PedCompound): FrontLoadBreakdown {
  const hl = effectiveFrontLoadHalfLife(c.compoundId, c.halfLifeDays);
  const usual = roundDose(intervalDoseMg(c.weeklyMg, c.intervalDays));
  const reservoir = roundDose(amountPerHalfLife(c.weeklyMg, hl));
  const fl = billRobertsFrontLoad(c.weeklyMg, hl, c.intervalDays);
  const pk = pkFrontLoad(c.weeklyMg, hl, c.intervalDays);
  return {
    halfLifeDays: hl,
    intervalDays: c.intervalDays,
    weeklyMg: c.weeklyMg,
    usualInjectionMg: usual,
    reservoirMg: reservoir,
    frontLoadMg: fl,
    pkCrossCheckMg: pk,
    formula: `FL = (${c.weeklyMg} × ${hl} / 7) + ${usual} = ${reservoir} + ${usual} = ${fl} mg`,
  };
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** Typical oil vial range — prevents garbage like "200350" → Draw 0 ml. */
export const CONC_MIN = 25;
export const CONC_MAX = 500;
/** Weeks of pin calendar always shown (FL pins + ongoing maintenance mg). */
export const PROTOCOL_CALENDAR_WEEKS = 6;

export function clampConcentration(mgMl: number): number {
  if (!Number.isFinite(mgMl) || mgMl <= 0) return 200;
  return Math.min(CONC_MAX, Math.max(CONC_MIN, Math.round(mgMl)));
}

/** Weekday label for a pin on cycle day `dayNumber` (1 = start weekday). */
export function weekdayForPin(startWeekday: number, dayNumber: number): string {
  const start = ((startWeekday % 7) + 7) % 7;
  // Use floor so Day 4.5 (E3.5D) lands 3 days after Day 1, not 4.
  const offset = Math.floor(dayNumber - 1 + 1e-9);
  return WEEKDAYS[((start + offset) % 7 + 7) % 7]!;
}

/**
 * Without front-load, levels take ~2–3+ weeks (several half-lives) to near SS.
 * Used for UI copy — not as the FL dosing duration.
 */
export function weeksToNearSteadyState(halfLifeDays: number): number {
  return Math.max(2, Math.min(8, Math.ceil((3 * halfLifeDays) / 7)));
}

export interface SyringePlan {
  ml: number;
  /** U-100 insulin units (100 units = 1 ml). */
  units: number;
  syringes1ml: number;
  /** Per-syringe fill when splitting same day. */
  mlPerSyringe: number;
  unitsPerSyringe: number;
  fillNote: string;
}

export interface ProtocolPin {
  pinIndex: number;
  dayNumber: number;
  weekday: string;
  doseMg: number;
  phase: "frontload" | "catchup" | "maintenance";
  note: string;
  syringe: SyringePlan;
}

export interface InjectionProtocol {
  totalFrontLoadMg: number;
  usualInjectionMg: number;
  pinsPerWeek: number;
  weeklySplitNote: string;
  frontLoadPinCount: number;
  frontLoadDurationDays: number;
  concentrationMgMl: number;
  syringeMaxMl: number;
  alreadyPinnedMg: number;
  remainingFrontLoadMg: number;
  pins: ProtocolPin[];
  summary: string;
  syringeGearNote: string;
}

export function doseToSyringePlan(
  doseMg: number,
  concentrationMgMl: number,
  syringeMaxMl = 1,
): SyringePlan {
  const conc = clampConcentration(concentrationMgMl);
  const maxMl = Math.max(0.1, syringeMaxMl);
  const mlRaw = doseMg / conc;
  const ml = Math.round(mlRaw * 1000) / 1000;
  const units = Math.round(mlRaw * 100); // U-100
  const syringes1ml = Math.max(1, Math.ceil(mlRaw / maxMl - 1e-9));
  const mlPer = Math.round((mlRaw / syringes1ml) * 1000) / 1000;
  const unitsPer = Math.round((mlRaw / syringes1ml) * 100);
  const fillNote =
    syringes1ml <= 1
      ? `Draw to ${units} units (${ml} ml) on your ${maxMl} ml U-100 insulin / TB syringe`
      : `${syringes1ml}× ${maxMl} ml syringes — draw each to ${unitsPer} units (${mlPer} ml); same day, rotate sites`;
  return {
    ml,
    units,
    syringes1ml,
    mlPerSyringe: mlPer,
    unitsPerSyringe: unitsPer,
    fillNote,
  };
}

/**
 * Max mg that fits in one syringe fill at the given concentration.
 */
export function maxMgPerSyringe(concentrationMgMl: number, syringeMaxMl = 1): number {
  return Math.floor(clampConcentration(concentrationMgMl) * Math.max(0.1, syringeMaxMl));
}

function reconcilePartsToTotal(parts: number[], totalFlMg: number): number[] {
  if (!parts.length) return [];
  const sum = parts.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - totalFlMg) >= 1) {
    parts[parts.length - 1] = Math.round(
      (parts[parts.length - 1] ?? 0) + (totalFlMg - sum),
    );
  }
  return parts.filter((p) => p > 0);
}

/**
 * ASAP split: fill ≤1 syringe per pin day until FL total is delivered.
 * Bill Roberts FL is a Day-1 (or next few pin days if volume requires) mass —
 * not weeks of double dosing. Catch-up uses the same splitter.
 */
export function splitFrontLoadAcrossPins(
  totalFlMg: number,
  concentrationMgMl: number,
  syringeMaxMl: number,
  maxPins: number,
): number[] {
  if (totalFlMg <= 0) return [];
  const cap = Math.max(1, maxMgPerSyringe(concentrationMgMl, syringeMaxMl));
  const parts: number[] = [];
  let left = totalFlMg;

  while (left > 0 && parts.length < maxPins) {
    const isLast = parts.length === maxPins - 1;
    if (isLast) {
      parts.push(Math.round(left));
      left = 0;
      break;
    }
    if (parts.length === 0 && left <= cap) {
      parts.push(Math.round(left));
      left = 0;
      break;
    }
    const chunk = roundDose(Math.min(left, cap));
    parts.push(chunk);
    left = Math.round((left - chunk) * 10) / 10;
  }
  if (left > 0) {
    parts[parts.length - 1] = Math.round((parts[parts.length - 1] ?? 0) + left);
  }
  return reconcilePartsToTotal(parts, totalFlMg);
}

/**
 * @deprecated Prefer splitFrontLoadAcrossPins — Bill Roberts FL is ASAP, not an even
 * multi-week split. Kept for tests / optional comfort mode callers.
 */
export function planFrontLoadDoses(
  totalFlMg: number,
  concentrationMgMl: number,
  syringeMaxMl: number,
  _intervalDays: number,
  _spreadDays = 14,
): number[] {
  const cap = Math.max(1, maxMgPerSyringe(concentrationMgMl, syringeMaxMl));
  const maxPins = Math.min(8, Math.max(1, Math.ceil(totalFlMg / cap) + 1));
  return splitFrontLoadAcrossPins(totalFlMg, concentrationMgMl, syringeMaxMl, maxPins);
}

/**
 * Full pin calendar for one compound: Bill Roberts FL (ASAP / syringe-aware),
 * then every ongoing pin day at the usual mg for several weeks.
 *
 * Without FL, near-SS takes ~2–3+ weeks depending on half-life — the calendar
 * always lists each pin day's mg so you can follow the whole early cycle.
 */
export function buildInjectionProtocol(c: PedCompound): InjectionProtocol {
  const bd = frontLoadBreakdown(c);
  const conc = clampConcentration(c.concentrationMgMl > 0 ? c.concentrationMgMl : 200);
  const syrMax = c.syringeMaxMl > 0 ? c.syringeMaxMl : 1;
  const usual = bd.usualInjectionMg;
  const pinsWk = Math.round(pinsPerWeek(c.intervalDays) * 100) / 100;
  const weeklySplitNote = `Weekly ${c.weeklyMg} mg ÷ ${pinsWk} pin(s)/wk (every ${c.intervalDays} d) = ${usual} mg every pin day`;
  const autoFl = bd.frontLoadMg;
  // Prefer live recompute; only keep manual override if it differs and was set
  const totalFl =
    c.frontLoadWeeks > 0
      ? c.frontLoadMg != null && c.frontLoadMg > 0
        ? c.frontLoadMg
        : autoFl
      : 0;
  const already = Math.max(0, c.alreadyPinnedMg || 0);
  const startWd = ((c.startWeekday % 7) + 7) % 7;
  const days = pinDayList(c.intervalDays, PROTOCOL_CALENDAR_WEEKS);
  const tmpl = getCompound(c.compoundId);
  const hl = effectiveFrontLoadHalfLife(c.compoundId, c.halfLifeDays);
  const short = hl < FL_MIN_HALF_LIFE || tmpl.route === "oral";
  const ssWeeks = weeksToNearSteadyState(hl);

  const gear =
    "Assume 27g × ½\" U-100 insulin/TB syringes (100 units = 1 ml). Rotate sites if multiple sticks same day. Confirm your vial concentration (25–500 mg/ml).";

  const flEnabled = !short && c.frontLoadWeeks > 0 && totalFl > 0 && c.weeklyMg > 0;

  if (!flEnabled || c.weeklyMg <= 0) {
    const pins: ProtocolPin[] = days.map((day, i) => ({
      pinIndex: i + 1,
      dayNumber: day,
      weekday: weekdayForPin(startWd, day),
      doseMg: usual,
      phase: "maintenance" as const,
      note:
        c.weeklyMg <= 0
          ? "Enter weekly dose"
          : short
            ? `Short ester / oral — ${usual} mg every pin (no ester FL)`
            : `Pin ${usual} mg · ${weeklySplitNote}`,
      syringe: doseToSyringePlan(usual, conc, syrMax),
    }));
    return {
      totalFrontLoadMg: 0,
      usualInjectionMg: usual,
      pinsPerWeek: pinsWk,
      weeklySplitNote,
      frontLoadPinCount: 0,
      frontLoadDurationDays: 0,
      concentrationMgMl: conc,
      syringeMaxMl: syrMax,
      alreadyPinnedMg: already,
      remainingFrontLoadMg: 0,
      pins,
      summary: flEnabled
        ? weeklySplitNote
        : `No front-load — ${usual} mg every ${c.intervalDays} d. Expect ~${ssWeeks} wk to near steady state (several half-lives).`,
      syringeGearNote: gear,
    };
  }

  const remainingFl = Math.max(0, totalFl - already);
  // Enough pin slots to dump FL ASAP at ≤1 ml / stick
  const maxFlPins = Math.min(
    days.length,
    Math.max(1, Math.ceil(remainingFl / Math.max(1, maxMgPerSyringe(conc, syrMax))) + 1),
  );

  let flParts: number[] = [];
  if (already > 0 && remainingFl > 0) {
    flParts = splitFrontLoadAcrossPins(remainingFl, conc, syrMax, maxFlPins);
  } else if (already <= 0) {
    flParts = splitFrontLoadAcrossPins(totalFl, conc, syrMax, maxFlPins);
  }

  const pins: ProtocolPin[] = [];
  let flIdx = 0;
  const startPinOffset = already > 0 ? 1 : 0;

  if (already > 0) {
    pins.push({
      pinIndex: 1,
      dayNumber: days[0] ?? 1,
      weekday: weekdayForPin(startWd, days[0] ?? 1),
      doseMg: already,
      phase: "frontload",
      note: `Already pinned ${already} mg (logged). Bill Roberts FL total for this compound = ${totalFl} mg.`,
      syringe: doseToSyringePlan(already, conc, syrMax),
    });
  }

  for (let i = startPinOffset; i < days.length; i++) {
    const day = days[i]!;
    let dose: number;
    let phase: ProtocolPin["phase"];
    let note: string;

    if (flIdx < flParts.length) {
      dose = flParts[flIdx]!;
      phase = already > 0 ? "catchup" : "frontload";
      note =
        already > 0
          ? `Catch-up FL ${flIdx + 1}/${flParts.length}: finish remaining of ${totalFl} mg total`
          : flParts.length === 1
            ? `Bill Roberts Day-1 front-load ${totalFl} mg (then ${usual} mg every pin)`
            : `FL pin ${flIdx + 1}/${flParts.length} of ${totalFl} mg total (syringe-capped split of Day-1 load)`;
      flIdx++;
    } else {
      dose = usual;
      phase = "maintenance";
      note = `${usual} mg ongoing pin · ${weeklySplitNote}`;
    }

    pins.push({
      pinIndex: pins.length + 1,
      dayNumber: day,
      weekday: weekdayForPin(startWd, day),
      doseMg: dose,
      phase,
      note,
      syringe: doseToSyringePlan(dose, conc, syrMax),
    });
  }

  const flDurationDays =
    flParts.length <= 1
      ? 0
      : Math.round((flParts.length - 1) * c.intervalDays * 10) / 10;

  const summary =
    flParts.length === 0 && already >= totalFl
      ? `FL complete (${already} mg ≥ ${totalFl} mg). Every pin below is ${usual} mg. ${weeklySplitNote}.`
      : flParts.length <= 1 && already <= 0
        ? `Bill Roberts FL = ${totalFl} mg on Day 1, then ${usual} mg every ${c.intervalDays} d for the rest of the calendar. Without FL, near-SS would take ~${ssWeeks} wk.`
        : already > 0
          ? `Logged ${already} mg. Remaining ${remainingFl} mg on next pin(s), then ${usual} mg every pin day. ${weeklySplitNote}.`
          : `FL ${totalFl} mg split across ${flParts.length} early pin days (syringe limit @ ${conc} mg/ml), then ${usual} mg every pin for ~${PROTOCOL_CALENDAR_WEEKS} wk shown. Without FL ≈ ${ssWeeks} wk to near-SS.`;

  return {
    totalFrontLoadMg: totalFl,
    usualInjectionMg: usual,
    pinsPerWeek: pinsWk,
    weeklySplitNote,
    frontLoadPinCount: flParts.length + (already > 0 ? 1 : 0),
    frontLoadDurationDays: already > 0 ? flDurationDays + c.intervalDays : flDurationDays || 0,
    concentrationMgMl: conc,
    syringeMaxMl: syrMax,
    alreadyPinnedMg: already,
    remainingFrontLoadMg: remainingFl,
    pins,
    summary,
    syringeGearNote: gear,
  };
}

export interface StackPinEntry {
  compoundId: string;
  name: string;
  doseMg: number;
  phase: ProtocolPin["phase"];
  units: number;
  ml: number;
}

export interface StackPinDay {
  dayNumber: number;
  weekday: string;
  entries: StackPinEntry[];
  totalMg: number;
}

/**
 * Merge every compound’s pin calendar so each pinning day shows mg per compound.
 */
export function buildStackPinCalendar(
  compounds: PedCompound[],
  weeks = PROTOCOL_CALENDAR_WEEKS,
): StackPinDay[] {
  const byDay = new Map<number, StackPinDay>();

  for (const c of compounds) {
    if (c.weeklyMg <= 0) continue;
    const protocol = buildInjectionProtocol({
      ...c,
      // Force enough weeks even if PROTOCOL changes
    });
    const pins = protocol.pins.filter((p) => p.dayNumber <= weeks * 7 + 0.01);
    for (const p of pins) {
      const key = Math.round(p.dayNumber * 10) / 10;
      let row = byDay.get(key);
      if (!row) {
        row = {
          dayNumber: key,
          weekday: p.weekday,
          entries: [],
          totalMg: 0,
        };
        byDay.set(key, row);
      }
      row.entries.push({
        compoundId: c.compoundId,
        name: c.name,
        doseMg: p.doseMg,
        phase: p.phase,
        units: p.syringe.units,
        ml: p.syringe.ml,
      });
      row.totalMg += p.doseMg;
    }
  }

  return [...byDay.values()]
    .sort((a, b) => a.dayNumber - b.dayNumber)
    .map((d) => ({ ...d, totalMg: Math.round(d.totalMg * 10) / 10 }));
}

/**
 * steroidplanner-style cumulative "amount in body" proxy using
 * residual exponential of each dose's labeled mg × activeFraction.
 */
export function simulateRelativeLevels(
  halfLifeDays: number,
  activeFraction: number,
  weeklyMg: number,
  doses: { day: number; mg: number }[],
  weeks = 8,
): number[] {
  const kel = Math.LN2 / halfLifeDays;
  const ssAvg = ((weeklyMg * activeFraction) / 7) / kel;
  const out: number[] = [];
  for (let w = 1; w <= weeks; w++) {
    const t = w * 7;
    let amt = 0;
    for (const d of doses) {
      if (d.day <= t + 1e-9) {
        amt += d.mg * activeFraction * Math.exp(-kel * (t - d.day));
      }
    }
    out.push(Math.round(Math.min(1.2, amt / Math.max(ssAvg, 1e-6)) * 100));
  }
  return out;
}

export function buildFrontLoadPlan(compound: PedCompound): FrontLoadPlan {
  const tmpl = getCompound(compound.compoundId);
  const interval = compound.intervalDays;
  const pins = pinsPerWeek(interval);
  const hl = effectiveFrontLoadHalfLife(compound.compoundId, compound.halfLifeDays);
  const usual = intervalDoseMg(compound.weeklyMg, interval);
  const roberts = billRobertsFrontLoad(compound.weeklyMg, hl, interval);
  const pk = pkFrontLoad(compound.weeklyMg, hl, interval);
  const bd = frontLoadBreakdown(compound);

  const short =
    hl < FL_MIN_HALF_LIFE ||
    tmpl.route === "oral" ||
    tmpl.family === "ancillary";
  const useFl = !short && compound.frontLoadWeeks > 0;
  const fl = useFl
    ? compound.frontLoadMg != null && compound.frontLoadMg > 0
      ? compound.frontLoadMg
      : roberts
    : 0;

  const protocol = buildInjectionProtocol({
    ...compound,
    frontLoadWeeks: useFl ? Math.max(1, compound.frontLoadWeeks) : 0,
    frontLoadMg: fl,
  });

  const weekSchedule = protocol.pins.map((p) => ({
    day: p.dayNumber,
    doseMg: p.doseMg,
    note: `${p.weekday} · ${p.phase}: ${p.note} (draw to ${p.syringe.units} u / ${p.syringe.ml} ml)`,
  }));

  const usualR = roundDose(usual);
  const simDays = pinDayList(interval, 8);
  const sim: { day: number; mg: number }[] = [];
  if (!useFl || short) {
    for (const d of simDays) sim.push({ day: d, mg: usualR });
  } else {
    for (let i = 0; i < simDays.length; i++) {
      const proto = protocol.pins[i];
      sim.push({
        day: simDays[i]!,
        mg: proto?.doseMg ?? usualR,
      });
    }
  }

  const relativeLevelByWeek = simulateRelativeLevels(
    hl,
    compound.activeFraction,
    compound.weeklyMg,
    sim,
    8,
  );

  const formulaNotes = [
    `Source: ${tmpl.source}`,
    `Active fraction ${(compound.activeFraction * 100).toFixed(0)}% · library t½ ${compound.halfLifeDays} d${
      hl !== compound.halfLifeDays ? ` · FL uses effective t½ ${hl} d` : ""
    }`,
    `Schedule: every ${interval} days ≈ ${pins.toFixed(2)}×/wk → usual pin = ${bd.usualInjectionMg} mg`,
    `Bill Roberts FL total = ${bd.formula}`,
    protocol.summary,
    `Syringe plan @ ${protocol.concentrationMgMl} mg/ml, ${protocol.syringeMaxMl} ml max (27g ½")`,
    `PK cross-check FL ≈ ${pk} mg`,
    useFl
      ? `Front-load over ${protocol.frontLoadPinCount} pin day(s), then ${usualR} mg every ${interval} d`
      : `FL off — expect ~${daysToSteadyState(hl)} days (~${weeksToSteadyState(hl)} wk) to ~97% SS`,
  ];

  const estrogenNotes = [
    tmpl.estrogenNotes,
    "Front-load is Bill Roberts Day-1 total mass (syringe-split across early pins if needed), then your usual mg every pin day. The 2–3+ week wait is what happens *without* FL while levels climb to steady state.",
    ...(compound.aromatizable
      ? [
          "Large aromatizable loads can spike E2 — splitting across pin days (and sites) helps.",
          "Do not front-load an aromatase inhibitor with the AAS.",
        ]
      : ["Non/low aromatizing — still don’t AI just in case under a test base."]),
  ];

  const warnings = [
    "Educational model (Bill Roberts + steroidplanner half-lives). Not medical advice.",
    "Unprescribed AAS use is illegal in many jurisdictions.",
    protocol.syringeGearNote,
  ];

  if (compound.compoundId === "eq") {
    warnings.push(
      "EQ @150 mg/wk E3.5D → Bill Roberts FL = 375 mg. At 200 mg/ml / 1 ml: Day1 200 mg + Day4.5 175 mg, then 75 mg every pin. Without FL, near-SS takes ~6 wk. If you already pinned 311, next pin finishes remaining 64 mg, then 75 mg forever.",
    );
  }
  if (compound.compoundId === "sustanon") {
    warnings.push(
      "Sustanon planner lists prop t½ 0.8 d. FL automatically uses composite ~4.5 d.",
    );
  }

  return {
    compoundName: compound.name,
    weeklyMg: compound.weeklyMg,
    halfLifeDays: hl,
    injectionsPerWeek: pins,
    simpleFrontLoadMg: roberts,
    pkFrontLoadMg: pk,
    recommendedFrontLoadMg: roberts,
    weekSchedule,
    steadyStateWeeks: weeksToSteadyState(hl),
    relativeLevelByWeek,
    estrogenNotes,
    warnings,
    formulaNotes,
  };
}

export function createCompoundFromTemplate(
  templateId: CompoundId,
  overrides?: Partial<PedCompound>,
): PedCompound {
  const t = getCompound(templateId);
  const scheduleId = (overrides?.scheduleId ?? t.defaultScheduleId) as DoseScheduleId;
  const interval = overrides?.intervalDays ?? getSchedule(scheduleId).intervalDays;
  const weekly = overrides?.weeklyMg ?? t.defaultWeeklyMg;
  let halfLife = overrides?.halfLifeDays ?? t.halfLifeDays;
  // Sustanon: start users on composite FL half-life so math isn’t wrong out of the box
  if (templateId === "sustanon" && overrides?.halfLifeDays == null) {
    halfLife = 4.5;
  }
  const flHl = effectiveFrontLoadHalfLife(templateId, halfLife);
  const canFl =
    flHl >= FL_MIN_HALF_LIFE &&
    t.route === "injectable" &&
    t.family !== "ancillary" &&
    weekly > 0;
  const fl = canFl ? billRobertsFrontLoad(weekly, flHl, interval) : null;

  return {
    id: crypto.randomUUID(),
    compoundId: t.id,
    name: overrides?.name ?? t.name,
    family: t.family,
    weeklyMg: weekly,
    halfLifeDays: halfLife,
    activeFraction: overrides?.activeFraction ?? t.activeFraction,
    aromatizable: overrides?.aromatizable ?? t.aromatizable,
    aromatizationRelativeToTest:
      overrides?.aromatizationRelativeToTest ?? t.aromatizationRelativeToTest,
    androgenWeight: overrides?.androgenWeight ?? t.androgenWeight,
    frontLoadWeeks:
      overrides?.frontLoadWeeks !== undefined
        ? overrides.frontLoadWeeks
        : canFl
          ? 1
          : 0,
    frontLoadMg:
      overrides?.frontLoadMg !== undefined ? overrides.frontLoadMg : fl,
    injectionsPerWeek: pinsPerWeek(interval),
    scheduleId,
    intervalDays: interval,
    concentrationMgMl: clampConcentration(overrides?.concentrationMgMl ?? 200),
    syringeMaxMl: overrides?.syringeMaxMl ?? 1,
    alreadyPinnedMg: overrides?.alreadyPinnedMg ?? 0,
    startWeekday: overrides?.startWeekday ?? 1, // Monday
  };
}

/** Recompute Day-1 FL whenever weekly / interval / t½ changes. */
export function recomputeFrontLoadMg(c: PedCompound): number | null {
  const hl = effectiveFrontLoadHalfLife(c.compoundId, c.halfLifeDays);
  if (hl < FL_MIN_HALF_LIFE) return null;
  const tmpl = getCompound(c.compoundId);
  if (tmpl.route === "oral" || tmpl.family === "ancillary") return null;
  return billRobertsFrontLoad(c.weeklyMg, hl, c.intervalDays);
}
