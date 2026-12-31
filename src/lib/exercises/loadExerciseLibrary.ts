import { authApi } from '../api/authApi';
import { exerciseApi } from '../api/exerciseApi';
import { favoriteRevision, type ExerciseLibraryData } from './libraryCache';

export async function requireExerciseLibraryOwner(ownerId: string) {
  const user = await authApi.getUser();
  if (!ownerId || user?.id !== ownerId) throw new Error('A sessão mudou. Abra a biblioteca novamente.');
}

// All personalized data and the admin flag belong to this owner only. Check
// again after awaiting network calls, including prefetch from navigation.
export async function loadExerciseLibrary(ownerId: string): Promise<ExerciseLibraryData> {
  await requireExerciseLibraryOwner(ownerId);
  const [exercises, muscleGroups, isAdmin] = await Promise.all([
    exerciseApi.getExercises(), exerciseApi.getMuscleGroups(), exerciseApi.isAdmin(ownerId),
  ]);
  for (;;) {
    const revision = favoriteRevision(ownerId);
    const favorites = await exerciseApi.getFavorites(ownerId);
    await requireExerciseLibraryOwner(ownerId);
    if (revision === favoriteRevision(ownerId)) return { exercises, muscleGroups, favorites: new Set(favorites), isAdmin };
  }
}
