export type HistorySetUpdates = Partial<{ weight_achieved: number; reps_achieved: number; rpe: number | null }>;
export type HistorySetIdentity = { id?: string; history_id: string; exercise_id: string; set_number: number };
export class HistorySetEditError extends Error {}
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** The history editor corrects numbers, not the identity or ownership of a series. */
export function validateHistorySetUpdates(updates: HistorySetUpdates): void {
  if (!updates || typeof updates !== 'object' || Object.keys(updates).some(key => !['weight_achieved', 'reps_achieved', 'rpe'].includes(key))) throw new HistorySetEditError('Alterações da série inválidas.');
  if ('weight_achieved' in updates && (!finite(updates.weight_achieved) || updates.weight_achieved < 0)) throw new HistorySetEditError('Informe uma carga válida, maior ou igual a zero.');
  if ('reps_achieved' in updates && (!finite(updates.reps_achieved) || !Number.isSafeInteger(updates.reps_achieved) || updates.reps_achieved <= 0)) throw new HistorySetEditError('Informe repetições inteiras, maiores que zero.');
  if ('rpe' in updates && updates.rpe !== null && (!finite(updates.rpe) || (updates.rpe !== 0 && (updates.rpe < 1 || updates.rpe > 10)))) throw new HistorySetEditError('Informe RPE de 1 a 10 ou deixe em branco.');
}
export function validateHistorySetIdentity(set: HistorySetIdentity): void {
  if (!set || typeof set.history_id !== 'string' || !set.history_id.trim() || typeof set.exercise_id !== 'string' || !set.exercise_id.trim() || !Number.isSafeInteger(set.set_number) || set.set_number <= 0 || ('id' in set && set.id !== undefined && (typeof set.id !== 'string' || !set.id.trim()))) throw new HistorySetEditError('Não foi possível identificar a série para editar.');
}

export type HistoryEditFields = { weight: string; reps: string; rpe: string };
const display = (value: unknown) => value == null ? '' : String(value);
export function historyEditFields(set: Record<string, any>): HistoryEditFields {
  return { weight: display(set.weight_achieved), reps: display(set.reps_achieved), rpe: Number(set.rpe) === 0 ? '' : display(set.rpe) };
}
export function changedHistorySetFields(set: Record<string, any>, fields: HistoryEditFields): HistorySetUpdates {
  const original = historyEditFields(set), updates: HistorySetUpdates = {};
  if (fields.weight !== original.weight) updates.weight_achieved = fields.weight.trim() === '' ? NaN : Number(fields.weight);
  if (fields.reps !== original.reps) updates.reps_achieved = fields.reps.trim() === '' ? NaN : Number(fields.reps);
  if (fields.rpe !== original.rpe) updates.rpe = fields.rpe.trim() === '' ? 0 : Number(fields.rpe);
  validateHistorySetUpdates(updates);
  return updates;
}
