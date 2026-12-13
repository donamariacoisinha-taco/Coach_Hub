import { describe, expect, it } from 'vitest';
import { toggleFavoriteMembership } from './favoriteExerciseOrder';
import {
  publishFavoriteExerciseIds,
  readFavoriteExerciseIds,
  subscribeFavoriteExerciseIds,
} from './favoriteExerciseStore';

describe('sincronização dos favoritos entre listas', () => {
  it('avisa todas as listas do mesmo usuário quando um favorito muda', () => {
    const userId = `user-${Math.random()}`;
    const seenA: string[][] = [];
    const seenB: string[][] = [];
    const stopA = subscribeFavoriteExerciseIds(userId, (ids) => seenA.push([...ids]));

    publishFavoriteExerciseIds(userId, ['supino']);
    const stopB = subscribeFavoriteExerciseIds(userId, (ids) => seenB.push([...ids]));
    const next = toggleFavoriteMembership(readFavoriteExerciseIds(userId) || [], 'agachamento', false);
    publishFavoriteExerciseIds(userId, next);

    expect(seenA.at(-1)).toEqual(['supino', 'agachamento']);
    expect(seenB[0]).toEqual(['supino']);
    expect(seenB.at(-1)).toEqual(['supino', 'agachamento']);

    const removed = toggleFavoriteMembership(readFavoriteExerciseIds(userId) || [], 'supino', true);
    publishFavoriteExerciseIds(userId, removed);
    expect(seenA.at(-1)).toEqual(['agachamento']);
    expect(seenB.at(-1)).toEqual(['agachamento']);

    stopA();
    stopB();
  });

  it('não mistura favoritos de usuários diferentes', () => {
    const first = `user-a-${Math.random()}`;
    const second = `user-b-${Math.random()}`;
    publishFavoriteExerciseIds(first, ['supino']);
    publishFavoriteExerciseIds(second, ['rosca']);
    expect(readFavoriteExerciseIds(first)).toEqual(['supino']);
    expect(readFavoriteExerciseIds(second)).toEqual(['rosca']);
  });
});
