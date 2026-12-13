import { readPlanSummary, type PlanColumnFallback, type PlanSet } from './planColumns';

export type PreparationLine = {
  sets: number;
  reps: string;
  weight: number;
};

/**
 * A linha da preparação é a ficha salva daquele exercício.
 * Última sessão, prescrição global e a carga do exercício vizinho não entram.
 */
export function preparationExerciseLine(
  exercise: PlanColumnFallback & { sets_json?: PlanSet[] | null },
): PreparationLine {
  const summary = readPlanSummary(exercise);
  return {
    sets: summary.sets,
    reps: summary.reps,
    weight: summary.weight,
  };
}
