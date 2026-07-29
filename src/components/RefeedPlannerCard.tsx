import type { RefeedInput } from "../lib/refeedPlanner";
import {
  REFEED_FREQUENCY_OPTIONS,
  WEEKDAY_OPTIONS,
} from "../lib/tdee";
import { Segmented, SelectInput } from "./Fields";

export function RefeedPlannerCard({
  refeed,
  onChange,
  cutHint,
}: {
  refeed: RefeedInput;
  onChange: (next: RefeedInput) => void;
  cutHint?: boolean;
}) {
  return (
    <section className="panel">
      <header className="panel-head">
        <div>
          <h2>Refeed / cheat planner</h2>
          <p>
            {cutHint
              ? "On cuts, a weekly high-carb refeed helps adherence and training. Or schedule cheat days on any goal."
              : "Schedule weekly, biweekly, or monthly refeeds / cheat days. Share this link — plans save in the browser."}
          </p>
        </div>
      </header>

      <Segmented
        label="Planner"
        value={refeed.enabled ? "on" : "off"}
        onChange={(v) => onChange({ ...refeed, enabled: v === "on" })}
        options={[
          { value: "off", label: "Off" },
          { value: "on", label: "On" },
        ]}
      />

      {refeed.enabled ? (
        <div className="grid-3" style={{ marginTop: "0.85rem" }}>
          <Segmented
            label="Type"
            value={refeed.kind}
            onChange={(v) =>
              onChange({ ...refeed, kind: v as RefeedInput["kind"] })
            }
            options={[
              { value: "refeed", label: "Refeed" },
              { value: "cheat", label: "Cheat day" },
            ]}
          />
          <SelectInput
            label="How often"
            value={refeed.frequency}
            onChange={(e) =>
              onChange({
                ...refeed,
                frequency: e.target.value as RefeedInput["frequency"],
              })
            }
          >
            {REFEED_FREQUENCY_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </SelectInput>
          <SelectInput
            label="Preferred day"
            value={String(refeed.weekday)}
            onChange={(e) =>
              onChange({ ...refeed, weekday: Number(e.target.value) })
            }
          >
            {WEEKDAY_OPTIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </SelectInput>
        </div>
      ) : null}

      {refeed.enabled ? (
        <p className="muted tiny" style={{ marginTop: "0.75rem" }}>
          {
            REFEED_FREQUENCY_OPTIONS.find((f) => f.id === refeed.frequency)
              ?.blurb
          }{" "}
          {refeed.kind === "refeed"
            ? "Refeed ≈ TDEE with high carbs, controlled fat."
            : "Cheat ≈ higher calories with flexible carbs + fat; still hit protein."}
        </p>
      ) : null}
    </section>
  );
}
