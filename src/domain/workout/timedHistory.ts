/** Keep malformed local history recoverable without letting it crash rendering or upserts. */
export type HistoryRow = Record<string, unknown>;
type Reader = Pick<Storage, 'getItem'>;
type Writer = Pick<Storage, 'getItem' | 'setItem'>;
export const isHistoryRow = (value: unknown): value is HistoryRow =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export const isText = (v: unknown): v is string => typeof v === 'string';
export const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export const isDate = (v: unknown): boolean => isText(v) && Number.isFinite(Date.parse(v));
export const isStatus = (v: unknown): boolean => v === 'complete' || v === 'partial';
export const isTextList = (v: unknown): boolean => Array.isArray(v) && v.every(isText);
export const isMap = (v: unknown, check: (value: unknown) => boolean): boolean =>
  isHistoryRow(v) && Object.values(v).every(check);
export const hasIdentity = (v: unknown): v is HistoryRow => isHistoryRow(v) && isText(v.id) && !!v.id;
export function isStationHistory(v: unknown): boolean {
  return hasIdentity(v) && isDate(v.completedAt) && isText(v.level) && ['moderate', 'high', 'veryHigh'].includes(v.level)
    && isTextList(v.names) && isCount(v.completedStations) && isStatus(v.status) && isCount(v.effort);
}
export function isCalories(v: unknown): v is [number, number] {
  return Array.isArray(v) && v.length === 2 && isCount(v[0]) && isCount(v[1]) && v[0] <= v[1];
}
function decode(raw: string | null): unknown[] | undefined {
  if (raw === null) return [];
  try { const rows: unknown = JSON.parse(raw); return Array.isArray(rows) ? rows : undefined; }
  catch { return undefined; }
}
export function readTimedHistory<T>(storage: Reader, key: string, guard: (value: unknown) => value is T): T[] {
  const rows = decode(storage.getItem(key)) || [];
  return rows.filter(guard);
}
export function saveTimedHistory<T extends { id: string }>(storage: Writer, key: string, session: T, guard: (value: unknown) => value is T): T[] {
  const raw = storage.getItem(key);
  const rows = decode(raw);
  // A malformed array is kept inline verbatim at the record level. Non-array / malformed JSON
  // is archived before overwriting, and a failed backup deliberately aborts the save.
  if (!rows && raw !== null) {
    const prefix = key + ':quarantine:';
    let i = 0;
    while (storage.getItem(prefix + i) !== null && storage.getItem(prefix + i) !== raw) i++;
    if (storage.getItem(prefix + i) !== raw) storage.setItem(prefix + i, raw);
  }
  const next = [session, ...(rows || []).filter(row => !guard(row) || row.id !== session.id)];
  storage.setItem(key, JSON.stringify(next));
  return next.filter(guard);
}
