import { useMemo, useState } from "react";
import type {
  ActivityInput,
  BodyInput,
  Goal,
  HormoneInput,
  TrainingInput,
  UnitSystem,
} from "../lib/types";
import {
  GOAL_OPTIONS,
  SPLIT_PRESETS,
  cmFromFtIn,
  kgFromLb,
  recommendStairmasterLevel,
  emptyRefeedInput,
  suggestRefeedForGoal,
  type RefeedInput,
} from "../lib/tdee";
import {
  COMPOUND_LIBRARY,
  createCompoundFromTemplate,
  getCompound,
  recomputeFrontLoadMg,
} from "../lib/esters";
import { PED_FAMILIES, getSchedule, type DoseScheduleId } from "../lib/compounds";
import { NumberInput, Segmented, SelectInput } from "./Fields";
import { FrontLoadProtocolCard } from "./FrontLoadProtocolCard";
import { StackPinCalendar } from "./StackPinCalendar";
import { RefeedPlannerCard } from "./RefeedPlannerCard";

export interface ProfileState {
  units: UnitSystem;
  body: BodyInput;
  activity: ActivityInput;
  training: TrainingInput;
  hormones: HormoneInput;
  goal: Goal;
  refeed: RefeedInput;
}

export function emptyProfile(): ProfileState {
  return {
    units: "imperial",
    body: {
      sex: "male",
      age: 0,
      heightCm: 0,
      weightKg: 0,
      bodyFatPct: null,
    },
    activity: {
      dailySteps: 0,
      stepPace: "normal",
      zone2MinPerWeek: 0,
      zone2Intensity: "steady",
      zone2Modality: "stairmaster",
      stairmasterLevel: 6,
    },
    training: {
      sessionsPerWeek: 0,
      avgDurationMin: 0,
      splitId: "upper_lower",
      customDays: [],
      experienceYears: 0,
    },
    hormones: {
      enabled: false,
      compounds: [],
      weeksOn: 0,
    },
    goal: "maintain",
    refeed: emptyRefeedInput(),
  };
}

/** PEDs before Zone 2 so StairMaster level can use the stack. */
const STEPS = [
  "welcome",
  "sex",
  "age",
  "height",
  "weight",
  "bodyfat",
  "steps",
  "pace",
  "training",
  "split",
  "peds",
  "zone2",
  "goal",
  "refeed",
] as const;

type StepId = (typeof STEPS)[number];

const STEP_COPY: Record<StepId, { title: string; blurb: string }> = {
  welcome: {
    title: "Let’s build your numbers",
    blurb: "Nothing is prefilled. You’ll set body stats, walking pace, PEDs, StairMaster Zone 2 level, training, and goal.",
  },
  sex: {
    title: "Sex",
    blurb: "Used for Mifflin–St Jeor when body-fat % isn’t available.",
  },
  age: {
    title: "How old are you?",
    blurb: "Age feeds RMR and your Zone 2 heart-rate / StairMaster target.",
  },
  height: {
    title: "What’s your height?",
    blurb: "Imperial by default — feet and inches are separate fields.",
  },
  weight: {
    title: "What’s your body weight?",
    blurb: "Scales TDEE, step burn, cardio METs, macros, and StairMaster level.",
  },
  bodyfat: {
    title: "Body-fat % (optional)",
    blurb: "If you know it (DEXA / BodPod preferred), we use Cunningham on FFM. Skip if unsure.",
  },
  steps: {
    title: "How many steps per day?",
    blurb: "Your average daily step count. Walking pace is the next question.",
  },
  pace: {
    title: "Walking pace",
    blurb: "Required for step → calorie math (~35 / 45 / 60 kcal per 1,000 steps at 70 kg, then mass-scaled).",
  },
  training: {
    title: "Lifting schedule",
    blurb: "How many sessions per week, how long, and roughly how experienced you are.",
  },
  split: {
    title: "Workout split",
    blurb: "Pick a preset or custom — you’ll refine custom days after onboarding.",
  },
  peds: {
    title: "PEDs / androgens",
    blurb: "Optional educational modeling. Add compounds here — nothing is auto-seeded. This also adjusts StairMaster Zone 2 level next.",
  },
  zone2: {
    title: "Weekly Zone 2 cardio",
    blurb: "Include StairMaster if that’s your modality. We’ll recommend a console level from age, height, weight, and PEDs.",
  },
  goal: {
    title: "What’s the goal?",
    blurb: "Sets daily calories and macro bias — including slow lean bulk, PEDs recomp, and aggressive cut/bulk.",
  },
  refeed: {
    title: "Refeeds & cheat days",
    blurb: "Plan weekly / biweekly / monthly refeeds (great on cuts) or cheat days. Skip if you want straight daily targets.",
  },
};

interface Props {
  onComplete: (profile: ProfileState) => void;
}

export function Onboarding({ onComplete }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const [draft, setDraft] = useState<ProfileState>(emptyProfile);
  const [heightFt, setHeightFt] = useState(0);
  const [heightIn, setHeightIn] = useState(0);
  const [weightLb, setWeightLb] = useState(0);
  const [bfDraft, setBfDraft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pedFamily, setPedFamily] = useState<string>("testosterone");

  const step = STEPS[stepIdx]!;
  const copy = STEP_COPY[step];
  const progress = ((stepIdx + 1) / STEPS.length) * 100;

  const bodyForStair: BodyInput = {
    ...draft.body,
    heightCm: draft.body.heightCm || cmFromFtIn(heightFt, heightIn),
    weightKg: draft.body.weightKg || kgFromLb(weightLb),
    age: draft.body.age,
  };

  const stairRec = useMemo(
    () => recommendStairmasterLevel(bodyForStair, draft.hormones),
    [
      bodyForStair.age,
      bodyForStair.heightCm,
      bodyForStair.weightKg,
      draft.hormones.enabled,
      draft.hormones.compounds,
    ],
  );

  const pedCatalog = useMemo(
    () =>
      pedFamily === "all"
        ? COMPOUND_LIBRARY.filter((c) => c.family !== "ancillary")
        : COMPOUND_LIBRARY.filter((c) => c.family === pedFamily),
    [pedFamily],
  );

  const goBack = () => {
    setError(null);
    setStepIdx((i) => Math.max(0, i - 1));
  };

  const finish = (profile: ProfileState) => {
    onComplete(profile);
  };

  const addPed = (templateId: string) => {
    setDraft((d) => {
      if (d.hormones.compounds.some((c) => c.compoundId === templateId)) return d;
      // Blank dose — user must enter their own mg/wk (no library mock defaults).
      const compound = createCompoundFromTemplate(templateId, {
        weeklyMg: 0,
        frontLoadWeeks: 0,
        frontLoadMg: null,
      });
      return {
        ...d,
        hormones: {
          enabled: true,
          weeksOn: d.hormones.weeksOn, // keep whatever they set (incl. 0 / week 1)
          compounds: [...d.hormones.compounds, compound],
        },
      };
    });
  };

  const patchPed = (id: string, patch: Partial<(typeof draft.hormones.compounds)[number]>) => {
    setDraft((d) => ({
      ...d,
      hormones: {
        ...d.hormones,
        compounds: d.hormones.compounds.map((c) => {
          if (c.id !== id) return c;
          const next = { ...c, ...patch };
          if (patch.scheduleId != null) {
            const s = getSchedule(patch.scheduleId as DoseScheduleId);
            next.intervalDays = s.intervalDays;
            next.injectionsPerWeek = 7 / s.intervalDays;
          }
          if (next.frontLoadWeeks <= 0) {
            next.frontLoadMg = null;
          } else if (patch.frontLoadMg == null) {
            next.frontLoadMg = recomputeFrontLoadMg(next);
          }
          return next;
        }),
      },
    }));
  };

  const removePed = (id: string) => {
    setDraft((d) => ({
      ...d,
      hormones: {
        ...d.hormones,
        compounds: d.hormones.compounds.filter((c) => c.id !== id),
        enabled: d.hormones.compounds.filter((c) => c.id !== id).length > 0,
      },
    }));
  };

  const goNext = () => {
    setError(null);

    switch (step) {
      case "welcome":
      case "sex":
        break;
      case "age":
        if (draft.body.age < 14 || draft.body.age > 90) {
          setError("Enter an age between 14 and 90.");
          return;
        }
        break;
      case "height": {
        if (heightFt < 4 || heightFt > 7 || heightIn < 0 || heightIn > 11) {
          setError("Enter height as feet (4–7) and inches (0–11).");
          return;
        }
        setDraft((d) => ({
          ...d,
          body: { ...d.body, heightCm: cmFromFtIn(heightFt, heightIn) },
        }));
        break;
      }
      case "weight": {
        if (weightLb < 80 || weightLb > 550) {
          setError("Enter a weight between 80 and 550 lb.");
          return;
        }
        setDraft((d) => ({
          ...d,
          body: { ...d.body, weightKg: kgFromLb(weightLb) },
        }));
        break;
      }
      case "bodyfat":
        if (bfDraft > 0 && (bfDraft < 3 || bfDraft > 50)) {
          setError("Body fat should be blank/0 to skip, or between 3 and 50%.");
          return;
        }
        setDraft((d) => ({
          ...d,
          body: { ...d.body, bodyFatPct: bfDraft > 0 ? bfDraft : null },
        }));
        break;
      case "steps":
        if (draft.activity.dailySteps < 0 || draft.activity.dailySteps > 40000) {
          setError("Enter daily steps (0–40,000).");
          return;
        }
        break;
      case "pace":
        break;
      case "training":
        if (draft.training.sessionsPerWeek < 0 || draft.training.sessionsPerWeek > 14) {
          setError("Enter sessions per week (0–14).");
          return;
        }
        if (
          draft.training.sessionsPerWeek > 0 &&
          (draft.training.avgDurationMin < 15 || draft.training.avgDurationMin > 240)
        ) {
          setError("Enter average session length (15–240 min).");
          return;
        }
        break;
      case "split":
        break;
      case "peds": {
        if (!draft.hormones.enabled) break;
        if (draft.hormones.compounds.length === 0) {
          setError("Add at least one compound, or turn PEDs off.");
          return;
        }
        if (draft.hormones.weeksOn < 1) {
          setError(
            "Enter weeks on this protocol (use 1 if this is week 1 of a new blast off cruise).",
          );
          return;
        }
        const missingDose = draft.hormones.compounds.find((c) => c.weeklyMg <= 0);
        if (missingDose) {
          setError(`Enter a weekly dose (mg) for ${missingDose.name}.`);
          return;
        }
        break;
      }
      case "zone2": {
        if (draft.activity.zone2MinPerWeek < 0 || draft.activity.zone2MinPerWeek > 600) {
          setError("Enter Zone 2 minutes per week (0–600).");
          return;
        }
        if (
          draft.activity.zone2Modality === "stairmaster" &&
          draft.activity.zone2MinPerWeek > 0 &&
          (draft.activity.stairmasterLevel < 1 || draft.activity.stairmasterLevel > 20)
        ) {
          setError("Enter StairMaster level 1–20 (or tap Use recommended).");
          return;
        }
        break;
      }
      case "goal":
        // Auto-suggest refeed/cheat defaults for the chosen goal, then continue
        setDraft((d) => ({
          ...d,
          refeed: { ...d.refeed, ...suggestRefeedForGoal(d.goal) },
        }));
        break;
      case "refeed":
        finish({
          ...draft,
          body: {
            ...draft.body,
            heightCm: draft.body.heightCm || cmFromFtIn(heightFt, heightIn),
            weightKg: draft.body.weightKg || kgFromLb(weightLb),
            bodyFatPct: bfDraft > 0 ? bfDraft : draft.body.bodyFatPct,
          },
          activity: {
            ...draft.activity,
            stairmasterLevel:
              draft.activity.zone2Modality === "stairmaster"
                ? draft.activity.stairmasterLevel || stairRec.level
                : draft.activity.stairmasterLevel,
          },
          hormones: {
            enabled: draft.hormones.enabled && draft.hormones.compounds.length > 0,
            compounds: draft.hormones.compounds,
            weeksOn:
              draft.hormones.enabled && draft.hormones.compounds.length > 0
                ? Math.max(0, draft.hormones.weeksOn)
                : 0,
          },
          refeed: draft.refeed,
        });
        return;
      default: {
        const _e: never = step;
        return _e;
      }
    }

    // When entering zone2 from peds, auto-fill recommended stair level
    if (STEPS[stepIdx + 1] === "zone2") {
      setDraft((d) => ({
        ...d,
        activity: {
          ...d.activity,
          stairmasterLevel: recommendStairmasterLevel(
            {
              ...d.body,
              heightCm: d.body.heightCm || cmFromFtIn(heightFt, heightIn),
              weightKg: d.body.weightKg || kgFromLb(weightLb),
            },
            d.hormones,
          ).level,
        },
      }));
    }

    setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
  };

  return (
    <section className="onboarding" aria-labelledby="onboard-title">
      <div className="onboard-progress" aria-hidden="true">
        <div className="onboard-progress-fill" style={{ width: `${progress}%` }} />
      </div>
      <p className="onboard-step-label">
        Question {stepIdx + 1} of {STEPS.length}
      </p>
      <h2 id="onboard-title">{copy.title}</h2>
      <p className="onboard-blurb">{copy.blurb}</p>

      <div className="onboard-body">
        {step === "welcome" && (
          <ul className="onboard-checklist">
            <li>Body: sex, age, height (ft/in), weight, optional BF%</li>
            <li>Steps + <strong>walking pace</strong></li>
            <li>Lifting days, duration, split</li>
            <li>
              <strong>PEDs page</strong> — add compounds yourself
            </li>
            <li>
              Zone 2 including <strong>StairMaster level</strong> from age / size / PEDs
            </li>
            <li>
              Goals: aggressive cut → slow lean bulk → aggressive bulk + PEDs recomp
            </li>
          </ul>
        )}

        {step === "sex" && (
          <Segmented
            label="Sex"
            value={draft.body.sex}
            onChange={(sex) => setDraft((d) => ({ ...d, body: { ...d.body, sex } }))}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
            ]}
          />
        )}

        {step === "age" && (
          <NumberInput
            label="Age (years)"
            min={14}
            max={90}
            value={draft.body.age || ""}
            placeholder="e.g. 28"
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                body: { ...d.body, age: Number(e.target.value) || 0 },
              }))
            }
          />
        )}

        {step === "height" && (
          <div className="imperial-height">
            <NumberInput
              label="Feet"
              min={4}
              max={7}
              value={heightFt || ""}
              placeholder="5"
              onChange={(e) => setHeightFt(Number(e.target.value) || 0)}
            />
            <NumberInput
              label="Inches"
              min={0}
              max={11}
              value={heightIn || ""}
              placeholder="11"
              onChange={(e) => setHeightIn(Number(e.target.value) || 0)}
            />
          </div>
        )}

        {step === "weight" && (
          <NumberInput
            label="Weight (lb)"
            min={80}
            max={550}
            value={weightLb || ""}
            placeholder="e.g. 195"
            onChange={(e) => setWeightLb(Number(e.target.value) || 0)}
          />
        )}

        {step === "bodyfat" && (
          <NumberInput
            label="Body fat % (0 = skip)"
            min={0}
            max={50}
            step={0.5}
            value={bfDraft || ""}
            placeholder="Skip with 0"
            onChange={(e) => setBfDraft(Number(e.target.value) || 0)}
          />
        )}

        {step === "steps" && (
          <NumberInput
            label="Average daily steps"
            min={0}
            max={40000}
            step={500}
            value={draft.activity.dailySteps || ""}
            placeholder="e.g. 8000"
            onChange={(e) =>
              setDraft((d) => ({
                ...d,
                activity: {
                  ...d.activity,
                  dailySteps: Number(e.target.value) || 0,
                },
              }))
            }
          />
        )}

        {step === "pace" && (
          <div className="choice-stack">
            {(
              [
                {
                  value: "leisure" as const,
                  label: "Leisure / easy stroll",
                  detail: "~35 kcal / 1,000 steps @ 70 kg",
                },
                {
                  value: "normal" as const,
                  label: "Normal walking pace",
                  detail: "~45 kcal / 1,000 steps @ 70 kg",
                },
                {
                  value: "brisk" as const,
                  label: "Brisk walk",
                  detail: "~60 kcal / 1,000 steps @ 70 kg",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  draft.activity.stepPace === opt.value
                    ? "choice-card active"
                    : "choice-card"
                }
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    activity: { ...d.activity, stepPace: opt.value },
                  }))
                }
              >
                <strong>{opt.label}</strong>
                <span>{opt.detail}</span>
              </button>
            ))}
          </div>
        )}

        {step === "training" && (
          <div className="grid-2">
            <NumberInput
              label="Lift sessions / week"
              min={0}
              max={14}
              value={draft.training.sessionsPerWeek || ""}
              placeholder="e.g. 4"
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  training: {
                    ...d.training,
                    sessionsPerWeek: Number(e.target.value) || 0,
                  },
                }))
              }
            />
            <NumberInput
              label="Avg session length (min)"
              min={0}
              max={240}
              step={5}
              value={draft.training.avgDurationMin || ""}
              placeholder="e.g. 70"
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  training: {
                    ...d.training,
                    avgDurationMin: Number(e.target.value) || 0,
                  },
                }))
              }
            />
            <NumberInput
              label="Years lifting"
              min={0}
              max={40}
              step={0.5}
              value={draft.training.experienceYears || ""}
              placeholder="e.g. 3"
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  training: {
                    ...d.training,
                    experienceYears: Number(e.target.value) || 0,
                  },
                }))
              }
            />
          </div>
        )}

        {step === "split" && (
          <div>
            <p className="field-label">Choose your split</p>
            <p className="muted tiny" style={{ marginBottom: "0.75rem" }}>
              PPL, PPLUL, and Upper/Lower are the main hypertrophy defaults — pick one or go
              custom later.
            </p>
            <div className="split-grid">
              {(
                Object.keys(SPLIT_PRESETS) as Exclude<TrainingInput["splitId"], "custom">[]
              ).map((id) => {
                const preset = SPLIT_PRESETS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={
                      draft.training.splitId === id ? "split-card active" : "split-card"
                    }
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        training: {
                          ...d.training,
                          splitId: id,
                          customDays: [],
                          sessionsPerWeek: preset.days.length,
                          avgDurationMin: Math.round(
                            preset.days.reduce((s, day) => s + day.durationMin, 0) /
                              preset.days.length,
                          ),
                        },
                      }))
                    }
                  >
                    <strong>{preset.label}</strong>
                    <span>
                      {preset.blurb} · {preset.days.length}×/wk
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                className={
                  draft.training.splitId === "custom" ? "split-card active" : "split-card"
                }
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    training: {
                      ...d.training,
                      splitId: "custom",
                      customDays:
                        d.training.customDays.length > 0
                          ? d.training.customDays
                          : [
                              {
                                id: crypto.randomUUID(),
                                label: "Push",
                                focus: "push",
                                durationMin: d.training.avgDurationMin || 70,
                                intensity: "hard",
                              },
                              {
                                id: crypto.randomUUID(),
                                label: "Pull",
                                focus: "pull",
                                durationMin: d.training.avgDurationMin || 70,
                                intensity: "hard",
                              },
                              {
                                id: crypto.randomUUID(),
                                label: "Legs",
                                focus: "legs",
                                durationMin: d.training.avgDurationMin || 75,
                                intensity: "hard",
                              },
                            ],
                      sessionsPerWeek: 3,
                    },
                  }))
                }
              >
                <strong>Custom</strong>
                <span>Build your own — starts as PPL seed</span>
              </button>
            </div>
          </div>
        )}

        {step === "peds" && (
          <div className="peds-onboard">
            <Segmented
              label="Include PED modeling?"
              value={draft.hormones.enabled ? "yes" : "no"}
              onChange={(v) =>
                setDraft((d) => ({
                  ...d,
                  hormones: {
                    enabled: v === "yes",
                    compounds: v === "yes" ? d.hormones.compounds : [],
                    // Never prefill 8 — blank until you set week 1 blast, cruise, etc.
                    weeksOn: v === "yes" ? d.hormones.weeksOn : 0,
                  },
                }))
              }
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes — add compounds" },
              ]}
            />

            {draft.hormones.enabled ? (
              <>
                <p className="field-label">Protocol timing</p>
                <button
                  type="button"
                  className={
                    draft.hormones.weeksOn === 1 ? "choice-card active" : "choice-card"
                  }
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      hormones: { ...d.hormones, weeksOn: 1 },
                    }))
                  }
                >
                  <strong>Week 1 — new blast off cruise</strong>
                  <span>
                    Tap if this is your first week on the new blast. Or type any week count below
                    (nothing defaults to 8).
                  </span>
                </button>

                <NumberInput
                  label="Weeks on current blast / protocol"
                  hint="1 = first week off cruise. Blank until you enter a number."
                  min={1}
                  max={52}
                  value={draft.hormones.weeksOn || ""}
                  placeholder="e.g. 1"
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      hormones: {
                        ...d.hormones,
                        weeksOn: Number(e.target.value) || 0,
                      },
                    }))
                  }
                />

                <div className="catalog-filters">
                  {[
                    { id: "all", label: "All" },
                    ...PED_FAMILIES.filter(
                      (f) => f.id !== "ancillary" && f.id !== "custom",
                    ),
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={pedFamily === f.id ? "chip active" : "chip"}
                      onClick={() => setPedFamily(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="onboard-ped-grid">
                  {pedCatalog.slice(0, 18).map((c) => {
                    const added = draft.hormones.compounds.some(
                      (x) => x.compoundId === c.id,
                    );
                    return (
                      <button
                        key={c.id}
                        type="button"
                        className={added ? "choice-card active" : "choice-card"}
                        disabled={added}
                        onClick={() => addPed(c.id)}
                      >
                        <strong>{c.shortName}</strong>
                        <span>
                          t½ {c.halfLifeDays}d · {(c.activeFraction * 100).toFixed(0)}% act
                        </span>
                      </button>
                    );
                  })}
                </div>

                {draft.hormones.compounds.length > 0 ? (
                  <div className="onboard-stack">
                    <h3>Your stack — set your doses</h3>
                    <p className="muted-block">
                      Compounds start at <strong>0 mg/wk</strong>. Enter your real weekly dose and
                      pin schedule here (no mock 500/400 fills).
                    </p>
                    {draft.hormones.compounds.length > 0 ? (
                      <StackPinCalendar compounds={draft.hormones.compounds} />
                    ) : null}
                    {draft.hormones.compounds.map((c) => {
                      const tmpl = getCompound(c.compoundId);
                      return (
                        <div key={c.id} className="onboard-dose-card">
                          <div className="onboard-stack-row">
                            <div>
                              <strong>{c.name}</strong>
                              <span className="muted tiny">
                                Library range {tmpl.defaultWeeklyMg} mg/wk is only a reference —
                                not applied
                              </span>
                            </div>
                            <button
                              type="button"
                              className="text-btn danger"
                              onClick={() => removePed(c.id)}
                            >
                              Remove
                            </button>
                          </div>
                          <div className="grid-2">
                            <NumberInput
                              label="Weekly dose (mg)"
                              min={0}
                              step={25}
                              value={c.weeklyMg || ""}
                              placeholder="Your dose"
                              onChange={(e) =>
                                patchPed(c.id, {
                                  weeklyMg: Number(e.target.value) || 0,
                                })
                              }
                            />
                          </div>
                          <FrontLoadProtocolCard
                            compound={c}
                            onChange={(patch) => patchPed(c.id, patch)}
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="muted-block">
                    Tap compounds above to add them. Doses stay blank until you type them.
                  </p>
                )}
              </>
            ) : (
              <p className="muted-block">
                Choose Yes to open the compound library on this step. Natural trainees can skip.
              </p>
            )}
          </div>
        )}

        {step === "zone2" && (
          <div className="grid-2">
            <NumberInput
              label="Zone 2 minutes / week"
              min={0}
              max={600}
              step={15}
              value={draft.activity.zone2MinPerWeek || ""}
              placeholder="e.g. 120"
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  activity: {
                    ...d.activity,
                    zone2MinPerWeek: Number(e.target.value) || 0,
                  },
                }))
              }
            />
            <SelectInput
              label="Modality"
              value={draft.activity.zone2Modality}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  activity: {
                    ...d.activity,
                    zone2Modality: e.target.value as ActivityInput["zone2Modality"],
                  },
                }))
              }
            >
              <option value="stairmaster">StairMaster / Stepmill</option>
              <option value="walk">Walk</option>
              <option value="bike">Bike</option>
              <option value="run">Easy run</option>
              <option value="row">Row</option>
              <option value="mixed">Mixed</option>
            </SelectInput>

            {draft.activity.zone2Modality === "stairmaster" ? (
              <>
                <div className="stair-rec">
                  <p>
                    <strong>Recommended level {stairRec.level}</strong> for Zone 2
                  </p>
                  <p className="muted tiny">
                    Target HR {stairRec.targetHrLow}–{stairRec.targetHrHigh} bpm (≈60–70% of
                    Tanaka HRmax {stairRec.hrMax}). Uses age, height, weight
                    {draft.hormones.enabled && draft.hormones.compounds.length
                      ? ", and your PED stack"
                      : ""}
                    .
                  </p>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        activity: {
                          ...d.activity,
                          stairmasterLevel: stairRec.level,
                        },
                      }))
                    }
                  >
                    Use recommended level {stairRec.level}
                  </button>
                </div>
                <NumberInput
                  label="StairMaster level (1–20)"
                  min={1}
                  max={20}
                  value={draft.activity.stairmasterLevel || ""}
                  placeholder={String(stairRec.level)}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      activity: {
                        ...d.activity,
                        stairmasterLevel: Number(e.target.value) || 0,
                      },
                    }))
                  }
                />
              </>
            ) : (
              <SelectInput
                label="Effort band"
                value={draft.activity.zone2Intensity}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    activity: {
                      ...d.activity,
                      zone2Intensity: e.target
                        .value as ActivityInput["zone2Intensity"],
                    },
                  }))
                }
              >
                <option value="easy">Easy</option>
                <option value="steady">Steady conversational</option>
                <option value="brisk">Brisk top of Z2</option>
              </SelectInput>
            )}
          </div>
        )}

        {step === "goal" && (
          <div className="choice-stack">
            {GOAL_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={draft.goal === g.id ? "choice-card active" : "choice-card"}
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    goal: g.id,
                    refeed: { ...d.refeed, ...suggestRefeedForGoal(g.id) },
                  }))
                }
              >
                <strong>{g.label}</strong>
                <span>{g.blurb}</span>
              </button>
            ))}
          </div>
        )}

        {step === "refeed" && (
          <RefeedPlannerCard
            refeed={draft.refeed}
            cutHint={draft.goal === "cut" || draft.goal === "aggressive_cut"}
            onChange={(refeed) => setDraft((d) => ({ ...d, refeed }))}
          />
        )}
      </div>

      {error ? <p className="onboard-error">{error}</p> : null}

      <div className="onboard-actions">
        <button
          type="button"
          className="btn ghost"
          onClick={goBack}
          disabled={stepIdx === 0}
        >
          Back
        </button>
        <button type="button" className="btn primary" onClick={goNext}>
          {step === "refeed" ? "See my TDEE" : step === "welcome" ? "Start" : "Next"}
        </button>
      </div>
    </section>
  );
}
