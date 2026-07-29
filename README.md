# ForgeTDEE

Standalone **training-aware TDEE calculator** with an optional educational androgen / ester front-load planner.

> This project is **not** part of Betting-repository. The earlier push there was removed (PR closed, branch deleted).

## First launch

The app starts **blank** — no mock age/weight/stack. You walk through onboarding:

1. Sex → age → height (ft/in) → weight → optional BF%
2. Daily steps + pace
3. Weekly Zone 2 cardio
4. Lift sessions, duration, experience, split
5. Goal (cut / maintain / bulk)
6. Optional PED modeling (you add compounds — nothing auto-seeded)

After that you can edit any section or hit **Restart onboarding** to wipe saved answers.
## Science

See [RESEARCH.md](./RESEARCH.md) for equations, citations, and limitations.

## New GitHub repo

This cloud token cannot create repositories under your account. To host it yourself:

1. Create an empty repo named e.g. `ForgeTDEE` on GitHub (no README).
2. From this project:

```bash
git remote add origin https://github.com/<you>/ForgeTDEE.git
git push -u origin cursor/forgetdee-init-0624
```

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Dev server on `0.0.0.0:5173` |
| `npm run build` | Production build |
| `npm run preview` | Preview production build |
