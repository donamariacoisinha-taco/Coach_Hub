type FavoriteListener = (ids: readonly string[]) => void;

const snapshots = new Map<string, string[]>();
const revisions = new Map<string, number>();
const listeners = new Map<string, Set<FavoriteListener>>();

export const favoriteExerciseRevision = (userId: string): number => revisions.get(userId) ?? 0;

export const readFavoriteExerciseIds = (userId: string): string[] | null => {
  const ids = snapshots.get(userId);
  return ids ? [...ids] : null;
};

/** Publica a lista atual e avisa todas as telas inscritas naquele usuário. */
export const publishFavoriteExerciseIds = (userId: string, ids: readonly string[]): string[] => {
  const next = [...ids];
  revisions.set(userId, favoriteExerciseRevision(userId) + 1);
  snapshots.set(userId, next);
  listeners.get(userId)?.forEach((listener) => listener([...next]));
  return next;
};

export const subscribeFavoriteExerciseIds = (
  userId: string,
  listener: FavoriteListener,
): (() => void) => {
  let bucket = listeners.get(userId);
  if (!bucket) {
    bucket = new Set();
    listeners.set(userId, bucket);
  }
  bucket.add(listener);
  const current = snapshots.get(userId);
  if (current) listener([...current]);
  return () => {
    bucket?.delete(listener);
  };
};
