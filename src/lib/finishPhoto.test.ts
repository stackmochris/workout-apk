import { describe, expect, it } from 'vitest';
import { buildFinishCard, compositeLayout, FinishCardInput } from './finishPhoto';

const base: FinishCardInput = {
  focus: 'Chest and arms',
  type: 'Normal',
  dateLabel: 'Thu, 24 Dec 2026',
  durationMin: 62,
  volumeKg: 14263,
  reps: 452,
  prMovements: ['V-bar pushdown'],
  failureSets: 2,
  dropSets: 1,
  include: { duration: true, volume: true, reps: true, prs: true, failures: true, drops: true },
};

describe('buildFinishCard', () => {
  it('title, big numbers, PR line and footer', () => {
    const card = buildFinishCard(base);
    expect(card.title).toBe('Chest and arms · Normal');
    expect(card.stats.map((s) => s.label)).toEqual(['MINUTES', 'KG VOLUME', 'REPS']);
    expect(card.prLine).toBe('PR · V-bar pushdown');
    expect(card.footer).toBe('2 to failure · 1 drop sets');
  });

  it('include toggles govern the card', () => {
    const card = buildFinishCard({
      ...base,
      include: { duration: true, volume: false, reps: false, prs: false, failures: false, drops: false },
    });
    expect(card.stats).toEqual([{ label: 'MINUTES', value: '62' }]);
    expect(card.prLine).toBeNull();
    expect(card.footer).toBeNull();
  });

  it('no PR and no failure/drop counts means no lines', () => {
    const card = buildFinishCard({ ...base, prMovements: [], failureSets: 0, dropSets: 0 });
    expect(card.prLine).toBeNull();
    expect(card.footer).toBeNull();
  });
});

describe('compositeLayout', () => {
  it('fingertip lands inside the card in portrait and landscape', () => {
    for (const [w, h] of [[1200, 1600], [1600, 1200], [1280, 1280]] as const) {
      const { card, fingertip } = compositeLayout(w, h);
      expect(fingertip.x).toBeGreaterThan(card.x);
      expect(fingertip.x).toBeLessThan(card.x + card.width);
      expect(fingertip.y).toBeGreaterThan(card.y);
      expect(fingertip.y).toBeLessThan(card.y + card.height);
      expect(card.x + card.width).toBeLessThanOrEqual(w);
      expect(card.y + card.height).toBeLessThanOrEqual(h);
    }
  });
});
