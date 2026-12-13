// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useExerciseFilters } from './useExerciseFilters';

const exercises = [
  { id: 'supino', name: 'Supino reto', muscle_group: 'Peito', is_active: true },
  { id: 'agachamento', name: 'Agachamento livre', muscle_group: 'Pernas', is_active: true },
  { id: 'rosca', name: 'Rosca direta', muscle_group: 'Braços', is_active: true },
] as any[];

describe('useExerciseFilters: favoritos na substituição', () => {
  it('lista favoritos primeiro e o restante em ordem alfabética pt-BR', () => {
    const { result } = renderHook(() => useExerciseFilters(exercises, undefined, new Set(['supino'])));
    expect(result.current.filteredExercises.map((exercise) => exercise.name)).toEqual([
      'Supino reto',
      'Agachamento livre',
      'Rosca direta',
    ]);
  });

  it('também ordena as sugestões do mesmo grupo com favoritos na frente', () => {
    const { result } = renderHook(() => useExerciseFilters(
      [
        ...exercises,
        { id: 'crucifixo', name: 'Crucifixo', muscle_group: 'Peito', is_active: true },
        { id: 'voador', name: 'Voador', muscle_group: 'Peito', is_active: true },
      ] as any[],
      { exercise_id: 'supino', muscle_group: 'Peito' },
      new Set(['voador']),
    ));
    expect(result.current.suggestions.map((exercise) => exercise.name)).toEqual([
      'Voador',
      'Crucifixo',
    ]);
  });
});
