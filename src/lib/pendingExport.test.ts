import { describe, expect, it } from 'vitest';
import {
  PENDING_EXPORT_KEY,
  addPendingExport,
  clearPendingExport,
  pendingExportLabel,
  readPendingExport,
} from './pendingExport';

function memory(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => { data.delete(key); },
    setItem: (key, value) => { data.set(key, value); },
  };
}

describe('pending sheet export', () => {
  it('records declined sessions and body check-ins once each', () => {
    const storage = memory();
    expect(readPendingExport(storage)).toEqual([]);
    addPendingExport({ kind: 'session', id: 's1' }, storage);
    addPendingExport({ kind: 'session', id: 's1' }, storage);
    addPendingExport({ kind: 'body', id: 'b1' }, storage);
    expect(readPendingExport(storage)).toEqual([
      { kind: 'session', id: 's1' },
      { kind: 'body', id: 'b1' },
    ]);
    expect(storage.getItem(PENDING_EXPORT_KEY)).toContain('s1');
  });

  it('clears on success and tolerates junk in storage', () => {
    const storage = memory();
    addPendingExport({ kind: 'session', id: 's1' }, storage);
    clearPendingExport(storage);
    expect(readPendingExport(storage)).toEqual([]);
    storage.setItem(PENDING_EXPORT_KEY, 'not json');
    expect(readPendingExport(storage)).toEqual([]);
    storage.setItem(PENDING_EXPORT_KEY, JSON.stringify(['legacy-session', { kind: 'nope', id: 'x' }, 3]));
    expect(readPendingExport(storage)).toEqual([{ kind: 'session', id: 'legacy-session' }]);
  });

  it('labels the banner count', () => {
    expect(pendingExportLabel([{ kind: 'session', id: 'a' }])).toBe('1 workout not yet exported');
    expect(pendingExportLabel([
      { kind: 'session', id: 'a' },
      { kind: 'session', id: 'b' },
      { kind: 'body', id: 'c' },
    ])).toBe('2 workouts and 1 body check-in not yet exported');
  });
});
