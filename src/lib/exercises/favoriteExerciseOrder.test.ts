import { describe, expect, it } from 'vitest';
import {
  compareExerciseNames,
  sortExercisesByFavoriteThenName,
  toggleFavoriteMembership,
} from './favoriteExerciseOrder';

const catalog = [
  { id: 'supino', name: 'Supino reto' },
  { id: 'agachamento', name: 'Agachamento livre' },
  { id: 'rosca', name: 'Rosca direta' },
  { id: 'agua', name: 'Água no ombro' },
];

describe('ordem de exercícios favoritos', () => {
  it('coloca favoritos na frente, mesmo quando o nome viria depois no alfabeto', () => {
    const sorted = sortExercisesByFavoriteThenName(catalog, new Set(['supino', 'agua']));
    expect(sorted.map((exercise) => exercise.name)).toEqual([
      'Água no ombro',
      'Supino reto',
      'Agachamento livre',
      'Rosca direta',
    ]);
  });

  it('ordena pt-BR dentro dos favoritos e dentro dos demais, ignorando acento e maiúsculas', () => {
    expect(compareExerciseNames('águia', 'Águia')).toBe(0);
    expect(compareExerciseNames('maçã', 'mama')).toBeLessThan(0);
    expect(compareExerciseNames('Zebra', 'água')).toBeGreaterThan(0);

    const sorted = sortExercisesByFavoriteThenName([
      { id: '1', name: 'Zebra' },
      { id: '2', name: 'água' },
      { id: '3', name: 'Águia' },
      { id: '4', name: 'banana' },
    ], ['3', '1']);

    expect(sorted.map((exercise) => exercise.id)).toEqual(['3', '1', '2', '4']);
  });

  it('não altera a lista original', () => {
    const original = [...catalog];
    sortExercisesByFavoriteThenName(catalog, new Set(['rosca']));
    expect(catalog.map((exercise) => exercise.id)).toEqual(original.map((exercise) => exercise.id));
  });

  it('marca e desmarca um favorito sem duplicar o id', () => {
    const added = toggleFavoriteMembership(['supino'], 'agachamento', false);
    expect(added).toEqual(['supino', 'agachamento']);
    expect(toggleFavoriteMembership(added, 'agachamento', false)).toEqual(added);

    const removed = toggleFavoriteMembership(added, 'supino', true);
    expect(removed).toEqual(['agachamento']);
    expect(toggleFavoriteMembership(removed, 'supino', true)).toEqual(['agachamento']);
  });
});
