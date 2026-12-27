# Session outfit trigger

On workout **start**, **finish**, and **discard**, the app fires an outfit-trigger
event (`src/lib/outfitTrigger.ts`):

```json
{ "eventId": "started:2026-12-27T09:14:00.000Z", "targetOutfit": "gym-set",
  "kind": "started", "focus": "Back", "at": "2026-12-27T09:14:00.000Z" }
```

- `started` → `gym-set`; `finished`/`discarded` → `home-base`, or `pink-pjs` after 20:30.
- Events are deduped by `eventId`, stored at localStorage `outfit-trigger:latest`,
  and dispatched as a `workout-outfit-trigger` CustomEvent.
- The public web build records the event locally only. It does not POST to a
  bridge endpoint.

**Limitation, honestly:** the standalone web app cannot switch a Muse avatar by
itself. A private copy can add its own bridge if needed. Without a bridge, the
event is recorded locally only.
