/**
 * Session outfit-trigger hook point.
 *
 * The standalone web app cannot switch a Muse avatar by itself. On session
 * start/finish/discard it records the event (localStorage `outfit-trigger:latest`,
 * mirroring ~/workspace/outfit-trigger/latest.json in Chris's Muse setup) and
 * dispatches a `workout-outfit-trigger` CustomEvent. If an endpoint is
 * configured in Settings, it also POSTs the event JSON there — that endpoint
 * (e.g. a Muse hook bridge) is what actually wakes the agent to switch outfits.
 * See docs/outfit-trigger.md.
 */
export interface OutfitTriggerEvent {
  eventId: string;
  targetOutfit: 'gym-set' | 'home-base' | 'pink-pjs';
  kind: 'started' | 'finished' | 'discarded';
  focus: string;
  at: string;
}

export function targetOutfitFor(kind: OutfitTriggerEvent['kind'], now = new Date()): OutfitTriggerEvent['targetOutfit'] {
  if (kind === 'started') return 'gym-set';
  return now.getHours() >= 20 && now.getMinutes() >= 30 || now.getHours() > 20 ? 'pink-pjs' : 'home-base';
}

export function fireOutfitTrigger(
  kind: OutfitTriggerEvent['kind'], focus: string,
  opts: { enabled?: boolean; endpoint?: string; sessionKey?: string } = {},
): OutfitTriggerEvent | null {
  if (opts.enabled === false) return null;
  const at = new Date().toISOString();
  const event: OutfitTriggerEvent = {
    eventId: `${kind}:${opts.sessionKey ?? at}`,
    targetOutfit: targetOutfitFor(kind),
    kind, focus, at,
  };
  try {
    const prev = localStorage.getItem('outfit-trigger:latest');
    if (prev && JSON.parse(prev).eventId === event.eventId) return null; // dedupe
    localStorage.setItem('outfit-trigger:latest', JSON.stringify(event));
    window.dispatchEvent(new CustomEvent('workout-outfit-trigger', { detail: event }));
  } catch { /* storage unavailable: event still returned for endpoint post */ }
  if (opts.endpoint) {
    void fetch(opts.endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(event),
    }).catch(() => { /* loud failure is surfaced by the bridge, not the workout */ });
  }
  return event;
}
