export const EXERCISE_NAME_LOCALE = 'pt-BR';

export const compareExerciseNames = (left: string, right: string): number => (
  left.localeCompare(right, EXERCISE_NAME_LOCALE, { sensitivity: 'base' })
);

const exerciseIdentity = (exercise: { id?: string; name?: string | null; exercise_name?: string | null }): { id: string; name: string } => ({
  id: String(exercise.id || ''),
  name: exercise.name || exercise.exercise_name || '',
});

const asFavoriteSet = (favoriteIds: ReadonlySet<string> | readonly string[]): ReadonlySet<string> => (
  favoriteIds instanceof Set ? favoriteIds : new Set(favoriteIds)
);

/** 0 quando os dois estão no mesmo grupo; negativo quando só `a` é favorito. */
export const compareFavoriteBucket = (
  aId: string,
  bId: string,
  favoriteIds: ReadonlySet<string> | readonly string[],
): number => {
  const favorites = asFavoriteSet(favoriteIds);
  return (favorites.has(aId) ? 0 : 1) - (favorites.has(bId) ? 0 : 1);
};

export const compareExercisesByFavoriteThenName = <T>(
  a: T,
  b: T,
  isFavorite: (id: string) => boolean,
): number => {
  const left = exerciseIdentity(a as { id?: string; name?: string | null; exercise_name?: string | null });
  const right = exerciseIdentity(b as { id?: string; name?: string | null; exercise_name?: string | null });
  const favoriteDelta = (isFavorite(left.id) ? 0 : 1) - (isFavorite(right.id) ? 0 : 1);
  if (favoriteDelta !== 0) return favoriteDelta;
  const byName = compareExerciseNames(left.name, right.name);
  if (byName !== 0) return byName;
  return left.id.localeCompare(right.id);
};

/** Favoritos primeiro. Dentro de cada grupo, ordem alfabética pt-BR (sem diferenciar acento ou maiúsculas). */
export function sortExercisesByFavoriteThenName<T>(exercises: readonly T[], favoriteIds: ReadonlySet<string>): T[];
export function sortExercisesByFavoriteThenName<T>(exercises: readonly T[], favoriteIds: readonly string[]): T[];
export function sortExercisesByFavoriteThenName<T>(
  exercises: readonly T[],
  favoriteIds: ReadonlySet<string> | readonly string[],
): T[] {
  const favorites = asFavoriteSet(favoriteIds);
  return [...exercises].sort((a, b) => (
    compareExercisesByFavoriteThenName(a, b, (id) => favorites.has(id))
  ));
}

/**
 * `isFavorite` é o estado atual: true remove, false adiciona.
 * A mesma convenção de `exerciseApi.toggleFavorite`.
 */
export const toggleFavoriteMembership = (
  ids: readonly string[],
  exerciseId: string,
  isFavorite: boolean,
): string[] => {
  if (isFavorite) return ids.filter((id) => id !== exerciseId);
  return ids.includes(exerciseId) ? [...ids] : [...ids, exerciseId];
};
