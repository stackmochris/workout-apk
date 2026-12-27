// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { freshData } from '../engine/migrate';
import { clearStaleCloudState, DATA_KEY } from './localOnly';
import { load } from './store';

describe('local-only persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps the existing workout-apk:v1 payload and drops leftover cloud keys', () => {
    const data = freshData();
    data.sessions = [{
      id: 's1', date: '2026-12-01T00:00:00Z', focus: 'Back', type: 'Normal', status: 'completed',
      movements: [], author: 'app', updatedAt: '2026-12-01T00:00:00Z',
    }];
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    localStorage.setItem('workout-apk:sync-queue', '[]');
    localStorage.setItem('workout-apk:pending-sheet-export', '[]');
    localStorage.setItem('workout-apk:apps-script-export', '{}');
    localStorage.setItem('workout-apk:sheets-token', '{}');
    localStorage.setItem('workout-apk:sheet:abc', 'sheet');
    localStorage.setItem('firebase:authUser:demo', '{}');
    localStorage.setItem('finish-recovery', '{}');
    localStorage.setItem('workout-apk:prefs', JSON.stringify({ onboarded: true, split: 'cut', templates: [] }));

    const loaded = load();
    expect(loaded.sessions).toHaveLength(1);
    expect(loaded.sessions[0].id).toBe('s1');
    expect(localStorage.getItem(DATA_KEY)).toBeTruthy();
    expect(localStorage.getItem('workout-apk:prefs')).toBeTruthy();
    expect(localStorage.getItem('workout-apk:sync-queue')).toBeNull();
    expect(localStorage.getItem('workout-apk:pending-sheet-export')).toBeNull();
    expect(localStorage.getItem('workout-apk:apps-script-export')).toBeNull();
    expect(localStorage.getItem('workout-apk:sheets-token')).toBeNull();
    expect(localStorage.getItem('workout-apk:sheet:abc')).toBeNull();
    expect(localStorage.getItem('firebase:authUser:demo')).toBeNull();
    expect(localStorage.getItem('finish-recovery')).toBeNull();
  });

  it('boots cleanly from an empty device', () => {
    clearStaleCloudState();
    const loaded = load();
    expect(loaded.sessions).toEqual([]);
    expect(loaded.version).toBe(3);
  });
});
