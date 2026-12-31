import type { Exercise, MuscleGroup } from '../../types';
import { cacheStore } from '../cache/cacheStore';

export type ExerciseLibraryData = {
  exercises: Exercise[];
  muscleGroups: MuscleGroup[];
  favorites: Set<string>;
  isAdmin: boolean;
};

export const exerciseLibraryCacheKey = (ownerId: string) => `exercise_library:${ownerId}`;

// A slow catalogue or favorite request must not overwrite a committed edit.
const revisions = new Map<string, number>();
export const favoriteRevision = (ownerId: string) => revisions.get(ownerId) || 0;

export function invalidateExerciseLibraryFavorites(ownerId: string) {
  revisions.set(ownerId, favoriteRevision(ownerId) + 1);
  cacheStore.clear(exerciseLibraryCacheKey(ownerId));
}
