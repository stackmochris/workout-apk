import { Muscle } from '../data/muscles';

/**
 * End-of-movement celebration mechanic (see docs/celebrations-and-finish-photo.md).
 * Pure logic only: the UI overlay lives in each copy, the images are
 * per-person avatar stubs under src/assets/avatar-stubs/.
 */

/** Full-screen celebration display time. Tap anywhere to skip. */
export const CELEBRATION_MS = 2500;

export type CelebrationSlot =
  | 'posterior-legs'
  | 'back'
  | 'delts'
  | 'biceps'
  | 'triceps'
  | 'abs-quads'
  | 'chest'
  | 'finish-workout';

/** 14 tracked muscle categories collapse to 7 celebration image slots. */
const SLOT_BY_MUSCLE: Record<Muscle, CelebrationSlot> = {
  calves: 'posterior-legs',
  glutes: 'posterior-legs',
  hamstrings: 'posterior-legs',
  traps: 'back',
  lats: 'back',
  upperBack: 'back',
  frontDelts: 'delts',
  sideDelts: 'delts',
  rearDelts: 'delts',
  biceps: 'biceps',
  triceps: 'triceps',
  abs: 'abs-quads',
  quads: 'abs-quads',
  chest: 'chest',
};

export function slotForMuscle(muscle: Muscle): CelebrationSlot {
  return SLOT_BY_MUSCLE[muscle];
}

/** First primary muscle wins; no primaries means no celebration image. */
export function slotForMovement(primary: Muscle[]): CelebrationSlot | null {
  return primary.length ? slotForMuscle(primary[0]) : null;
}

/** Repo-relative stub path for a celebration slot image. */
export function celebrationStubPath(slot: CelebrationSlot): string {
  return `src/assets/avatar-stubs/celebration/${slot}/README.md`;
}

export interface PrCheck {
  /** Best working set this session, or null if none logged. */
  bestThisSession: { weightKg: number; reps: number } | null;
  /** Historical best working set (same mode, alias history), or null if no history. */
  bestEver?: { weightKg: number; reps: number } | null;
  /** @deprecated alias of bestEver; beating last session alone is not a PR. */
  bestLastSession?: { weightKg: number; reps: number } | null;
}

/**
 * True PR only, judged at the end of the movement: the best working set
 * beats the historical best on weight, or matches weight with more reps.
 * Beating last session while climbing back is not a PR. No history, no PR.
 */
export function isPr({ bestThisSession, bestEver, bestLastSession }: PrCheck): boolean {
  const best = bestEver ?? bestLastSession;
  if (!bestThisSession || !best) return false;
  if (bestThisSession.weightKg !== best.weightKg) {
    return bestThisSession.weightKg > best.weightKg;
  }
  return bestThisSession.reps > best.reps;
}

export type GvtBadgeSlot = 'badge-a' | 'badge-b';

/**
 * GVT timer celebration badges alternate across successive completions.
 * completionCount is the number of GVT cycles already completed (persisted
 * across restarts); the first completion shows badge-a.
 */
export function gvtBadgeSlot(completionCount: number): GvtBadgeSlot {
  return completionCount % 2 === 0 ? 'badge-a' : 'badge-b';
}

export function gvtBadgeStubPath(slot: GvtBadgeSlot): string {
  return `src/assets/avatar-stubs/gvt-timer/${slot}/README.md`;
}
