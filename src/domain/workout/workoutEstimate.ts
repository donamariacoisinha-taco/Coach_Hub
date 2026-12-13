/** Mesma conta do editor: 3 minutos por série prescrita. Não é duração medida. */
export const MINUTES_PER_PRESCRIBED_SET = 3;

export function estimatedWorkoutMinutes(setCount: number): number | null {
  const sets = Math.trunc(Number(setCount));
  if (!Number.isFinite(sets) || sets <= 0) return null;
  return sets * MINUTES_PER_PRESCRIBED_SET;
}
