import { describe, expect, it } from 'vitest';
import { Session } from '../types';
import { isTruePr } from './pr';
import { suggestNext, loadStep } from './progression';
import { buildSharePayload, parseSharePayload, payloadToDraftMovements, sharePayloadText } from './share';
import { placedLayout, clampPlacement } from '../lib/finishPhoto';
import { SEED_MOVEMENTS } from '../data/movements';

const sess = (id: string, movementId: string, weight: number, reps: number, type: Session['type'] = 'Normal'): Session => ({
  id, date: '2026-12-01T00:00:00Z', focus: 'Back', type, status: 'completed',
  movements: [{ movementId, name: movementId, sets: [{ weight, reps, done: true }] }],
  author: 'app', updatedAt: '2026-12-01T00:00:00Z',
});
const lm = (movementId: string, weight: number, reps: number) =>
  ({ movementId, name: movementId, sets: [{ weight, reps, done: true }] });

describe('true PRs only', () => {
  it('beating last session but not best-ever is not a PR', () => {
    const history = [sess('a', 'row', 100, 10), sess('b', 'row', 80, 8)];
    expect(isTruePr(history, lm('row', 90, 10))).toBe(false);
  });
  it('beating best-ever by weight or +1 rep at same weight is a PR; matching is not', () => {
    const history = [sess('a', 'row', 100, 10)];
    expect(isTruePr(history, lm('row', 102.5, 5))).toBe(true);
    expect(isTruePr(history, lm('row', 100, 11))).toBe(true);
    expect(isTruePr(history, lm('row', 100, 10))).toBe(false);
  });
  it('first outing is not a PR; GVT/normal isolated; alias history counts', () => {
    expect(isTruePr([], lm('row', 100, 10))).toBe(false);
    expect(isTruePr([sess('a', 'row', 100, 10, 'GVT')], lm('row', 90, 10), 'normal')).toBe(false);
    expect(isTruePr([sess('a', 'lat-pulldown-paused-controlled', 59, 12)], lm('single-arm-lat-pulldown', 59, 13))).toBe(true);
    expect(isTruePr([sess('a', 'lat-pulldown-paused-controlled', 59, 12)], lm('single-arm-lat-pulldown', 59, 12))).toBe(false);
  });
});

describe('progression overhaul', () => {
  const mv = { name: 'Lat pulldown (paused, controlled)', repMin: 8, repMax: 12, equipment: 'cable' as const, flags: [] };
  const set = (weight: number, reps: number, rir?: number) => ({ weight, reps, done: true, rir });
  it('per-set: 12/10/8 -> 12/11/9, total never regresses', () => {
    const s = suggestNext(mv, [set(59, 12), set(59, 10), set(59, 8)]);
    expect(s.sets.map((x) => x.reps)).toEqual([12, 11, 9]);
  });
  it('load only when every prescribed set hits top', () => {
    expect(suggestNext(mv, [set(59, 12), set(59, 12), set(59, 11)]).reason).toBe('add-reps');
    expect(suggestNext(mv, [set(59, 12), set(59, 12), set(59, 12)]).reason).toBe('add-weight');
  });
  it('RIR 3+ earns load, double step when every set 3+, RIR 0 holds, partial never blocks', () => {
    expect(suggestNext(mv, [set(59, 12, 3), set(59, 12, 3), set(59, 12, 3)]).weight).toBe(64);
    expect(suggestNext(mv, [set(59, 12, 0), set(59, 12, 2), set(59, 12, 2)]).reason).toBe('hold');
    expect(suggestNext(mv, [set(59, 12, 2), set(59, 12), set(59, 12)]).reason).toBe('add-weight');
  });
  it('percentage steps: lateral micro, leg press large', () => {
    expect(loadStep('dumbbell', 10, 'DB lateral raise')).toBe(0.5);
    expect(loadStep('machine', 200, 'Leg press')).toBe(10);
  });
  it('assisted reduces assistance; bodyweight adds load; stall and elbow gates', () => {
    const assisted = { name: 'Assisted pull-up', repMin: 10, repMax: 12, equipment: 'bodyweight' as const, flags: [] };
    expect(suggestNext(assisted, [set(30, 12), set(30, 12)]).weight).toBeLessThan(30);
    const bw = { name: 'Dips', repMin: 8, repMax: 10, equipment: 'bodyweight' as const, flags: [] };
    expect(suggestNext(bw, [set(0, 10), set(0, 10)]).weight).toBe(2.5);
    expect(suggestNext(mv, [set(59, 6)], { historySets: [[set(59, 6)], [set(59, 7)]] }).reason).toBe('regress');
    expect(suggestNext(mv, [set(59, 12)], { elbowPain: 7 }).reason).toBe('regress');
    expect(suggestNext(mv, [set(59, 12)], { elbowPain: 5 }).reason).toBe('hold');
  });
  it('GVT completion rule and eased return never adds', () => {
    const gvtSets = Array.from({ length: 10 }, () => set(40, 10));
    expect(suggestNext(mv, gvtSets, { gvt: true }).reason).toBe('add-weight');
    expect(suggestNext(mv, gvtSets.slice(0, 8), { gvt: true }).reason).toBe('repeat');
    expect(suggestNext(mv, [set(59, 12), set(59, 12)], { easedReturn: true }).weight).toBe(59);
  });
});

describe('share payload + overlay + library', () => {
  it('payload round-trips and copies into Today blank', () => {
    const p = buildSharePayload(sess('a', 'row', 100, 10), 'Chris');
    const parsed = parseSharePayload(sharePayloadText(p));
    expect(parsed?.session.movements[0].sets[0]).toMatchObject({ weight: 100, reps: 10 });
    expect(payloadToDraftMovements(p)[0].sets[0].done).toBe(false);
    expect(parseSharePayload('{"nope":1}')).toBeNull();
  });
  it('overlay placement clamps scale 40–110% and drag shifts card', () => {
    expect(clampPlacement({ dx: 5, dy: -5, scale: 2 })).toEqual({ dx: 1, dy: -1, scale: 1.1 });
    const base = placedLayout(1000, 1000);
    const moved = placedLayout(1000, 1000, { dx: -0.2, dy: -0.2, scale: 0.5 });
    expect(moved.card.x).toBeLessThan(base.card.x);
    expect(moved.card.width).toBeCloseTo(base.card.width * 0.5);
  });
  it('library: own cards exist, hack retired, Bis/Tris split, close-grip Tris, landmine Shoulder', () => {
    const byId = new Map(SEED_MOVEMENTS.map((m) => [m.id, m]));
    expect(byId.get('smith-machine-overhead-press')?.focus).toBe('Shoulder');
    expect(byId.get('single-arm-lat-pulldown')).toBeTruthy();
    expect(byId.get('straight-arm-cable-pulldown')?.retired).toBeFalsy();
    expect(byId.get('hack-squat')?.retired).toBe(true);
    expect(byId.get('close-grip-bench-press')?.focus).toBe('Tris');
    expect(byId.get('landmine-press')?.focus).toBe('Shoulder');
    expect(SEED_MOVEMENTS.some((m) => m.focus === 'Bis' && !m.retired)).toBe(true);
    expect(SEED_MOVEMENTS.some((m) => m.focus === 'Tris' && !m.retired)).toBe(true);
  });
});
