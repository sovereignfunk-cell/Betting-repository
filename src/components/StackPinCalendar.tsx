import { buildStackPinCalendar } from "../lib/esters";
import type { PedCompound } from "../lib/types";

/** Combined pin days across the stack — mg for every compound that pins that day. */
export function StackPinCalendar({ compounds }: { compounds: PedCompound[] }) {
  const active = compounds.filter((c) => c.weeklyMg > 0);
  if (active.length === 0) return null;

  const days = buildStackPinCalendar(active);
  if (days.length === 0) return null;

  return (
    <div className="stack-calendar">
      <h4>Stack pin calendar — mg per compound each day</h4>
      <p className="muted tiny">
        Every pinning day lists each compound&apos;s mg (front-load pins + ongoing). Compounds on
        different schedules appear on their own days.
      </p>
      <ol className="protocol-list stack-cal-list">
        {days.map((d) => (
          <li key={`stack-${d.dayNumber}`}>
            <div className="protocol-pin-top">
              <strong>
                {d.weekday} · Day {d.dayNumber}
              </strong>
              <span className="phase-tag maintenance">{d.totalMg} mg total</span>
            </div>
            <ul className="stack-cal-entries">
              {d.entries.map((e) => (
                <li key={`${d.dayNumber}-${e.compoundId}-${e.phase}`}>
                  <strong>
                    {e.name}: {e.doseMg} mg
                  </strong>
                  <span className={`phase-tag ${e.phase}`}>{e.phase}</span>
                  <span className="muted tiny">
                    · draw to {e.units} u ({e.ml} ml)
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
