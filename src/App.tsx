import { useMemo, useState } from "react";
import { HormoneSection } from "./components/HormoneSection";
import { NumberInput, Segmented, SelectInput } from "./components/Fields";
import { Onboarding, emptyProfile, type ProfileState } from "./components/Onboarding";
import { RefeedPlannerCard } from "./components/RefeedPlannerCard";
import { ResultsPanel } from "./components/ResultsPanel";
import { ShareCard } from "./components/ShareCard";
import { TrainingSection } from "./components/TrainingSection";
import { clampConcentration } from "./lib/esters";
import {
  cmFromFtIn,
  computeBreakdown,
  emptyRefeedInput,
  inFromCm,
  kgFromLb,
  lbFromKg,
  suggestRefeedForGoal,
  type RefeedInput,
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

const STORAGE_KEY = "forgetdee-profile-v4";

function loadProfile(): ProfileState | null {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ??
      localStorage.getItem("forgetdee-profile-v3");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProfileState;
    if (!parsed?.body?.age || !parsed.body.heightCm || !parsed.body.weightKg) return null;
    if (!parsed.activity.stairmasterLevel) {
      parsed.activity.stairmasterLevel = 6;
    }
    if (!parsed.activity.zone2Modality) {
      parsed.activity.zone2Modality = "mixed";
    }
    if (!parsed.refeed) {
      parsed.refeed = {
        ...emptyRefeedInput(),
        ...suggestRefeedForGoal(parsed.goal ?? "maintain"),
      };
    }
    parsed.hormones.compounds = (parsed.hormones.compounds ?? []).map((c) => ({
      ...c,
      concentrationMgMl: clampConcentration(c.concentrationMgMl || 200),
      syringeMaxMl: c.syringeMaxMl || 1,
      alreadyPinnedMg: c.alreadyPinnedMg || 0,
      startWeekday: c.startWeekday ?? 1,
    }));
    return parsed;
  } catch {
    return null;
  }
}

function saveProfile(profile: ProfileState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

function clearProfile() {
  localStorage.removeItem(STORAGE_KEY);
}

export default function App() {
  const [boot] = useState(() => loadProfile());
  const [ready, setReady] = useState(() => Boolean(boot));
  const [units, setUnits] = useState<UnitSystem>(() => boot?.units ?? "imperial");
  const [body, setBody] = useState<BodyInput>(() => boot?.body ?? emptyProfile().body);
  const [activity, setActivity] = useState<ActivityInput>(
    () => boot?.activity ?? emptyProfile().activity,
  );
  const [training, setTraining] = useState<TrainingInput>(
    () => boot?.training ?? emptyProfile().training,
  );
  const [hormones, setHormones] = useState<HormoneInput>(
    () => boot?.hormones ?? emptyProfile().hormones,
  );
  const [goal, setGoal] = useState<Goal>(() => boot?.goal ?? "maintain");
  const [refeed, setRefeed] = useState<RefeedInput>(
    () => boot?.refeed ?? emptyRefeedInput(),
  );

  const persist = (next: Partial<ProfileState> & {
    body?: BodyInput;
    activity?: ActivityInput;
    training?: TrainingInput;
    hormones?: HormoneInput;
    goal?: Goal;
    refeed?: RefeedInput;
    units?: UnitSystem;
  }) => {
    const profile: ProfileState = {
      units: next.units ?? units,
      body: next.body ?? body,
      activity: next.activity ?? activity,
      training: next.training ?? training,
      hormones: next.hormones ?? hormones,
      goal: next.goal ?? goal,
      refeed: next.refeed ?? refeed,
    };
    saveProfile(profile);
  };

  const breakdown = useMemo(
    () => computeBreakdown(body, activity, training, hormones, goal, refeed),
    [body, activity, training, hormones, goal, refeed],
  );

  const totalInches = inFromCm(body.heightCm || 0);
  const heightFt = body.heightCm ? Math.floor(totalInches / 12) : 0;
  const heightIn = body.heightCm ? Math.round(totalInches % 12) : 0;
  const weightDisplay =
    !body.weightKg
      ? 0
      : units === "metric"
        ? Math.round(body.weightKg * 10) / 10
        : Math.round(lbFromKg(body.weightKg));

  const restartOnboarding = () => {
    clearProfile();
    const empty = emptyProfile();
    setReady(false);
    setUnits(empty.units);
    setBody(empty.body);
    setActivity(empty.activity);
    setTraining(empty.training);
    setHormones(empty.hormones);
    setGoal(empty.goal);
    setRefeed(empty.refeed);
  };

  const completeOnboarding = (profile: ProfileState) => {
    setUnits(profile.units);
    setBody(profile.body);
    setActivity(profile.activity);
    setTraining(profile.training);
    setHormones(profile.hormones);
    setGoal(profile.goal);
    setRefeed(profile.refeed ?? emptyRefeedInput());
    saveProfile({ ...profile, refeed: profile.refeed ?? emptyRefeedInput() });
    setReady(true);
  };

  if (!ready) {
    return (
      <div className="app">
        <div className="atmosphere" aria-hidden="true" />
        <header className="hero hero-onboard">
          <p className="brand">ForgeTDEE</p>
          <h1>Your training-aware calorie setup</h1>
          <p className="lede">
            Answer every question: walking pace, PEDs, StairMaster Zone 2, goals, and
            optional weekly / biweekly / monthly refeed or cheat days. Share this link — it
            works for anyone who opens it.
          </p>
        </header>
        <Onboarding onComplete={completeOnboarding} />
        <ShareCard />
        <footer className="footer">
          ForgeTDEE — educational estimates only. Not medical advice.
        </footer>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="atmosphere" aria-hidden="true" />

      <header className="hero">
        <p className="brand">ForgeTDEE</p>
        <h1>Your TDEE from the answers you gave</h1>
        <p className="lede">
          Edit any section below. Restart onboarding anytime to wipe saved answers and start
          blank again. Snapchat blocks tunnel links — use the Share card’s Netlify URL.
        </p>
        <div className="hero-cta">
          <a className="btn primary" href="#calculator">
            Jump to results
          </a>
          <button type="button" className="btn ghost" onClick={restartOnboarding}>
            Restart onboarding
          </button>
        </div>
      </header>

      <main id="calculator" className="layout">
        <div className="stack">
          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Body</h2>
                <p>
                  With BF%, we use Cunningham (500 + 22×FFM). Athletes without BF% get ten Haaf.
                  Otherwise Mifflin–St Jeor.
                </p>
              </div>
              <Segmented
                label="Units"
                value={units}
                onChange={(u) => {
                  setUnits(u);
                  persist({ units: u });
                }}
                options={[
                  { value: "imperial", label: "Imperial" },
                  { value: "metric", label: "Metric" },
                ]}
              />
            </header>

            <Segmented
              label="Sex"
              value={body.sex}
              onChange={(sex) => {
                const next = { ...body, sex };
                setBody(next);
                persist({ body: next });
              }}
              options={[
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
            />

            <div className="grid-2">
              <NumberInput
                label="Age"
                min={14}
                max={90}
                value={body.age || ""}
                onChange={(e) => {
                  const next = { ...body, age: Number(e.target.value) || 0 };
                  setBody(next);
                  persist({ body: next });
                }}
              />
              {units === "imperial" ? (
                <NumberInput
                  label="Weight (lb)"
                  min={80}
                  max={550}
                  value={weightDisplay || ""}
                  onChange={(e) => {
                    const next = {
                      ...body,
                      weightKg: kgFromLb(Number(e.target.value) || 0),
                    };
                    setBody(next);
                    persist({ body: next });
                  }}
                />
              ) : (
                <NumberInput
                  label="Weight (kg)"
                  min={35}
                  max={250}
                  step={0.1}
                  value={weightDisplay || ""}
                  onChange={(e) => {
                    const next = { ...body, weightKg: Number(e.target.value) || 0 };
                    setBody(next);
                    persist({ body: next });
                  }}
                />
              )}
            </div>

            {units === "imperial" ? (
              <div className="height-block">
                <p className="field-label">Height</p>
                <div className="imperial-height">
                  <NumberInput
                    label="Feet"
                    min={4}
                    max={7}
                    value={heightFt || ""}
                    onChange={(e) => {
                      const ft = Number(e.target.value) || 0;
                      const next = { ...body, heightCm: cmFromFtIn(ft, heightIn) };
                      setBody(next);
                      persist({ body: next });
                    }}
                  />
                  <NumberInput
                    label="Inches"
                    min={0}
                    max={11}
                    value={heightIn || ""}
                    onChange={(e) => {
                      const inches = Number(e.target.value) || 0;
                      const next = { ...body, heightCm: cmFromFtIn(heightFt, inches) };
                      setBody(next);
                      persist({ body: next });
                    }}
                  />
                </div>
              </div>
            ) : (
              <NumberInput
                label="Height (cm)"
                min={120}
                max={230}
                value={body.heightCm ? Math.round(body.heightCm) : ""}
                onChange={(e) => {
                  const next = { ...body, heightCm: Number(e.target.value) || 0 };
                  setBody(next);
                  persist({ body: next });
                }}
              />
            )}

            <NumberInput
              label="Body fat % (optional)"
              hint="DEXA/BodPod preferred — unlocks Cunningham FFM equation"
              min={0}
              max={50}
              step={0.5}
              value={body.bodyFatPct ?? ""}
              onChange={(e) => {
                const v = Number(e.target.value);
                const next = {
                  ...body,
                  bodyFatPct: !v ? null : v,
                };
                setBody(next);
                persist({ body: next });
              }}
            />
          </section>

          <section className="panel">
            <header className="panel-head">
              <div>
                <h2>Daily movement</h2>
                <p>
                  Steps use net walking cost (~35–60 kcal/1000 steps, mass-scaled). Zone 2 uses
                  net METs (MET−1) so resting burn isn&apos;t double-counted.
                </p>
              </div>
            </header>
            <div className="grid-3">
              <NumberInput
                label="Daily steps"
                min={0}
                max={40000}
                step={500}
                value={activity.dailySteps || ""}
                onChange={(e) => {
                  const next = {
                    ...activity,
                    dailySteps: Number(e.target.value) || 0,
                  };
                  setActivity(next);
                  persist({ activity: next });
                }}
              />
              <SelectInput
                label="Step pace"
                value={activity.stepPace}
                onChange={(e) => {
                  const next = {
                    ...activity,
                    stepPace: e.target.value as ActivityInput["stepPace"],
                  };
                  setActivity(next);
                  persist({ activity: next });
                }}
              >
                <option value="leisure">Leisure (~35 kcal/1k @70kg)</option>
                <option value="normal">Normal (~45 kcal/1k @70kg)</option>
                <option value="brisk">Brisk (~60 kcal/1k @70kg)</option>
              </SelectInput>
              <NumberInput
                label="Zone 2 min / week"
                min={0}
                max={600}
                step={15}
                value={activity.zone2MinPerWeek || ""}
                onChange={(e) => {
                  const next = {
                    ...activity,
                    zone2MinPerWeek: Number(e.target.value) || 0,
                  };
                  setActivity(next);
                  persist({ activity: next });
                }}
              />
            </div>
            <div className="grid-2">
              <SelectInput
                label="Zone 2 modality"
                value={activity.zone2Modality}
                onChange={(e) => {
                  const modality = e.target.value as ActivityInput["zone2Modality"];
                  const next = {
                    ...activity,
                    zone2Modality: modality,
                    stairmasterLevel:
                      modality === "stairmaster"
                        ? activity.stairmasterLevel || breakdown.recommendedStairmasterLevel || 6
                        : activity.stairmasterLevel,
                  };
                  setActivity(next);
                  persist({ activity: next });
                }}
              >
                <option value="stairmaster">StairMaster / Stepmill</option>
                <option value="mixed">Mixed / general</option>
                <option value="walk">Walk</option>
                <option value="bike">Bike</option>
                <option value="run">Easy run</option>
                <option value="row">Row</option>
              </SelectInput>
              {activity.zone2Modality === "stairmaster" ? (
                <NumberInput
                  label={`StairMaster level (rec. ${breakdown.recommendedStairmasterLevel ?? "—"})`}
                  hint={
                    breakdown.zone2TargetHrLow != null
                      ? `Z2 HR ${breakdown.zone2TargetHrLow}–${breakdown.zone2TargetHrHigh} bpm from age/size/PEDs`
                      : "Level for conversational Zone 2"
                  }
                  min={1}
                  max={20}
                  value={activity.stairmasterLevel || ""}
                  onChange={(e) => {
                    const next = {
                      ...activity,
                      stairmasterLevel: Number(e.target.value) || 0,
                    };
                    setActivity(next);
                    persist({ activity: next });
                  }}
                />
              ) : (
                <SelectInput
                  label="Zone 2 effort"
                  value={activity.zone2Intensity}
                  onChange={(e) => {
                    const next = {
                      ...activity,
                      zone2Intensity: e.target.value as ActivityInput["zone2Intensity"],
                    };
                    setActivity(next);
                    persist({ activity: next });
                  }}
                >
                  <option value="easy">Easy</option>
                  <option value="steady">Steady conversational</option>
                  <option value="brisk">Brisk top of Z2</option>
                </SelectInput>
              )}
            </div>
            {activity.zone2Modality === "stairmaster" ? (
              <button
                type="button"
                className="btn ghost small"
                style={{ marginTop: "0.75rem" }}
                onClick={() => {
                  const lvl = breakdown.recommendedStairmasterLevel ?? 6;
                  const next = { ...activity, stairmasterLevel: lvl };
                  setActivity(next);
                  persist({ activity: next });
                }}
              >
                Use recommended StairMaster level {breakdown.recommendedStairmasterLevel}
              </button>
            ) : null}
          </section>

          <TrainingSection
            training={training}
            setTraining={(updater) => {
              setTraining((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                persist({ training: next });
                return next;
              });
            }}
          />
          <HormoneSection
            hormones={hormones}
            setHormones={(updater) => {
              setHormones((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                persist({ hormones: next });
                return next;
              });
            }}
          />

          <RefeedPlannerCard
            refeed={refeed}
            cutHint={goal === "cut" || goal === "aggressive_cut"}
            onChange={(next) => {
              setRefeed(next);
              persist({ refeed: next });
            }}
          />

          <ShareCard />

          <section className="panel method">
            <h2>How the math works</h2>
            <ul>
              <li>
                <strong>RMR:</strong> Cunningham when BF% known; ten Haaf for trained lifters
                without BF%; Mifflin–St Jeor otherwise.
              </li>
              <li>
                <strong>Steps / Zone 2 / lifting:</strong> mass-scaled walking cost + 2024
                Compendium net METs + modest capped EPOC + ~10% TEF.
              </li>
              <li>
                <strong>Front-load (all esters):</strong> Bill Roberts — FL = (weekly × t½/7) +
                usual pin. Half-lives from steroidplanner.com. Not multi-week double dosing.
              </li>
            </ul>
            <p className="muted-block">
              Full citations live in <code>RESEARCH.md</code>. Estimates for planning — not
              medical advice.
            </p>
          </section>
        </div>

        <ResultsPanel
          breakdown={breakdown}
          goal={goal}
          hormoneEnabled={hormones.enabled}
          onGoalChange={(g) => {
            setGoal(g);
            const suggested = {
              ...refeed,
              ...suggestRefeedForGoal(g),
            };
            setRefeed(suggested);
            persist({ goal: g, refeed: suggested });
          }}
        />
      </main>

      <footer className="footer">
        ForgeTDEE — standalone project. Educational AAS module only.{" "}
        <button type="button" className="text-btn" onClick={restartOnboarding}>
          Restart onboarding
        </button>
      </footer>
    </div>
  );
}
