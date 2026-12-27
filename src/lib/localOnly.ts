/** Device-only persistence. Cloud sync, sheet export, and leftover auth keys are ignored. */
export const DATA_KEY = 'workout-apk:v1';
export const PREFS_KEY = 'workout-apk:prefs';

const STALE_EXACT = [
  'workout-apk:sync-queue',
  'workout-apk:pending-sheet-export',
  'workout-apk:apps-script-export',
  'workout-apk:sheets-token',
  'finish-recovery',
];

const STALE_PREFIXES = [
  'workout-apk:sheet:',
  'firebase:',
  'firebaseLocalStorageDb',
];

function isStaleKey(key: string): boolean {
  if (STALE_EXACT.includes(key)) return true;
  return STALE_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/** Drop leftover sync/auth/export keys so a returning visitor still boots from local data. */
export function clearStaleCloudState(storage: Storage = localStorage) {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key) keys.push(key);
  }
  for (const key of keys) {
    if (isStaleKey(key)) storage.removeItem(key);
  }
}
