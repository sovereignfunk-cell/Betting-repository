import {
  clampConcentration,
  buildInjectionProtocol,
  frontLoadBreakdown,
  recomputeFrontLoadMg,
  weeksToNearSteadyState,
  effectiveFrontLoadHalfLife,
  CONC_MAX,
  CONC_MIN,
  PROTOCOL_CALENDAR_WEEKS,
} from "../lib/esters";
import { DOSE_SCHEDULES, type DoseScheduleId } from "../lib/compounds";
import type { PedCompound } from "../lib/types";
import { NumberInput, SelectInput } from "./Fields";

const WEEKDAY_OPTS = [
  { value: "1", label: "Start Monday" },
  { value: "2", label: "Start Tuesday" },
  { value: "3", label: "Start Wednesday" },
  { value: "4", label: "Start Thursday" },
  { value: "5", label: "Start Friday" },
  { value: "6", label: "Start Saturday" },
  { value: "0", label: "Start Sunday" },
];

const COMMON_CONC = [50, 100, 150, 200, 250, 300, 350, 400];

export function FrontLoadProtocolCard({
  compound,
  onChange,
}: {
  compound: PedCompound;
  onChange: (patch: Partial<PedCompound>) => void;
}) {
  const flOn = compound.frontLoadWeeks > 0 && compound.weeklyMg > 0;
  const protocol = buildInjectionProtocol(compound);
  const bd = frontLoadBreakdown(compound);
  const autoFl = recomputeFrontLoadMg(compound);
  const conc = clampConcentration(compound.concentrationMgMl || 200);
  const hl = effectiveFrontLoadHalfLife(compound.compoundId, compound.halfLifeDays);
  const ssWeeks = weeksToNearSteadyState(hl);

  if (compound.weeklyMg <= 0) {
    return (
      <p className="muted-block">
        Enter a weekly dose to see every pin day’s mg for this compound.
      </p>
    );
  }

  const flPins = protocol.pins.filter((p) => p.phase === "frontload" || p.phase === "catchup");
  const maintPins = protocol.pins.filter((p) => p.phase === "maintenance");

  return (
    <div className="fl-protocol">
      <div className="grid-2">
        <SelectInput
          label="Bill Roberts front-load"
          value={flOn ? "on" : "off"}
          onChange={(e) =>
            onChange({
              frontLoadWeeks: e.target.value === "on" ? 1 : 0,
              frontLoadMg: e.target.value === "on" ? autoFl : null,
            })
          }
        >
          <option value="off">Off — build over ~{ssWeeks} wk</option>
          <option value="on">On — Day-1 load, then usual mg</option>
        </SelectInput>
        <SelectInput
          label="Pin schedule"
          value={compound.scheduleId}
          onChange={(e) =>
            onChange({ scheduleId: e.target.value as DoseScheduleId })
          }
        >
          {DOSE_SCHEDULES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          label="Oil concentration (mg/ml)"
          hint={`Clamped ${CONC_MIN}–${CONC_MAX} · syringe draw marks`}
          value={String(conc)}
          onChange={(e) =>
            onChange({ concentrationMgMl: clampConcentration(Number(e.target.value)) })
          }
        >
          {COMMON_CONC.map((v) => (
            <option key={v} value={String(v)}>
              {v} mg/ml
            </option>
          ))}
          {!COMMON_CONC.includes(conc) ? (
            <option value={String(conc)}>{conc} mg/ml (custom)</option>
          ) : null}
        </SelectInput>
        <NumberInput
          label="Custom concentration"
          hint="Only if your vial isn’t in the list"
          min={CONC_MIN}
          max={CONC_MAX}
          step={25}
          value={conc}
          onChange={(e) => {
            const raw = Number(e.target.value);
            if (!Number.isFinite(raw)) return;
            onChange({ concentrationMgMl: clampConcentration(raw) });
          }}
        />
        <SelectInput
          label="Cycle start weekday"
          value={String(compound.startWeekday ?? 1)}
          onChange={(e) => onChange({ startWeekday: Number(e.target.value) })}
        >
          {WEEKDAY_OPTS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </SelectInput>
        <NumberInput
          label="Already pinned (mg)"
          hint="This compound only — e.g. pinned 311 yesterday"
          min={0}
          step={1}
          value={compound.alreadyPinnedMg || ""}
          placeholder="0 if starting fresh"
          onChange={(e) =>
            onChange({ alreadyPinnedMg: Number(e.target.value) || 0 })
          }
        />
        <NumberInput
          label="FL total (mg)"
          hint={
            autoFl != null
              ? `Auto ${autoFl} · usual pin ${bd.usualInjectionMg} mg`
              : "N/A short ester"
          }
          min={0}
          step={25}
          value={compound.frontLoadMg ?? autoFl ?? ""}
          disabled={!flOn}
          onChange={(e) =>
            onChange({
              frontLoadMg: Number(e.target.value) || 0,
              frontLoadWeeks: 1,
            })
          }
        />
      </div>

      <div className="fl-math">
        <h4>
          {compound.name} — pin calendar ({PROTOCOL_CALENDAR_WEEKS} wk)
        </h4>
        <p className="mono">{bd.formula}</p>
        <p>
          <strong>{protocol.weeklySplitNote}</strong>
        </p>
        <p>{protocol.summary}</p>
        <p className="muted tiny">
          Without front-load, levels take ~{ssWeeks} weeks (several half-lives) to near steady
          state — that&apos;s the &quot;2–3 week&quot; wait people mention. With FL on, Day-1 gets
          the Bill Roberts total (split only if it won&apos;t fit one syringe), then{" "}
          <strong>every pin day below lists the mg</strong> for this compound.
          {flOn
            ? ` FL pins: ${flPins.length}. Ongoing pins shown: ${maintPins.length}.`
            : ` Showing ${protocol.pins.length} pin days at ${protocol.usualInjectionMg} mg each.`}
        </p>
        <p className="muted tiny">{protocol.syringeGearNote}</p>
      </div>

      <ol className="protocol-list">
        {protocol.pins.map((pin) => (
          <li key={`${compound.id}-${pin.pinIndex}-${pin.dayNumber}`}>
            <div className="protocol-pin-top">
              <strong>
                {pin.weekday} · Day {pin.dayNumber}
              </strong>
              <span className={`phase-tag ${pin.phase}`}>{pin.phase}</span>
            </div>
            <p className="protocol-dose">
              <strong>
                {compound.name}: {pin.doseMg} mg
              </strong>
              <span>
                {" "}
                · draw to <strong>{pin.syringe.units} units</strong> ({pin.syringe.ml} ml) @{" "}
                {protocol.concentrationMgMl} mg/ml
              </span>
            </p>
            <p className="muted tiny">{pin.note}</p>
            <p className="muted tiny">{pin.syringe.fillNote}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
