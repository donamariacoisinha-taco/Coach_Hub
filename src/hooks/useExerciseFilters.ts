import { useState, useMemo, useEffect } from 'react';
import { Exercise } from '../types';
import {
  buildExerciseFilterGroups,
  buildExerciseSearchText,
  exerciseMatchesMuscleFilter,
  normalizeExerciseFilterText,
} from '../lib/exercises/exerciseFilters';
import { filterReplacementCandidates } from '../lib/exercises/replacementFilters';
import { useReplacementFilters } from './useReplacementFilters';

export const useExerciseFilters = (
  availableExercises: Exercise[],
  currentExercise?: any,
  favoriteIds: Set<string> = new Set(),
  isOpen = true,
) => {
  const [search, setSearch] = useState('');
  const [addMuscle, setAddMuscle] = useState<string | null>(null);
  const [addCut, setAddCut] = useState<string | null>(null);
  const replacement = useReplacementFilters(currentExercise, availableExercises, isOpen && !!currentExercise);
  const filterGroups = useMemo(() => buildExerciseFilterGroups(availableExercises), [availableExercises]);

  const activeGroup = filterGroups.find((group) =>
    group.name === replacement.filters.muscle || group.subgroups.some((item) => item.name === replacement.filters.muscle)
  );
  const selectedMuscle = currentExercise ? (activeGroup?.name || replacement.filters.muscle || null) : addMuscle;
  const selectedCut = currentExercise
    ? (activeGroup && activeGroup.name !== replacement.filters.muscle ? replacement.filters.muscle : null)
    : addCut;

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setAddMuscle(null);
      setAddCut(null);
    }
  }, [isOpen, currentExercise?.exercise_id, currentExercise?.id, currentExercise?.exercise_name]);

  const filteredExercises = useMemo(() => {
    if (currentExercise) {
      return filterReplacementCandidates(availableExercises, currentExercise, search, replacement.filters, favoriteIds);
    }
    const queryTerms = normalizeExerciseFilterText(search).split(' ').filter(Boolean);
    return availableExercises.filter((ex) => {
      const searchText = buildExerciseSearchText(ex);
      return queryTerms.every((term) => searchText.includes(term))
        && (!addMuscle || exerciseMatchesMuscleFilter(ex, addMuscle))
        && (!addCut || exerciseMatchesMuscleFilter(ex, addCut))
        && ex.is_active !== false;
    }).sort((a, b) => {
      const favoriteMatch = Number(favoriteIds.has(b.id)) - Number(favoriteIds.has(a.id));
      if (favoriteMatch) return favoriteMatch;
      const aComp = a.type?.toLowerCase().includes('composto') ? 0 : 1;
      const bComp = b.type?.toLowerCase().includes('composto') ? 0 : 1;
      return aComp - bComp || a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [availableExercises, search, addMuscle, addCut, currentExercise, replacement.filters, favoriteIds]);

  const handleMuscleSelect = (muscle: string) => {
    if (currentExercise) {
      if (muscle === 'Tudo' || muscle === 'Todos') {
        replacement.resetFilters();
        setSearch('');
      } else {
        replacement.setFilters({ ...replacement.filters, muscle: selectedMuscle === muscle ? '' : muscle });
      }
    } else {
      setAddMuscle(muscle === 'Tudo' || muscle === 'Todos' || selectedMuscle === muscle ? null : muscle);
      setAddCut(null);
    }
  };
  const setSelectedCut = (cut: string | null) => {
    if (currentExercise) replacement.setFilters({ ...replacement.filters, muscle: cut || selectedMuscle || '' });
    else setAddCut(cut);
  };

  return {
    search,
    setSearch,
    selectedMuscle,
    handleMuscleSelect,
    selectedCut,
    setSelectedCut,
    filteredExercises,
    availableMuscles: ['Tudo', ...filterGroups.map((group) => group.name)],
    availableCuts: selectedMuscle
      ? filterGroups.find((group) => group.name === selectedMuscle)?.subgroups.map((subgroup) => subgroup.name) || []
      : [],
    replacement,
    resetAll: () => {
      replacement.resetFilters();
      setSearch('');
      setAddMuscle(null);
      setAddCut(null);
    },
  };
};
