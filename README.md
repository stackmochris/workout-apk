# Workout Tracker

A personal, offline-first workout tracker. Open it and today's session is there: the focus for the day, whether it is a Normal or GVT session, and the movements with Set / Reps / Weight inputs pre-filled with last session's values.

It runs a 5-day split (Chest, Shoulder, Back, Arm, Leg). Each focus has its own rotation counter cycling **Normal → Normal → GVT**, then resetting. The counter advances only when a session is completed; a skipped day rolls the plan forward to the next focus with no gaps.

The full product brief is in [docs/brief.md](docs/brief.md).

## Find the source for a task

- **Rotation, progression or reporting.** Open the relevant [engine code and tests](src/engine). Read the [brief](docs/brief.md) or [progression checklist](docs/progression-checklist.md) for intent and acceptance, and check the tests before repeating a roadmap status as shipped.
- **Workout completion and Google Sheets export.** Start with the [Today completion test](src/screens/Today.finishExport.test.tsx), [finish-export logic](src/lib/finishExport.ts), and [Sheets adapter](src/lib/exportWorkoutSheet.ts).
- **Persistence or sync.** Start with [local store](src/lib/store.ts), then [sync tests](src/lib/sync.test.ts) for the relevant path. Keep user data out of context excerpts.
- **Release.** Use the checked-in [Pages workflow](.github/workflows/deploy-pages.yml). Release status requires a deployment record.
- **Celebrations, GVT timer badge, finish photo.** Read [docs/celebrations-and-finish-photo.md](docs/celebrations-and-finish-photo.md); image slots are stubs in [src/assets/avatar-stubs](src/assets/avatar-stubs/README.md) for each person's Muse to fill with their own avatar. New copies start from [docs/starter-pack.md](docs/starter-pack.md).

## Sheet export without the sign-in popup

Optional: deploy the Apps Script in [`apps-script/`](apps-script/README.md) in your Drive and paste its URL and secret into Settings. Exports then write the Workout Export sheet through your script, with no Google sign-in popup. Without it, export uses the Google sign-in path.

## Stack

- React 18 + TypeScript, built with Vite
- Installable PWA (`vite-plugin-pwa`), works offline
- Local storage on the device, with JSON export
- Vitest for unit tests
- Android packaging later with Capacitor (M5)

## Run it

```bash
npm install
npm run dev       # local dev server
npm test          # unit tests
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

On a phone, open the deployed URL and use **Add to Home Screen** to install it.

## Project layout

```
src/
  engine/rotation.ts      rotation engine (pure functions) + tests
  data/movements.ts       seed movement library, elbow flags, default day templates
  lib/store.ts            local persistence, export, previous-value lookup
  lib/audio.ts            timer tones, vibration, screen wake lock
  components/GvtTimer.tsx 10×10 GVT timer (ported from the existing set timer)
  components/RestTimer.tsx
  screens/                Today, History, Summary, Settings
docs/brief.md             product brief
docs/starter-pack.md      starter pack for a new copy (spec)
docs/celebrations-and-finish-photo.md  celebration + finish-photo spec
src/assets/avatar-stubs/  per-person avatar image stub slots
```

## Milestones

| | Scope | Status |
|---|---|---|
| **M1** | Today screen, set logging with previous values, add/swap movements, rest timer, rotation engine, history, bottom nav, JSON export | Done (demo) |
| **M2** | GVT timer with per-minute rep log, "Can't get to the gym?" 100-rep swap, missed-week load penalty, PR detection with confetti, next-session weight suggestions (reps before load on elbow-flagged movements) | GVT timer done; rest to do |
| **M3** | Daily check-in (bodyweight, protein, calories), water counter, weekly summary (unlocks at 4 workouts), settings editor for library / rep ranges / flags / targets, export and restore | Summary lock and export in place; rest to do |
| **M4** | Sync backend so Mara can read and write training data: a small owned API, every record tagged with its author and edit time, offline-first with sync when online | Records already carry `author` and `updatedAt` |
| **M5** | Capacitor Android APK, Health Connect (weight, steps, heart rate), scale and watch integrations where feasible | Not started |

## Notes

- Seed rep ranges come from the Notion training logs (Phase 1 tracker, The Build Phase 3, Cut Block) and the earlier web tracker.
- Default flag: elbow (lateral epicondyle). Flagged movements show: *neutral grips where possible; add reps before load on curls and pushdowns.*
- Nutrition targets default to 160–180 g protein and 1,950–2,200 kcal (editable in M3).

## Deploying to GitHub Pages

The active workflow definition is [Deploy to GitHub Pages](.github/workflows/deploy-pages.yml). It runs on pushes to the main branch and can also be triggered manually. Check repository Pages settings and the workflow run for deployment status. The [older setup recipe](docs/deploy/pages.yml) is a reference.

## Recent fixes (Dec 2026)

Per-set double progression with RIR gate, percentage load steps, stall/elbow
gates, GVT separation and eased return after a short week (no load penalty);
true PRs only (historical best, same mode, alias history, first outing never
counts); split movement cards with Bis/Tris and retired duplicates kept for
history; dismissible "Last:" notes; finish photo with drag/scale overlay baked
only on share/save, queue-only group sharing and recovery sheet;
workout-share v1 payloads with Group feed import and copy-into-Today; session
outfit-trigger hook point (see [docs/outfit-trigger.md](docs/outfit-trigger.md)).
Gym Rival is not in this repo and stays disabled.

## Pull this into your own Muse

Point your Muse at this public repo and say:

> Clone/fork github.com/stackmochris/workout-apk and build me my own copy as a
> Space/app from it, with my own data starting empty. Keep the progression,
> PR, movement-library and finish-photo logic as-is; set up my own sheet
> export if I want it.

Your data stays yours — share workout payloads in the group chat, not databases.
