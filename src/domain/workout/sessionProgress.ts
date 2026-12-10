import { completedExerciseSets, setVolume } from './exerciseComparison';

type PerformedSet = { weight: unknown; reps: unknown };
type SessionProgressInput = {
  exercises: readonly { exercise_name?: string | null }[];
  savedSets: Record<number, readonly PerformedSet[]>;
  savedCompleted: Record<number, ReadonlySet<number>>;
  active?: { index: number; sets: readonly PerformedSet[]; completed: ReadonlySet<number> };
};

export function sessionProgress({ exercises, savedSets, savedCompleted, active }: SessionProgressInput) {
  let volume = 0, series = 0, reps = 0;
  const points: number[] = [0];
  const groups = exercises.flatMap((exercise, index) => {
    const live = active?.index === index ? active : undefined;
    const completed = live?.completed ?? savedCompleted[index] ?? new Set<number>();
    const sets = completedExerciseSets(live?.sets ?? savedSets[index] ?? [], completed);
    if (!sets.length) return [];
    const groupVolume = sets.reduce((total, set) => {
      const amount = setVolume(set);
      volume += amount;
      reps += set.reps;
      series++;
      points.push(volume);
      return total + amount;
    }, 0);
    return [{ index, name: exercise.exercise_name || 'Exercício ' + (index + 1), sets, volume: groupVolume }];
  });
  return { volume, series, reps, groups, points };
}

export type SessionProgress = ReturnType<typeof sessionProgress>;
