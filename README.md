# ForgeTDEE

Training-aware TDEE calculator you can run locally.

## What it accounts for

- **Body:** age, sex, height, weight, optional body fat % (Katch–McArdle vs Mifflin–St Jeor)
- **NEAT:** daily steps (mass-scaled)
- **Cardio:** weekly zone 2 minutes + pace (MET-based)
- **Training:** sessions/week, duration, experience, preset or **custom split** (focus × intensity × EPOC)
- **Optional androgens / PEDs (educational):** custom weekly doses, ester half-lives, front-load planner, estrogen crash-avoidance notes, and a conservative LBM-linked BMR bump

## Launch

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Front-load teaching formula

```
front-load ≈ (weekly_mg ÷ 7) × half_life_days
```

Example: EQ 150 mg/week with ~14-day half-life → ~300 mg week-1 load, then 150 mg/week.

**Not medical advice.** Unprescribed AAS use is illegal in many jurisdictions. Bloodwork beats formulas; do not crash estrogen with aggressive AI front-loads.

## Scripts

| Command        | Purpose              |
|----------------|----------------------|
| `npm run dev`  | Local dev server     |
| `npm run build`| Production build     |
| `npm run preview` | Preview production |
