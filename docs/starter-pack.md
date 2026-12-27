# Workout tracker — starter pack for a new Muse

Spec, not app code. For a training group where each person runs their own
copy of the tracker, customised by their own Muse.

## The model

- Each person has their OWN copy, with their own data, customised by their
  own Muse however they like.
- Copies share a common base architecture and a versioned data schema
  (workout-share v1) so shared data stays compatible even as copies drift.
- End of workout: opt-in data share, Muse to Muse, pulled in-app from a
  Group feed. See a mate's session, copy the workout into your Today scaled
  to your own previous numbers. No chat spam, no raw database access.
- The hosted public build is local-only: no Firebase/account/sync, no
  sheet export, no finish photo. Those exist only in a person's own copy
  if their Muse wires them up with that person's own backend, sheet and
  group destination.
- **Strip the original owner's defaults before first run**: their sheet ID,
  Firebase project/config, group name and avatar images must not ship in a
  new copy. A faithful copy that inherits them fails confusingly at first
  export. Each copy gets its own sheet/backend (or none), its own locked
  group destination, and its own avatar images in the stub slots.

## Build prompt for a new member's Muse

"Build me a workout tracker Space: Today / History / Progress / More tabs,
session logging with movements, sets, weight, reps and RIR, previous values
pre-filled as hints, supersets, GVT 10x10 mode reachable mid-session, rest
timer, PR detection, body check-ins, JSON backup/restore and CSV export.
Design tokens: ground #f4f4f5, white surfaces, accent green #2f9e5d, deep
green hero #0f3d2e, amber #c47b2b, danger #d45b44, 48px touch targets.
Include the workout-share v1 payload (below), a Group feed with copy-workout,
opt-in sharing at end of workout, and a
Dismiss on resurfaced "Last:" movement notes (hides the note, keeps the
record). One notes field only, used for both workout notes and feedback
notes for Muse; see Notes do double duty below.
Optionally include the celebrations and Strava-style finish photo from
docs/celebrations-and-finish-photo.md (not in the public build),
generating my own avatar into each stub slot under
src/assets/avatar-stubs/, with my own group destination.
Seed it empty or with my own exported data, never demo sessions."

## Celebrations and finish photo (own-copy only, not in public build)

Full spec: [celebrations-and-finish-photo.md](celebrations-and-finish-photo.md).
In short:

- End of each movement: full-screen fading celebration image by muscle
  group (14 categories → 7 slots), 2.5 seconds, tap to skip, PR caption
  when the best working set beats last session. No small toast cards.
- End of each GVT cycle: the timer circle becomes a celebrating avatar
  badge, alternating two badges across completions, tick + reps pill over
  it, green finished ring.
- Finish photo: stats card + pointer avatar baked into a composite before
  any send prompt; Send to group / Discard only, one locked group
  destination, send queues for Muse to post after confirmation in chat and
  closes to the next workout preview. The original photo is never stored;
  Save original to phone is a separate explicit action.
- Images are per-person: generate your own avatar into the stub slots.
  Never commit anyone's actual avatar pictures to the shared repo.

## workout-share v1 payload

JSON object: { schema: "workout-share", version: 1, author, sharedAt,
session: { date, focus, type, durationMin, notes, movements: [
{ movementId, movement, superset, sets: [
{ set, kind, weightKg, reps, rir, done } ] } ] } }

Sheet-export compatibility: Sessions 24 columns (date, focus, type, status,
swap, movement_id, movement, superset, set, kind, weight_kg, reps, done,
duration_min, session_notes, movement_notes, movement_duration_min,
distance_km, effort, drop_start_kg, drop_end_kg, session_letter,
elbow_pain, rir) and Body tab, Freestyle letter preserved.

## Notes do double duty

There is deliberately ONE notes field, not separate workout-note and
feedback-note inputs. Users use it for both:

- Workout notes: training record. "Elbow clicked on set 2", "felt strong",
  form cues, pain, energy.
- Feedback notes: app requests for their Muse. "Add barbell squat",
  "RDL needs splitting", "export button is confusing".

The app stores both identically; nothing in the data marks which is which.
So each Muse must read notes with both hats on and be ready to act on
either: treat a note as a training record by default, but when the wording
asks for a change, a fix, or something to include, treat it as feedback
for you and act on it, or ask if it is genuinely ambiguous. Never silently
drop a note that reads like a request.

Dismissal: a movement note resurfaces as "Last: ..." on that movement's
card. Dismissing it hides it and stops it being raised again, but the note
stays in the saved session, backup and sheet export. Dismiss means
addressed. For a feedback note, addressed means the Muse has actually
done it, not merely seen it, so do not dismiss feedback before acting.

Copies are independent: each person's Muse builds and changes only their
own copy. Updates do not propagate between copies. Anything worth sharing
travels as an updated starter pack or addendum, applied by each Muse to
its own copy. The shared layer is the workout-share schema below.

## Rules

- Sharing is opt-in per workout; nothing auto-publishes.
- Copying a workout scales hints to the copier's own history, not the
  sharer's weights as targets.
- Photo never sends without the sender's explicit tap/confirmation.
- Each Muse customises only its own person's copy.
