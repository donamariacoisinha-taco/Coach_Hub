import { Exercise } from '../../types';
import {
  buildExerciseSearchText,
  exerciseMatchesMuscleFilter,
  normalizeExerciseFilterText,
} from '../../lib/exercises/exerciseFilters';

type ExerciseCandidate = Record<string, any>;

export const buildExerciseSelectorSearchText = (exercise: ExerciseCandidate): string => (
  buildExerciseSearchText(exercise as unknown as Exercise)
);

const matchesSearch = (searchText: string, query: string): boolean => {
  const terms = normalizeExerciseFilterText(query).split(' ').filter(Boolean);
  return terms.length === 0 || terms.every(term => searchText.includes(term));
};

export const filterExerciseSelectorCandidates = <T extends ExerciseCandidate>(
  exercises: T[],
  searchQuery: string,
  selectedMuscleGroup: string,
): T[] => exercises.filter(exercise => {
  if (exercise.is_active === false) return false;
  const searchText = buildExerciseSelectorSearchText(exercise);
  return matchesSearch(searchText, searchQuery)
    && exerciseMatchesMuscleFilter(exercise as unknown as Exercise, selectedMuscleGroup);
});

const replacementCollator = new Intl.Collator('pt-BR', { sensitivity: 'base' });

export const sortReplacementCandidates = <T extends ExerciseCandidate>(
  exercises: T[],
  favoriteIds: readonly string[],
): T[] => {
  const favorites = new Set(favoriteIds);
  return [...exercises].sort((a, b) => (
    Number(favorites.has(b.id)) - Number(favorites.has(a.id))
    || replacementCollator.compare(a.name ?? '', b.name ?? '')
  ));
};

export type ReplaceOrSwapResult<T> = {
  exercises: T[];
  swappedWithIndex: number | null;
};

export const remapIndexedExerciseState = <T>(
  state: Record<number, T>,
  replaceIndex: number,
  swappedWithIndex: number | null,
): Record<number, T> => {
  const next = { ...state };
  if (swappedWithIndex === null) {
    delete next[replaceIndex];
    return next;
  }

  const hasReplaceState = Object.prototype.hasOwnProperty.call(state, replaceIndex);
  const hasSwapState = Object.prototype.hasOwnProperty.call(state, swappedWithIndex);
  if (hasSwapState) next[replaceIndex] = state[swappedWithIndex];
  else delete next[replaceIndex];
  if (hasReplaceState) next[swappedWithIndex] = state[replaceIndex];
  else delete next[swappedWithIndex];
  return next;
};

// These fields describe the catalogue movement, not its prescribed sets.
// A replacement must not retain media, equipment or teaching cues belonging to
// the previous exercise. Explicit undefined clears inherited optional fields.
const mediaValue = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

export const exercisePresentationSnapshot = (candidate: ExerciseCandidate) => ({
  metadata_exercise_id: candidate.id,
  exercise_name: candidate.name,
  exercise_name_snapshot: candidate.name,
  muscle_group: candidate.muscle_group || 'Outros',
  equipment: mediaValue(candidate.equipment),
  exercise_image: mediaValue(candidate.image_url) || mediaValue(candidate.static_frame_url) || mediaValue(candidate.thumbnail_url),
  image_url: mediaValue(candidate.image_url),
  thumbnail_url: mediaValue(candidate.thumbnail_url),
  static_frame_url: mediaValue(candidate.static_frame_url),
  video_url: mediaValue(candidate.video_url),
  exercise_video: undefined,
  exercise_thumbnail: undefined,
  guide_images: candidate.guide_images,
  biomechanics_images: candidate.biomechanics_images,
  media_assets: candidate.media_assets,
  instructions: candidate.instructions,
  description: candidate.description,
  technical_tips: candidate.technical_tips,
  technical_prompt: candidate.technical_prompt,
  muscle_group_id: candidate.muscle_group_id,
  secondary_muscles: candidate.secondary_muscles,
  subgroup: candidate.subgroup,
  anatomical_cut: candidate.anatomical_cut,
  movement_pattern: candidate.movement_pattern,
  training_goal: candidate.training_goal,
  plane: candidate.plane,
  type: candidate.type,
  difficulty_level: candidate.difficulty_level,
  commercial_alias: candidate.commercial_alias,
  alt_name: candidate.alt_name,
  tags: candidate.tags,
  // The optional joined catalogue object belongs to the old exercise.
  exercises: undefined,
});

export const resolveExercisePresentation = (
  row: ExerciseCandidate | null | undefined,
  catalogueMatch?: ExerciseCandidate,
): { image?: string; video?: string; equipment?: string } => {
  if (!row) return {};
  const matched = catalogueMatch?.id === row.exercise_id ? catalogueMatch : undefined;
  const joined = row.exercises?.id === row.exercise_id ? row.exercises : undefined;
  if (matched || joined) {
    const source = (matched || joined)!;
    const snapshot = exercisePresentationSnapshot(source);
    return { image: snapshot.exercise_image, video: snapshot.video_url, equipment: snapshot.equipment };
  }
  // A validated snapshot may be the only available source during offline
  // recovery. Never use one explicitly associated with a different ID.
  if (row.metadata_exercise_id && row.metadata_exercise_id !== row.exercise_id) return {};
  return {
    image: mediaValue(row.exercise_image) || mediaValue(row.image_url) || mediaValue(row.static_frame_url) || mediaValue(row.thumbnail_url),
    video: mediaValue(row.video_url),
    equipment: mediaValue(row.equipment),
  };
};

export const replaceOrSwapExercise = <T extends ExerciseCandidate>(
  exercises: T[],
  replaceIndex: number,
  candidate: ExerciseCandidate,
): ReplaceOrSwapResult<T> => {
  if (!exercises[replaceIndex]) return { exercises, swappedWithIndex: null };

  const existingIndex = exercises.findIndex((exercise, index) => (
    index !== replaceIndex && exercise.exercise_id === candidate.id
  ));

  if (existingIndex >= 0) {
    const swapped = [...exercises];
    [swapped[replaceIndex], swapped[existingIndex]] = [swapped[existingIndex], swapped[replaceIndex]];
    return {
      exercises: swapped.map((exercise, order) => ({ ...exercise, order })),
      swappedWithIndex: existingIndex,
    };
  }

  return {
    exercises: exercises.map((exercise, index) => index === replaceIndex ? {
      ...exercise,
      exercise_id: candidate.id,
      ...exercisePresentationSnapshot(candidate),
    } : exercise),
    swappedWithIndex: null,
  };
};
