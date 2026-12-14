import { describe, expect, it, vi } from 'vitest';
import { BODY_HEADERS, SESSION_HEADERS } from '../engine/csv';
import type { BodyEntry, Session } from '../types';
import {
  buildAppsScriptPayload,
  clearAppsScriptConfig,
  parseAppsScriptUrl,
  postAppsScriptExport,
  readAppsScriptConfig,
  writeAppsScriptConfig,
  type AppsScriptConfig,
} from './appsScriptExport';

const config: AppsScriptConfig = {
  url: 'https://script.google.com/macros/s/AKfyc-test_deployment/exec',
  secret: 'test-secret',
};

const session: Session = {
  id: 's1',
  date: '2026-12-15T00:00:00.000Z',
  focus: 'Freestyle',
  type: 'Normal',
  status: 'completed',
  movements: [],
  author: 'app',
  updatedAt: '2026-12-15T00:00:00.000Z',
};

const body: BodyEntry = {
  id: 'b1',
  date: '2026-12-15T00:00:00.000Z',
  weight: 80,
  author: 'app',
  updatedAt: '2026-12-15T00:00:00.000Z',
};

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    storage: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
      removeItem: (k: string) => { map.delete(k); },
    } as Storage,
  };
}

function reply(value: unknown, init: { ok?: boolean; type?: string } = {}) {
  return {
    ok: init.ok ?? true,
    type: init.type ?? 'cors',
    text: async () => (typeof value === 'string' ? value : JSON.stringify(value)),
  } as Response;
}

describe('parseAppsScriptUrl', () => {
  it('accepts only https script.google.com /exec URLs', () => {
    expect(parseAppsScriptUrl(config.url)).toBe(config.url);
    expect(parseAppsScriptUrl(` ${config.url} `)).toBe(config.url);
    expect(parseAppsScriptUrl('https://script.google.com/macros/s/AKfyc/dev')).toBeNull();
    expect(parseAppsScriptUrl('http://script.google.com/macros/s/AKfyc/exec')).toBeNull();
    expect(parseAppsScriptUrl('https://example.com/macros/s/AKfyc/exec')).toBeNull();
    expect(parseAppsScriptUrl('not a url')).toBeNull();
  });
});

describe('config storage', () => {
  it('round-trips through local storage and clears', () => {
    const { storage } = fakeStorage();
    expect(readAppsScriptConfig(storage)).toBeNull();
    expect(writeAppsScriptConfig(config, storage)).toBe(true);
    expect(readAppsScriptConfig(storage)).toEqual(config);
    clearAppsScriptConfig(storage);
    expect(readAppsScriptConfig(storage)).toBeNull();
  });

  it('refuses to store an invalid URL or empty secret', () => {
    const { storage } = fakeStorage();
    expect(writeAppsScriptConfig({ url: 'https://example.com/exec', secret: 'x' }, storage)).toBe(false);
    expect(writeAppsScriptConfig({ url: config.url, secret: '' }, storage)).toBe(false);
    expect(readAppsScriptConfig(storage)).toBeNull();
  });
});

describe('buildAppsScriptPayload', () => {
  it('sends the full tables including headers, same as the Sheets export', () => {
    const payload = buildAppsScriptPayload(config, [session], [body]);
    expect(payload.secret).toBe('test-secret');
    expect(payload.sessions[0]).toEqual(SESSION_HEADERS);
    expect(payload.sessions).toHaveLength(2);
    expect(payload.sessions[1]).toHaveLength(24);
    // Freestyle with no letter still writes F, matching sheetSessionTable.
    expect(payload.sessions[1][SESSION_HEADERS.indexOf('session_letter')]).toBe('F');
    expect(payload.body[0]).toEqual(BODY_HEADERS);
    expect(payload.body).toHaveLength(2);
    expect(payload.body[1]).toHaveLength(9);
  });
});

describe('postAppsScriptExport', () => {
  it('posts JSON as text/plain and confirms matching counts', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init?: RequestInit) => reply({ ok: true, sessions: 1, body: 1 }));
    const outcome = await postAppsScriptExport(config, [session], [body], fetchImpl);
    expect(outcome).toEqual({ status: 'ok', sessions: 1, body: 1 });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe(config.url);
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe('text/plain;charset=utf-8');
    expect(JSON.parse(init?.body as string).secret).toBe('test-secret');
  });

  it('reports a wrong secret as a failure, not success', async () => {
    const fetchImpl = vi.fn(async () => reply({ ok: false, error: 'bad-secret' }));
    const outcome = await postAppsScriptExport(config, [session], [body], fetchImpl);
    expect(outcome.status).toBe('failed');
    if (outcome.status === 'failed') expect(outcome.message).toMatch(/secret/);
  });

  it('reports an HTTP error as a failure', async () => {
    const fetchImpl = vi.fn(async () => reply('<html>no</html>', { ok: false }));
    const outcome = await postAppsScriptExport(config, [session], [body], fetchImpl);
    expect(outcome.status).toBe('failed');
  });

  it('treats an unreadable response as sent-but-unverified', async () => {
    for (const fetchImpl of [
      vi.fn(async () => reply('', { type: 'opaque' })),
      vi.fn(async () => reply('<html>sign in</html>')),
      vi.fn(async () => { throw new TypeError('Failed to fetch'); }),
      vi.fn(async () => reply({ ok: true, sessions: 99, body: 1 })),
    ]) {
      const outcome = await postAppsScriptExport(config, [session], [body], fetchImpl);
      expect(outcome.status).toBe('unverified');
    }
  });
});
