/**
 * Session outfit-trigger hook point.
 *
 * Records a local event on session start/finish/discard. The public web app
 * never posts this event to a remote endpoint.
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
  opts: { enabled?: boolean; sessionKey?: string } = {},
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
  } catch { /* storage unavailable */ }
  return event;
}
