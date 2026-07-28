import type { Breakdown, Goal } from "../lib/types";
import { Segmented } from "./Fields";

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
  const rows = [
    { label: "BMR", value: breakdown.bmr, detail: "Mifflin–St Jeor or Katch–McArdle" },
    ...(hormoneEnabled && breakdown.hormoneBmrBump > 0
      ? [
          {
            label: "Androgen LBM bump",
            value: breakdown.hormoneBmrBump,
            detail: `+${breakdown.hormoneModifierPct}% (educational model)`,
          },
        ]
      : []),
    { label: "Steps / NEAT", value: breakdown.stepsKcal, detail: "Mass-scaled step cost" },
    { label: "Zone 2 cardio", value: breakdown.zone2KcalDaily, detail: "Daily average from weekly minutes" },
    { label: "Lifting", value: breakdown.liftingKcalDaily, detail: "MET × split × duration" },
    { label: "EPOC", value: breakdown.epocDaily, detail: "Post-session excess" },
    { label: "TEF", value: breakdown.tef, detail: "~10% mixed diet" },
  ];

  return (
    <aside className="results" aria-live="polite">
      <p className="results-kicker">Your output</p>
      <h2 className="results-tdee">
        <span className="num">{breakdown.tdee.toLocaleString()}</span>
        <span className="unit">kcal / day</span>
      </h2>
      <p className="results-sub">Estimated TDEE from body + steps + cardio + training</p>

      <Segmented
        label="Goal target"
        value={goal}
        onChange={onGoalChange}
        options={[
          { value: "cut", label: "Cut" },
          { value: "maintain", label: "Maintain" },
          { value: "bulk", label: "Bulk" },
        ]}
      />

      <div className="goal-cal">
        <span>Daily target</span>
        <strong>{breakdown.goalCalories.toLocaleString()} kcal</strong>
      </div>

      <div className="macros">
        <div>
          <span>Protein</span>
          <strong>{breakdown.proteinG}g</strong>
        </div>
        <div>
          <span>Fat</span>
          <strong>{breakdown.fatG}g</strong>
        </div>
        <div>
          <span>Carbs</span>
          <strong>{breakdown.carbsG}g</strong>
        </div>
      </div>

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
