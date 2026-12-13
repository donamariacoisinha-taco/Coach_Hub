import { describe, expect, it } from 'vitest';
import { preparationExerciseLine } from './preparationLine';

describe('linha da preparação', () => {
  it('mostra séries, reps e carga salvas de cada exercício, sem herdar o anterior', () => {
    const agachamento = {
      exercise_id: 'agachamento',
      reps: '12',
      weight: 0,
      sets_json: [{ reps: '8', weight: 80, rest_time: 90 }],
    };
    const legPress = {
      exercise_id: 'leg-press',
      reps: '12',
      weight: 80,
      sets_json: [{ reps: '1', weight: 0, rest_time: 60 }],
    };

    expect(preparationExerciseLine(agachamento)).toEqual({ sets: 1, reps: '8', weight: 80 });
    expect(preparationExerciseLine(legPress)).toEqual({ sets: 1, reps: '1', weight: 0 });
    expect(preparationExerciseLine(legPress)).not.toMatchObject({ reps: '12', weight: 80 });
  });

  it('não usa a prescrição de outro exercício quando a série salva está vazia de carga', () => {
    const legPress = {
      exercise_id: 'leg-press',
      sets: 3,
      reps: '1',
      weight: 0,
      sets_json: [
        { reps: '1', weight: 0 },
        { reps: '1', weight: 0 },
        { reps: '1', weight: 0 },
      ],
    };
    expect(preparationExerciseLine(legPress)).toEqual({ sets: 3, reps: '1', weight: 0 });
  });
});
