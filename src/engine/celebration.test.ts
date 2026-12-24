import { describe, expect, it } from 'vitest';
import { MUSCLES } from '../data/muscles';
import {
  CELEBRATION_MS,
  gvtBadgeSlot,
  isPr,
  slotForMovement,
  slotForMuscle,
} from './celebration';

describe('celebration slots', () => {
  it('maps every tracked muscle to one of the 7 slots', () => {
    const slots = new Set(MUSCLES.map((m) => slotForMuscle(m.id)));
    expect(slots).toEqual(
      new Set(['posterior-legs', 'back', 'delts', 'biceps', 'triceps', 'abs-quads', 'chest']),
    );
  });

  it('groups posterior legs, back, delts and abs-quads', () => {
    expect(slotForMuscle('calves')).toBe('posterior-legs');
    expect(slotForMuscle('glutes')).toBe('posterior-legs');
    expect(slotForMuscle('hamstrings')).toBe('posterior-legs');
    expect(slotForMuscle('traps')).toBe('back');
    expect(slotForMuscle('lats')).toBe('back');
    expect(slotForMuscle('upperBack')).toBe('back');
    expect(slotForMuscle('frontDelts')).toBe('delts');
    expect(slotForMuscle('sideDelts')).toBe('delts');
    expect(slotForMuscle('rearDelts')).toBe('delts');
    expect(slotForMuscle('abs')).toBe('abs-quads');
    expect(slotForMuscle('quads')).toBe('abs-quads');
  });

  it('first primary muscle wins, none means no image', () => {
    expect(slotForMovement(['lats', 'biceps'])).toBe('back');
    expect(slotForMovement([])).toBeNull();
  });

  it('display time is 2.5 seconds', () => {
    expect(CELEBRATION_MS).toBe(2500);
  });
});

describe('isPr', () => {
  it('heavier best set is a PR', () => {
    expect(isPr({ bestThisSession: { weightKg: 90, reps: 5 }, bestLastSession: { weightKg: 87.5, reps: 5 } })).toBe(true);
  });
  it('same weight, more reps is a PR', () => {
    expect(isPr({ bestThisSession: { weightKg: 90, reps: 6 }, bestLastSession: { weightKg: 90, reps: 5 } })).toBe(true);
  });
  it('matching or lighter is not a PR', () => {
    expect(isPr({ bestThisSession: { weightKg: 90, reps: 5 }, bestLastSession: { weightKg: 90, reps: 5 } })).toBe(false);
    expect(isPr({ bestThisSession: { weightKg: 85, reps: 8 }, bestLastSession: { weightKg: 90, reps: 5 } })).toBe(false);
  });
  it('no history or no sets means no PR claim', () => {
    expect(isPr({ bestThisSession: { weightKg: 90, reps: 5 }, bestLastSession: null })).toBe(false);
    expect(isPr({ bestThisSession: null, bestLastSession: { weightKg: 90, reps: 5 } })).toBe(false);
  });
});

describe('gvtBadgeSlot', () => {
  it('alternates, badge-a first', () => {
    expect(gvtBadgeSlot(0)).toBe('badge-a');
    expect(gvtBadgeSlot(1)).toBe('badge-b');
    expect(gvtBadgeSlot(2)).toBe('badge-a');
    expect(gvtBadgeSlot(3)).toBe('badge-b');
  });
});
