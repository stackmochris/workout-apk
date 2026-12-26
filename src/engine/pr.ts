import { LoggedMovement, Session, SetEntry } from '../types';
import { Mode, movementHistory } from './previous';

export interface BestSet { weight: number; reps: number }

/** Best working set: weight first, then reps at that weight. Warm-up/drop/failure excluded. */
export function bestWorkingSet(sets: SetEntry[]): BestSet | null {
  let best: BestSet | null = null;
  for (const s of sets) {
    if (!s.done || s.reps == null || (s.kind ?? 'working') !== 'working') continue;
    const weight = s.weight ?? 0;
    if (!best || weight > best.weight || (weight === best.weight && s.reps > best.reps)) {
      best = { weight, reps: s.reps };
    }
  }
  return best;
}

export const beatsBest = (cur: BestSet | null, best: BestSet | null): boolean =>
  !!cur && !!best && (cur.weight > best.weight || (cur.weight === best.weight && cur.reps > best.reps));

/** Historical best across all prior entries in the same mode, alias history included. */
export function bestEver(
  sessions: Session[], movementId: string, mode: Mode = 'normal', excludeSessionId?: string,
): BestSet | null {
  let best: BestSet | null = null;
  for (const { session, movement } of movementHistory(sessions, movementId, mode, 500)) {
    if (excludeSessionId && session.id === excludeSessionId) continue;
    const b = bestWorkingSet(movement.sets);
    if (b && (!best || b.weight > best.weight || (b.weight === best.weight && b.reps > best.reps))) best = b;
  }
  return best;
}

/**
 * True PR only: beats the historical best in the same mode.
 * First-ever outing (no prior history) is never a PR.
 */
export function isTruePr(
  sessions: Session[], movement: LoggedMovement, mode: Mode = 'normal', excludeSessionId?: string,
): boolean {
  return beatsBest(bestWorkingSet(movement.sets), bestEver(sessions, movement.movementId, mode, excludeSessionId));
}
