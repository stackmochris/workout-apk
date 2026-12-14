import type { User } from 'firebase/auth';
import type { BodyEntry, Session } from '../types';
import { readAppsScriptConfig, type AppsScriptConfig } from './appsScriptExport';
import { exportWorkoutSheet, type WorkoutSheetExportResult } from './exportWorkoutSheet';
import { cachedSheetsAccessToken } from './googleAccess';
import { addPendingExport } from './pendingExport';

export type BodyExportDeps = {
  user: User | null;
  sessions: Session[];
  /** All body entries, including the one just saved. */
  body: BodyEntry[];
  entry: BodyEntry;
  cachedToken?: (user: User | null) => { token: string; uid: string } | null;
  /** Apps Script bypass config. Undefined reads localStorage; null forces the token path. */
  appsScript?: AppsScriptConfig | null;
  exportSheet?: typeof exportWorkoutSheet;
  addPending?: typeof addPendingExport;
};

/**
 * Background export after a body check-in is saved. With the Apps Script
 * bypass configured it always runs, no sign-in involved. Otherwise it runs
 * only when a Sheets token is already cached, so it never pops a Google
 * sign-in over the check-in. The sheet ID is always known: a saved/pasted ID wins, otherwise
 * the built-in Workout Export sheet is used. With no cached token, or when
 * the export fails, the entry joins the pending list and the Today/Settings
 * banner surfaces it. A successful export clears the pending list inside
 * exportWorkoutSheet.
 */
export async function exportBodyCheckin(deps: BodyExportDeps): Promise<WorkoutSheetExportResult | null> {
  const cachedToken = deps.cachedToken ?? cachedSheetsAccessToken;
  const exportSheet = deps.exportSheet ?? exportWorkoutSheet;
  const addPending = deps.addPending ?? addPendingExport;
  const appsScript = deps.appsScript === undefined ? readAppsScriptConfig() : deps.appsScript;
  if (appsScript) {
    const result = await exportSheet({
      user: deps.user,
      sessions: deps.sessions,
      body: deps.body,
      appsScript,
    });
    if (!result.ok) addPending({ kind: 'body', id: deps.entry.id });
    return result;
  }
  const cached = cachedToken(deps.user);
  if (!cached) {
    addPending({ kind: 'body', id: deps.entry.id });
    return null;
  }
  const result = await exportSheet({
    user: deps.user,
    sessions: deps.sessions,
    body: deps.body,
    tokenFor: async () => cached,
    appsScript: null,
  });
  if (!result.ok) addPending({ kind: 'body', id: deps.entry.id });
  return result;
}
