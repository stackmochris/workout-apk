import { describe, expect, it, vi } from 'vitest';
import type { BodyEntry } from '../types';
import { exportBodyCheckin } from './bodyExport';
import type { ExportWorkoutSheetDeps } from './exportWorkoutSheet';

const entry: BodyEntry = {
  id: 'b1',
  date: '2026-12-15T00:00:00.000Z',
  weight: 80,
  author: 'app',
  updatedAt: '2026-12-15T00:00:00.000Z',
};

describe('exportBodyCheckin', () => {
  it('queues the entry instead of popping a sign-in when no token is cached', async () => {
    const exportSheet = vi.fn();
    const addPending = vi.fn(() => []);
    const result = await exportBodyCheckin({
      user: null,
      sessions: [],
      body: [entry],
      entry,
      cachedToken: () => null,
      exportSheet,
      addPending,
    });
    expect(result).toBeNull();
    expect(exportSheet).not.toHaveBeenCalled();
    expect(addPending).toHaveBeenCalledWith({ kind: 'body', id: 'b1' });
  });

  it('exports in the background with the cached token', async () => {
    const exportSheet = vi.fn(async (_deps: ExportWorkoutSheetDeps) => ({
      ok: true as const,
      message: 'Updated Workout Export. The same sheet was used.',
      spreadsheetId: 'sheet',
      url: 'https://docs.google.com/spreadsheets/d/sheet',
      created: false,
      synced: true,
    }));
    const addPending = vi.fn(() => []);
    const result = await exportBodyCheckin({
      user: null,
      sessions: [],
      body: [entry],
      entry,
      cachedToken: () => ({ token: 'cached', uid: 'chris' }),
      exportSheet,
      addPending,
    });
    expect(result?.ok).toBe(true);
    expect(exportSheet).toHaveBeenCalledTimes(1);
    const arg = exportSheet.mock.calls[0][0];
    expect(arg.body).toEqual([entry]);
    await expect(arg.tokenFor?.(null)).resolves.toEqual({ token: 'cached', uid: 'chris' });
    expect(addPending).not.toHaveBeenCalled();
  });

  it('queues the entry when the background export fails', async () => {
    const exportSheet = vi.fn(async () => ({ ok: false as const, message: 'offline' }));
    const addPending = vi.fn(() => []);
    const result = await exportBodyCheckin({
      user: null,
      sessions: [],
      body: [entry],
      entry,
      cachedToken: () => ({ token: 'cached', uid: 'chris' }),
      exportSheet,
      addPending,
    });
    expect(result).toEqual({ ok: false, message: 'offline' });
    expect(addPending).toHaveBeenCalledWith({ kind: 'body', id: 'b1' });
  });

  it('exports in the background via Apps Script with no cached token', async () => {
    const appsScript = { url: 'https://script.google.com/macros/s/AKfyc-test/exec', secret: 's' };
    const exportSheet = vi.fn(async (_deps: ExportWorkoutSheetDeps) => ({
      ok: true as const,
      message: 'Updated Workout Export via your Apps Script. No Google sign-in needed.',
      spreadsheetId: 'sheet',
      url: 'https://docs.google.com/spreadsheets/d/sheet',
      created: false,
      synced: true,
    }));
    const addPending = vi.fn(() => []);
    const result = await exportBodyCheckin({
      user: null,
      sessions: [],
      body: [entry],
      entry,
      cachedToken: () => null,
      appsScript,
      exportSheet,
      addPending,
    });
    expect(result?.ok).toBe(true);
    expect(exportSheet.mock.calls[0][0].appsScript).toEqual(appsScript);
    expect(addPending).not.toHaveBeenCalled();
  });

  it('queues the entry when the Apps Script export is unverified', async () => {
    const exportSheet = vi.fn(async () => ({ ok: false as const, message: 'unverified', unverified: true }));
    const addPending = vi.fn(() => []);
    const result = await exportBodyCheckin({
      user: null,
      sessions: [],
      body: [entry],
      entry,
      cachedToken: () => null,
      appsScript: { url: 'https://script.google.com/macros/s/AKfyc-test/exec', secret: 's' },
      exportSheet,
      addPending,
    });
    expect(result?.ok).toBe(false);
    expect(addPending).toHaveBeenCalledWith({ kind: 'body', id: 'b1' });
  });
});
