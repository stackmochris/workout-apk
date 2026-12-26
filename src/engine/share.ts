import { LoggedMovement, Session } from '../types';

/** Workout-share v1: portable payload shared via chat/file. Each person keeps their own data. */
export interface SharePayloadV1 {
  kind: 'workout-share';
  version: 1;
  sharedAt: string;
  from?: string;
  session: {
    date: string;
    focus: string;
    type: string;
    durationMin?: number;
    notes?: string;
    movements: { movementId: string; name: string; superset?: string; notes?: string;
      sets: { reps: number | null; weight: number | null; kind?: string; rir?: number | null }[] }[];
  };
}

export function buildSharePayload(session: Session, from?: string): SharePayloadV1 {
  return {
    kind: 'workout-share', version: 1, sharedAt: new Date().toISOString(), from,
    session: {
      date: session.date, focus: session.focus, type: session.type,
      durationMin: session.durationMin, notes: session.notes,
      movements: session.movements.map((m) => ({
        movementId: m.movementId, name: m.name, superset: m.superset, notes: m.notes,
        sets: m.sets.filter((s) => s.done).map((s) => ({ reps: s.reps, weight: s.weight, kind: s.kind, rir: s.rir })),
      })),
    },
  };
}

export const sharePayloadText = (p: SharePayloadV1) => JSON.stringify(p, null, 2);

export function parseSharePayload(text: string): SharePayloadV1 | null {
  try {
    const raw = JSON.parse(text) as Partial<SharePayloadV1>;
    if (raw.kind !== 'workout-share' || raw.version !== 1 || !raw.session
      || !Array.isArray(raw.session.movements)) return null;
    return raw as SharePayloadV1;
  } catch { return null; }
}

export interface GroupFeedItem { id: string; payload: SharePayloadV1; importedAt: string }

/** Copy a shared workout into Today as a fresh draft (sets blank, structure kept). */
export function payloadToDraftMovements(p: SharePayloadV1): LoggedMovement[] {
  return p.session.movements.map((m) => ({
    movementId: m.movementId, name: m.name, superset: m.superset,
    sets: Array.from({ length: Math.max(1, m.sets.length) }, () => ({ reps: null, weight: null, done: false })),
  }));
}
