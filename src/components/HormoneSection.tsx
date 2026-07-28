import type { Dispatch, SetStateAction } from "react";
import { COMPOUND_LIBRARY, buildFrontLoadPlan, createCompoundFromTemplate } from "../lib/esters";
import type { CompoundId, HormoneInput, PedCompound } from "../lib/types";
import { NumberInput, SelectInput, Segmented } from "./Fields";

export function HormoneSection({
  hormones,
  setHormones,
}: {
  hormones: HormoneInput;
  setHormones: Dispatch<SetStateAction<HormoneInput>>;
}) {
  const updateCompound = (id: string, patch: Partial<PedCompound>) => {
    setHormones((h) => ({
      ...h,
      compounds: h.compounds.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const addCompound = (templateId: CompoundId) => {
    setHormones((h) => ({
      ...h,
      compounds: [...h.compounds, createCompoundFromTemplate(templateId)],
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
          <h2>Androgens / PEDs</h2>
          <p>
            Optional educational module. Models a conservative BMR bump from lean-mass accrual
            over time — not an acute &ldquo;metabolism hack.&rdquo; Includes ester front-load math
            and estrogen-management teaching points.
          </p>
        </div>
        <Segmented
          value={hormones.enabled ? "on" : "off"}
          onChange={(v) =>
            setHormones((h) => ({
              ...h,
              enabled: v === "on",
              compounds:
                v === "on" && h.compounds.length === 0
                  ? [
                      createCompoundFromTemplate("test_e", { weeklyMg: 500 }),
                      createCompoundFromTemplate("eq", {
                        weeklyMg: 150,
                        frontLoadWeeks: 2,
                        frontLoadMg: 300,
                      }),
                    ]
                  : h.compounds,
            }))
          }
          options={[
            { value: "off", label: "Off" },
            { value: "on", label: "On" },
          ]}
        />
      </header>

      {!hormones.enabled ? (
        <p className="muted-block">
          Leave this off for a standard research-based TDEE. Turn on only if you want the
          educational dose / front-load planner and a small LBM-linked BMR adjustment.
        </p>
      ) : (
        <>
          <div className="disclaimer">
            <strong>Not medical advice.</strong> Unprescribed AAS use is illegal in many places.
            Numbers here are pharmacokinetic teaching tools. Get bloodwork; do not crash estrogen
            with aggressive AI front-loads.
          </div>

          <div className="grid-2">
            <NumberInput
              label="Weeks on current protocol"
              hint="LBM/RMR effects ramp over ~8–12 weeks"
              min={0}
              max={52}
              value={hormones.weeksOn}
              onChange={(e) =>
                setHormones((h) => ({ ...h, weeksOn: Number(e.target.value) || 0 }))
              }
            />
            <SelectInput
              label="Add compound"
              value=""
              onChange={(e) => {
                const v = e.target.value as CompoundId;
                if (v) addCompound(v);
              }}
            >
              <option value="">Choose to add…</option>
              {COMPOUND_LIBRARY.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectInput>
          </div>

          <div className="compound-list">
            {hormones.compounds.map((c) => {
              const plan = buildFrontLoadPlan(c);
              const template = COMPOUND_LIBRARY.find((t) => t.id === c.compoundId);
              return (
                <article key={c.id} className="compound">
                  <div className="compound-top">
                    <h3>{c.name}</h3>
                    <button type="button" className="text-btn danger" onClick={() => removeCompound(c.id)}>
                      Remove
                    </button>
                  </div>
                  {template ? <p className="compound-note">{template.notes}</p> : null}

                  <div className="grid-3">
                    <NumberInput
                      label="Weekly dose (mg)"
                      min={0}
                      step={25}
                      value={c.weeklyMg}
                      onChange={(e) => {
                        const weeklyMg = Number(e.target.value) || 0;
                        const autoFl = (weeklyMg / 7) * c.halfLifeDays;
                        updateCompound(c.id, {
                          weeklyMg,
                          frontLoadMg:
                            c.halfLifeDays >= 1.5
                              ? Math.round(autoFl / 25) * 25
                              : null,
                        });
                      }}
                    />
                    <NumberInput
                      label="Half-life (days)"
                      hint="Editable for customs"
                      min={0.3}
                      step={0.1}
                      value={c.halfLifeDays}
                      onChange={(e) => {
                        const halfLifeDays = Number(e.target.value) || 1;
                        const autoFl = (c.weeklyMg / 7) * halfLifeDays;
                        updateCompound(c.id, {
                          halfLifeDays,
                          frontLoadMg:
                            halfLifeDays >= 1.5 ? Math.round(autoFl / 25) * 25 : null,
                          frontLoadWeeks: halfLifeDays >= 1.5 ? Math.max(1, c.frontLoadWeeks) : 0,
                        });
                      }}
                    />
                    <NumberInput
                      label="Custom front-load (mg)"
                      hint={`Suggested ${plan.recommendedFrontLoadMg} mg`}
                      min={0}
                      step={25}
                      value={c.frontLoadMg ?? 0}
                      onChange={(e) =>
                        updateCompound(c.id, {
                          frontLoadMg: Number(e.target.value) || 0,
                        })
                      }
                    />
                  </div>

                  <div className="grid-2">
                    <NumberInput
                      label="Front-load weeks"
                      hint="Usually 1; long esters sometimes 1–2"
                      min={0}
                      max={4}
                      value={c.frontLoadWeeks}
                      onChange={(e) =>
                        updateCompound(c.id, {
                          frontLoadWeeks: Number(e.target.value) || 0,
                        })
                      }
                    />
                    <SelectInput
                      label="Aromatizable"
                      value={c.aromatizable ? "yes" : "no"}
                      onChange={(e) =>
                        updateCompound(c.id, { aromatizable: e.target.value === "yes" })
                      }
                    >
                      <option value="yes">Yes — watch estradiol</option>
                      <option value="no">No / minimal</option>
                    </SelectInput>
                  </div>

                  {c.compoundId === "custom" ? (
                    <label className="field">
                      <span className="field-label">Display name</span>
                      <input
                        className="input"
                        value={c.name}
                        onChange={(e) => updateCompound(c.id, { name: e.target.value })}
                      />
                    </label>
                  ) : null}

                  <div className="frontload-plan">
                    <h4>Week 1 plan</h4>
                    <p className="plan-meta">
                      Formula: front-load ≈ (weekly ÷ 7) × half-life →{" "}
                      <strong>{plan.recommendedFrontLoadMg} mg</strong>. Without a front load,
                      steady state takes ~{plan.steadyStateWeeks} weeks.
                    </p>
                    <ol>
                      {plan.week1Schedule.map((pin) => (
                        <li key={`${pin.day}-${pin.doseMg}-${pin.note}`}>
                          <strong>Day {pin.day}:</strong> {pin.doseMg} mg — {pin.note}
                        </li>
                      ))}
                    </ol>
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
