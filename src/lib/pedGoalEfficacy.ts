/**
 * Goal × PED family/compound × dose-band efficacy & use-case matrix.
 * Scores 1–5 = poor→excellent fit for that goal at that dose band.
 * Educational modeling only — not medical advice / not a recommendation to use AAS.
 */

import type { Goal } from "./types";

export type DoseBandId = "cruise" | "low" | "moderate" | "high" | "very_high";

export type EfficacyScore = 1 | 2 | 3 | 4 | 5;

export interface GoalEfficacyEntry {
  score: EfficacyScore;
  useCase: string;
}

/** Family-level defaults per goal (before band + compound overrides). */
const FAMILY_GOAL_BASE: Record<string, Record<Goal, GoalEfficacyEntry>> = {
  testosterone: {
    aggressive_cut: {
      score: 4,
      useCase: "Test base preserves muscle in deep deficit; manage E2; keep protein high.",
    },
    cut: {
      score: 5,
      useCase: "Excellent cut base — muscle retention + training quality.",
    },
    recomp: {
      score: 5,
      useCase: "Ideal recomp androgen base at moderate doses.",
    },
    maintain: {
      score: 5,
      useCase: "TRT/cruise or low blast maintains FFM / mood / libido context.",
    },
    slow_lean_bulk: {
      score: 5,
      useCase: "Classic lean-bulk base (Bhasin dose-response) — match carbs to training.",
    },
    bulk: {
      score: 5,
      useCase: "Strong mass base; higher doses ↑ FFM capacity but also E2/BP risk.",
    },
    aggressive_bulk: {
      score: 4,
      useCase: "Supports large surplus growth; sides and fat gain rise with dose.",
    },
  },
  boldenone: {
    aggressive_cut: {
      score: 3,
      useCase: "EQ can aid conditioning/appetite quirks; not a primary cutting AAS.",
    },
    cut: {
      score: 4,
      useCase: "Lean cut adjunct — RBC/work capacity; watch hematocrit.",
    },
    recomp: {
      score: 5,
      useCase: "Excellent recomp/lean look with test base.",
    },
    maintain: {
      score: 3,
      useCase: "Overkill for pure maintain; cruise usually test-only.",
    },
    slow_lean_bulk: {
      score: 5,
      useCase: "Best-in-class lean-bulk adjunct — quality tissue + Z2 capacity.",
    },
    bulk: {
      score: 4,
      useCase: "Steady lean mass; slower than wet compounds — patience on long ester.",
    },
    aggressive_bulk: {
      score: 3,
      useCase: "Not ideal for dirty bulk — EQ favors quality over scale weight.",
    },
  },
  nandrolone: {
    aggressive_cut: {
      score: 2,
      useCase: "Nandrolone is wetter — poor primary cut choice; low support doses only.",
    },
    cut: {
      score: 3,
      useCase: "Low-dose joint support possible; prefer dryer agents for hard cuts.",
    },
    recomp: {
      score: 4,
      useCase: "NPP (shorter) can work for recomp; Deca slower to dial.",
    },
    maintain: {
      score: 3,
      useCase: "Unnecessary for maintain beyond joint comfort experiments.",
    },
    slow_lean_bulk: {
      score: 5,
      useCase: "NPP excellent lean-bulk partner to test — protein drive + recovery.",
    },
    bulk: {
      score: 5,
      useCase: "Classic test+deca/NPP mass — elevate protein; control prolactin.",
    },
    aggressive_bulk: {
      score: 4,
      useCase: "High mass potential; water/fat creep if surplus is huge.",
    },
  },
  trenbolone: {
    aggressive_cut: {
      score: 5,
      useCase: "Strong partitioning in deficit — sides dominate risk; medical monitoring essential.",
    },
    cut: {
      score: 5,
      useCase: "High cut efficacy; keep carbs for intensity, fat at EFA floor.",
    },
    recomp: {
      score: 5,
      useCase: "Best-in-class recomp androgen for many — auto-regulate volume.",
    },
    maintain: {
      score: 2,
      useCase: "Overkill / high risk for simple maintain.",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Can lean bulk if surplus tiny; appetite often falls — hit protein.",
    },
    bulk: {
      score: 3,
      useCase: "Not a classic wet bulker; nutrient partitioning ≠ easy surplus eating.",
    },
    aggressive_bulk: {
      score: 2,
      useCase: "Poor fit for dirty bulk goals.",
    },
  },
  ment: {
    aggressive_cut: {
      score: 4,
      useCase: "Potent androgen — muscle retention; estrogenic/progestogenic complexity.",
    },
    cut: {
      score: 4,
      useCase: "Strong cut/recomp tool at controlled doses.",
    },
    recomp: {
      score: 5,
      useCase: "High recomp efficacy — glycogen/fullness; manage E2 carefully.",
    },
    maintain: {
      score: 2,
      useCase: "Unnecessary for maintain.",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Effective lean gains if dose and E2 controlled.",
    },
    bulk: {
      score: 4,
      useCase: "Strong growth; water/E2 management critical.",
    },
    aggressive_bulk: {
      score: 3,
      useCase: "Growth yes — sides and monitoring burden high.",
    },
  },
  dht: {
    aggressive_cut: {
      score: 5,
      useCase: "Dryer look / hardening in deep cuts (esp. Mast/Winny) — watch lipids/joints.",
    },
    cut: {
      score: 5,
      useCase: "Excellent cut polish with test base.",
    },
    recomp: {
      score: 5,
      useCase: "Primo/Mast shine for recomp aesthetics.",
    },
    maintain: {
      score: 3,
      useCase: "Optional cosmetic — not required for maintain.",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Primo especially — quality lean bulk adjunct.",
    },
    bulk: {
      score: 3,
      useCase: "Less mass than 19-nors/test high; more quality.",
    },
    aggressive_bulk: {
      score: 2,
      useCase: "Not primary dirty-bulk agents.",
    },
  },
  oral_17aa: {
    aggressive_cut: {
      score: 3,
      useCase: "Short finish possible (e.g. var/winny) — hepatotoxicity limits duration.",
    },
    cut: {
      score: 4,
      useCase: "Var/winny common cut orals — keep cycles short; protein high.",
    },
    recomp: {
      score: 4,
      useCase: "Kick/finish for recomp look — short windows.",
    },
    maintain: {
      score: 1,
      useCase: "Avoid orals for simple maintain.",
    },
    slow_lean_bulk: {
      score: 3,
      useCase: "Dbol/Anadrol kickstarts possible — liver risk; prefer injectables for length.",
    },
    bulk: {
      score: 4,
      useCase: "Classic oral kick (dbol/anadrol) — short; high P+C.",
    },
    aggressive_bulk: {
      score: 4,
      useCase: "Appetite/strength kick — still short duration.",
    },
  },
  oral_non_17aa: {
    aggressive_cut: {
      score: 3,
      useCase: "Milder oral options — still not risk-free.",
    },
    cut: {
      score: 3,
      useCase: "Situational cut adjunct.",
    },
    recomp: {
      score: 3,
      useCase: "Mild recomp support.",
    },
    maintain: {
      score: 1,
      useCase: "Skip for maintain.",
    },
    slow_lean_bulk: {
      score: 3,
      useCase: "Minor lean support only.",
    },
    bulk: {
      score: 3,
      useCase: "Limited vs stronger orals/injectables.",
    },
    aggressive_bulk: {
      score: 2,
      useCase: "Weak primary choice.",
    },
  },
  ancillary: {
    aggressive_cut: {
      score: 4,
      useCase: "AI only if E2 elevated — crashing E2 harms cuts (joints/mood).",
    },
    cut: {
      score: 4,
      useCase: "Titrate AI from labs, not prevention.",
    },
    recomp: {
      score: 4,
      useCase: "E2 management supports training quality.",
    },
    maintain: {
      score: 3,
      useCase: "TRT context — lowest effective AI if needed.",
    },
    slow_lean_bulk: {
      score: 4,
      useCase: "Control E2 so carbs/glycogen work without bloat/BP spikes.",
    },
    bulk: {
      score: 4,
      useCase: "Higher aromatization risk on blast — still avoid AI front-load.",
    },
    aggressive_bulk: {
      score: 3,
      useCase: "E2 rises with surplus + dose — lab-guided only.",
    },
  },
};

/** Band adjusts efficacy: cruise weaker for blast goals; very_high worse for lean/health-sensitive goals. */
const BAND_GOAL_DELTA: Record<DoseBandId, Partial<Record<Goal, number>>> = {
  cruise: {
    aggressive_cut: -1,
    cut: -1,
    recomp: -1,
    slow_lean_bulk: -2,
    bulk: -2,
    aggressive_bulk: -2,
    maintain: 1,
  },
  low: {
    aggressive_bulk: -1,
    maintain: 0,
  },
  moderate: {
    slow_lean_bulk: 1,
    recomp: 1,
    cut: 0,
  },
  high: {
    slow_lean_bulk: -1,
    maintain: -2,
    aggressive_cut: 0,
    bulk: 1,
    aggressive_bulk: 1,
  },
  very_high: {
    slow_lean_bulk: -2,
    recomp: -1,
    maintain: -2,
    cut: -1,
    aggressive_bulk: 1,
    bulk: 1,
  },
};

/** Compound-specific goal overrides (replace family base for that goal). */
const COMPOUND_GOAL_OVERRIDE: Partial<
  Record<string, Partial<Record<Goal, GoalEfficacyEntry>>>
> = {
  eq: {
    slow_lean_bulk: {
      score: 5,
      useCase: "EQ + test = classic quality lean bulk; carbs + Zone 2; tight surplus.",
    },
    aggressive_bulk: {
      score: 2,
      useCase: "EQ fights dirty bulk aesthetics — prefer for lean phases.",
    },
  },
  npp: {
    slow_lean_bulk: {
      score: 5,
      useCase: "NPP clears faster than Deca — dial lean bulk weekly; protein 2.2–3.0 g/kg.",
    },
    recomp: {
      score: 4,
      useCase: "Shorter ester helps recomp titration vs Deca.",
    },
  },
  deca: {
    slow_lean_bulk: {
      score: 4,
      useCase: "Works but long ester — change diet slowly; great for longer mass blocks.",
    },
    aggressive_cut: {
      score: 1,
      useCase: "Avoid Deca as cut primary — water + long clearance.",
    },
  },
  tren_a: {
    recomp: {
      score: 5,
      useCase: "Tren A — fast on/off for recomp blocks; still high-risk.",
    },
  },
  anavar: {
    cut: {
      score: 5,
      useCase: "Var — common hardening oral; short; protein prioritized.",
    },
    slow_lean_bulk: {
      score: 3,
      useCase: "Mild lean oral — injectable base matters more.",
    },
  },
  dbol: {
    bulk: {
      score: 5,
      useCase: "Classic strength/glycogen kick — short; high carbs.",
    },
    cut: {
      score: 2,
      useCase: "Wet oral — poor cut choice.",
    },
  },
  anadrol: {
    aggressive_bulk: {
      score: 5,
      useCase: "Anadrol — rapid strength/appetite; short; BP/liver watch.",
    },
    cut: {
      score: 1,
      useCase: "Avoid for cuts.",
    },
  },
  winstrol_oral: {
    aggressive_cut: {
      score: 4,
      useCase: "Winny finish — joints/lipids; keep short.",
    },
  },
  winny_inj: {
    cut: {
      score: 4,
      useCase: "Injectable winny — dryer look; joint dryness risk.",
    },
  },
  primo: {
    slow_lean_bulk: {
      score: 5,
      useCase: "Primo — premium lean-bulk DHT-der with test.",
    },
  },
  mast_e: {
    cut: {
      score: 5,
      useCase: "Masteron — hardness/anti-estrogenic feel in cuts.",
    },
  },
  ment_a: {
    recomp: {
      score: 5,
      useCase: "MENT acetate — potent recomp; E2 complex.",
    },
  },
};

function clampScore(n: number): EfficacyScore {
  return Math.min(5, Math.max(1, Math.round(n))) as EfficacyScore;
}

function familyKey(family: string, compoundId: string): string {
  if (compoundId.startsWith("tren")) return "trenbolone";
  if (compoundId.startsWith("ment")) return "ment";
  if (compoundId === "npp" || compoundId === "deca") return "nandrolone";
  if (family === "19nor") {
    if (compoundId.startsWith("tren")) return "trenbolone";
    if (compoundId.startsWith("ment")) return "ment";
    return "nandrolone";
  }
  if (family === "boldenone") return "boldenone";
  if (family === "testosterone") return "testosterone";
  if (family === "dht") return "dht";
  if (family === "oral_17aa") return "oral_17aa";
  if (family === "oral_non_17aa") return "oral_non_17aa";
  if (family === "ancillary") return "ancillary";
  return family;
}

export function evaluateGoalEfficacy(
  compoundId: string,
  family: string,
  bandId: DoseBandId,
  goal: Goal,
): GoalEfficacyEntry {
  const fk = familyKey(family, compoundId);
  const override = COMPOUND_GOAL_OVERRIDE[compoundId]?.[goal];
  const base =
    override ??
    FAMILY_GOAL_BASE[fk]?.[goal] ??
    ({
      score: 3,
      useCase: "General enhanced support — match protein/carbs to goal; monitor health markers.",
    } satisfies GoalEfficacyEntry);

  const delta = BAND_GOAL_DELTA[bandId]?.[goal] ?? 0;
  const score = clampScore(base.score + delta);
  const bandNote =
    delta !== 0
      ? ` Dose band (${bandId.replace(/_/g, " ")}) adjusts fit to ${score}/5.`
      : ` Fit ${score}/5 at this dose band.`;

  return {
    score,
    useCase: `${base.useCase}${bandNote}`,
  };
}

export function allGoals(): Goal[] {
  return [
    "aggressive_cut",
    "cut",
    "recomp",
    "maintain",
    "slow_lean_bulk",
    "bulk",
    "aggressive_bulk",
  ];
}
