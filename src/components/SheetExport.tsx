import { useEffect, useState } from 'react';
import {
  DEFAULT_SPREADSHEET_ID,
  isGoogleAccount,
  parseSpreadsheetId,
  sheetErrorMessage,
  spreadsheetUrl,
} from '../engine/sheetExport';
import { useAuth } from '../lib/auth';
import { exportWorkoutSheet, sheetExportBlocked } from '../lib/exportWorkoutSheet';
import { deleteExportSheetId, readExportSheetId, writeExportSheetId } from '../lib/sheetCloud';
import { forgetLocalSheetId, readLocalSheetId, resolveSheetId, writeLocalSheetId } from '../lib/sheetId';
import { AppData } from '../lib/store';
import PendingExportBanner from './PendingExportBanner';

type Props = { data: AppData };

async function remember(uid: string, id: string) {
  writeLocalSheetId(uid, id);
  try {
    await writeExportSheetId(uid, id);
    return true;
  } catch {
    return false;
  }
}

export default function SheetExport({ data }: Props) {
  const { user, ready } = useAuth();
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) {
      setSpreadsheetId(DEFAULT_SPREADSHEET_ID);
      return;
    }
    let active = true;
    const local = readLocalSheetId(uid);
    setSpreadsheetId(local ?? DEFAULT_SPREADSHEET_ID);
    void resolveSheetId(uid, { readRemote: () => readExportSheetId(uid) })
      .then((id) => { if (active) setSpreadsheetId(id ?? DEFAULT_SPREADSHEET_ID); })
      .catch(() => {});
    return () => { active = false; };
  }, [uid]);

  const google = isGoogleAccount(user?.providerData.map((p) => p.providerId) ?? []);

  const savePasted = async () => {
    const id = parseSpreadsheetId(paste);
    if (!id) {
      setFailed(true);
      setMsg('Paste a Google Sheet link or the spreadsheet id.');
      return;
    }
    if (!uid) {
      setFailed(true);
      setMsg('Continue with Google first so this sheet is saved to your account.');
      return;
    }
    setSpreadsheetId(id);
    setPaste('');
    const synced = await remember(uid, id);
    setFailed(false);
    setMsg(synced
      ? 'Next export will update this sheet.'
      : 'Saved on this device. It will be saved to your account when you are next online. Next export will update this sheet.');
  };

  const forget = async () => {
    if (!uid) return;
    if (!confirm('Forget the saved Google Sheet on this device? The file stays in Drive. The next export uses your Workout Export sheet.')) return;
    forgetLocalSheetId(uid);
    setSpreadsheetId(DEFAULT_SPREADSHEET_ID);
    setFailed(false);
    setMsg('Saved sheet forgotten. The next export uses your Workout Export sheet.');
    try { await deleteExportSheetId(uid); } catch { /* the device copy is already gone */ }
  };

  const exportSheet = async () => {
    setMsg('');
    setFailed(false);
    const blocked = sheetExportBlocked(paste);
    if (blocked) {
      setFailed(true);
      setMsg(blocked);
      return;
    }
    setBusy(true);
    try {
      const result = await exportWorkoutSheet({
        user,
        sessions: data.sessions,
        body: data.body,
        pasted: paste,
        onSpreadsheetId: setSpreadsheetId,
      });
      if (result.ok) {
        setPaste('');
        setSpreadsheetId(result.spreadsheetId);
      }
      setFailed(!result.ok);
      setMsg(result.message);
    } catch (error) {
      setFailed(true);
      setMsg(sheetErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PendingExportBanner data={data} />
      <p className="muted small">
        Exports to your Workout Export sheet. Writes Sessions and Body into that Google Sheet, and later exports update the same file. Paste a different sheet below to use that one instead.
        {!google && ' If this sign-in is not Google, export asks you to continue with Google so the sheet is saved to your account. Logging workouts stays available either way.'}
      </p>
      {spreadsheetId && (
        <p><a className="sheet-link" href={spreadsheetUrl(spreadsheetId)} target="_blank" rel="noopener noreferrer">Open in Google Sheets</a></p>
      )}
      <button className="primary wide" type="button" disabled={busy || !ready} onClick={() => { void exportSheet(); }}>
        {busy ? 'Exporting…' : 'Export to Google Sheet'}
      </button>
      <label className="stack">Use an existing sheet (optional)
        <input
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder="Paste a Google Sheet link or id"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <button className="ghost wide" type="button" disabled={busy || !paste.trim()} onClick={() => { void savePasted(); }}>Use this sheet</button>
      {spreadsheetId && spreadsheetId !== DEFAULT_SPREADSHEET_ID && <button className="ghost wide" type="button" disabled={busy} onClick={() => { void forget(); }}>Forget saved sheet</button>}
      {msg && <p className={failed ? 'banner warn' : 'muted small'} role={failed ? 'alert' : 'status'}>{msg}</p>}
      {failed && <p className="muted small">Nothing was removed from the sheet. Use Export to Google Sheet to try again.</p>}
    </>
  );
}
