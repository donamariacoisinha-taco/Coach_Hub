
import { useState, useMemo } from 'react';
import { Exercise } from '../types';
import {
  buildExerciseFilterGroups,
  buildExerciseSearchText,
  exerciseMatchesMuscleFilter,
  normalizeExerciseFilterText,
} from '../lib/exercises/exerciseFilters';
import { sortExercisesByFavoriteThenName } from '../lib/exercises/favoriteExerciseOrder';

const EMPTY_FAVORITES: Set<string> = new Set();

export const useExerciseFilters = (
  availableExercises: Exercise[],
  currentExercise?: any,
  favoriteIds: Set<string> = EMPTY_FAVORITES,
) => {
  const [search, setSearch] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<string | null>(null);
  const [selectedCut, setSelectedCut] = useState<string | null>(null);

  const filterGroups = useMemo(() => buildExerciseFilterGroups(availableExercises), [availableExercises]);

  const filteredExercises = useMemo(() => {
    const queryTerms = normalizeExerciseFilterText(search).split(' ').filter(Boolean);
    
    const matched = availableExercises
      .filter(ex => {
        const searchText = buildExerciseSearchText(ex);
        const matchesSearch = queryTerms.every((term) => searchText.includes(term));
        
        const matchesMuscle = !selectedMuscle || exerciseMatchesMuscleFilter(ex, selectedMuscle);
        const matchesCut = !selectedCut || exerciseMatchesMuscleFilter(ex, selectedCut);
        return matchesSearch && matchesMuscle && matchesCut && (ex.is_active !== false);
      });
    // Favoritos primeiro; dentro de cada grupo, ordem alfabética pt-BR.
    return sortExercisesByFavoriteThenName(matched, favoriteIds);
  }, [availableExercises, search, selectedMuscle, selectedCut, favoriteIds]);

  const suggestions = useMemo(() => {
    if (!currentExercise) return [];
    const matched = availableExercises
      .filter(ex => 
        exerciseMatchesMuscleFilter(ex, currentExercise.muscle_group) &&
        ex.id !== currentExercise.exercise_id &&
        (ex.is_active !== false)
      );
    return sortExercisesByFavoriteThenName(matched, favoriteIds).slice(0, 6);
  }, [availableExercises, currentExercise, favoriteIds]);

  const handleMuscleSelect = (muscle: string) => {
    if (selectedMuscle === muscle) {
      setSelectedMuscle(null);
      setSelectedCut(null);
    } else {
      setSelectedMuscle(muscle);
      setSelectedCut(null);
    }
  };

  return {
    search,
    setSearch,
    selectedMuscle,
    handleMuscleSelect,
    selectedCut,
    setSelectedCut,
    filteredExercises,
    suggestions,
    availableMuscles: filterGroups.map((group) => group.name),
    availableCuts: selectedMuscle
      ? filterGroups.find((group) => group.name === selectedMuscle)?.subgroups.map((subgroup) => subgroup.name) || []
      : []
  };
}
