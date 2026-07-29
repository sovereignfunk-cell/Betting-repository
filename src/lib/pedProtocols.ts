/**
 * Dose-band training + nutrient protocols by PED family / specific compound.
 *
 * Anchors (educational — not medical advice; AAS use is illegal/unprescribed in many places):
 * - Bhasin et al. 2001 — testosterone enanthate 25→600 mg/wk linear FFM / strength dose-response
 *   https://pubmed.ncbi.nlm.nih.gov/11701431/
 * - ISSN Position Stand (Jäger et al. 2017) — protein 1.4–2.0 g/kg resistance-trained;
 *   elevated intakes used when anabolic drive / nitrogen retention is increased
 * - Examine.com protein guide — practical 1.6–2.7 g/kg across gain/loss contexts
 * - Compound practice literature: EQ lean/RBC + endurance; NPP/Deca recovery + protein;
 *   DHT-ders dryer/leaner macro bias
 *
 * Dose bands are labeled mg/week of the *labeled* ester product the user enters.
 */

import type { Goal, HormoneInput, PedCompound } from "./types";
import { evaluateGoalEfficacy, type GoalEfficacyEntry } from "./pedGoalEfficacy";
import { COMPOUND_LIBRARY } from "./compounds";

export type DoseBandId = "cruise" | "low" | "moderate" | "high" | "very_high";

export interface DoseBand {
  id: DoseBandId;
  label: string;
  /** Inclusive weekly mg range for this compound/family. */
  minMg: number;
  maxMg: number;
}

export interface CompoundProtocolProfile {
  compoundIds: string[]; // match compoundId or family key
  family: string;
  displayName: string;
  bands: DoseBand[];
  /** Per-band nutrient / training guidance. */
  byBand: Record<
    DoseBandId,
    {
      proteinPerKgBump: number;
      fatPerKgDelta: number;
      carbBias: number;
      zone2Factor: number;
      stairLevelBump: number;
      /** Extra weekly sets / intensity hint scale 0–1 */
      volumeTolerance: number;
      surplusBiasKcal: number; // added to lean-bulk surplus clamp preference
      nutrientNote: string;
      trainingNote: string;
    }
  >;
}

/** Shared testosterone ester bands (Bhasin-aligned anchors at 125 / 300 / 600). */
const TEST_BANDS: DoseBand[] = [
  { id: "cruise", label: "TRT / cruise", minMg: 1, maxMg: 200 },
  { id: "low", label: "Low blast", minMg: 201, maxMg: 350 },
  { id: "moderate", label: "Moderate blast", minMg: 351, maxMg: 500 },
  { id: "high", label: "High blast", minMg: 501, maxMg: 750 },
  { id: "very_high", label: "Very high", minMg: 751, maxMg: 5000 },
];

const EQ_BANDS: DoseBand[] = [
  { id: "cruise", label: "Very low / intro", minMg: 1, maxMg: 150 },
  { id: "low", label: "Lean / recomp", minMg: 151, maxMg: 300 },
  { id: "moderate", label: "Classic lean bulk", minMg: 301, maxMg: 500 },
  { id: "high", label: "Aggressive lean", minMg: 501, maxMg: 750 },
  { id: "very_high", label: "Very high", minMg: 751, maxMg: 5000 },
];

const NANDRO_BANDS: DoseBand[] = [
  { id: "cruise", label: "Joint / support", minMg: 1, maxMg: 150 },
  { id: "low", label: "Lean support", minMg: 151, maxMg: 250 },
  { id: "moderate", label: "Lean bulk", minMg: 251, maxMg: 400 },
  { id: "high", label: "Mass", minMg: 401, maxMg: 600 },
  { id: "very_high", label: "Very high", minMg: 601, maxMg: 5000 },
];

const TREN_BANDS: DoseBand[] = [
  { id: "cruise", label: "Micro", minMg: 1, maxMg: 100 },
  { id: "low", label: "Low", minMg: 101, maxMg: 200 },
  { id: "moderate", label: "Moderate", minMg: 201, maxMg: 350 },
  { id: "high", label: "High", minMg: 351, maxMg: 500 },
  { id: "very_high", label: "Very high", minMg: 501, maxMg: 5000 },
];

const DHT_BANDS: DoseBand[] = [
  { id: "cruise", label: "Low", minMg: 1, maxMg: 200 },
  { id: "low", label: "Lean polish", minMg: 201, maxMg: 350 },
  { id: "moderate", label: "Moderate", minMg: 351, maxMg: 500 },
  { id: "high", label: "High", minMg: 501, maxMg: 700 },
  { id: "very_high", label: "Very high", minMg: 701, maxMg: 5000 },
];

const ORAL_BANDS: DoseBand[] = [
  { id: "cruise", label: "Low", minMg: 1, maxMg: 20 },
  { id: "low", label: "Intro", minMg: 21, maxMg: 40 },
  { id: "moderate", label: "Standard", minMg: 41, maxMg: 60 },
  { id: "high", label: "High", minMg: 61, maxMg: 100 },
  { id: "very_high", label: "Very high", minMg: 101, maxMg: 5000 },
];

function bandFill(
  nutrientNote: Record<DoseBandId, string>,
  trainingNote: Record<DoseBandId, string>,
  nums: Record<
    DoseBandId,
    [number, number, number, number, number, number, number]
  >,
): CompoundProtocolProfile["byBand"] {
  const out = {} as CompoundProtocolProfile["byBand"];
  for (const id of Object.keys(nums) as DoseBandId[]) {
    const [p, f, c, z, s, v, sur] = nums[id]!;
    out[id] = {
      proteinPerKgBump: p,
      fatPerKgDelta: f,
      carbBias: c,
      zone2Factor: z,
      stairLevelBump: s,
      volumeTolerance: v,
      surplusBiasKcal: sur,
      nutrientNote: nutrientNote[id]!,
      trainingNote: trainingNote[id]!,
    };
  }
  return out;
}

export const COMPOUND_PROTOCOLS: CompoundProtocolProfile[] = [
  {
    compoundIds: [
      "test_e",
      "test_c",
      "test_p",
      "test_pp",
      "test_i",
      "test_d",
      "test_u",
      "test_u_castor",
      "test_susp",
      "sustanon",
    ],
    family: "testosterone",
    displayName: "Testosterone esters",
    bands: TEST_BANDS,
    byBand: bandFill(
      {
        cruise:
          "Near-physiologic — protein ~1.6–2.2 g/kg (ISSN); keep dietary fat for endogenous hormone support if truly TRT-only.",
        low: "Low blast — protein 2.0–2.4 g/kg; carbs fuel training; modest fat (~0.5–0.7 g/kg).",
        moderate:
          "Classic lean-bulk base (≈350–500 mg/wk; Bhasin 300 mg band) — high P+C, fat minimized when other AAS cover androgens; carbs 45–55%+ of cals.",
        high: "High test (≈500–750; toward Bhasin 600 mg) — protein 2.2–2.6 g/kg; majority carbs for glycogen; watch E2 / BP; keep fat at EFA floor.",
        very_high:
          "Very high test — diminishing returns vs sides (Bhasin dose-response still rises but risk climbs); max P+C, min fat, manage E2 tightly.",
      },
      {
        cruise: "Train as natural: progressive overload, 10–20 hard sets/muscle/wk.",
        low: "Slight volume bump OK; 2×/wk muscle frequency (PPL or Upper/Lower).",
        moderate:
          "Lean bulk: PPL or Upper/Lower, progressive overload, 12–20 sets/muscle; leave 1–3 RIR.",
        high: "Recovery allows higher tonnage — prioritize compounds + sleep; don’t junk-volume.",
        very_high: "Strength rises fast — auto-regulate; joints/CNS still limit volume.",
      },
      {
        // p, f, c, z, s, v, sur
        cruise: [0.05, 0.0, 0.4, 1.0, 0, 0.2, 0],
        low: [0.12, -0.1, 0.65, 1.02, 0.2, 0.35, 25],
        moderate: [0.18, -0.2, 0.78, 1.04, 0.4, 0.5, 40],
        high: [0.25, -0.28, 0.85, 1.06, 0.6, 0.65, 60],
        very_high: [0.3, -0.32, 0.9, 1.08, 0.8, 0.7, 80],
      },
    ),
  },
  {
    compoundIds: ["eq", "bold_cyp"],
    family: "boldenone",
    displayName: "Boldenone / EQ",
    bands: EQ_BANDS,
    byBand: bandFill(
      {
        cruise: "Intro EQ — carbs support RBC/aerobic work; protein standard enhanced.",
        low: "Lean/recomp EQ (≈150–300) — quality tissue; carbs + Zone 2 prioritized; low fat.",
        moderate:
          "Classic lean-bulk EQ (≈300–500 with test base) — steady lean gains; carbs majority; protein 2.2–2.6 g/kg.",
        high: "Higher EQ — more endurance/appetite; keep surplus tight on lean bulk; high carbs around Z2 + lifting.",
        very_high: "Very high EQ — long saturate; don’t force surplus; carbs for work capacity.",
      },
      {
        cruise: "Add easy Zone 2 2–3×/wk; keep lifting progressive.",
        low: "Zone 2 120–180 min/wk pairs well; Upper/Lower or PPL.",
        moderate:
          "Lean bulk staple with test: PPL/UL, Zone 2 2–4×/wk, compounds heavy; EQ favors work capacity not water-bloat bulk.",
        high: "Can handle more Z2 + volume; watch hematocrit/BP.",
        very_high: "Long ester — patience; volume only if recovery markers good.",
      },
      {
        cruise: [0.05, -0.05, 0.7, 1.03, 0.4, 0.3, -20],
        low: [0.1, -0.12, 0.8, 1.05, 0.7, 0.45, -30],
        moderate: [0.14, -0.18, 0.88, 1.08, 1.0, 0.55, -40],
        high: [0.16, -0.2, 0.9, 1.1, 1.2, 0.6, -50],
        very_high: [0.18, -0.22, 0.92, 1.12, 1.4, 0.65, -60],
      },
    ),
  },
  {
    compoundIds: ["npp"],
    family: "19nor",
    displayName: "Nandrolone Phenylpropionate (NPP)",
    bands: NANDRO_BANDS,
    byBand: bandFill(
      {
        cruise: "Joint/support dose — protein 2.0–2.4 g/kg; carbs around sessions.",
        low: "Lean support NPP (≈150–250) — elevate protein (nandrolone ↑ MPS / N-retention); carbs fill.",
        moderate:
          "Lean-bulk NPP (≈250–400, usually + test) — protein 2.2–3.0 g/kg; high carbs; min fat; peri-workout protein.",
        high: "Mass NPP — still prefer P+C; surplus can creep — keep lean-bulk surplus tight.",
        very_high: "Very high NPP — sides↑ (prolactin/libido); nutrition still P+C dominant.",
      },
      {
        cruise: "Use joint comfort to keep technique crisp; don’t suddenly spike volume.",
        low: "Slight volume tolerance↑; 2× frequency splits.",
        moderate:
          "Lean bulk: PPL or UL; volume 12–20 sets/muscle; NPP recovery helps but progressive overload still rules.",
        high: "Can push hypertrophy volume; deload if joints/prolactin symptoms.",
        very_high: "Auto-regulate; shorter blocks (NPP clears faster than Deca).",
      },
      {
        cruise: [0.08, -0.08, 0.7, 1.01, 0.1, 0.35, 10],
        low: [0.15, -0.12, 0.78, 1.02, 0.2, 0.5, 20],
        moderate: [0.22, -0.18, 0.85, 1.03, 0.3, 0.65, 30],
        high: [0.28, -0.2, 0.88, 1.04, 0.35, 0.75, 50],
        very_high: [0.32, -0.22, 0.9, 1.05, 0.4, 0.8, 70],
      },
    ),
  },
  {
    compoundIds: ["deca"],
    family: "19nor",
    displayName: "Nandrolone Decanoate (Deca)",
    bands: NANDRO_BANDS,
    byBand: bandFill(
      {
        cruise: "Low Deca — protein elevated; long ester needs patience on diet changes.",
        low: "Lean Deca — protein 2.2–2.8 g/kg; carbs support volume; fat low-moderate.",
        moderate:
          "Classic test+deca lean/mass — high protein (nandrolone N-retention); carbs majority; slow diet changes (long ester).",
        high: "Heavy Deca — P+C; expect water; lean-bulk surplus still small if goal is minimal fat.",
        very_high: "Very high Deca — long clearance; keep nutrients stable week-to-week.",
      },
      {
        cruise: "Long cycles (12–16+ wk) if used; train consistently.",
        low: "Joint comfort → quality compounds; UL/PPL.",
        moderate: "Steady volume progression over months; don’t rush front-end surplus.",
        high: "Strength/size climb; manage BP/prolactin; programmed deloads.",
        very_high: "Recovery high but sides dominate — smart volume > junk sets.",
      },
      {
        cruise: [0.08, -0.05, 0.65, 1.01, 0.1, 0.35, 15],
        low: [0.14, -0.1, 0.75, 1.02, 0.2, 0.5, 25],
        moderate: [0.2, -0.15, 0.82, 1.03, 0.25, 0.65, 40],
        high: [0.26, -0.18, 0.85, 1.04, 0.3, 0.75, 60],
        very_high: [0.3, -0.2, 0.88, 1.05, 0.35, 0.8, 80],
      },
    ),
  },
  {
    compoundIds: ["tren_a", "tren_e", "tren_hex"],
    family: "19nor",
    displayName: "Trenbolone esters",
    bands: TREN_BANDS,
    byBand: bandFill(
      {
        cruise: "Micro tren — still push carbs + protein; fat at EFA floor.",
        low: "Low tren — high P+C; appetite may drop — hit protein first.",
        moderate: "Moderate tren — max nutrient partitioning bias: min fat, high carbs around training.",
        high: "High tren — thermogenesis↑; don’t under-eat protein; carbs fuel intensity.",
        very_high: "Very high tren — sides dominate; nutrition still P+C; medical monitoring essential.",
      },
      {
        cruise: "Keep intensity high; shorter sessions if sleep suffers.",
        low: "Strength jumps — progressive overload; manage cardio carefully.",
        moderate: "PPL/UL with lower junk volume; Zone 2 stays conversational.",
        high: "CNS/conditioning tax — auto-regulate hard sets.",
        very_high: "Prioritize recovery markers over adding sets.",
      },
      {
        cruise: [0.12, -0.15, 0.85, 1.05, 0.5, 0.4, -40],
        low: [0.18, -0.22, 0.9, 1.08, 0.8, 0.5, -60],
        moderate: [0.25, -0.3, 0.93, 1.12, 1.1, 0.55, -80],
        high: [0.3, -0.35, 0.95, 1.15, 1.3, 0.5, -100],
        very_high: [0.32, -0.38, 0.95, 1.18, 1.5, 0.45, -120],
      },
    ),
  },
  {
    compoundIds: [
      "primo",
      "primo_oral",
      "mast_e",
      "mast_p",
      "dhb",
      "winstrol",
      "winstrol_oral",
      "winny_inj",
    ],
    family: "dht",
    displayName: "DHT derivatives (Primo / Mast / DHB / Winstrol)",
    bands: DHT_BANDS,
    byBand: bandFill(
      {
        cruise: "Hardening support — carbs for training look; protein steady; low fat OK.",
        low: "Lean polish — high carbs relative to fat; protein 2.0–2.4 g/kg.",
        moderate: "Dryer lean bulk adjunct — P+C dominant; minimal fat.",
        high: "High DHT-der — keep sodium/carbs strategic; protein high.",
        very_high: "Very high — lipids/joints matter; still min dietary fat beyond EFA.",
      },
      {
        cruise: "Pump work + compounds; maintain strength.",
        low: "Great with test lean bulk; UL/PPL.",
        moderate: "Emphasize controlled eccentrics; don’t chase water weight.",
        high: "Watch joints (esp. winny); prefer quality over volume spikes.",
        very_high: "Shorten high-volume blocks if joints complain.",
      },
      {
        cruise: [0.06, -0.1, 0.75, 1.02, 0.2, 0.35, -20],
        low: [0.1, -0.15, 0.82, 1.03, 0.3, 0.45, -30],
        moderate: [0.14, -0.2, 0.88, 1.04, 0.4, 0.5, -40],
        high: [0.16, -0.24, 0.9, 1.05, 0.45, 0.5, -50],
        very_high: [0.18, -0.26, 0.92, 1.06, 0.5, 0.45, -60],
      },
    ),
  },
  {
    compoundIds: [
      "anavar",
      "anadrol",
      "dbol",
      "tbol",
      "turinabol",
      "superdrol",
      "halo",
      "winstrol_oral",
      "epistane",
    ],
    family: "oral_17aa",
    displayName: "Oral 17α-alkylated",
    bands: ORAL_BANDS,
    byBand: bandFill(
      {
        cruise: "Low oral — protein prioritized; don’t crash fat below EFA (liver stress context).",
        low: "Intro oral — carbs around training; protein 2.2+ g/kg.",
        moderate: "Standard oral kick/finish — high P+C; keep fat modest not zero.",
        high: "High oral — appetite/water vary by drug; still P+C majority.",
        very_high: "Very high oral — short duration; nutrients support training not heroics.",
      },
      {
        cruise: "Use for session quality; don’t extend blindly.",
        low: "Strength/fullness bump — keep programmed progression.",
        moderate: "Front-load training intensity early in oral window.",
        high: "Shorter mesocycles; watch BP/stress.",
        very_high: "Minimize additive fatigue; prioritize compounds.",
      },
      {
        cruise: [0.08, 0.0, 0.7, 1.01, 0.1, 0.3, 10],
        low: [0.12, -0.02, 0.78, 1.02, 0.15, 0.4, 20],
        moderate: [0.16, -0.05, 0.85, 1.03, 0.2, 0.5, 40],
        high: [0.2, -0.05, 0.88, 1.04, 0.25, 0.55, 60],
        very_high: [0.22, -0.05, 0.9, 1.05, 0.3, 0.55, 80],
      },
    ),
  },
  {
    compoundIds: ["ment_a", "ment_e"],
    family: "19nor",
    displayName: "MENT / Trestolone esters",
    bands: TREN_BANDS, // similar potency banding (mg/wk lower than test)
    byBand: bandFill(
      {
        cruise: "Micro MENT — potent; carbs + protein; watch E2.",
        low: "Low MENT — high nutrient partitioning; protein first if appetite dips.",
        moderate: "Moderate MENT — P+C majority; E2 complex (aromatizes).",
        high: "High MENT — strong growth/recomp; sides↑; min fat.",
        very_high: "Very high MENT — risk-dominant; short blocks only.",
      },
      {
        cruise: "Keep intensity; shorter sessions if sleep suffers.",
        low: "Progressive overload; manage cardio carefully.",
        moderate: "PPL/UL; auto-regulate; Zone 2 conversational.",
        high: "CNS tax — prioritize compounds over junk volume.",
        very_high: "Recovery markers rule volume.",
      },
      {
        cruise: [0.12, -0.12, 0.82, 1.04, 0.4, 0.4, -20],
        low: [0.18, -0.18, 0.88, 1.06, 0.6, 0.5, -30],
        moderate: [0.24, -0.25, 0.92, 1.08, 0.8, 0.55, -40],
        high: [0.28, -0.3, 0.94, 1.1, 1.0, 0.5, -50],
        very_high: [0.3, -0.32, 0.95, 1.12, 1.1, 0.45, -60],
      },
    ),
  },
  {
    compoundIds: ["arimidex", "aromasin"],
    family: "ancillary",
    displayName: "Aromatase inhibitors (ancillary)",
    bands: [
      { id: "cruise", label: "Micro / PRN", minMg: 0.1, maxMg: 1.5 },
      { id: "low", label: "Low", minMg: 1.51, maxMg: 3.5 },
      { id: "moderate", label: "Moderate", minMg: 3.51, maxMg: 7 },
      { id: "high", label: "High", minMg: 7.01, maxMg: 14 },
      { id: "very_high", label: "Very high", minMg: 14.01, maxMg: 5000 },
    ],
    byBand: bandFill(
      {
        cruise:
          "Lowest effective AI — do not front-load; crash risk. Fat still needs EFA floor.",
        low: "Lab-guided low AI — keep dietary fat from going to zero (hormones/lipids).",
        moderate: "Moderate AI — ensure E2 not crashed; protein + carbs still drive macros.",
        high: "High AI often overshoot — prefer labs; nutrition can’t fix crashed E2.",
        very_high: "Very high AI — typically excessive; educational flag only.",
      },
      {
        cruise: "Train normally; joints/mood are E2 feedback.",
        low: "Watch joint dryness / mood as titration signals.",
        moderate: "Don’t add volume expecting AI to ‘dry you out’.",
        high: "Back off AI before blaming training.",
        very_high: "Prioritize getting E2 into range over programming tweaks.",
      },
      {
        // AI shouldn't push enhanced macros hard — slight fat floor protection
        cruise: [0, 0.05, 0.5, 1.0, 0, 0.2, 0],
        low: [0, 0.05, 0.5, 1.0, 0, 0.2, 0],
        moderate: [0.02, 0.08, 0.55, 1.0, 0, 0.2, 0],
        high: [0.02, 0.1, 0.55, 1.0, 0, 0.15, 0],
        very_high: [0.02, 0.1, 0.55, 1.0, 0, 0.1, 0],
      },
    ),
  },
];

export function findProtocolProfile(
  compoundId: string,
  family: string,
): CompoundProtocolProfile | null {
  const byId = COMPOUND_PROTOCOLS.find((p) => p.compoundIds.includes(compoundId));
  if (byId) return byId;
  return COMPOUND_PROTOCOLS.find((p) => p.family === family) ?? null;
}

export function resolveDoseBand(
  profile: CompoundProtocolProfile,
  weeklyMg: number,
): DoseBand {
  const mg = Math.max(0, weeklyMg);
  for (const b of profile.bands) {
    if (mg >= b.minMg && mg <= b.maxMg) return b;
  }
  return profile.bands[profile.bands.length - 1]!;
}

export interface CompoundDoseInsight {
  compoundId: string;
  name: string;
  weeklyMg: number;
  band: DoseBand;
  nutrientNote: string;
  trainingNote: string;
  goalEfficacy: GoalEfficacyEntry;
  proteinPerKgBump: number;
  fatPerKgDelta: number;
  carbBias: number;
  zone2Factor: number;
  stairLevelBump: number;
  volumeTolerance: number;
  surplusBiasKcal: number;
}

export function analyzeCompoundDose(
  c: PedCompound,
  goal: Goal = "maintain",
): CompoundDoseInsight | null {
  if (c.weeklyMg <= 0 && c.family !== "ancillary") return null;
  // Ancillaries may be dosed in small daily mg — treat weeklyMg as entered
  if (c.weeklyMg <= 0) return null;
  const profile = findProtocolProfile(c.compoundId, c.family);
  if (!profile) return null;
  const band = resolveDoseBand(profile, c.weeklyMg);
  const cfg = profile.byBand[band.id];
  const goalEfficacy = evaluateGoalEfficacy(
    c.compoundId,
    c.family,
    band.id,
    goal,
  );
  return {
    compoundId: c.compoundId,
    name: c.name,
    weeklyMg: c.weeklyMg,
    band,
    nutrientNote: `${c.name} @ ${c.weeklyMg} mg/wk (${band.label}): ${cfg.nutrientNote}`,
    trainingNote: `${c.name} (${band.label}): ${cfg.trainingNote}`,
    goalEfficacy,
    proteinPerKgBump: cfg.proteinPerKgBump,
    fatPerKgDelta: cfg.fatPerKgDelta,
    carbBias: cfg.carbBias,
    zone2Factor: cfg.zone2Factor,
    stairLevelBump: cfg.stairLevelBump,
    volumeTolerance: cfg.volumeTolerance,
    surplusBiasKcal: cfg.surplusBiasKcal,
  };
}

export type CycleArchetypeId =
  | "natural"
  | "test_only"
  | "test_eq_lean"
  | "test_nandro_lean"
  | "test_eq_nandro_lean"
  | "test_tren"
  | "dht_polish"
  | "mixed_enhanced";

export interface CycleProtocol {
  archetype: CycleArchetypeId;
  title: string;
  summary: string;
  insights: CompoundDoseInsight[];
  /** Aggregated biases (dose-weighted). */
  proteinPerKgBump: number;
  fatPerKgDelta: number;
  carbBias: number;
  zone2Factor: number;
  stairLevelBump: number;
  volumeTolerance: number;
  surplusBiasKcal: number;
  nutrientNotes: string[];
  trainingNotes: string[];
  /** Per-compound goal efficacy lines. */
  efficacyNotes: string[];
  /** Mean goal-fit score across stack (1–5). */
  meanGoalScore: number;
}

function detectArchetype(insights: CompoundDoseInsight[]): {
  id: CycleArchetypeId;
  title: string;
  summary: string;
} {
  const ids = new Set(insights.map((i) => i.compoundId));
  const hasTest = [...ids].some((id) => id.startsWith("test") || id === "sustanon");
  const hasEq = ids.has("eq") || ids.has("bold_cyp");
  const hasNandro = ids.has("npp") || ids.has("deca");
  const hasTren = [...ids].some((id) => id.startsWith("tren"));
  const hasDht = insights.some((i) =>
    ["primo", "mast_e", "mast_p", "dhb", "winstrol", "winstrol_oral"].includes(i.compoundId),
  );

  if (insights.length === 0) {
    return {
      id: "natural",
      title: "Natural",
      summary: "No PED stack — ISSN-style protein and progressive training.",
    };
  }
  if (hasTest && hasEq && hasNandro) {
    return {
      id: "test_eq_nandro_lean",
      title: "Test + EQ + Nandrolone lean bulk",
      summary:
        "Test base + EQ (lean/RBC/endurance) + NPP/Deca (recovery/protein drive). Keep surplus small, carbs high for Z2 + lifting, protein elevated for 19-nor, fat minimal.",
    };
  }
  if (hasTest && hasEq) {
    return {
      id: "test_eq_lean",
      title: "Test + EQ lean cycle",
      summary:
        "Classic quality lean stack — EQ favors steady tissue + work capacity; carbs + Zone 2; tight surplus on slow lean bulk.",
    };
  }
  if (hasTest && hasNandro) {
    return {
      id: "test_nandro_lean",
      title: "Test + Nandrolone lean/mass",
      summary:
        "Test base + NPP/Deca — elevate protein for nandrolone MPS/N-retention; PPL or Upper/Lower; moderate carbs; control surplus for lean bulk.",
    };
  }
  if (hasTren) {
    return {
      id: "test_tren",
      title: "Tren-inclusive stack",
      summary:
        "Strong partitioning — majority P+C, EFA-floor fat; auto-regulate training; Zone 2 stays truly aerobic.",
    };
  }
  if (hasTest && insights.length === 1) {
    return {
      id: "test_only",
      title: "Testosterone-only",
      summary:
        "Dose-band follows Bhasin-style response (more mg → more FFM capacity) — match protein/carbs up, manage E2, progressive overload.",
    };
  }
  if (hasDht && !hasTren) {
    return {
      id: "dht_polish",
      title: "DHT-derivative lean polish",
      summary: "Dryer look bias — carbs for training, low fat, steady compounds.",
    };
  }
  return {
    id: "mixed_enhanced",
    title: "Enhanced mixed stack",
    summary: "Dose-weighted nutrient/training biases from each compound’s weekly mg band.",
  };
}

/**
 * Full cycle protocol from the user’s selected compounds + weekly doses + goal.
 */
export function buildCycleProtocol(
  hormones: HormoneInput,
  goal: Goal,
): CycleProtocol {
  if (!hormones.enabled || hormones.compounds.length === 0) {
    return {
      archetype: "natural",
      title: "Natural",
      summary: "No PED stack — balanced macros; progressive resistance + Zone 2 as entered.",
      insights: [],
      proteinPerKgBump: 0,
      fatPerKgDelta: 0,
      carbBias: 0.35,
      zone2Factor: 1,
      stairLevelBump: 0,
      volumeTolerance: 0.25,
      surplusBiasKcal: 0,
      nutrientNotes: [
        "Natural: protein ~1.6–2.2 g/kg (ISSN/Examine range); fat ~0.7–0.9 g/kg; carbs fill.",
      ],
      trainingNotes: [
        "Natural: PPL or Upper/Lower, progressive overload, 10–20 hard sets/muscle/week.",
      ],
      efficacyNotes: [
        `Goal ${goal.replace(/_/g, " ")} — natural training + nutrition adherence dominate outcomes.`,
      ],
      meanGoalScore: 3,
    };
  }

  const insights = hormones.compounds
    .map((c) => analyzeCompoundDose(c, goal))
    .filter((x): x is CompoundDoseInsight => x != null);

  if (insights.length === 0) {
    return buildCycleProtocol({ ...hormones, enabled: false }, goal);
  }

  // Dose-weighted average (weight = weekly mg)
  let wSum = 0;
  let proteinPerKgBump = 0;
  let fatPerKgDelta = 0;
  let carbBias = 0;
  let zone2Factor = 0;
  let stairLevelBump = 0;
  let volumeTolerance = 0;
  let surplusBiasKcal = 0;
  let scoreSum = 0;

  for (const i of insights) {
    const w = Math.max(1, i.weeklyMg);
    wSum += w;
    proteinPerKgBump += i.proteinPerKgBump * w;
    fatPerKgDelta += i.fatPerKgDelta * w;
    carbBias += i.carbBias * w;
    zone2Factor += i.zone2Factor * w;
    stairLevelBump += i.stairLevelBump * w;
    volumeTolerance += i.volumeTolerance * w;
    surplusBiasKcal += i.surplusBiasKcal * w;
    scoreSum += i.goalEfficacy.score * w;
  }

  proteinPerKgBump /= wSum;
  fatPerKgDelta /= wSum;
  carbBias /= wSum;
  zone2Factor /= wSum;
  stairLevelBump /= wSum;
  volumeTolerance /= wSum;
  surplusBiasKcal /= wSum;
  const meanGoalScore = Math.round((scoreSum / wSum) * 10) / 10;

  // Goal overlays
  if (goal === "slow_lean_bulk") {
    surplusBiasKcal -= 40; // tighter
    carbBias = Math.min(0.95, carbBias + 0.05);
    fatPerKgDelta -= 0.05;
  } else if (goal === "aggressive_bulk") {
    surplusBiasKcal += 80;
  } else if (goal === "cut" || goal === "aggressive_cut") {
    proteinPerKgBump += 0.1;
    surplusBiasKcal -= 100;
  }

  const arch = detectArchetype(insights);
  const nutrientNotes = [
    `Cycle: ${arch.title}.`,
    arch.summary,
    ...insights.map((i) => i.nutrientNote),
  ];
  const trainingNotes = [
    goal === "slow_lean_bulk"
      ? "Goal slow lean bulk — prefer PPL or Upper/Lower, small surplus, progressive overload without dirty bulk volume."
      : `Goal ${goal.replace(/_/g, " ")} — match volume to recovery from your dose bands.`,
    ...insights.map((i) => i.trainingNote),
  ];
  const efficacyNotes = insights.map(
    (i) =>
      `${i.name} @ ${i.weeklyMg} mg/wk (${i.band.label}) × ${goal.replace(/_/g, " ")}: ${i.goalEfficacy.score}/5 — ${i.goalEfficacy.useCase}`,
  );

  return {
    archetype: arch.id,
    title: arch.title,
    summary: arch.summary,
    insights,
    proteinPerKgBump: Math.min(0.55, proteinPerKgBump),
    fatPerKgDelta: Math.max(-0.45, fatPerKgDelta),
    carbBias: Math.min(0.95, Math.max(0.35, carbBias)),
    zone2Factor: Math.min(1.22, Math.max(1, zone2Factor)),
    stairLevelBump: Math.round(stairLevelBump * 10) / 10,
    volumeTolerance: Math.min(1, Math.max(0, volumeTolerance)),
    surplusBiasKcal: Math.round(surplusBiasKcal),
    nutrientNotes,
    trainingNotes,
    efficacyNotes,
    meanGoalScore,
  };
}

/**
 * Ensure every library compound (except blank custom) resolves a protocol profile.
 */
export function coverageReport(): {
  covered: string[];
  missing: string[];
} {
  const covered: string[] = [];
  const missing: string[] = [];
  for (const c of COMPOUND_LIBRARY) {
    if (c.id === "custom") continue;
    const p = findProtocolProfile(c.id, c.family);
    if (p) covered.push(c.id);
    else missing.push(c.id);
  }
  return { covered, missing };
}
