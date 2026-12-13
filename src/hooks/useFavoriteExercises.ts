import { useCallback, useEffect, useRef, useState } from 'react';
import { authApi } from '../lib/api/authApi';
import { exerciseApi } from '../lib/api/exerciseApi';
import { toggleFavoriteMembership } from '../lib/exercises/favoriteExerciseOrder';
import {
  favoriteExerciseRevision,
  publishFavoriteExerciseIds,
  readFavoriteExerciseIds,
  subscribeFavoriteExerciseIds,
} from '../lib/exercises/favoriteExerciseStore';

export type FavoriteToggleEvent = {
  preventDefault?: () => void;
  stopPropagation?: () => void;
};

/**
 * Favoritos do usuário atual, compartilhados entre todas as listas.
 * Autenticado: tabela `user_favorite_exercises`. Convidado: localStorage.
 */
export const useFavoriteExercises = () => {
  const [userId, setUserId] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [ready, setReady] = useState(false);
  const userIdRef = useRef<string | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const user = await authApi.getUser();
        if (cancelled) return;
        if (!user?.id) {
          setReady(true);
          readyRef.current = true;
          return;
        }
        userIdRef.current = user.id;
        setUserId(user.id);

        const revisionAtStart = favoriteExerciseRevision(user.id);
        const ids = await exerciseApi.getFavorites(user.id);
        if (cancelled) return;
        if (favoriteExerciseRevision(user.id) === revisionAtStart) {
          publishFavoriteExerciseIds(user.id, ids);
          setFavoriteIds(new Set(ids));
        } else {
          const latest = readFavoriteExerciseIds(user.id);
          if (latest) setFavoriteIds(new Set(latest));
        }
      } catch (error) {
        console.warn('[Favoritos] Não foi possível carregar os exercícios favoritos.', error);
      } finally {
        if (!cancelled) {
          readyRef.current = true;
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userId) return undefined;
    return subscribeFavoriteExerciseIds(userId, (ids) => {
      setFavoriteIds(new Set(ids));
    });
  }, [userId]);

  const toggleFavorite = useCallback(async (event: FavoriteToggleEvent | null, exerciseId: string) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    const id = userIdRef.current;
    if (!id || !readyRef.current || !exerciseId) return;

    const previous = readFavoriteExerciseIds(id) ?? [];
    const wasFavorite = previous.includes(exerciseId);
    const next = toggleFavoriteMembership(previous, exerciseId, wasFavorite);
    const revisionAtStart = favoriteExerciseRevision(id);
    publishFavoriteExerciseIds(id, next);

    try {
      await exerciseApi.toggleFavorite(id, exerciseId, wasFavorite);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(5);
      }
    } catch (error) {
      if (favoriteExerciseRevision(id) === revisionAtStart + 1) {
        publishFavoriteExerciseIds(id, previous);
      }
      console.error('[Favoritos] Não foi possível atualizar o favorito.', error);
    }
  }, []);

  return {
    userId,
    favoriteIds,
    ready,
    canToggle: ready && !!userId,
    toggleFavorite,
  };
};
