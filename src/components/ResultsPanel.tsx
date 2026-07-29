import type { Breakdown, Goal } from "../lib/types";
import { GOAL_OPTIONS, bmrMethodLabel, type BmrMethod } from "../lib/tdee";

export function ResultsPanel({
  breakdown,
  goal,
  onGoalChange,
  hormoneEnabled,
}: {
  breakdown: Breakdown;
  goal: Goal;
  onGoalChange: (g: Goal) => void;
  hormoneEnabled: boolean;
}) {
  const methodLabel = bmrMethodLabel(breakdown.bmrMethod as BmrMethod);
  const goalMeta = GOAL_OPTIONS.find((g) => g.id === goal);

  const rows = [
    { label: "RMR / BMR", value: breakdown.bmr, detail: methodLabel },
    ...(hormoneEnabled && breakdown.hormoneBmrBump > 0
      ? [
          {
            label: "FFM-linked bump",
            value: breakdown.hormoneBmrBump,
            detail: `~${breakdown.projectedFfmGainKg} kg FFM × ~22 kcal (Cunningham)`,
          },
        ]
      : []),
    { label: "Steps / NEAT", value: breakdown.stepsKcal, detail: "Mass-scaled · pace-aware" },
    {
      label: "Zone 2 (net)",
      value: breakdown.zone2KcalDaily,
      detail:
        breakdown.zone2Met != null
          ? `${breakdown.zone2Met} MET · ~${breakdown.zone2WeeklyKcal} kcal/wk${
              breakdown.recommendedStairmasterLevel != null
                ? ` · Stair ~L${breakdown.recommendedStairmasterLevel}`
                : ""
            }`
          : "(MET−1) × kg × h / 7",
    },
    {
      label: "Lifting (net)",
      value: breakdown.liftingKcalDaily,
      detail: "2024 Compendium METs",
    },
    { label: "EPOC", value: breakdown.epocDaily, detail: "Post-session excess (capped)" },
    { label: "TEF", value: breakdown.tef, detail: "~10% mixed diet" },
  ];

  return (
    <aside className="results" aria-live="polite">
      <p className="results-kicker">Your output</p>
      <h2 className="results-tdee">
        <span className="num">{breakdown.tdee.toLocaleString()}</span>
        <span className="unit">kcal / day</span>
      </h2>
      <p className="results-sub">
        Component TDEE = RMR + NEAT + exercise + EPOC + TEF
      </p>

      <p className="field-label">Goal target</p>
      <div className="goal-grid">
        {GOAL_OPTIONS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={goal === g.id ? "goal-chip active" : "goal-chip"}
            onClick={() => onGoalChange(g.id)}
          >
            {g.label}
          </button>
        ))}
      </div>
      {goalMeta ? <p className="results-sub">{goalMeta.blurb}</p> : null}

      <div className="goal-cal">
        <span>Daily target</span>
        <strong>{breakdown.goalCalories.toLocaleString()} kcal</strong>
      </div>

      {breakdown.deficitOrSurplus !== 0 ? (
        <p className="results-sub">
          {breakdown.deficitOrSurplus < 0
            ? `${Math.abs(breakdown.deficitOrSurplus)} kcal below TDEE`
            : `${breakdown.deficitOrSurplus} kcal above TDEE`}
        </p>
      ) : null}

      {breakdown.zone2TargetHrLow != null && breakdown.zone2TargetHrHigh != null ? (
        <p className="results-sub">
          Zone 2 HR target {breakdown.zone2TargetHrLow}–{breakdown.zone2TargetHrHigh} bpm
          {breakdown.recommendedStairmasterLevel != null
            ? ` · StairMaster ~level ${breakdown.recommendedStairmasterLevel}`
            : ""}
        </p>
      ) : null}

      <div className="macros">
        <div>
          <span>Protein</span>
          <strong>{breakdown.proteinG}g</strong>
        </div>
        <div>
          <span>Carbs</span>
          <strong>{breakdown.carbsG}g</strong>
        </div>
        <div>
          <span>Fat</span>
          <strong>{breakdown.fatG}g</strong>
        </div>
      </div>
      {breakdown.macroNote ? (
        <p className="results-sub tiny">{breakdown.macroNote}</p>
      ) : null}

      {breakdown.refeedSummary ? (
        <div className="cycle-protocol refeed-block">
          <p className="field-label">Refeed / cheat plan</p>
          <p className="results-sub">
            <strong>{breakdown.refeedSummary}</strong>
          </p>
          {breakdown.refeedDietKcal != null &&
          breakdown.refeedSpecialKcal != null ? (
            <div className="macros" style={{ marginTop: "0.5rem" }}>
              <div>
                <span>Diet day</span>
                <strong>{breakdown.refeedDietKcal}</strong>
              </div>
              <div>
                <span>Special day</span>
                <strong>{breakdown.refeedSpecialKcal}</strong>
              </div>
              <div>
                <span>4-wk avg</span>
                <strong>{breakdown.refeedAvgKcal}</strong>
              </div>
            </div>
          ) : null}
          {breakdown.refeedSpecialCarbsG != null ? (
            <p className="results-sub tiny">
              Special-day macros: {breakdown.refeedSpecialProteinG}g P ·{" "}
              {breakdown.refeedSpecialCarbsG}g C · {breakdown.refeedSpecialFatG}
              g F
            </p>
          ) : null}
          {breakdown.refeedCalendar?.length ? (
            <ul className="stack-notes refeed-cal">
              {breakdown.refeedCalendar.map((d) => (
                <li
                  key={`r-${d.week}-${d.weekdayLabel}-${d.type}`}
                  className="muted tiny"
                >
                  Week {d.week} · {d.weekdayLabel}: {d.type} · {d.calories} kcal
                </li>
              ))}
            </ul>
          ) : null}
          {breakdown.refeedNotes?.slice(0, 3).map((n) => (
            <p key={n.slice(0, 32)} className="results-sub tiny">
              {n}
            </p>
          ))}
        </div>
      ) : null}

      {breakdown.cycleTitle ? (
        <div className="cycle-protocol">
          <p className="field-label">Cycle protocol</p>
          <p className="results-sub">
            <strong>{breakdown.cycleTitle}</strong>
            {breakdown.meanGoalScore != null
              ? ` · goal fit ${breakdown.meanGoalScore}/5`
              : ""}
            {breakdown.cycleSummary ? ` — ${breakdown.cycleSummary}` : ""}
          </p>
        </div>
      ) : null}
      {breakdown.efficacyNotes?.length ? (
        <ul className="stack-notes">
          {breakdown.efficacyNotes.map((n) => (
            <li key={`e-${n.slice(0, 40)}`} className="muted tiny">
              {n}
            </li>
          ))}
        </ul>
      ) : null}
      {breakdown.trainingNotes?.length ? (
        <ul className="stack-notes">
          {breakdown.trainingNotes.map((n) => (
            <li key={`t-${n.slice(0, 40)}`} className="muted tiny">
              {n}
            </li>
          ))}
        </ul>
      ) : null}
      {breakdown.activityEfficacySummary ? (
        <div className="cycle-protocol">
          <p className="field-label">Steps & cardio</p>
          <p className="results-sub tiny">{breakdown.activityEfficacySummary}</p>
        </div>
      ) : null}
      {breakdown.activityNotes?.length ? (
        <ul className="stack-notes">
          {breakdown.activityNotes.map((n) => (
            <li key={`a-${n.slice(0, 40)}`} className="muted tiny">
              {n}
            </li>
          ))}
        </ul>
      ) : null}
      {breakdown.stackNotes?.length ? (
        <ul className="stack-notes">
          {breakdown.stackNotes.map((n) => (
            <li key={n.slice(0, 48)} className="muted tiny">
              {n}
            </li>
          ))}
        </ul>
      ) : null}

      <ul className="breakdown">
        {rows.map((r) => (
          <li key={r.label}>
            <div>
              <span className="b-label">{r.label}</span>
              <span className="b-detail">{r.detail}</span>
            </div>
            <span className="b-val">+{r.value}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
