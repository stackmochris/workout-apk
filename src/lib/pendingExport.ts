/**
 * Workouts and body check-ins that have not reached the Google Sheet yet.
 * A declined or failed export used to be unrecoverable: the prompt never
 * asked again for that session. Now the item is recorded here and a banner
 * on Today and in Settings offers Export now until an export succeeds.
 * Any successful export writes all sessions and body entries, so success
 * clears the whole list.
 */
export const PENDING_EXPORT_KEY = 'workout-apk:pending-sheet-export';

export type PendingExportItem = { kind: 'session' | 'body'; id: string };

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function readPendingExport(storage: Storage | null = defaultStorage()): PendingExportItem[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(PENDING_EXPORT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const items: PendingExportItem[] = [];
    for (const entry of parsed) {
      if (typeof entry === 'string' && entry) {
        items.push({ kind: 'session', id: entry });
      } else if (
        entry && typeof entry === 'object'
        && ((entry as PendingExportItem).kind === 'session' || (entry as PendingExportItem).kind === 'body')
        && typeof (entry as PendingExportItem).id === 'string'
        && (entry as PendingExportItem).id
      ) {
        items.push({ kind: (entry as PendingExportItem).kind, id: (entry as PendingExportItem).id });
      }
    }
    return items;
  } catch {
    return [];
  }
}

function writePendingExport(items: PendingExportItem[], storage: Storage | null) {
  if (!storage) return;
  try {
    if (items.length) storage.setItem(PENDING_EXPORT_KEY, JSON.stringify(items));
    else storage.removeItem(PENDING_EXPORT_KEY);
  } catch { /* the banner simply will not show on this device */ }
}

export function addPendingExport(item: PendingExportItem, storage: Storage | null = defaultStorage()): PendingExportItem[] {
  const items = readPendingExport(storage);
  if (!items.some((entry) => entry.kind === item.kind && entry.id === item.id)) items.push(item);
  writePendingExport(items, storage);
  return items;
}

export function clearPendingExport(storage: Storage | null = defaultStorage()) {
  writePendingExport([], storage);
}

/** "1 workout not yet exported", "2 workouts and 1 body check-in not yet exported". */
export function pendingExportLabel(items: PendingExportItem[]): string {
  const workouts = items.filter((item) => item.kind === 'session').length;
  const body = items.filter((item) => item.kind === 'body').length;
  const parts: string[] = [];
  if (workouts) parts.push(`${workouts} workout${workouts === 1 ? '' : 's'}`);
  if (body) parts.push(`${body} body check-in${body === 1 ? '' : 's'}`);
  return `${parts.join(' and ')} not yet exported`;
}
