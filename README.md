# RehabGym

A local-first, installable PWA workout tracker built on the open
[exercises dataset](https://github.com/hasaneyldrm/exercises-dataset) (1324 exercises with
animated demonstrations). Search a library, build workouts, log sets/reps/weight, and track
progression — all stored on-device (IndexedDB), no backend, no account.

**Rehab-aware safety model.** Every exercise is classified into one of three tiers at build
time and the UI enforces them: 🔴 **STOP** (hard-blocked — cannot be added to a workout),
🟡 **CAUTION** (allowed with a warning + suggested alternative), 🟢 **FREE**. The default for
anything unrecognised is the safe one (CAUTION, never FREE).

## Run locally

```bash
npm ci
npm run dev        # dev server
# or
npm run build && npm run preview   # production build + preview
```

## Tests

```bash
npm test           # unit + component (vitest)
npm run e2e        # Playwright end-to-end (installs chromium on first run)
npm run typecheck
```

## Data pipeline (optional)

The annotated dataset (`public/data/exercises.annotated.json`) is committed, so the app builds
without re-running the pipeline. To regenerate: `npm run data:fetch && npm run data:build`
(classifies every exercise into STOP/CAUTION/FREE). `npm run data:prefetch` downloads the
FREE-tier gifs into `public/cache/` for offline use.

## Deploy

Push to `main` → GitHub Actions builds and deploys to GitHub Pages
(see `.github/workflows/deploy.yml`). Set **Settings → Pages → Source = GitHub Actions**.
The `BASE` in `vite.config.ts` must match the Pages subpath (the repo name).

## Stack

Vite · React · TypeScript · Dexie (IndexedDB) · vite-plugin-pwa (Workbox) · vitest · Playwright
