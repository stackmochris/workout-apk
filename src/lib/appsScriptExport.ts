import { bodyTable } from '../engine/csv';
import { sheetSessionTable } from '../engine/sheetExport';
import type { BodyEntry, Session } from '../types';

/**
 * Optional export path that bypasses the Firebase/Google sign-in popup.
 * A Google Apps Script web app in the user's Drive (see apps-script/) runs
 * as them and writes the Workout Export sheet when the app POSTs the full
 * Sessions and Body tables with a shared secret. The endpoint URL and secret
 * live only in this device's localStorage and are sent nowhere except that
 * endpoint. When not configured, export keeps using the Google sign-in path.
 */
export const APPS_SCRIPT_CONFIG_KEY = 'workout-apk:apps-script-export';

export type AppsScriptConfig = { url: string; secret: string };

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Only an https Apps Script /exec URL is accepted as an endpoint. */
export function parseAppsScriptUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:') return null;
    if (url.hostname !== 'script.google.com') return null;
    if (!/^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function readAppsScriptConfig(storage: Storage | null = defaultStorage()): AppsScriptConfig | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(APPS_SCRIPT_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppsScriptConfig>;
    const url = typeof parsed.url === 'string' ? parseAppsScriptUrl(parsed.url) : null;
    const secret = typeof parsed.secret === 'string' ? parsed.secret : '';
    return url && secret ? { url, secret } : null;
  } catch {
    return null;
  }
}

export function writeAppsScriptConfig(config: AppsScriptConfig, storage: Storage | null = defaultStorage()): boolean {
  const url = parseAppsScriptUrl(config.url);
  if (!storage || !url || !config.secret) return false;
  try {
    storage.setItem(APPS_SCRIPT_CONFIG_KEY, JSON.stringify({ url, secret: config.secret }));
    return true;
  } catch {
    return false;
  }
}

export function clearAppsScriptConfig(storage: Storage | null = defaultStorage()) {
  try {
    storage?.removeItem(APPS_SCRIPT_CONFIG_KEY);
  } catch { /* the config simply stays on this device */ }
}

/** Full tables including header rows, identical to the Sheets API export. */
export function buildAppsScriptPayload(config: AppsScriptConfig, sessions: Session[], body: BodyEntry[]) {
  return {
    secret: config.secret,
    sessions: sheetSessionTable(sessions),
    body: bodyTable(body),
  };
}

export type AppsScriptExportOutcome =
  | { status: 'ok'; sessions: number; body: number }
  /** The request was sent but the confirmation could not be read. Not a success. */
  | { status: 'unverified'; message: string }
  | { status: 'failed'; message: string };

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const UNVERIFIED = 'Export sent to your Apps Script, but the confirmation could not be read, so it is still marked not exported. Check the sheet, then export again if the rows are missing.';
const REJECTED = 'Your Apps Script rejected the export. Check the secret in Settings matches the script, then try again. The sheet was not updated.';
const FAILED = 'The Apps Script export failed. Check the endpoint URL in Settings and that the web app is deployed with access set to Anyone, then try again. The sheet was not updated.';

/**
 * POST the tables to the Apps Script web app. The JSON body goes as
 * text/plain: a CORS simple request, so the browser sends no preflight,
 * which Apps Script cannot answer. The script's JSON reply arrives via a
 * redirect to script.googleusercontent.com and is normally readable; when it
 * is not (opaque response, unreadable body, network/CORS throw after the
 * request may have landed), the outcome is 'unverified', never success.
 */
export async function postAppsScriptExport(
  config: AppsScriptConfig,
  sessions: Session[],
  body: BodyEntry[],
  fetchImpl: FetchLike = fetch,
): Promise<AppsScriptExportOutcome> {
  const payload = buildAppsScriptPayload(config, sessions, body);
  let res: Response;
  try {
    res = await fetchImpl(config.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
    });
  } catch {
    return { status: 'unverified', message: UNVERIFIED };
  }
  if (res.type === 'opaque') return { status: 'unverified', message: UNVERIFIED };
  if (!res.ok) return { status: 'failed', message: FAILED };

  let parsed: unknown;
  try {
    parsed = JSON.parse(await res.text());
  } catch {
    return { status: 'unverified', message: UNVERIFIED };
  }
  const reply = parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : null;
  if (!reply || typeof reply.ok !== 'boolean') return { status: 'unverified', message: UNVERIFIED };
  if (!reply.ok) {
    return { status: 'failed', message: reply.error === 'bad-secret' || reply.error === 'secret-not-set' ? REJECTED : FAILED };
  }
  const wantSessions = Math.max(payload.sessions.length - 1, 0);
  const wantBody = Math.max(payload.body.length - 1, 0);
  if (reply.sessions !== wantSessions || reply.body !== wantBody) {
    return { status: 'unverified', message: UNVERIFIED };
  }
  return { status: 'ok', sessions: wantSessions, body: wantBody };
}
