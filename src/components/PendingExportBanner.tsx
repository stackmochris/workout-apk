import { useEffect, useState } from 'react';
import { sheetErrorMessage } from '../engine/sheetExport';
import { useAuth } from '../lib/auth';
import { exportWorkoutSheet } from '../lib/exportWorkoutSheet';
import {
  clearPendingExport,
  pendingExportLabel,
  readPendingExport,
  type PendingExportItem,
} from '../lib/pendingExport';
import type { AppData } from '../lib/store';

/**
 * Recoverable export reminder. Shows when a workout or body check-in was
 * declined, failed, or saved without a cached Sheets token. Export now runs
 * the normal Settings export, which writes all sessions and body entries;
 * success clears the pending list and the banner.
 */
export default function PendingExportBanner({ data }: { data: AppData }) {
  const { user, ready } = useAuth();
  const [pending, setPending] = useState<PendingExportItem[]>(() => readPendingExport());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // Another screen may have added or cleared pending items while this one
  // was mounted; re-read when the data changes.
  useEffect(() => {
    setPending(readPendingExport());
  }, [data.sessions.length, data.body.length]);

  if (!pending.length && !msg) return null;

  const exportNow = async () => {
    setBusy(true);
    setMsg('');
    try {
      const result = await exportWorkoutSheet({ user, sessions: data.sessions, body: data.body });
      if (result.ok) {
        clearPendingExport();
        setPending([]);
      }
      setMsg(result.message);
    } catch (error) {
      setMsg(sheetErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="banner warn" role="status">
      <strong>{pending.length ? pendingExportLabel(pending) : 'Google Sheet export'}</strong>
      {msg && <span>{msg}</span>}
      {pending.length > 0 && (
        <button className="primary" type="button" disabled={busy || !ready} onClick={() => { void exportNow(); }}>
          {busy ? 'Exporting…' : 'Export now'}
        </button>
      )}
    </div>
  );
}
