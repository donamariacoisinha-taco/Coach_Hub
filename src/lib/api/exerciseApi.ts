
import { supabase } from './supabase';
import { Exercise, MuscleGroup, normalizeMuscleGroup, getVirtualAnatomicalCut } from '../../types';
import { fetchWithRetry } from '../utils';
import { fallbackExercises } from './fallbackExercises';
import { authApi, GUEST_USER_ID } from './authApi';
import { buildEvolution } from '../../domain/progression/evolutionMetrics';
import { getGuestFavoriteExerciseIds, toggleGuestFavoriteExercise } from '../guest/guestPersistence';
import {
  buildExerciseFilterGroups,
  exerciseMatchesMuscleFilter,
  getExerciseFilterSide,
  normalizeExerciseFilterText,
} from '../exercises/exerciseFilters';
import { isMissingRelationError, isRelationMissing, markRelationMissing, shareInflight } from './missingRelation';
import { fetchExerciseCatalogPages } from './exerciseCatalogPagination';
import { favoriteRevision, invalidateExerciseLibraryFavorites } from '../exercises/libraryCache';

const CACHE_KEY = 'rubi_exercises_offline_cache';

function getLocalCache(): Exercise[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (import.meta.env.DEV) {
          console.log(`[ExerciseApi] Recuperado cache persistente com ${parsed.length} exercícios.`);
        }
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[ExerciseApi] Erro ao ler cache persistente do localStorage:', err);
  }
  return [];
}

function setLocalCache(exercises: Exercise[]): void {
  try {
    if (Array.isArray(exercises) && exercises.length > 0) {
      localStorage.setItem(CACHE_KEY, JSON.stringify(exercises));
      if (import.meta.env.DEV) {
        console.log(`[ExerciseApi] Salvo cache com de ${exercises.length} exercícios.`);
      }
    }
  } catch (err) {
    console.error('[ExerciseApi] Falha ao escrever cache no localStorage:', err);
  }
}

function getFallbackMuscleGroups(): MuscleGroup[] {
  return buildExerciseFilterGroups(fallbackExercises).flatMap((group, groupIndex) => {
    const parentId = normalizeExerciseFilterText(group.name).replace(/\s+/g, '-');
    const groupExercises = fallbackExercises.filter((exercise) => (
      normalizeMuscleGroup(exercise.muscle_group || '') === group.name
    ));
    const rootSide = groupExercises.some((exercise) => getExerciseFilterSide(exercise) === 'back')
      && !groupExercises.some((exercise) => getExerciseFilterSide(exercise) === 'front')
      ? 'back'
      : 'front';

    return [
      {
        id: parentId,
        name: group.name,
        body_side: rootSide,
        parent_id: null,
        sort_order: groupIndex + 1,
      },
      ...group.subgroups.map((subgroup, subgroupIndex) => {
        const representative = groupExercises.find((exercise) => (
          exerciseMatchesMuscleFilter(exercise, subgroup.name)
        ));
        return {
          id: `${parentId}-${normalizeExerciseFilterText(subgroup.name).replace(/\s+/g, '-')}`,
          name: subgroup.name,
          body_side: representative ? getExerciseFilterSide(representative) : rootSide,
          parent_id: parentId,
          sort_order: subgroupIndex + 1,
        } satisfies MuscleGroup;
      }),
    ];
  });
}

let qualityMapCache: Map<string, { score: number; status: string }> | null = null;

async function getTechnicalQualityMap(): Promise<Map<string, { score: number; status: string }>> {
  if (isRelationMissing('exercise_quality_assessments')) return new Map();
  if (qualityMapCache) return qualityMapCache;
  return shareInflight('exercise-quality', async () => {
    if (qualityMapCache) return qualityMapCache;
    try {
      const { data, error } = await supabase
        .from('exercise_quality_assessments')
        .select('exercise_id,total_score,status');
      if (error) {
        if (isMissingRelationError(error)) markRelationMissing('exercise_quality_assessments');
        return new Map();
      }
      qualityMapCache = new Map(
        (data || []).map((row: any) => [
          row.exercise_id,
          { score: Number(row.total_score) || 0, status: String(row.status || '') },
        ]),
      );
      return qualityMapCache;
    } catch (error) {
      if (isMissingRelationError(error)) markRelationMissing('exercise_quality_assessments');
      return new Map();
    }
  });
}

function enrichAndRankExercises(data: any[], qualityMap: Map<string, { score: number; status: string }>): Exercise[] {
  const normalizedExercises = data.map((ex) => {
    const quality = qualityMap.get(ex.id);
    return {
      ...ex,
      muscle_group: normalizeMuscleGroup(ex.muscle_group || 'Outros'),
      anatomical_cut: ex.anatomical_cut || getVirtualAnatomicalCut(ex.muscle_group || '', ex.name),
      technical_quality_score: quality?.score,
      technical_quality_status: quality?.status,
    } as Exercise & { technical_quality_score?: number; technical_quality_status?: string };
  });

  if (qualityMap.size > 0) {
    normalizedExercises.sort((a: any, b: any) => {
      const scoreDifference = Number(b.technical_quality_score || 0) - Number(a.technical_quality_score || 0);
      if (scoreDifference !== 0) return scoreDifference;
      return String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR');
    });
  }

  return normalizedExercises as Exercise[];
}

// Fetch every page in stable order; Supabase/PostgREST commonly limits a single response to 1000 rows.
const LEGACY_EXERCISE_COLUMNS = 'id, name, muscle_group, image_url, is_active, description, instructions, equipment, performance_score, quality_status';
async function fetchExerciseCatalogRows() {
  const all = async (columns: string) => fetchExerciseCatalogPages<any>(async (from, to) => (
    await supabase.from('exercises').select(columns).order('name').order('id').range(from, to)
  ));
  try {
    return await all('*');
  } catch (error) {
    const message = (error as { message?: string } | null)?.message || '';
    if (!message.includes('column') || !message.includes('schema cache')) throw error;
    // Restart pagination from zero with the existing schema fallback, never mix partial pages.
    return all(LEGACY_EXERCISE_COLUMNS);
  }
}

let exerciseCatalogInflight: Promise<Exercise[]> | null = null;
let exerciseCatalogCached: { at: number; data: Exercise[] } | null = null;
let muscleGroupInflight: Promise<MuscleGroup[]> | null = null;
let muscleGroupCache: { at: number; data: MuscleGroup[] } | null = null;
const favoriteInflight = new Map<string, { revision: number; request: Promise<string[]> }>();
const favoriteCache = new Map<string, { at: number; data: string[] }>();

export const exerciseApi = {
  async getExercises() {
    if (exerciseCatalogCached && Date.now() - exerciseCatalogCached.at < 30000) return exerciseCatalogCached.data;
    if (exerciseCatalogInflight) return exerciseCatalogInflight;
    exerciseCatalogInflight = this.loadExercises().finally(() => {
      exerciseCatalogInflight = null;
    });
    return exerciseCatalogInflight;
  },

  async loadExercises() {
    try {
      return await fetchWithRetry(async () => {
        const data = await fetchExerciseCatalogRows();
        if (!data || data.length === 0) {
          throw new Error('Consulta de exercicios vazia no banco');
        }

        const qualityMap = await getTechnicalQualityMap();
        const normalizedExercises = enrichAndRankExercises(data, qualityMap);

        setLocalCache(normalizedExercises);
        exerciseCatalogCached = { at: Date.now(), data: normalizedExercises };

        if (import.meta.env.DEV) {
          console.log(`[ExerciseApi] Exercícios carregados com sucesso online: ${normalizedExercises.length} registros.`);
        }

        return normalizedExercises;
      });
    } catch (err: any) {
      console.warn('[ExerciseApi] Erro ao carregar exercícios após retentativas. Usando caches e backups offline:', err?.message || err);
      const cached = getLocalCache();
      if (cached.length > 0) {
        if (import.meta.env.DEV) {
          console.log(`[ExerciseApi] Carregado cache persistente local de ${cached.length} exercícios.`);
        }
        return cached;
      }
      console.warn('[ExerciseApi] Sem cache local, retornando banco estático de backup devido a falha geral.');
      return fallbackExercises;
    }
  },

  async getPublicExercises() {
    try {
      return await fetchWithRetry(async () => {
        const data = await fetchExerciseCatalogRows();
        // Filter in JS to accept is_active = true or is_active = null/undefined (not false)
        const activeData = data.filter((ex: any) => ex.is_active !== false);

        if (activeData.length === 0) {
          throw new Error('Consulta de public_exercises vazia no banco');
        }

        const qualityMap = await getTechnicalQualityMap();
        return enrichAndRankExercises(activeData, qualityMap);
      });
    } catch (err: any) {
      console.warn('[ExerciseApi] Erro ao carregar exercícios públicos após retentativas. Usando caches offline:', err?.message || err);
      const cached = getLocalCache().filter(e => e.is_active !== false);
      if (cached.length > 0) {
        return cached;
      }
      return fallbackExercises.filter(e => e.is_active !== false);
    }
  },

  async getMuscleGroups() {
    if (muscleGroupCache && Date.now() - muscleGroupCache.at < 15000) return muscleGroupCache.data;
    if (muscleGroupInflight) return muscleGroupInflight;
    muscleGroupInflight = this.loadMuscleGroups().finally(() => { muscleGroupInflight = null; });
    return muscleGroupInflight;
  },

  async loadMuscleGroups() {
    try {
      return await fetchWithRetry(async () => {
        const { data, error } = await supabase.from('muscle_groups').select('*').order('sort_order', { ascending: true });
        if (error) throw error;
        const groups = (data || []) as MuscleGroup[];
        muscleGroupCache = { at: Date.now(), data: groups };
        return groups;
      });
    } catch (err) {
      console.warn('[ExerciseApi] Erro ao buscar grupos musculares do Supabase, utilizando fallback estático local.', err);
      return getFallbackMuscleGroups();
    }
  },

  async getFavorites(userId: string) {
    if (userId === GUEST_USER_ID) return getGuestFavoriteExerciseIds();
    const hit = favoriteCache.get(userId);
    if (hit && Date.now() - hit.at < 15000) return hit.data;
    const revision = favoriteRevision(userId);
    const pending = favoriteInflight.get(userId);
    if (pending?.revision === revision) return pending.request;
    const request = this.loadFavorites(userId, revision).then((favorites) => {
      // Ignore results of a read that began before a saved favorite edit.
      return revision === favoriteRevision(userId) ? favorites : this.getFavorites(userId);
    }).finally(() => {
      if (favoriteInflight.get(userId)?.request === request) favoriteInflight.delete(userId);
    });
    favoriteInflight.set(userId, { revision, request });
    return request;
  },

  async loadFavorites(userId: string, revision = favoriteRevision(userId)) {
    try {
      const { data, error } = await supabase.from('user_favorite_exercises').select('exercise_id').eq('user_id', userId);
      if (error) throw error;
      const favList = (data || []).map(f => f.exercise_id);
      if (revision === favoriteRevision(userId)) {
        try { localStorage.setItem(`rubi_favorites_cache_${userId}`, JSON.stringify(favList)); } catch { /* offline cache optional */ }
        favoriteCache.set(userId, { at: Date.now(), data: favList });
      }
      return favList;
    } catch (err) {
      console.warn('[ExerciseApi] Failed to fetch favorites from Supabase, returning cache or empty list.', err);
      try {
        const cached = localStorage.getItem(`rubi_favorites_cache_${userId}`);
        if (cached) return JSON.parse(cached);
      } catch (e) {
        // ignore
      }
      return [];
    }
  },

  async toggleFavorite(userId: string, exerciseId: string, isFavorite: boolean) {
    if (userId === GUEST_USER_ID) {
      toggleGuestFavoriteExercise(exerciseId, isFavorite);
    } else {
      if (isFavorite) {
        const { error } = await supabase.from('user_favorite_exercises').delete().eq('user_id', userId).eq('exercise_id', exerciseId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('user_favorite_exercises').insert([{ user_id: userId, exercise_id: exerciseId }]);
        if (error) throw error;
      }
      // Preserve a known offline favorite snapshot after the committed change.
      try {
        const key = `rubi_favorites_cache_${userId}`;
        const snapshot = JSON.parse(localStorage.getItem(key) || 'null');
        if (Array.isArray(snapshot)) {
          const favorites = new Set<string>(snapshot);
          if (isFavorite) favorites.delete(exerciseId); else favorites.add(exerciseId);
          localStorage.setItem(key, JSON.stringify([...favorites]));
        }
      } catch { /* cache is optional */ }
    }
    favoriteCache.delete(userId);
    invalidateExerciseLibraryFavorites(userId);
  },

  async isAdmin(userId: string) {
    if (!userId || userId === 'guest-user-id') return false;
    const { data: authData } = await supabase.auth.getUser();
    if (authData.user?.id !== userId) return false;
    const { data, error } = await supabase.from('user_access').select('role').eq('user_id', userId).maybeSingle();
    if (error) return false;
    return data?.role === 'admin';
  },

  async getExerciseProgress(exerciseId: string) {
    // Use the same user-scoped session data as Evolution, including guest records.
    // The legacy aggregate view has no user_id column and cannot be scoped here.
    const user = await authApi.getUser();
    if (!user) throw new Error('Sessão indisponível. Entre novamente.');
    const { workoutApi } = await import('./workoutApi');
    const history = await workoutApi.getWorkoutHistory(user.id);
    const logs = await workoutApi.getEvolutionLogs(history);
    const exercise = buildEvolution(history, logs).find(ex => ex.id === exerciseId);
    return (exercise?.points || []).map(point => ({
      date: point.date, max_weight: point.load ?? 0, max_reps: point.reps ?? 0,
      volume: point.volume, history_id: point.historyId,
    }));
  }
};
