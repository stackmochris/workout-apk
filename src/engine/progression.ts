import { Movement, SetEntry } from '../types';
import { roundLoadable } from './plates';

export const isWorking = (s: SetEntry) => s.done && (s.kind ?? 'working') === 'working';
export const isFailure = (s: SetEntry) => s.done && s.kind === 'failure';

/**
 * Percentage-sized load step: micro-steps for isolation, larger for leg press /
 * big machines. Rounded to a loadable-ish increment for the equipment.
 */
export function loadStep(eq: Movement['equipment'], weight = 0, name = ''): number {
  const n = name.toLowerCase();
  if (/leg press/.test(n)) return Math.max(5, Math.round(weight * 0.05 / 2.5) * 2.5);
  if (/lateral raise|rear delt|face pull|fly|curl|pushdown|extension|calf/.test(n)) {
    return weight > 0 && weight < 15 ? 0.5 : 1;
  }
  if (eq === 'barbell') return 2.5;
  if (eq === 'dumbbell') return weight >= 30 ? 2.5 : 2;
  if (eq === 'cable' || eq === 'machine') {
    if (!weight) return 2.5;
    const pct = weight * 0.025;
    return pct < 1.25 ? 1 : pct < 3.75 ? 2.5 : 5;
  }
  return 0;
}

export interface SetHint { weight: number | null; reps: number | null }
export interface Suggestion {
  weight: number | null;
  reps: number | null;
  reason: 'add-weight' | 'add-reps' | 'repeat' | 'regress' | 'hold' | 'none';
  /** Per-set hints: each set beats its own previous reps; total reps never regress. */
  sets: SetHint[];
  note?: string;
}

export interface ProgressionOpts {
  bar?: number;
  plates?: number[];
  extraReps?: number;
  /** Displayed range (goal/prescription/cut) — feeds progression when given. */
  repMin?: number | null;
  repMax?: number | null;
  prescribedSets?: number;
  /** Recent sessions for this movement, newest first, for stall detection. */
  historySets?: SetEntry[][];
  /** Elbow pain 0–10 from the last session: >=5 hold, >=7 regress. */
  elbowPain?: number | null;
  /** GVT block: completion-based rule, history kept separate by caller. */
  gvt?: boolean;
  gvtTargetSets?: number;
  gvtTargetReps?: number;
  /** Eased return after a missed week: repeat or slightly reduce, never add. */
  easedReturn?: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Per-set double progression.
 * - Each set aims to beat its own previous reps at the same load (total never regresses).
 * - Load rises only when every prescribed set hits the top of the displayed range.
 * - RIR: 3+ across logged sets earns load (double step if every set 3+); RIR 0 holds;
 *   partial RIR logging never blocks.
 * - Bench top-set/back-off: first set is the top set (3–5), rest are back-offs.
 * - Bodyweight: added load / harder variation path; assisted: assistance comes down.
 * - Stall: 2 sessions below range -> -5%, 3 -> -10%. Elbow pain gates load.
 */
export function suggestNext(
  mv: Pick<Movement, 'repMin' | 'repMax' | 'equipment' | 'flags'> & { name?: string; id?: string },
  prevSets: SetEntry[] | undefined,
  opts: ProgressionOpts = {},
): Suggestion {
  const sets = prevSets ?? [];
  const work = sets.filter((s) => isWorking(s) && s.reps != null);
  const repMin = opts.repMin !== undefined ? opts.repMin : mv.repMin;
  const repMax = opts.repMax !== undefined ? opts.repMax : mv.repMax;
  if (!work.length) return { weight: null, reps: repMin, reason: 'none', sets: [] };

  const name = (mv.name ?? '').toLowerCase();
  const assisted = /assisted/.test(name);
  const benchScheme = /bench press \(top set/.test(name) || mv.id === 'barbell-bench-press-top-set-back-off';
  const prescribed = Math.max(1, opts.prescribedSets ?? work.length);
  const weight = Math.max(...work.map((s) => s.weight ?? 0)) || null;

  const perSet = (w: number | null, repsList: number[]): Suggestion['sets'] =>
    repsList.map((reps) => ({ weight: w, reps }));

  // GVT: completion-based. All target sets at target reps -> add load, else repeat.
  if (opts.gvt) {
    const targetSets = opts.gvtTargetSets ?? 10;
    const targetReps = opts.gvtTargetReps ?? 10;
    const complete = work.length >= targetSets && work.every((s) => (s.reps ?? 0) >= targetReps);
    if (complete && weight != null) {
      const step = loadStep(mv.equipment, weight, name) || 2.5;
      const next = round2(weight + step);
      return { weight: next, reps: targetReps, reason: 'add-weight', sets: perSet(next, Array(targetSets).fill(targetReps)), note: 'GVT complete: add load' };
    }
    return { weight, reps: targetReps, reason: 'repeat', sets: perSet(weight, Array(targetSets).fill(targetReps)), note: 'GVT incomplete: repeat load' };
  }

  // Elbow-pain gate.
  if (opts.elbowPain != null && opts.elbowPain >= 7 && weight != null) {
    const next = round2(weight * 0.9);
    return { weight: next, reps: repMin, reason: 'regress', sets: perSet(next, work.map((s) => Math.max(repMin ?? 1, s.reps!))), note: 'Elbow pain high: load regressed 10%' };
  }
  const elbowHold = opts.elbowPain != null && opts.elbowPain >= 5;

  // Stall regression: consecutive recent sessions with weakest set below range.
  if (repMin != null && opts.historySets?.length) {
    let below = 0;
    for (const h of opts.historySets) {
      const hw = h.filter((s) => isWorking(s) && s.reps != null);
      if (!hw.length) break;
      if (Math.min(...hw.map((s) => s.reps!)) < repMin) below++;
      else break;
    }
    if (below >= 2 && weight != null) {
      const pct = below >= 3 ? 0.9 : 0.95;
      const next = round2(weight * pct);
      return { weight: next, reps: repMin, reason: 'regress', sets: perSet(next, Array(prescribed).fill(repMin)), note: `Stalled ${below} sessions: load regressed ${below >= 3 ? 10 : 5}%` };
    }
  }

  if (repMax == null || repMin == null) {
    const repsList = work.map((s) => s.reps! + 1);
    return { weight, reps: repsList[0] ?? null, reason: 'add-reps', sets: perSet(weight, repsList) };
  }

  const elbow = mv.flags.includes('elbow');
  const topFor = (i: number) => benchScheme ? (i === 0 ? 5 : Math.max(repMax, 5)) : repMax + (elbow ? opts.extraReps ?? 2 : 0);
  const minFor = (i: number) => benchScheme ? (i === 0 ? 3 : repMin) : repMin;

  const rirs = work.map((s) => s.rir).filter((r): r is number => r != null);
  const anyZeroRir = rirs.some((r) => r === 0);
  const allEasy = rirs.length > 0 && rirs.every((r) => r >= 3);
  const everySetEasy = rirs.length === work.length && allEasy;

  const hitTop = work.length >= prescribed
    && work.slice(0, prescribed).every((s, i) => s.reps! >= topFor(i));

  const rirConfirmsTop = rirs.length === work.length && rirs.every((r) => r >= 1 && r <= 2)
    && work.every((s) => s.reps! >= repMax);
  const earnLoad = !elbowHold && !anyZeroRir && (hitTop || rirConfirmsTop || (allEasy && work.every((s) => s.reps! >= repMax)));

  if (opts.easedReturn && weight != null) {
    const repsList = work.slice(0, prescribed).map((s) => s.reps!);
    return { weight, reps: repsList[0] ?? repMin, reason: 'repeat', sets: perSet(weight, repsList), note: 'Eased return: repeat last time, no added load' };
  }

  if (earnLoad) {
    // Bodyweight: suggest added load (weight field carries added kg).
    if (mv.equipment === 'bodyweight' && !assisted) {
      const added = round2((weight ?? 0) + 2.5);
      return { weight: added, reps: repMin, reason: 'add-weight', sets: perSet(added, Array(prescribed).fill(repMin)), note: 'Add load (belt/vest) or a harder variation' };
    }
    if (assisted && weight != null) {
      const step = loadStep('machine', weight, name) || 2.5;
      const next = Math.max(0, round2(weight - step));
      return { weight: next, reps: repMin, reason: 'add-weight', sets: perSet(next, Array(prescribed).fill(repMin)), note: 'Reduce assistance' };
    }
    if (weight != null) {
      let step = loadStep(mv.equipment, weight, name || (elbow ? 'curl' : ''));
      if (everySetEasy) step *= 2;
      if (step > 0) {
        let next = weight + step;
        if (mv.equipment === 'barbell') next = roundLoadable(next, opts.bar ?? 20, opts.plates);
        next = round2(next);
        const repsList = Array.from({ length: prescribed }, (_, i) => minFor(i));
        return { weight: next, reps: repsList[0], reason: 'add-weight', sets: perSet(next, repsList), note: everySetEasy ? 'Every set 3+ RIR: double step' : undefined };
      }
    }
  }


  // Per-set: beat each set's own reps by 1, capped at its top; never below previous.
  const repsList = Array.from({ length: prescribed }, (_, i) => {
    const prev = work[i]?.reps ?? work[work.length - 1].reps!;
    return Math.min(topFor(i), prev + 1) < prev ? prev : Math.min(topFor(i), prev + 1);
  });
  // Guarantee total reps never regress vs previous prescribed sets.
  const prevTotal = work.slice(0, prescribed).reduce((a, s) => a + s.reps!, 0);
  if (repsList.reduce((a, b) => a + b, 0) < prevTotal) {
    repsList[repsList.length - 1] += prevTotal - repsList.reduce((a, b) => a + b, 0);
  }
  return {
    weight,
    reps: repsList[0] ?? repMin,
    reason: elbowHold || anyZeroRir ? 'hold' : 'add-reps',
    sets: perSet(weight, repsList),
    note: elbowHold ? 'Elbow pain: hold load' : anyZeroRir ? 'RIR 0 logged: hold load' : undefined,
  };
}

/** Suggest a drop-set finish weight from the previous drop (or ~70% of start). */
export function suggestDrop(prev: SetEntry | undefined, start: number | null): { end: number | null; dropKg: number | null } {
  if (prev?.kind === 'drop' && prev.dropStart != null && prev.dropEnd != null) {
    const dropKg = prev.dropStart - prev.dropEnd;
    return { end: start != null ? Math.max(0, start - dropKg) : null, dropKg };
  }
  if (start != null) return { end: Math.round(start * 0.7 * 10) / 10, dropKg: Math.round(start * 0.3 * 10) / 10 };
  return { end: null, dropKg: null };
}
