import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { PED_FAMILIES, getSchedule, type DoseScheduleId } from "../lib/compounds";
import {
  COMPOUND_LIBRARY,
  buildFrontLoadPlan,
  createCompoundFromTemplate,
  frontLoadBreakdown,
  getCompound,
  recomputeFrontLoadMg,
} from "../lib/esters";
import type { HormoneInput, PedCompound } from "../lib/types";
import { NumberInput, SelectInput, Segmented } from "./Fields";
import { FrontLoadProtocolCard } from "./FrontLoadProtocolCard";
import { StackPinCalendar } from "./StackPinCalendar";

function applyPatch(c: PedCompound, patch: Partial<PedCompound>): PedCompound {
  const next = { ...c, ...patch };
  if (patch.scheduleId != null && patch.intervalDays == null) {
    const s = getSchedule(patch.scheduleId as DoseScheduleId);
    next.intervalDays = s.intervalDays;
    next.injectionsPerWeek = 7 / s.intervalDays;
  }
  if (patch.intervalDays != null && patch.injectionsPerWeek == null) {
    next.injectionsPerWeek = 7 / Math.max(0.5, patch.intervalDays);
  }
  if (
    patch.injectionsPerWeek != null &&
    patch.intervalDays == null &&
    patch.scheduleId == null
  ) {
    next.intervalDays = 7 / Math.max(1, patch.injectionsPerWeek);
  }

  const doseInputsChanged =
    patch.weeklyMg != null ||
    patch.halfLifeDays != null ||
    patch.intervalDays != null ||
    patch.scheduleId != null ||
    patch.injectionsPerWeek != null;
  const modeTurnedOn =
    patch.frontLoadWeeks != null && patch.frontLoadWeeks > 0 && patch.frontLoadMg == null;

  if (next.frontLoadWeeks <= 0) {
    if (patch.frontLoadWeeks === 0) next.frontLoadMg = null;
  } else if (doseInputsChanged || modeTurnedOn) {
    if (patch.frontLoadMg == null) {
      next.frontLoadMg = recomputeFrontLoadMg(next);
    }
  }
  return next;
}

export function HormoneSection({
  hormones,
  setHormones,
}: {
  hormones: HormoneInput;
  setHormones: Dispatch<SetStateAction<HormoneInput>>;
}) {
  const [familyFilter, setFamilyFilter] = useState<string>("all");
  const [browseId, setBrowseId] = useState(COMPOUND_LIBRARY[0]!.id);

  const catalog = useMemo(
    () =>
      familyFilter === "all"
        ? COMPOUND_LIBRARY
        : COMPOUND_LIBRARY.filter((c) => c.family === familyFilter),
    [familyFilter],
  );

  const browse = getCompound(browseId);
  const browsePins = (7 / getSchedule(browse.defaultScheduleId).intervalDays).toFixed(1);

  const updateCompound = (id: string, patch: Partial<PedCompound>) => {
    setHormones((h) => ({
      ...h,
      compounds: h.compounds.map((c) => (c.id === id ? applyPatch(c, patch) : c)),
    }));
  };

  const addCompound = (templateId: string) => {
    setHormones((h) => ({
      ...h,
      enabled: true,
      compounds: [
        ...h.compounds,
        createCompoundFromTemplate(templateId, {
          weeklyMg: 0,
          frontLoadWeeks: 0,
          frontLoadMg: null,
        }),
      ],
    }));
  };

  const removeCompound = (id: string) => {
    setHormones((h) => ({
      ...h,
      compounds: h.compounds.filter((c) => c.id !== id),
    }));
  };

  return (
    <section className="panel" id="hormones">
      <header className="panel-head">
        <div>
          <h2>PEDs / compounds</h2>
          <p>
            Half-lives &amp; active fractions scraped from steroidplanner.com/api/data (Behre
            &amp; Nieschlag / steroidcalc lineage). Front-load uses Bill Roberts’ Day-1 total for{" "}
            <em>every</em> long ester, then every pin day lists that compound’s mg. The 2–3 week
            wait is near-SS <em>without</em> FL — not weeks of double dosing.
          </p>
        </div>
        <Segmented
          value={hormones.enabled ? "on" : "off"}
          onChange={(v) =>
            setHormones((h) => ({
              ...h,
              enabled: v === "on",
              // Never auto-seed a mock stack — user adds compounds from the library.
              compounds: v === "on" ? h.compounds : [],
            }))
          }
          options={[
            { value: "off", label: "Off" },
            { value: "on", label: "On" },
          ]}
        />
      </header>

      <div className="disclaimer">
        <strong>Not medical advice.</strong> Unprescribed AAS is illegal in many places. Half-lives
        are approximate. Labs &gt; formulas. Never front-load an AI.
      </div>

      <div className="catalog">
        <div className="catalog-filters">
          <button
            type="button"
            className={familyFilter === "all" ? "chip active" : "chip"}
            onClick={() => setFamilyFilter("all")}
          >
            All
          </button>
          {PED_FAMILIES.map((f) => (
            <button
              key={f.id}
              type="button"
              className={familyFilter === f.id ? "chip active" : "chip"}
              onClick={() => setFamilyFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="catalog-grid">
          <div className="catalog-list">
            {catalog.map((c) => {
              const pins = (7 / getSchedule(c.defaultScheduleId).intervalDays).toFixed(1);
              return (
                <button
                  key={c.id}
                  type="button"
                  className={browseId === c.id ? "cat-item active" : "cat-item"}
                  onClick={() => setBrowseId(c.id)}
                >
                  <strong>{c.shortName}</strong>
                  <span>
                    t½ {c.halfLifeDays}d · {(c.activeFraction * 100).toFixed(0)}% act · ~
                    {c.weeksToSaturate}wk SS · {pins}×/wk
                  </span>
                </button>
              );
            })}
          </div>

          <div className="catalog-detail">
            <h3>{browse.name}</h3>
            <p className="compound-note">{browse.howItWorks}</p>
            <ul className="meta-list">
              <li>
                <strong>Half-life:</strong> {browse.halfLifeDays} days
              </li>
              <li>
                <strong>Active fraction:</strong> {(browse.activeFraction * 100).toFixed(0)}% of
                labeled mg
              </li>
              <li>
                <strong>Weeks to saturate (no FL):</strong> ~{browse.weeksToSaturate}
              </li>
              <li>
                <strong>Default schedule:</strong> {getSchedule(browse.defaultScheduleId).label} (~
                {browsePins}×/wk)
              </li>
              <li>
                <strong>Route:</strong> {browse.route}
              </li>
              <li>
                <strong>Aromatizes:</strong>{" "}
                {browse.aromatizable
                  ? `yes (~${Math.round(browse.aromatizationRelativeToTest * 100)}% vs test)`
                  : "no / minimal"}
              </li>
              <li>
                <strong>Source:</strong> {browse.source}
              </li>
            </ul>
            <p>
              <strong>Front-load:</strong> {browse.frontLoadNotes}
            </p>
            <p>
              <strong>Estrogen:</strong> {browse.estrogenNotes}
            </p>
            <button
              type="button"
              className="btn primary small"
              onClick={() => addCompound(browse.id)}
            >
              Add to my stack
            </button>
          </div>
        </div>
      </div>

      {!hormones.enabled ? (
        <p className="muted-block">
          Turn the module <strong>On</strong> to apply stack doses to TDEE and generate pin
          schedules. Browse above anytime.
        </p>
      ) : (
        <>
          <div className="grid-2" style={{ marginTop: "1rem" }}>
            <NumberInput
              label="Weeks on current blast / protocol"
              hint="Use 1 for first week of a new blast off cruise — not prefilled"
              min={0}
              max={52}
              value={hormones.weeksOn || ""}
              placeholder="e.g. 1"
              onChange={(e) =>
                setHormones((h) => ({ ...h, weeksOn: Number(e.target.value) || 0 }))
              }
            />
            <div style={{ alignSelf: "end" }}>
              <button
                type="button"
                className="btn ghost small"
                onClick={() => setHormones((h) => ({ ...h, weeksOn: 1 }))}
              >
                Set week 1 (new blast)
              </button>
              <p className="muted-block" style={{ marginTop: "0.5rem" }}>
                Changing weekly dose, schedule, or half-life recalculates Day-1 FL via Bill
                Roberts: <code>(weekly × t½ / 7) + usual pin</code>.
              </p>
            </div>
          </div>

          <div className="compound-list">
            {hormones.compounds.length > 0 ? (
              <StackPinCalendar compounds={hormones.compounds} />
            ) : null}
            {hormones.compounds.map((c) => {
              const plan = buildFrontLoadPlan(c);
              const tmpl = getCompound(c.compoundId);
              const bd = frontLoadBreakdown(c);
              return (
                <article key={c.id} className="compound">
                  <div className="compound-top">
                    <h3>{c.name}</h3>
                    <button
                      type="button"
                      className="text-btn danger"
                      onClick={() => removeCompound(c.id)}
                    >
                      Remove
                    </button>
                  </div>
                  <p className="compound-note">
                    {tmpl.howItWorks} · active {(c.activeFraction * 100).toFixed(0)}% · SS without
                    FL ~{tmpl.weeksToSaturate} wk
                  </p>

                  <div className="grid-3">
                    <NumberInput
                      label="Weekly dose (mg)"
                      min={0}
                      step={25}
                      value={c.weeklyMg || ""}
                      placeholder="Your dose"
                      onChange={(e) =>
                        updateCompound(c.id, {
                          weeklyMg: Number(e.target.value) || 0,
                        })
                      }
                    />
                    <NumberInput
                      label="Half-life (days)"
                      hint={
                        c.compoundId === "sustanon"
                          ? "Composite ~4.5 (not prop 0.8)"
                          : `Library ${tmpl.halfLifeDays}d`
                      }
                      min={0.1}
                      step={0.1}
                      value={c.halfLifeDays}
                      onChange={(e) =>
                        updateCompound(c.id, {
                          halfLifeDays: Number(e.target.value) || 1,
                        })
                      }
                    />
                    <SelectInput
                      label="Aromatizable"
                      value={c.aromatizable ? "yes" : "no"}
                      onChange={(e) =>
                        updateCompound(c.id, {
                          aromatizable: e.target.value === "yes",
                        })
                      }
                    >
                      <option value="yes">Yes — watch estradiol</option>
                      <option value="no">No / minimal</option>
                    </SelectInput>
                  </div>

                  <FrontLoadProtocolCard
                    compound={c}
                    onChange={(patch) => updateCompound(c.id, patch)}
                  />

                  {c.compoundId === "custom" ? (
                    <div className="grid-2">
                      <label className="field">
                        <span className="field-label">Display name</span>
                        <input
                          className="input"
                          value={c.name}
                          onChange={(e) => updateCompound(c.id, { name: e.target.value })}
                        />
                      </label>
                      <NumberInput
                        label="Androgen weight vs test (0–1.5)"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={c.androgenWeight}
                        onChange={(e) =>
                          updateCompound(c.id, {
                            androgenWeight: Number(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                  ) : null}

                  {c.frontLoadWeeks > 0 && (
                    <div className="fl-math">
                      <p className="mono">{bd.formula}</p>
                      <p className="muted tiny">
                        PK cross-check ≈ {bd.pkCrossCheckMg} mg. Pin calendar above is the
                        practical protocol (syringe-aware splits + catch-up).
                      </p>
                    </div>
                  )}

                  <div className="frontload-plan">
                    <h4>~% of steady state by week (with your FL settings)</h4>
                    <div className="ss-bars" aria-label="Steady state progress">
                      {plan.relativeLevelByWeek.map((pct, i) => (
                        <div key={i} className="ss-bar">
                          <div className="ss-fill" style={{ height: `${pct}%` }} />
                          <span>W{i + 1}</span>
                          <em>{pct}%</em>
                        </div>
                      ))}
                    </div>

                    <h4>Estrogen without the crash</h4>
                    <ul>
                      {plan.estrogenNotes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                    <ul className="warn-list">
                      {plan.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
