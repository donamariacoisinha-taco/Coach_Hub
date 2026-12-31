/** Validates recorded values without interpreting absent/invalid data as zero. */
export function historyNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}
export function historyPositiveInteger(value: unknown): number | null {
  const number = historyNumber(value);
  return number !== null && number > 0 && Number.isSafeInteger(number) ? number : null;
}

export type HistoryLogIdentity = {
  id?: unknown; client_id?: unknown; history_id?: unknown; exercise_id?: unknown;
  set_number?: unknown; workout_exercise_id?: unknown; exercise_row_id?: unknown;
  set_type?: unknown; is_warmup?: unknown; weight_achieved?: unknown;
  reps_achieved?: unknown; rpe?: unknown;
};
const text = (value: unknown) => typeof value === 'string' && value.trim() ? value : null;

/** The product historically used both English and Portuguese set types. */
export function historySetKind(log: HistoryLogIdentity): 'warmup' | 'normal' | 'drop' | 'failure' | null {
  if (log.is_warmup === true) return 'warmup';
  const raw = text(log.set_type)?.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[ _-]+/g, ' ');
  if (raw === 'warmup' || raw === 'warm up' || raw === 'aquecimento') return 'warmup';
  if (raw === 'normal' || raw === 'trabalho' || raw === 'working') return 'normal';
  if (raw === 'drop' || raw === 'drop set' || raw === 'drop sets') return 'drop';
  if (raw === 'failure' || raw === 'ate a falha' || raw === 'to failure') return 'failure';
  // The explicit boolean alone identifies a work set, but absent metadata is legacy.
  return !raw && log.is_warmup === false ? 'normal' : null;
}

const historyId = (log: HistoryLogIdentity, fallback: string) => text(log.history_id) || fallback;
export function historyExerciseKey(log: HistoryLogIdentity, fallback = ''): string {
  return JSON.stringify([historyId(log, fallback), text(log.exercise_id)]);
}
const stableIdentity = (log: HistoryLogIdentity, fallback: string) => {
  const id = text(log.id) || text(log.client_id);
  return id ? JSON.stringify([historyId(log, fallback), id]) : null;
};
const occurrenceIdentity = (log: HistoryLogIdentity) => text(log.workout_exercise_id) || text(log.exercise_row_id);
export function historyLogicalIdentity(log: HistoryLogIdentity, fallback = ''): string | null {
  const exercise = text(log.exercise_id), set = historyPositiveInteger(log.set_number);
  return exercise && set !== null ? JSON.stringify([historyId(log, fallback), exercise, set, occurrenceIdentity(log)]) : null;
}
function sameData(a: HistoryLogIdentity, b: HistoryLogIdentity, fallback: string): boolean {
  return historyLogicalIdentity(a, fallback) === historyLogicalIdentity(b, fallback)
    && historyExerciseKey(a, fallback) === historyExerciseKey(b, fallback)
    && historyNumber(a.weight_achieved) === historyNumber(b.weight_achieved)
    && historyNumber(a.reps_achieved) === historyNumber(b.reps_achieved)
    && historyNumber(a.rpe) === historyNumber(b.rpe)
    && historySetKind(a) === historySetKind(b);
}

/** Preserve individual rows for inspection, never repair/delete the persisted history.
 * A repeated id with conflicting numbers or a repeated logical slot without a stable
 * occurrence id is ambiguous. Such rows cannot support metrics or record claims. */
export function classifyHistoryLogs<T extends HistoryLogIdentity>(raw: T[], fallback = '') {
  const display: T[] = [];
  const ambiguous = new Set<T>();
  const ambiguousExercises = new Set<string>();
  const stableRows = new Map<string, T>();
  const slots = new Map<string, T[]>();
  const mark = (log: T) => { ambiguous.add(log); ambiguousExercises.add(historyExerciseKey(log, fallback)); };
  for (const log of raw) {
    const stable = stableIdentity(log, fallback);
    if (stable && stableRows.has(stable)) {
      const first = stableRows.get(stable)!;
      if (!sameData(first, log, fallback)) { mark(first); mark(log); display.push(log); }
      continue;
    }
    if (stable) stableRows.set(stable, log);
    display.push(log);
    const slot = historyLogicalIdentity(log, fallback);
    if (slot) { const rows = slots.get(slot) || []; rows.push(log); slots.set(slot, rows); }
  }
  for (const rows of slots.values()) {
    if (rows.length > 1 && rows.some(log => !stableIdentity(log, fallback))) {
      for (const log of rows) if (!stableIdentity(log, fallback)) mark(log);
    }
  }
  return { display, ambiguous, ambiguousExercises, usable: display.filter(log => !ambiguous.has(log) && historyPositiveInteger(log.reps_achieved) !== null) };
}

/** Protocol signature aligns comparable occurrences; missing or unknown types
 * cannot be used to promise equivalent historical work. */
export function historyProtocolSignature(logs: HistoryLogIdentity[]): string | null {
  if (!logs.length) return null;
  const keys: string[] = [];
  for (const log of logs) {
    const exercise = text(log.exercise_id), set = historyPositiveInteger(log.set_number), type = historySetKind(log);
    const reps = historyPositiveInteger(log.reps_achieved), weight = historyNumber(log.weight_achieved);
    if (!exercise || set === null || type === null || reps === null || weight === null || !Number.isFinite(weight * reps)) return null;
    keys.push(JSON.stringify([exercise, set, occurrenceIdentity(log), type]));
  }
  return new Set(keys).size === keys.length ? JSON.stringify(keys.sort()) : null;
}
