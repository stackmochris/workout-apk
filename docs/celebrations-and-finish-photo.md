# Celebrations and finish photo — spec

Status: **spec + stubs + pure-logic helpers**. The mechanic below is proven in
one person's Muse Space copy of this tracker. This repo carries the mechanic,
the image-slot stubs, and framework-free helpers (`src/engine/celebration.ts`) so each person's Muse can wire the UI into their
own copy with **their own avatar images**. No one's avatar pictures, sheet IDs,
Firebase projects, or group-chat names belong in this repo. The hosted
public build does not wire the finish photo at all (removed 2026-12-27,
along with Firebase sync and sheet export); this spec is for a person's
own copy, with their own destination.

## 1. End-of-movement celebration (full screen, no toast cards)

- Fires once, at the **end of a movement** — last set logged, or the user
  taps Finish exercise. Never mid-movement, never after an individual set.
- The muscle-group image takes over the **full screen**, holds, then fades
  out on its own. Display time **2.5 seconds** (`CELEBRATION_MS`).
- **Tap anywhere to skip.** The faded overlay must be tap-transparent before
  it unmounts so it never eats the next tap.
- Caption at the bottom: movement name and outcome. If the best working set
  **beat last session's best** for that movement, the caption carries the PR
  (weight × reps). No PR, plain "done" caption. Same full-screen mechanic
  either way.
- **No small toast cards.** The full-screen fading image replaces them
  entirely; do not reintroduce card-style celebrations in the workout flow.
- If the slot image is missing (stub not yet filled), fall back to the
  caption on the app's ground colour. Never block logging on an image.

### Muscle-group image slots (14 categories → 7 slots + finish)

| Slot | Muscle categories |
|---|---|
| `celebration/posterior-legs` | calves, glutes, hamstrings |
| `celebration/back` | traps, lats, upper back |
| `celebration/delts` | front delts, side delts, rear delts |
| `celebration/biceps` | biceps |
| `celebration/triceps` | triceps |
| `celebration/abs-quads` | abs, quads |
| `celebration/chest` | chest |
| `celebration/finish-workout` | whole session (receipt header) |

Mapping lives in code: `slotForMuscle()` in `src/engine/celebration.ts`.
Pick the slot from the movement's primary muscle; if a movement has several
primaries, the first one wins.

## 2. GVT timer celebration badge

- At the end of each GVT movement/cycle, the timer currently shows a tick
  inside its circle. Replace that circle's contents with the celebrating
  avatar badge.
- Two badge slots, **alternating** across successive GVT completions:
  `gvt-timer/badge-a`, then `gvt-timer/badge-b`, then back to A. The
  alternation count persists across app restarts; badge A goes first.
  Helper: `gvtBadgeSlot(completionCount)` in `src/engine/celebration.ts`.
- The tick and the rep total stay visible as a small pill over the badge
  (e.g. "✓ 10 reps"), so the finished state still reads at a glance.
- The finished ring turns **green** (accent), not warning red.

## 3. Finish photo, Strava-style

Flow, in order:

1. **Finish Workout** → export prompt and session receipt (finish-workout
   image heads the receipt).
2. Photo prompt: Take / Choose / Skip, one-tap skip. Fully opt-in.
3. On capture, the app **bakes a composite image before any send prompt
   appears**: the photo, a soft bottom gradient scrim, a rounded stats card,
   and the pointer avatar anchored so its **fingertip lands on the stats
   card** (title row), in portrait and landscape. What the user previews is
   the actual composite (WYSIWYG), never a DOM mock that differs from the
   shared image.
4. Stats card contents: title `Focus · Type`, date, three big numbers
   (**duration, volume kg, reps**), a PR line with movement names when a PR
   was hit, and a failure/drop footer **only when those include-toggles are
   on**. The include toggles govern the baked card exactly; changing a toggle
   re-bakes the composite from the in-memory original.
5. Two actions only: **Send to group** and **Discard**. No other chat,
   platform, or share-sheet options anywhere in this flow. The destination
   is a single locked group, configured per person (never hardcoded to
   someone else's group). Send queues the composite for the person's Muse
   to post after they confirm in chat — the app itself does not post to a
   messenger. Sending also **closes the workout** and navigates to the next
   workout preview. Discard discards the photo/composite, not the workout.
6. **The original photo is never stored** in the app or by Muse. It lives
   in memory for the finish flow only. A separate, secondary
   **Save original to phone** action hands the original file to the device
   share sheet (Save Image) with a download fallback; a web app cannot
   silently write to the camera roll, and the UI must say so. Warn if the
   user tries to send before saving the original; closing without saving
   loses it, and the UI says that plainly. Only the composite is stored
   with the session and shared.
7. If compositing fails, store nothing and fall back gracefully; never
   block finishing the workout, and never send the original by accident.
8. Existing stored session photos are untouched; no retroactive
   compositing. The caption that travels with the composite is the workout
   summary text.

Card model and layout helpers: `src/lib/finishPhoto.ts`.

## 4. Avatar stubs

Every image above is a **stub slot** under `src/assets/avatar-stubs/`. Each
slot's README describes the pose, framing, and size that works. Each
person's Muse generates **their own avatar** into each slot, in their own
copy. Do not commit anyone's actual avatar images to this shared repo.
