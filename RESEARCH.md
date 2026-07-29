# ForgeTDEE research basis

Educational notes for the calculator’s equations. This is **not** medical advice.

## Resting metabolic rate (RMR / BMR)

| Situation | Equation used | Why |
|-----------|---------------|-----|
| Body-fat % available | **Cunningham 1980**: `RMR = 500 + 22 × FFM(kg)` | FFM equations outperform weight-based ones in athletes / lean trainees (ten Haaf 2014; athlete RMR meta-analyses). |
| Trains regularly, no BF% | **ten Haaf & Weijs 2014** weight-based athlete REE | Built for recreational athletes when FFM isn’t measured; Mifflin under-predicts this group. |
| General / sedentary, no BF% | **Mifflin–St Jeor 1990** | Academy of Nutrition and Dietetics / Frankenfield 2005 clinical default. |

Also implemented for reference: **Katch–McArdle** `370 + 21.6 × LBM` (similar FFM logic; Cunningham preferred when BF% known).

### Key papers
- Mifflin MD et al. (1990). *Am J Clin Nutr*.
- Cunningham JJ (1980). *Am J Clin Nutr*.
- Frankenfield D et al. (2005). ADA evidence analysis — Mifflin preferred clinically.
- ten Haaf T, Weijs PJM (2014). *PLoS ONE* — Cunningham confirmed in recreational athletes; new weight-based alternative.
- Athlete RMR systematic review/meta-analysis (2023): FFM equations (Cunningham, etc.) fare better in athletes than Mifflin.

## Total daily energy expenditure (component model)

```
TDEE ≈ RMR + NEAT(steps) + Exercise_net + EPOC + TEF
```

We **do not** multiply RMR by a blunt 1.2–1.9 activity factor and then also add steps/lifting (that double-counts).

### Steps / NEAT
- Net walking energy ≈ **35–60 kcal per 1000 steps** depending on pace, scaled linearly by body mass vs 70 kg.
- Supported by walking EE / pedometer abstracts (~40 kcal/1000 normal; ~60 brisk).

### Zone 2 cardio
- Intensity ≈ conversational aerobic (often ~60–70% HRmax / below LT1).
- Energy from **2024 Adult Compendium** METs by modality (walk / bike / run / row / mixed).
- **StairMaster / Stepmill**: level→MET table (~4.0 at L1 → ~14.5 at L20), intensity nudge ±0.5–0.6 MET.
- **Net** cost: `(MET − 1) × kg × hours` so resting metabolism isn’t double-counted on RMR.
- Walking Z2 minutes are subtracted from step NEAT (~100 steps/min) to avoid double-counting.
- Enhanced stacks (esp. tren / EQ) apply a small Zone 2 capacity factor and StairMaster level bump.

### Enhanced macros (exogenous androgens)
- With a meaningful stack: **majority of calories from protein + carbs**, dietary fat minimized to an EFA floor (~0.3 g/kg) / ~12–18% of calories.
- **Dose-band protocols** (`src/lib/pedProtocols.ts`) map each compound’s weekly mg to cruise/low/moderate/high/very_high bands with nutrient + training notes.
- Stack archetype detection (e.g. **Test C + EQ + NPP** → lean bulk protocol) aggregates dose-weighted biases into macros, Zone 2 factor, StairMaster bump, and lean-bulk surplus nudge.
- Compound family biases (examples): tren → lower fat / higher P+C + Z2; EQ → carbs + cardio / tighter surplus; NPP/Deca → protein bump; DHT-ders → lean bias; aromatizable test → carb preference.

### Resistance training
- 2024 Compendium codes, e.g.:
  - 3.5 MET — multiple exercises, 8–15 reps
  - 5.0 MET — squats/deadlift effort
  - 6.0 MET — vigorous free-weight / bodybuilding
  - 5.8 MET — circuit / PHA (available via “hard” + focus factors)
- Session focus multipliers (legs > arms) adjust volume of muscle mass recruited.
- **EPOC**: real but modest; literature often finds tens of kcal (sometimes up to ~100), not hundreds. We use ~5–12% of session net cost, clamped ~15–90 kcal/session.

### TEF
- Mixed omnivorous diet ≈ **8–12%** of energy intake; we use **10%** of (RMR + activity) as a maintenance approximation.

## Androgens / PEDs → energy expenditure

### What research actually shows
- Short-term sex-steroid changes **without** body-composition change do **not** meaningfully move REE (e.g. suppression studies in older men).
- Pharmacologic testosterone (Welle et al. 1992, ~3 mg/kg/wk enanthate) raised BMR ~**7–10%**, largely explained by ~**10% LBM** increase. A small residual hypermetabolic effect appeared in dystrophy patients, not clearly in healthy men after adjusting for LBM.

### How ForgeTDEE models it
1. Convert weekly compounds to a rough testosterone-equivalent androgen load.
2. Estimate **projected FFM gain** from dose × weeks (diminishing, capped).
3. Apply Cunningham’s slope: **~22 kcal/day per kg FFM**.
4. No fantasy “500 mg test = +500 kcal burn” switch.

## Ester pharmacokinetics & front-loading

Depot AAS show **flip-flop kinetics**: release from the oil depot limits appearance; published “half-lives” are approximate ranges.

### Half-lives & active fractions (scraped)

Source: `https://www.steroidplanner.com/api/data` (steroidcalc / Behre & Nieschlag ester PK lineage; tren hex cites Borodi 2020 on that site).  
`effect` on that API = **active dose %** (parent hormone fraction of labeled mg).

| Compound | t½ (d) | Active % | Notes |
|----------|--------|----------|-------|
| Test suspension | 0.5 | 100 | No ester FL |
| Test propionate | 0.8 | 80 | Pin ED/EOD; no FL |
| Test phenylprop | 1.5 | 66 | Borderline FL |
| Test isocaproate | 4.0 | 72 | |
| Test enanthate | **4.5** | **70** | Roberts examples often use 5 d — override if preferred |
| Test cypionate | **5.0** | **69** | |
| Test decanoate | 7.5 | 62 | |
| Test undecanoate | 20.9 / 33.9 | 61 | Castor oil longer |
| Sustanon 250 | 0.8 listed | 68 | Planner = prop; **FL uses composite ~4.5 d** |
| EQ (undecylenate) | **14** | **61** | Classic slow saturate |
| Bold cyp / DHB cyp | 5.0 | 70 | |
| Nandrolone PP (NPP) | **1.5** | **67** | Not 2.5 d |
| Nandrolone decanoate | **7.5** | **64** | |
| Tren acetate | 1.0 | 87 | No FL |
| Tren enanthate | 4.5 | 70 | |
| Tren hex (Parabolan) | **8.0** | **66** | |
| Primo / Mast enanthate | 4.5 | 70 | |
| Mast prop | 0.8 | 80 | |

Release model (steroidplanner):  
`Release(t) = Dose × activeFraction × e^(−t·λ) × λ` with `λ = ln(2) / halfLife`.

### Front-load formulas (CORRECT — all compounds)

Front-loading is a **single Day-1 calculated injection**, then immediate maintenance —  
**not** running a higher weekly dose for 1–2 weeks. Same math for EQ, Deca, Test, Primo, Tren Hex, etc.

**Bill Roberts / MESO-Rx (recommended):**
```
usual_injection     = weekly_mg × (interval_days / 7)
amount_per_half_life = weekly_mg × (t½_days / 7)
FL                   = amount_per_half_life + usual_injection
```

Verified examples:
| Protocol | FL Day 1 |
|----------|----------|
| EQ 150 mg/wk, E3.5D, t½ 14 | **375 mg**, then 75 mg |
| EQ 400 mg/wk, E3.5D, t½ 14 | **1000 mg**, then 200 mg |
| Test E 500 mg/wk, E3.5D, t½ 5 | **~607 mg** (Roberts/T-Nation) |
| Test E 500 mg/wk, E3.5D, t½ 4.5 (planner) | **~575 mg** |
| Test E 600 mg/wk, 3×/wk, t½ 5 | **~629 mg** (Roberts ≈600) |
| Deca 400 mg/wk, E7D, t½ 7.5 | **~825 mg**, then 400 mg |
| Tren Hex 300 mg/wk, E7D, t½ 8 | **~650 mg**, then 300 mg |

**PK accumulation (peak-match cross-check):**
```
kel = ln(2) / t½
τ   = interval_days
FL  = usual_injection / (1 − e^(−kel·τ))
```

Optional: split one FL total across the first two pins if aromatizable / PIP concern.  
Never front-load an aromatase inhibitor.

Primary FL write-ups:
- [Bill Roberts — How Does Frontloading Improve a Steroid Cycle? (MESO-Rx)](https://thinksteroids.com/articles/how-does-frontloading-improve-a-steroid-cycle/)
- [Bill Roberts — What is the Purpose of Frontloading? (MESO-Rx)](https://thinksteroids.com/articles/frontloading-steroids/)
- steroidplanner.com compound API for t½ / active %

### Estrogen / crash avoidance (educational)
- Aromatizable androgens raise E2 as exposure rises; big day-1 boluses can spike E2.
- **Split** front-loads ≥300 mg (e.g. day 1 + day 4).
- **Do not front-load an AI** with the compound. Crashed estrogen damages joints, lipids, mood, libido.
- Titrate AI only from known personal response + **sensitive E2 labs**, not vibes.
- EQ aromatizes less than test mg-for-mg (~50% relative in our model) but still can; long ester → lagged E2 changes.
- Non-aromatizing compounds can still change free E2 via SHBG — don’t “AI just in case.”

## Goals / macros
- Cut ≈ −20% of TDEE; bulk ≈ +10%; aggressive bulk ≈ +20%.
- **Slow lean bulk (minimal fat gain):** absolute surplus band, not blind % —
  natural ~175–300 kcal, **enhanced ~150–250 kcal** (tighter because partitioning is better).
- **Enhanced slow lean bulk:** **~40 g fat** (anchored at 75 kg / 165 lb), **55% carbs**, **protein fills the rest**.
- **Other enhanced goals:** protein high; fat lower (EFA-oriented); carbs fill with stack biases.
- **Natural:** protein ~1.8–2.3 g/kg; fat ~0.7–0.9 g/kg; carbs fill.
- Carbs fill remainder so P×4 + F×9 + C×4 ≈ goal calories.
- Stack doses the user enters drive androgen load → FFM-linked BMR bump + enhanced macro profile.

## Dose-band PED protocols (training + nutrients)

Educational modeling only — unsupervised AAS use is illegal/unprescribed in many jurisdictions and carries serious risks.

Engine: `buildCycleProtocol()` in `src/lib/pedProtocols.ts`, consumed by `analyzeStackEffects()`.

### Anchors
| Topic | Source | How we use it |
|-------|--------|---------------|
| Test dose → FFM / strength | Bhasin et al. 2001, *Am J Physiol Endocrinol Metab* (PMID [11701431](https://pubmed.ncbi.nlm.nih.gov/11701431/)) — TE 25→600 mg/wk | Test bands: cruise ≤200, low 201–350, moderate 351–500, high 501–750, very high 750+ |
| Protein for resistance training | ISSN Position Stand (Jäger et al. 2017) — typically **1.4–2.0 g/kg**; higher intakes common in energy deficit / enhanced contexts | Base enhanced lean-bulk protein + per-band bumps |
| Practical protein ranges | Examine.com protein guide (~1.6–2.7 g/kg across goals) | Upper bounds when stacking nandrolone / high androgen |
| Nandrolone & nitrogen economy | Classic nandrolone metabolic literature (e.g. PMID [8256449](https://pubmed.ncbi.nlm.nih.gov/8256449/)) | NPP/Deca → protein bump + recovery/volume tolerance |
| EQ / boldenone | Practice literature: lean tissue + erythropoiesis / work capacity (monitor Hct/BP) | EQ → carb + Zone 2 bias, **tighter** lean-bulk surplus |

### Example: Test C + EQ + NPP slow lean bulk
Typical educational template doses (user-adjustable):
- Test cypionate **400 mg/wk** → moderate blast band
- EQ **400 mg/wk** → classic lean-bulk band
- NPP **300 mg/wk** → lean-bulk band

Engine response:
- Archetype **`test_eq_nandro_lean`**
- High protein + carb majority, fat near EFA floor
- Zone 2 capacity factor ↑ (EQ-weighted)
- Surplus stays in **150–250 kcal** (EQ surplus bias pulls toward leaner end of band)
- Training notes: PPL or Upper/Lower, progressive overload, Z2 2–4×/wk
- Per-compound **goal efficacy scores** (1–5) with use-case text

### Exhaustive matrices (in engine)
- **Every library PED** (except blank custom) maps to a dose-band protocol (`coverageReport()`).
- **Every dose band × every goal** has an efficacy score + use-case (`evaluateGoalEfficacy`).
- **Steps:** 6 NEAT bands × 3 paces × 7 goals (`activityProtocols.ts`).
- **Cardio:** walk / bike / run / row / StairMaster / mixed × easy/steady/brisk × 7 goals.
- Results UI surfaces cycle fit, efficacy lines, and steps/cardio briefing for the live inputs.

### Band tables (weekly labeled mg)
See `COMPOUND_PROTOCOLS` for full nutrient/training strings per band for testosterone esters, EQ, NPP, Deca, tren, MENT, DHT-ders, orals, and AI ancillaries.

## Limitations
- All predictive RMR equations have individual error (often ±10%).
- Smart-scale BF% can make Cunningham *worse* than Mifflin.
- MET tables are population averages.
- AAS half-lives and aromatization ratios vary by oil, site, and person.
- Dose-band nutrient/training notes are **heuristic educational models**, not clinical prescriptions.
- Illegal / unsupervised AAS use carries serious health and legal risks.

## Primary references
1. Mifflin et al., 1990 — Mifflin–St Jeor.
2. Cunningham, 1980 — FFM RMR equation.
3. Frankenfield et al., 2005 — clinical equation accuracy.
4. ten Haaf & Weijs, 2014, *PLoS ONE* — athlete REE.
5. Herrmann et al., 2024 — Adult Compendium of Physical Activities.
6. Welle et al., 1992, *J Clin Endocrinol Metab* — testosterone, BMR, LBM.
7. Resistance-training EPOC reviews (e.g. Farinatti & Castinheiras Neto, 2011; ACE summaries).
8. steroidplanner.com/api/data — half-lives & active fractions (Behre & Nieschlag / steroidcalc lineage).
9. Bill Roberts MESO-Rx front-loading Q&As (Day-1 FL = per-half-life amount + usual injection).
10. Bhasin et al., 2001 — testosterone dose–response (FFM / strength).
11. Jäger et al., 2017 — ISSN protein position stand.
12. Nandrolone protein/nitrogen metabolism literature (e.g. PMID 8256449).
