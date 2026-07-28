import type { CompoundId, FrontLoadPlan, PedCompound } from "./types";

export interface CompoundTemplate {
  id: CompoundId;
  name: string;
  halfLifeDays: number;
  aromatizable: boolean;
  defaultWeeklyMg: number;
  notes: string;
}

/**
 * Approximate terminal half-lives for common esters (literature ranges).
 * Used for educational front-load math — not medical dosing advice.
 */
export const COMPOUND_LIBRARY: CompoundTemplate[] = [
  {
    id: "test_e",
    name: "Testosterone Enanthate",
    halfLifeDays: 4.5,
    aromatizable: true,
    defaultWeeklyMg: 200,
    notes: "Most common long ester. Steady state ~3–4 weeks without a front load.",
  },
  {
    id: "test_c",
    name: "Testosterone Cypionate",
    halfLifeDays: 5,
    aromatizable: true,
    defaultWeeklyMg: 200,
    notes: "Nearly interchangeable with enanthate for planning purposes.",
  },
  {
    id: "test_p",
    name: "Testosterone Propionate",
    halfLifeDays: 0.8,
    aromatizable: true,
    defaultWeeklyMg: 350,
    notes: "Short ester — front loading is rarely useful; frequent injections instead.",
  },
  {
    id: "eq",
    name: "Boldenone Undecylenate (EQ)",
    halfLifeDays: 14,
    aromatizable: true,
    defaultWeeklyMg: 150,
    notes:
      "Very long ester. Classic front-load example: ~2× weekly dose week 1 to approach steady state sooner.",
  },
  {
    id: "npp",
    name: "Nandrolone Phenylpropionate (NPP)",
    halfLifeDays: 2.5,
    aromatizable: false,
    defaultWeeklyMg: 300,
    notes: "Shorter 19-nor ester. Modest front load if injecting 2–3×/week.",
  },
  {
    id: "deca",
    name: "Nandrolone Decanoate (Deca)",
    halfLifeDays: 7,
    aromatizable: false,
    defaultWeeklyMg: 200,
    notes: "Long 19-nor. Builds slowly; front load helps week-1–2 levels.",
  },
  {
    id: "primo",
    name: "Primobolan (Methenolone Enanthate)",
    halfLifeDays: 5,
    aromatizable: false,
    defaultWeeklyMg: 400,
    notes: "Non-aromatizing. Front-load math same as other enanthates.",
  },
  {
    id: "mast_e",
    name: "Masteron Enanthate",
    halfLifeDays: 5,
    aromatizable: false,
    defaultWeeklyMg: 300,
    notes: "Non-aromatizing DHT derivative. Can lower SHBG / alter free E2 feel.",
  },
  {
    id: "custom",
    name: "Custom compound",
    halfLifeDays: 5,
    aromatizable: true,
    defaultWeeklyMg: 200,
    notes: "Enter your own half-life and weekly dose.",
  },
];

/**
 * Educational front-load formula used in PK-aware planning communities:
 *
 *   frontload_mg ≈ (weekly_mg / 7) × half_life_days
 *
 * Intuition: approximate the amount already "stored" in the depot/plasma
 * at steady state for a given clearance half-life, then inject that on day 1
 * (often split) before returning to the maintenance weekly total.
 *
 * Example (user scenario): EQ 150 mg/wk, t½ ≈ 14 d
 *   frontload ≈ (150/7)×14 ≈ 300 mg  → then 150 mg/wk thereafter.
 */
export function recommendedFrontLoadMg(weeklyMg: number, halfLifeDays: number): number {
  if (halfLifeDays < 1.5) return 0; // short esters: not useful
  const raw = (weeklyMg / 7) * halfLifeDays;
  // Round to nearest 25 mg for practical syringes
  return Math.round(raw / 25) * 25;
}

export function weeksToSteadyState(halfLifeDays: number): number {
  // ~4–5 half-lives ≈ 94–97% of steady state
  return Math.ceil((4.5 * halfLifeDays) / 7);
}

export function buildFrontLoadPlan(compound: PedCompound): FrontLoadPlan {
  const fl =
    compound.frontLoadMg != null && compound.frontLoadMg > 0
      ? compound.frontLoadMg
      : recommendedFrontLoadMg(compound.weeklyMg, compound.halfLifeDays);

  const shortEster = compound.halfLifeDays < 1.5;
  const week1: FrontLoadPlan["week1Schedule"] = [];

  if (shortEster) {
    week1.push({
      day: 1,
      doseMg: Math.round(compound.weeklyMg / 3),
      note: "Short ester — skip front load; inject eod / ed instead.",
    });
  } else if (compound.frontLoadWeeks >= 1 && fl > 0) {
    // Split large front loads across day 1 and day 4 to blunt peak → E2 spike risk
    if (fl >= 300 && compound.aromatizable) {
      const first = Math.round((fl * 0.6) / 25) * 25;
      const second = fl - first;
      week1.push({
        day: 1,
        doseMg: first,
        note: "Week 1 front-load part 1 (split to blunt estrogen spike)",
      });
      week1.push({
        day: 4,
        doseMg: second,
        note: "Week 1 front-load part 2",
      });
    } else {
      week1.push({
        day: 1,
        doseMg: fl,
        note: "Week 1 front-load injection",
      });
      week1.push({
        day: 4,
        doseMg: Math.round(compound.weeklyMg / 2 / 25) * 25,
        note: "Optional mid-week maintenance pin",
      });
    }

    // Multi-week front loads (e.g. EQ 300 mg for 2 weeks, then 150 mg)
    if (compound.frontLoadWeeks >= 2) {
      week1.push({
        day: 8,
        doseMg: fl,
        note: `Week 2 elevated dose (${fl} mg) — still above maintenance`,
      });
      if (compound.frontLoadWeeks >= 3) {
        week1.push({
          day: 15,
          doseMg: fl,
          note: `Week 3 elevated dose, then drop to ${compound.weeklyMg} mg/wk`,
        });
      } else {
        week1.push({
          day: 15,
          doseMg: compound.weeklyMg,
          note: `Drop to maintenance ${compound.weeklyMg} mg/wk`,
        });
      }
    }
  } else {
    week1.push({
      day: 1,
      doseMg: Math.round(compound.weeklyMg / 2),
      note: "No front load — standard split dosing",
    });
    week1.push({
      day: 4,
      doseMg: Math.round(compound.weeklyMg / 2),
      note: "Second half of weekly dose",
    });
  }

  const estrogenNotes: string[] = [];
  const warnings: string[] = [
    "Educational model only — not medical advice. Bloodwork beats formulas.",
    "Anabolic-androgenic steroid use without a prescription is illegal in many jurisdictions.",
  ];

  if (compound.aromatizable) {
    estrogenNotes.push(
      "Aromatizable androgens raise estradiol as serum androgen rises. A big day-1 front load can spike E2 before you feel \"dialed in.\"",
    );
    estrogenNotes.push(
      "Prefer splitting front loads ≥300 mg across 2 pins (e.g. day 1 + day 4) instead of one dump.",
    );
    estrogenNotes.push(
      "Do not pre-emptively crash estrogen with a large AI dose. Low E2 wrecks joints, lipids, mood, and libido. Titrate from symptoms + labs (sensitive E2).",
    );
    estrogenNotes.push(
      "If using an AI, start low only if you already know your response (e.g. 0.25 mg anastrozole or equivalent) and reassess — never front-load the AI with the compound.",
    );
    estrogenNotes.push(
      "EQ aromatizes less than testosterone mg-for-mg but still can; long half-life means E2 changes lag — don't chase daily feelings.",
    );
  } else {
    estrogenNotes.push(
      "This compound is generally considered non-aromatizing. It can still alter free estradiol indirectly (SHBG, androgen receptor signaling).",
    );
    estrogenNotes.push(
      "Avoid stacking aggressive AIs \"just in case\" — that is a common path to crashing estrogen.",
    );
  }

  if (compound.compoundId === "eq" && fl >= compound.weeklyMg * 1.8) {
    warnings.push(
      "EQ front loads of ~2× weekly dose are common in PK walkthroughs (e.g. 300 mg then 150 mg/wk). Appetite, cardio, and anxiety sides can still appear early.",
    );
  }

  return {
    compoundName: compound.name,
    weeklyMg: compound.weeklyMg,
    halfLifeDays: compound.halfLifeDays,
    recommendedFrontLoadMg: recommendedFrontLoadMg(
      compound.weeklyMg,
      compound.halfLifeDays,
    ),
    week1Schedule: week1,
    steadyStateWeeks: weeksToSteadyState(compound.halfLifeDays),
    estrogenNotes,
    warnings,
  };
}

export function createCompoundFromTemplate(
  templateId: CompoundId,
  overrides?: Partial<PedCompound>,
): PedCompound {
  const t = COMPOUND_LIBRARY.find((c) => c.id === templateId) ?? COMPOUND_LIBRARY[0]!;
  const weekly = overrides?.weeklyMg ?? t.defaultWeeklyMg;
  const halfLife = overrides?.halfLifeDays ?? t.halfLifeDays;
  return {
    id: crypto.randomUUID(),
    compoundId: t.id,
    name: overrides?.name ?? t.name,
    weeklyMg: weekly,
    halfLifeDays: halfLife,
    aromatizable: overrides?.aromatizable ?? t.aromatizable,
    frontLoadWeeks: overrides?.frontLoadWeeks ?? (halfLife >= 1.5 ? 1 : 0),
    frontLoadMg:
      overrides?.frontLoadMg ??
      (halfLife >= 1.5 ? recommendedFrontLoadMg(weekly, halfLife) : null),
  };
}
