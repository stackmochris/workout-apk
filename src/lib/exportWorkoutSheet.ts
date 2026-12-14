import type { User } from 'firebase/auth';
import {
  DEFAULT_SPREADSHEET_ID,
  SheetExportError,
  parseSpreadsheetId,
  pushWorkoutSheet,
  sheetErrorMessage,
  spreadsheetUrl,
} from '../engine/sheetExport';
import type { BodyEntry, Session } from '../types';
import { postAppsScriptExport, readAppsScriptConfig, type AppsScriptConfig } from './appsScriptExport';
import { clearGoogleSheetsAccess, googleSheetsAccessToken } from './googleAccess';
import { readExportSheetId, writeExportSheetId } from './sheetCloud';
import { clearPendingExport } from './pendingExport';
import { readLocalSheetId, writeLocalSheetId } from './sheetId';

const OFFLINE = 'You are offline. The Google Sheet was not updated.';
const BAD_PASTE = 'That is not a Google Sheet link or id. The sheet was not updated.';
const SAVED_CHECK_FAILED = 'Could not check your saved sheet. The sheet was not updated.';
const CREATED = 'Created Workout Export in your Google Drive and wrote your sessions and body stats.';
const UPDATED = 'Updated Workout Export. The same sheet was used.';
const UNSYNCED = ' The link is saved on this device and will sync to your account when you are online.';

export function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Same pre-checks Settings uses before it asks Google for a token. */
export function sheetExportBlocked(pasted: string, online = browserOnline()): string | null {
  if (!online) return OFFLINE;
  const typed = pasted.trim();
  if (typed && !parseSpreadsheetId(typed)) return BAD_PASTE;
  return null;
}

export type WorkoutSheetExportResult =
  | {
      ok: true;
      message: string;
      spreadsheetId: string;
      url: string;
      created: boolean;
      synced: boolean;
    }
  | { ok: false; message: string; unverified?: boolean };

export type ExportWorkoutSheetDeps = {
  user: User | null;
  sessions: Session[];
  body: BodyEntry[];
  /** Raw paste from Settings. Empty means use the saved sheet, or the built-in Workout Export sheet. */
  pasted?: string;
  online?: boolean;
  onSpreadsheetId?: (id: string) => void;
  tokenFor?: (user: User | null, opts?: { force?: boolean }) => Promise<{ token: string; uid: string }>;
  readLocal?: (uid: string) => string | null;
  writeLocal?: (uid: string, id: string) => void;
  readRemote?: (uid: string) => Promise<string | null>;
  writeRemote?: (uid: string, id: string) => Promise<void>;
  push?: typeof pushWorkoutSheet;
  /** Apps Script bypass config. Undefined reads localStorage; null forces the Google sign-in path. */
  appsScript?: AppsScriptConfig | null;
  postAppsScript?: typeof postAppsScriptExport;
};

/**
 * Settings "Export to Google Sheet", also used after a workout is finished.
 * Resolves the spreadsheet id as pasted > local > account copy > the
 * built-in Workout Export sheet (DEFAULT_SPREADSHEET_ID), so an export
 * never creates a second workbook when the default exists. A successful
 * export writes every session and body entry, so it also clears the
 * pending-export list.
 */
export async function exportWorkoutSheet(deps: ExportWorkoutSheetDeps): Promise<WorkoutSheetExportResult> {
  const online = deps.online ?? browserOnline();
  const pasted = deps.pasted ?? '';
  const blocked = sheetExportBlocked(pasted, online);
  if (blocked) return { ok: false, message: blocked };

  const pastedId = parseSpreadsheetId(pasted.trim());

  // Apps Script bypass: when configured, export needs no Google sign-in and
  // no signed-in user. A pasted sheet id still means "write that sheet", which
  // only the sign-in path can do, so it takes the fallback below.
  const appsScript = deps.appsScript === undefined ? readAppsScriptConfig() : deps.appsScript;
  if (appsScript && !pastedId) {
    const post = deps.postAppsScript ?? postAppsScriptExport;
    const outcome = await post(appsScript, deps.sessions, deps.body);
    if (outcome.status === 'ok') {
      clearPendingExport();
      return {
        ok: true,
        message: 'Updated Workout Export via your Apps Script. No Google sign-in needed.',
        spreadsheetId: DEFAULT_SPREADSHEET_ID,
        url: spreadsheetUrl(DEFAULT_SPREADSHEET_ID),
        created: false,
        synced: true,
      };
    }
    return { ok: false, message: outcome.message, unverified: outcome.status === 'unverified' };
  }

  const tokenFor = deps.tokenFor ?? googleSheetsAccessToken;
  const readLocal = deps.readLocal ?? readLocalSheetId;
  const writeLocal = deps.writeLocal ?? writeLocalSheetId;
  const readRemote = deps.readRemote ?? readExportSheetId;
  const writeRemote = deps.writeRemote ?? writeExportSheetId;
  const push = deps.push ?? pushWorkoutSheet;

  const attempt = async (access: { token: string; uid: string }): Promise<WorkoutSheetExportResult> => {
    let id = pastedId ?? readLocal(access.uid);
    if (!id) {
      try {
        const remote = parseSpreadsheetId((await readRemote(access.uid)) ?? '');
        if (remote) {
          writeLocal(access.uid, remote);
          id = remote;
        }
      } catch {
        return { ok: false, message: SAVED_CHECK_FAILED };
      }
    }
    if (!id) id = DEFAULT_SPREADSHEET_ID;
    if (pastedId) {
      writeLocal(access.uid, pastedId);
      deps.onSpreadsheetId?.(pastedId);
    }
    const result = await push({
      token: access.token,
      spreadsheetId: id,
      sessions: deps.sessions,
      body: deps.body,
      online,
      onId: async (createdId) => {
        id = createdId;
        writeLocal(access.uid, createdId);
        deps.onSpreadsheetId?.(createdId);
        try { await writeRemote(access.uid, createdId); } catch { /* device copy still blocks a second spreadsheet */ }
      },
    });
    writeLocal(access.uid, result.spreadsheetId);
    deps.onSpreadsheetId?.(result.spreadsheetId);
    clearPendingExport();
    let synced = true;
    try {
      await writeRemote(access.uid, result.spreadsheetId);
    } catch {
      synced = false;
    }
    const lead = result.created ? CREATED : UPDATED;
    return {
      ok: true,
      message: synced ? lead : `${lead}${UNSYNCED}`,
      spreadsheetId: result.spreadsheetId,
      url: spreadsheetUrl(result.spreadsheetId),
      created: result.created,
      synced,
    };
  };

  try {
    const access = await tokenFor(deps.user);
    try {
      return await attempt(access);
    } catch (error) {
      if (!(error instanceof SheetExportError) || !error.retryable) throw error;
      clearGoogleSheetsAccess();
      const fresh = await tokenFor(deps.user, { force: true });
      try {
        return await attempt(fresh);
      } catch (retryError) {
        if (retryError instanceof SheetExportError && retryError.retryable) clearGoogleSheetsAccess();
        throw retryError;
      }
    }
  } catch (error) {
    return { ok: false, message: sheetErrorMessage(error) };
  }
}
