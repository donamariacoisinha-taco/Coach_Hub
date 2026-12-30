import type { WorkoutExercise } from '../../types';

export type RecoveryIdentity = { workoutId: string; historyId: string; ownerId: string };
export type RecoveryPosition = { currentIndex: number; currentSet: number };
export function validRecoveryRows(rows: unknown, workoutId: string): rows is WorkoutExercise[] {
  return Array.isArray(rows) && rows.length > 0 && rows.every(row => row &&
    typeof row.exercise_id === 'string' && row.exercise_id.length > 0 &&
    (!row.category_id || row.category_id === workoutId));
}
export function matchesRecoveryIdentity(record: any, id: RecoveryIdentity) {
  return record?.recoverySchema === 1 && record.workoutId === id.workoutId
    && record.historyId === id.historyId && record.ownerId === id.ownerId;
}
export function readRecoveryRecord(storage: Pick<Storage, 'getItem'>, id: RecoveryIdentity) {
  try {
    const value = JSON.parse(storage.getItem('workout_continuity_state_' + id.historyId) || 'null');
    if (!value || value.workoutId !== id.workoutId) return null;
    // Historical snapshots are keyed by a server-issued history id; a new
    // schema must additionally match account, history and workout exactly.
    if (value.recoverySchema != null && !matchesRecoveryIdentity(value, id)) return null;
    return value;
  } catch { return null; }
}
export function verifiedRecoverySnapshot(record: any, id: RecoveryIdentity) {
  return matchesRecoveryIdentity(record, id) && validRecoveryRows(record.exerciseSnapshot, id.workoutId)
    && Array.isArray(record.exerciseIds) && record.exerciseIds.length === record.exerciseSnapshot.length
    && record.exerciseSnapshot.every((row: WorkoutExercise, index: number) => row.exercise_id === record.exerciseIds[index])
    && Number.isInteger(record.currentIndex)&&record.currentIndex>=0&&record.currentIndex<record.exerciseSnapshot.length;
}
export function sameRecoveryRows(ids: unknown, rows: WorkoutExercise[]) {
  return Array.isArray(ids) && ids.length === rows.length && rows.every((r, i) => r.exercise_id === ids[i]);
}
export function remapRecoveryRecord(record: any, rows: WorkoutExercise[], fallback: RecoveryPosition) {
  if (!record) return null;
  if (sameRecoveryRows(record.exerciseIds, rows)) return record;
  // An interruption can happen after Zustand persisted a mutated plan but
  // before React wrote the indexed progress. Only carry unambiguous ids.
  const old = record.exerciseIds;
  if (!Array.isArray(old)) return null;
  const ids = rows.map(r => r.exercise_id);
  const uniqueIndex = (i: number) => old.filter(x => x === old[i]).length === 1
    && ids.filter(x => x === old[i]).length === 1 ? ids.indexOf(old[i]) : -1;
  const remap = (input: any) => Object.fromEntries(Object.entries(input || {}).flatMap(([key, value]) => {
    const index = uniqueIndex(Number(key));
    return index >= 0 ? [[index, value]] : [];
  }));
  const mappedCurrent = uniqueIndex(Number(record.currentIndex));
  const sameActive = mappedCurrent >= 0 && mappedCurrent === fallback.currentIndex;
  return {
    ...record, exerciseIds: ids, exerciseSnapshot: rows,
    workoutPerformance: remap(record.workoutPerformance), completedSetsByExercise: remap(record.completedSetsByExercise),
    confirmedSets: remap(record.confirmedSets),
    currentIndex: fallback.currentIndex, currentSet: fallback.currentSet,
    activeSetsData: sameActive ? record.activeSetsData : undefined,
    previousSet: sameActive ? record.previousSet : null,
    isResting: sameActive && record.isResting, pendingSetToComplete: sameActive ? record.pendingSetToComplete : null,
    restStartAt: sameActive ? record.restStartAt : null, restEndAt: sameActive ? record.restEndAt : null,
    // Actual rest duration is indexed by the original exercise position.
    restActualBySet: Object.fromEntries(Object.entries(record.restActualBySet || {}).flatMap(([key, value]) => {
      const [oldIndex, set] = key.split(':'); const index = uniqueIndex(Number(oldIndex));
      return index >= 0 ? [[index + ':' + set, value]] : [];
    })),
  };
}
