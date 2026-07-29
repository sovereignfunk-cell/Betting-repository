/**
 * Stack-aware effects from the compounds the user actually selected.
 * Uses dose-band protocols (pedProtocols) for nutrient / Zone 2 / training biases.
 * Educational only — not medical advice.
 */

import type { Goal, HormoneInput, PedCompound } from "./types";
import {
  buildCycleProtocol,
  type CycleProtocol,
} from "./pedProtocols";

export function weeklyAndrogenLoad(hormones: HormoneInput): number {
  if (!hormones.enabled) return 0;
  return hormones.compounds.reduce((s, c) => s + c.androgenWeight * c.weeklyMg, 0);
}

export function isEnhanced(hormones: HormoneInput): boolean {
  return hormones.enabled && weeklyAndrogenLoad(hormones) >= 50;
}

export interface StackEffects {
  enhanced: boolean;
  androgenLoad: number;
  /** Multiplies Zone 2 net kcal (thermogenesis / work capacity). */
  zone2Factor: number;
  /** Added to recommended StairMaster level. */
  stairLevelBump: number;
  /** Added to protein g/kg BW (and scaled into FFM targets). */
  proteinPerKgBump: number;
  /** Added to fat g/kg (usually negative when enhanced). */
  fatPerKgDelta: number;
  /** 0–1: how hard to push remaining calories into carbs. */
  carbBias: number;
  /** Soft ceiling on fat as % of calories when enhanced. */
  maxFatCaloriePct: number;
  /** Applied to lean-bulk / bulk surplus preference (kcal). */
  surplusBiasKcal: number;
  /** 0–1 recovery / volume tolerance from dose bands. */
  volumeTolerance: number;
  cycleTitle: string;
  cycleArchetype: string;
  cycleSummary: string;
  trainingNotes: string[];
  efficacyNotes: string[];
  meanGoalScore: number;
  notes: string[];
  protocol: CycleProtocol;
}

/**
 * Derive metabolic / macro biases from live stack doses + goal.
 * Prefer dose-band protocols (Test / EQ / NPP / Tren / DHT / orals).
 */
export function analyzeStackEffects(
  hormones: HormoneInput,
  goal: Goal = "maintain",
): StackEffects {
  const androgenLoad = weeklyAndrogenLoad(hormones);
  const protocol = buildCycleProtocol(hormones, goal);
  const enhanced = hormones.enabled && androgenLoad >= 50;

  if (!enhanced) {
    return {
      enhanced: false,
      androgenLoad,
      zone2Factor: 1,
      stairLevelBump: 0,
      proteinPerKgBump: 0,
      fatPerKgDelta: 0,
      carbBias: 0.35,
      maxFatCaloriePct: 0.3,
      surplusBiasKcal: 0,
      volumeTolerance: protocol.volumeTolerance,
      cycleTitle: protocol.title,
      cycleArchetype: protocol.archetype,
      cycleSummary: protocol.summary,
      trainingNotes: protocol.trainingNotes.slice(0, 4),
      efficacyNotes: protocol.efficacyNotes.slice(0, 4),
      meanGoalScore: protocol.meanGoalScore,
      notes: [
        "Natural — balanced macros; dietary fat supports endogenous hormones.",
        ...protocol.nutrientNotes.slice(0, 2),
      ],
      protocol,
    };
  }

  // Soft fat ceiling from carb bias / leanness of stack
  let maxFatCaloriePct = 0.18;
  if (protocol.carbBias >= 0.9) maxFatCaloriePct = 0.14;
  else if (protocol.carbBias >= 0.8) maxFatCaloriePct = 0.16;
  else if (protocol.carbBias >= 0.7) maxFatCaloriePct = 0.18;
  else maxFatCaloriePct = 0.2;

  // Tren / very lean stacks tighten further
  const hasTren = protocol.insights.some((i) => i.compoundId.startsWith("tren"));
  if (hasTren) maxFatCaloriePct = Math.min(maxFatCaloriePct, 0.15);

  const notes = [
    "Enhanced (exogenous androgens) — majority of calories from protein + carbs; dietary fat minimized to EFA needs.",
    `Cycle: ${protocol.title}. ${protocol.summary}`,
    ...protocol.nutrientNotes.filter((n) => !n.startsWith("Cycle:")).slice(0, 6),
  ];

  return {
    enhanced: true,
    androgenLoad,
    zone2Factor: protocol.zone2Factor,
    stairLevelBump: protocol.stairLevelBump,
    proteinPerKgBump: protocol.proteinPerKgBump,
    fatPerKgDelta: protocol.fatPerKgDelta,
    carbBias: protocol.carbBias,
    maxFatCaloriePct: Math.max(0.12, Math.min(0.22, maxFatCaloriePct)),
    surplusBiasKcal: protocol.surplusBiasKcal,
    volumeTolerance: protocol.volumeTolerance,
    cycleTitle: protocol.title,
    cycleArchetype: protocol.archetype,
    cycleSummary: protocol.summary,
    trainingNotes: protocol.trainingNotes.slice(0, 5),
    efficacyNotes: protocol.efficacyNotes.slice(0, 8),
    meanGoalScore: protocol.meanGoalScore,
    notes,
    protocol,
  };
}

/** @deprecated tag helper kept for tests / debugging */
export function compoundTags(c: PedCompound): string[] {
  const id = c.compoundId.toLowerCase();
  const tags: string[] = [];
  if (id.startsWith("tren") || id.includes("tren")) tags.push("tren");
  if (id === "eq" || id.startsWith("bold") || id.includes("equipoise")) tags.push("eq");
  if (id === "npp" || id === "deca" || id.includes("nandro")) tags.push("nandro");
  if (id.startsWith("test") || id === "sustanon") tags.push("test");
  if (
    id.startsWith("primo") ||
    id.startsWith("mast") ||
    id.startsWith("dhb") ||
    id.includes("winstrol") ||
    id.includes("stanozolol")
  ) {
    tags.push("dht");
  }
  if (id.includes("ment") || id.includes("torsion")) tags.push("ment");
  if (c.family === "oral_17aa" || c.family === "oral_non_17aa") tags.push("oral");
  if (c.aromatizable) tags.push("aromatizable");
  return tags;
}
