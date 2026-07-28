import { useMemo, useState } from "react";
import { HormoneSection } from "./components/HormoneSection";
import { NumberInput, Segmented, SelectInput } from "./components/Fields";
import { ResultsPanel } from "./components/ResultsPanel";
import { TrainingSection } from "./components/TrainingSection";
import {
  cmFromFtIn,
  computeBreakdown,
  inFromCm,
  kgFromLb,
  lbFromKg,
} from "./lib/tdee";
import type {
  ActivityInput,
  BodyInput,
  Goal,
  HormoneInput,
  TrainingInput,
  UnitSystem,
} from "./lib/types";
import "./App.css";

const initialBody: BodyInput = {
  sex: "male",
  age: 28,
  heightCm: 180,
  weightKg: 88,
  bodyFatPct: 15,
};

const initialActivity: ActivityInput = {
  dailySteps: 9000,
  zone2MinPerWeek: 120,
  zone2Intensity: "steady",
};

const initialTraining: TrainingInput = {
  sessionsPerWeek: 4,
  avgDurationMin: 70,
  splitId: "upper_lower",
  customDays: [],
  experienceYears: 4,
};

const initialHormones: HormoneInput = {
  enabled: false,
  compounds: [],
  weeksOn: 6,
};

export default function App() {
  const [units, setUnits] = useState<UnitSystem>("metric");
  const [body, setBody] = useState<BodyInput>(initialBody);
  const [activity, setActivity] = useState<ActivityInput>(initialActivity);
  const [training, setTraining] = useState<TrainingInput>(initialTraining);
  const [hormones, setHormones] = useState<HormoneInput>(initialHormones);
  const [goal, setGoal] = useState<Goal>("maintain");

  const breakdown = useMemo(
    () => computeBreakdown(body, activity, training, hormones, goal),
    [body, activity, training, hormones, goal],
  );

  const heightFt = Math.floor(inFromCm(body.heightCm) / 12);
  const heightIn = Math.round(inFromCm(body.heightCm) % 12);
  const weightDisplay =
    units === "metric" ? Math.round(body.weightKg * 10) / 10 : Math.round(lbFromKg(body.weightKg));

  return (
    <div className="app">
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <p className="brand">ForgeTDEE</p>
        <h1>Training-aware calorie math</h1>
        <p className="lede">
          BMR, steps, zone 2, and your real lifting split — plus an optional educational
          androgen / front-load planner.
        </p>
        <div className="hero-cta">
          <a className="btn primary" href="#calculator">
            Open calculator
          </a>
          <a className="btn ghost" href="#hormones">
            PED / front-load module
          </a>
        </div>
      </header>

      <main id="calculator" className="layout">
        <div className="stack">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Body</h2>
                <p>Age, size, and composition set BMR. Body fat unlocks Katch–McArdle.</p>
              </div>
              <Segmented
                label="Units"
                value={units}
                onChange={setUnits}
                options={[
                  { value: "metric", label: "Metric" },
                  { value: "imperial", label: "Imperial" },
                ]}
              />
            </header>

            <Segmented
              label="Sex"
              value={body.sex}
              onChange={(sex) => setBody((b) => ({ ...b, sex }))}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
            />

            <div className="grid-3">
              <NumberInput
                label="Age"
                min={14}
                max={90}
                value={body.age}
                onChange={(e) => setBody((b) => ({ ...b, age: Number(e.target.value) || 0 }))}
              />
              {units === "metric" ? (
                <>
                  <NumberInput
                    label="Height (cm)"
                    min={120}
                    max={230}
                    value={Math.round(body.heightCm)}
                    onChange={(e) =>
                      setBody((b) => ({ ...b, heightCm: Number(e.target.value) || 0 }))
                    }
                  />
                  <NumberInput
                    label="Weight (kg)"
                    min={35}
                    max={250}
                    step={0.1}
                    value={weightDisplay}
                    onChange={(e) =>
                      setBody((b) => ({ ...b, weightKg: Number(e.target.value) || 0 }))
                    }
                  />
                </>
              ) : (
                <>
                  <div className="imperial-height">
                    <NumberInput
                      label="Height (ft)"
                      min={4}
                      max={7}
                      value={heightFt}
                      onChange={(e) => {
                        const ft = Number(e.target.value) || 0;
                        setBody((b) => ({ ...b, heightCm: cmFromFtIn(ft, heightIn) }));
                      }}
                    />
                    <NumberInput
                      label="In"
                      min={0}
                      max={11}
                      value={heightIn}
                      onChange={(e) => {
                        const inches = Number(e.target.value) || 0;
                        setBody((b) => ({ ...b, heightCm: cmFromFtIn(heightFt, inches) }));
                      }}
                    />
                  </div>
                  <NumberInput
                    label="Weight (lb)"
                    min={80}
                    max={550}
                    value={weightDisplay}
                    onChange={(e) =>
                      setBody((b) => ({
                        ...b,
                        weightKg: kgFromLb(Number(e.target.value) || 0),
                      }))
                    }
                  />
                </>
              )}
            </div>

            <NumberInput
              label="Body fat % (optional)"
              hint="Leave blank-ish / 0 to use Mifflin–St Jeor only"
              min={0}
              max={50}
              step={0.5}
              value={body.bodyFatPct ?? 0}
              onChange={(e) => {
                const v = Number(e.target.value);
                setBody((b) => ({
                  ...b,
                  bodyFatPct: !v ? null : v,
                }));
              }}
            />
          </section>

          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Daily movement</h2>
                <p>Steps cover NEAT. Zone 2 is structured low-intensity cardio minutes.</p>
              </div>
            </header>
            <div className="grid-3">
              <NumberInput
                label="Daily steps"
                min={0}
                max={40000}
                step={500}
                value={activity.dailySteps}
                onChange={(e) =>
                  setActivity((a) => ({ ...a, dailySteps: Number(e.target.value) || 0 }))
                }
              />
              <NumberInput
                label="Zone 2 min / week"
                min={0}
                max={600}
                step={15}
                value={activity.zone2MinPerWeek}
                onChange={(e) =>
                  setActivity((a) => ({
                    ...a,
                    zone2MinPerWeek: Number(e.target.value) || 0,
                  }))
                }
              />
              <SelectInput
                label="Zone 2 pace"
                value={activity.zone2Intensity}
                onChange={(e) =>
                  setActivity((a) => ({
                    ...a,
                    zone2Intensity: e.target.value as ActivityInput["zone2Intensity"],
                  }))
                }
              >
                <option value="easy">Easy (~4.5 MET)</option>
                <option value="steady">Steady (~5.5 MET)</option>
                <option value="brisk">Brisk (~6.5 MET)</option>
              </SelectInput>
            </div>
          </section>

          <TrainingSection training={training} setTraining={setTraining} />
          <HormoneSection hormones={hormones} setHormones={setHormones} />

          <section className="panel method">
            <h2>How the math works</h2>
            <ul>
              <li>
                <strong>BMR:</strong> Katch–McArdle when BF% is set; otherwise Mifflin–St Jeor.
              </li>
              <li>
                <strong>Steps:</strong> mass-scaled kcal/step with a quiet-day floor so sedentary
                living isn&apos;t double-counted.
              </li>
              <li>
                <strong>Zone 2:</strong> MET × kg × hours, averaged per day from weekly minutes.
              </li>
              <li>
                <strong>Lifting:</strong> session MET by intensity × focus factor (legs &gt; arms)
                + EPOC, from your split template.
              </li>
              <li>
                <strong>TEF:</strong> ~10% of subtotal for a mixed diet.
              </li>
              <li>
                <strong>Androgens (optional):</strong> conservative % BMR bump scaled vs ~125
                mg/wk TRT reference and weeks on — reflecting LBM accrual, not acute heat.
              </li>
              <li>
                <strong>Front-load:</strong> (weekly mg ÷ 7) × half-life days. Example: 150 mg/wk
                EQ @ 14 d ≈ 300 mg week-1 load, then 150 mg/wk.
              </li>
            </ul>
          </section>
        </div>

        <ResultsPanel
          breakdown={breakdown}
          goal={goal}
          onGoalChange={setGoal}
          hormoneEnabled={hormones.enabled}
        />
      </main>

      <footer className="footer">
        ForgeTDEE — estimates for planning. Not medical advice. AAS module is educational only.
      </footer>
    </div>
  );
}
