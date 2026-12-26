import { LoggedMovement, Session } from '../types';

/** Split/renamed cards inherit history from their predecessor card(s). */
export const PREVIOUS_ALIASES: Record<string, string[]> = {
  'single-arm-lat-pulldown': ['lat-pulldown-paused-controlled', 'lat-pulldown-paused-controlled'.replace('paused-controlled','paused')],
  'straight-arm-cable-pulldown': ['straight-arm-pulldown-straight-arm-cable-pullover', 'cable-pullover'],
  'smith-machine-overhead-press': ['machine-overhead-press'],
  'db-curls': ['db-curls-hammer-curls'],
  'hammer-curls': ['db-curls-hammer-curls'],
  'rope-pushdown': ['tricep-pushdown-rope-pushdown'],
  'tricep-pushdown': ['tricep-pushdown-rope-pushdown'],
  'rear-delt-fly-db': ['rear-delt-fly-db-cable'],
  'rear-delt-fly-cable': ['rear-delt-fly-db-cable'],
  'barbell-row': ['row-barbell-t-bar-machine'],
  't-bar-row': ['row-barbell-t-bar-machine'],
  'machine-row': ['row-barbell-t-bar-machine'],
  'barbell-rdl': ['barbell-rdl-db-rdl'],
  'db-rdl': ['barbell-rdl-db-rdl'],
  'leg-press': ['leg-press-or-hack'],
  'assisted-pull-up': ['assisted-pull-up-smith-band-scapular-pull-ups'],
  'scapular-pull-ups': ['assisted-pull-up-smith-band-scapular-pull-ups'],
  'plank': ['core-plank-hanging-leg-raise'],
  'hanging-leg-raise': ['core-plank-hanging-leg-raise'],
  'deep-cable-crossover': ['deep-cable-crossover-cable-fly'],
  'machine-press': ['machine-db-press'],
  'lat-pulldown-paused-controlled': ['lat-pulldown-paused'],
};

export type Mode = 'normal' | 'gvt';
export const modeOf = (s: Session, m: LoggedMovement): Mode =>
  s.type === 'GVT' || m.gvt ? 'gvt' : 'normal';

const idsFor = (id: string) => [id, ...(PREVIOUS_ALIASES[id] ?? [])];

/** Completed, non-swap entries for a movement (alias history included), newest first. */
export function movementHistory(
  sessions: Session[], movementId: string, mode?: Mode, limit = 500,
): { session: Session; movement: LoggedMovement }[] {
  const ids = new Set(idsFor(movementId));
  const out: { session: Session; movement: LoggedMovement }[] = [];
  for (let i = sessions.length - 1; i >= 0 && out.length < limit; i--) {
    const s = sessions[i];
    if (s.status !== 'completed' || s.swap) continue;
    for (const m of s.movements) {
      if (!ids.has(m.movementId) || !m.sets.some((x) => x.done)) continue;
      if (mode && modeOf(s, m) !== mode) continue;
      out.push({ session: s, movement: m });
      if (out.length >= limit) break;
    }
  }
  return out;
}

export function previousEntryForMode(sessions: Session[], movementId: string, mode: Mode = 'normal') {
  return movementHistory(sessions, movementId, mode, 1)[0]?.movement;
}
