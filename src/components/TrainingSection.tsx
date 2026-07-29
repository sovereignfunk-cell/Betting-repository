import type { Dispatch, SetStateAction } from "react";
import { SPLIT_PRESETS } from "../lib/tdee";
import type {
  SessionFocus,
  SplitPresetId,
  TrainingDay,
  TrainingInput,
} from "../lib/types";
import { NumberInput, SelectInput, Segmented } from "./Fields";

const FOCUSES: SessionFocus[] = [
  "push",
  "pull",
  "legs",
  "upper",
  "lower",
  "full",
  "chest",
  "back",
  "shoulders",
  "arms",
  "rest",
];

export function TrainingSection({
  training,
  setTraining,
}: {
  training: TrainingInput;
  setTraining: Dispatch<SetStateAction<TrainingInput>>;
}) {
  const setSplit = (splitId: SplitPresetId) => {
    setTraining((t) => {
      if (splitId === "custom") {
        const seed =
          t.customDays.length > 0
            ? t.customDays
            : [
                {
                  id: crypto.randomUUID(),
                  label: "Day 1",
                  focus: "push" as const,
                  durationMin: t.avgDurationMin || 60,
                  intensity: "hard" as const,
                },
                {
                  id: crypto.randomUUID(),
                  label: "Day 2",
                  focus: "pull" as const,
                  durationMin: t.avgDurationMin || 60,
                  intensity: "hard" as const,
                },
                {
                  id: crypto.randomUUID(),
                  label: "Day 3",
                  focus: "legs" as const,
                  durationMin: t.avgDurationMin || 70,
                  intensity: "hard" as const,
                },
              ];
        return {
          ...t,
          splitId,
          customDays: seed,
          sessionsPerWeek: seed.filter((d) => d.focus !== "rest").length,
        };
      }
      const preset = SPLIT_PRESETS[splitId];
      return {
        ...t,
        splitId,
        sessionsPerWeek: preset.days.length,
        avgDurationMin: Math.round(
          preset.days.reduce((s, d) => s + d.durationMin, 0) / preset.days.length,
        ),
      };
    });
  };

  const updateDay = (id: string, patch: Partial<TrainingDay>) => {
    setTraining((t) => {
      const customDays = t.customDays.map((d) => (d.id === id ? { ...d, ...patch } : d));
      return {
        ...t,
        customDays,
        sessionsPerWeek: customDays.filter((d) => d.focus !== "rest").length,
      };
    });
  };

  const addDay = () => {
    setTraining((t) => {
      const customDays = [
        ...t.customDays,
        {
          id: crypto.randomUUID(),
          label: `Day ${t.customDays.length + 1}`,
          focus: "full" as const,
          durationMin: t.avgDurationMin || 60,
          intensity: "moderate" as const,
        },
      ];
      return {
        ...t,
        customDays,
        sessionsPerWeek: customDays.filter((d) => d.focus !== "rest").length,
      };
    });
  };

  const removeDay = (id: string) => {
    setTraining((t) => {
      const customDays = t.customDays.filter((d) => d.id !== id);
      return {
        ...t,
        customDays,
        sessionsPerWeek: customDays.filter((d) => d.focus !== "rest").length,
      };
    });
  };

  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h2>Training</h2>
          <p>
            Frequency, session length, and split drive lifting METs and EPOC. Legs / full-body
            days cost more than arms.
          </p>
        </div>
      </header>

      <div className="split-grid">
        {(Object.keys(SPLIT_PRESETS) as Exclude<SplitPresetId, "custom">[]).map((id) => {
          const p = SPLIT_PRESETS[id];
          return (
            <button
              key={id}
              type="button"
              className={training.splitId === id ? "split-card active" : "split-card"}
              onClick={() => setSplit(id)}
            >
              <strong>{p.label}</strong>
              <span>{p.blurb}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={training.splitId === "custom" ? "split-card active" : "split-card"}
          onClick={() => setSplit("custom")}
        >
          <strong>Custom split</strong>
          <span>Build your own weekly template</span>
        </button>
      </div>

      <div className="grid-3">
        <NumberInput
          label="Sessions / week"
          min={0}
          max={14}
          value={training.sessionsPerWeek}
          onChange={(e) =>
            setTraining((t) => ({
              ...t,
              sessionsPerWeek: Number(e.target.value) || 0,
            }))
          }
        />
        <NumberInput
          label="Avg session (min)"
          min={15}
          max={180}
          value={training.avgDurationMin}
          onChange={(e) =>
            setTraining((t) => ({
              ...t,
              avgDurationMin: Number(e.target.value) || 45,
            }))
          }
        />
        <NumberInput
          label="Years training"
          hint="Slight load efficiency bump"
          min={0}
          max={40}
          step={0.5}
          value={training.experienceYears}
          onChange={(e) =>
            setTraining((t) => ({
              ...t,
              experienceYears: Number(e.target.value) || 0,
            }))
          }
        />
      </div>

      {training.splitId === "custom" ? (
        <div className="custom-days">
          <div className="custom-days-head">
            <h3>Custom week</h3>
            <button type="button" className="text-btn" onClick={addDay}>
              + Add day
            </button>
          </div>
          {training.customDays.map((day) => (
            <div key={day.id} className="day-row">
              <label className="field">
                <span className="field-label">Label</span>
                <input
                  className="input"
                  value={day.label}
                  onChange={(e) => updateDay(day.id, { label: e.target.value })}
                />
              </label>
              <SelectInput
                label="Focus"
                value={day.focus}
                onChange={(e) => updateDay(day.id, { focus: e.target.value as SessionFocus })}
              >
                {FOCUSES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </SelectInput>
              <NumberInput
                label="Minutes"
                min={0}
                max={180}
                value={day.durationMin}
                onChange={(e) =>
                  updateDay(day.id, { durationMin: Number(e.target.value) || 0 })
                }
              />
              <Segmented
                label="Intensity"
                value={day.intensity}
                onChange={(intensity) => updateDay(day.id, { intensity })}
                options={[
                  { value: "easy", label: "Easy" },
                  { value: "moderate", label: "Mod" },
                  { value: "hard", label: "Hard" },
                ]}
              />
              <button
                type="button"
                className="text-btn danger day-remove"
                onClick={() => removeDay(day.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
