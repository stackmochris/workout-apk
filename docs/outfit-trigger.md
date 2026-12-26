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
- Settings → Session outfit trigger: enable/disable, optional bridge endpoint.
  When an endpoint is set, the event JSON is POSTed there.

**Limitation, honestly:** the standalone web app cannot switch a Muse avatar by
itself. Something on the Muse side must receive the event — e.g. a bridge
endpoint that writes `~/workspace/outfit-trigger/latest.json` for a Muse hook
to pick up and wake the main agent, which owns the actual avatar switch.
Without a bridge, the event is recorded locally only.
