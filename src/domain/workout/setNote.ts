export const REPEAT_UPCOMING_SERIES_KEY = 'kyron_repeat_upcoming_series';

export function normalizeSetNote(value: unknown): string {
  return String(value ?? '').trim();
}

export function setNoteStorageKey(historyId: string, exerciseId: string, setNumber: number): string {
  return `kyron_set_note:${historyId}:${exerciseId}:${setNumber}`;
}

export function hasSetNote(value: unknown): boolean {
  return normalizeSetNote(value).length > 0;
}

/** A saved choice wins. Absent or anything else stays off. */
export function rememberedRepeatUpcoming(stored: string | null | undefined): boolean {
  return stored === '1';
}

/** The open session wins over the remembered preference. */
export function repeatUpcomingForSession(
  sessionValue: unknown,
  remembered: boolean,
): boolean {
  return typeof sessionValue === 'boolean' ? sessionValue : remembered;
}

export function readStoredSetNote(
  storage: { getItem(key: string): string | null },
  historyId: string,
  exerciseId: string,
  setNumber: number,
): string {
  if (!historyId || !exerciseId || !(setNumber > 0)) return '';
  return normalizeSetNote(storage.getItem(setNoteStorageKey(historyId, exerciseId, setNumber)));
}

export function writeStoredSetNote(
  storage: { setItem(key: string, value: string): void; removeItem(key: string): void },
  historyId: string,
  exerciseId: string,
  setNumber: number,
  note: unknown,
): string {
  const text = normalizeSetNote(note);
  const key = setNoteStorageKey(historyId, exerciseId, setNumber);
  if (!text) storage.removeItem(key);
  else storage.setItem(key, text);
  return text;
}

/** Local text wins, then the saved log, then the device backup. */
export function resolveSetNote(localNote: unknown, remoteNote: unknown, storedNote: unknown): string {
  return normalizeSetNote(localNote) || normalizeSetNote(remoteNote) || normalizeSetNote(storedNote);
}
