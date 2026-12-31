import { GUEST_USER_ID } from '../api/authApi';
import { UserProfile } from '../../types';
import {verifiedRecoverySnapshot} from '../../domain/workout/sessionRecovery';
import { countFinishedWorkouts, isFinishedWorkout } from '../../domain/workout/finishedWorkouts';
import { validateHistorySetIdentity, validateHistorySetUpdates, HistorySetEditError, type HistorySetUpdates } from '../../domain/workout/historySetEdit';
import { classifyHistoryLogs, historyNumber, historyPositiveInteger } from '../../domain/workout/historyLogQuality';

export const GUEST_PROFILE_KEY = 'kyron_guest_profile_v1';
export const GUEST_DASHBOARD_KEY = 'kyron_guest_dashboard_v1';
export const GUEST_STORAGE_SCHEMA_VERSION = 5;
export const GUEST_STORAGE_VERSION_KEY = 'kyron_guest_storage_schema_version';
const GUEST_STORAGE_MIGRATION_NOTICE_KEY = 'kyron_guest_storage_migration_notice_v2';
const GUEST_STORAGE_MIGRATION_DISPLAY_PREFIX = 'kyron_guest_storage_migration_displayed_';
const GUEST_FAVORITE_EXERCISES_KEY = 'kyron_guest_favorite_exercises_v1';

export type GuestDashboard = {
  profile: UserProfile & Record<string, any>;
  folders: any[];
  workouts: any[];
  history: any[];
  stats: { sessions: number };
};

/**
 * Quantidade de séries efetivamente prescrita para um exercício.
 * O campo `sets` (ou seus sinônimos) é a fonte da verdade; `sets_json` só é
 * consultado quando nenhuma contagem explícita foi gravada.
 */
export const resolvePrescribedSetCount = (exercise: any): number => {
  for (const candidate of [exercise?.sets, exercise?.set_count, exercise?.series]) {
    const value = Number(candidate);
    if (Number.isFinite(value) && value > 0) return Math.max(1, Math.trunc(value));
  }
  const fromJson = Number(exercise?.sets_json?.length);
  if (Number.isFinite(fromJson) && fromJson > 0) return Math.max(1, Math.trunc(fromJson));
  return 3;
};

/**
 * Ajusta `sets_json` para ter exatamente `setCount` itens: completa o que
 * faltar replicando a configuração-base e descarta o excedente.
 */
export const normalizeGuestSetsJson = (exercise: any, setCount: number): any[] => {
  const source = Array.isArray(exercise?.sets_json) ? exercise.sets_json : [];
  const template = source[0] || {
    weight: Number(exercise?.weight) || 0,
    reps: String(exercise?.reps || '10-12'),
    rpe: 0,
    rest_time: Number(exercise?.rest_time) || 60,
  };
  return Array.from({ length: setCount }, (_, index) => ({ ...(source[index] || template) }));
};

/** Aplica a contagem prescrita ao exercício, mantendo `sets`/`sets_json` coerentes. */
export const normalizeGuestExerciseSets = (exercise: any) => {
  const setCount = resolvePrescribedSetCount(exercise);
  return {
    ...exercise,
    sets: setCount,
    set_count: setCount,
    series: setCount,
    sets_json: normalizeGuestSetsJson(exercise, setCount),
  };
};

export const createDefaultGuestProfile = (): UserProfile & Record<string, any> => ({
  id: GUEST_USER_ID,
  email: 'guest@kyron.os',
  name: 'Atleta Convidado',
  full_name: 'Atleta Convidado',
  onboarding_completed: true,
  role: 'user',
  is_admin: false,
  is_premium: false,
  account_status: 'active',
  workout_streak: 0,
});

const readJson = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : null;
  } catch {
    return null;
  }
};

export const getGuestProfile = (): UserProfile & Record<string, any> => (
  readJson<UserProfile & Record<string, any>>(GUEST_PROFILE_KEY) || createDefaultGuestProfile()
);

export const getGuestFavoriteExerciseIds = (): string[] => (
  readJson<string[]>(GUEST_FAVORITE_EXERCISES_KEY) || []
);

export const toggleGuestFavoriteExercise = (exerciseId: string, isFavorite: boolean): string[] => {
  const current = getGuestFavoriteExerciseIds();
  const next = isFavorite
    ? current.filter((id) => id !== exerciseId)
    : [...current, exerciseId];
  localStorage.setItem(GUEST_FAVORITE_EXERCISES_KEY, JSON.stringify(next));
  return next;
};

export const saveGuestProfile = (changes: Record<string, any>): UserProfile & Record<string, any> => {
  const profile: UserProfile & Record<string, any> = {
    ...getGuestProfile(), ...changes, id: GUEST_USER_ID, role: 'user' as const, is_admin: false,
  };
  localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  localStorage.setItem(`rubi_cached_profile_${GUEST_USER_ID}`, JSON.stringify(profile));
  return profile;
};

export const createEmptyGuestDashboard = (): GuestDashboard => ({
  profile: getGuestProfile(),
  folders: [] as any[],
  workouts: [] as any[],
  history: [] as any[],
  stats: { sessions: 0 },
});

export const getGuestDashboard = (): GuestDashboard => {
  const dashboard = readJson<GuestDashboard>(GUEST_DASHBOARD_KEY);
  return dashboard ? { ...dashboard, profile: getGuestProfile() } : createEmptyGuestDashboard();
};

export const saveGuestPlan = (protocol: any, formData: Record<string, any>) => {
  const now = Date.now();
  const folderId = `guest-folder-${now}`;
  const sourceWorkouts = Array.isArray(protocol?.workouts) ? protocol.workouts : [];
  const fallbackExercises = [
    'Agachamento livre', 'Supino reto', 'Remada baixa',
    'Desenvolvimento com halteres', 'Mesa flexora', 'Prancha',
  ];
  const normalizedWorkouts = (sourceWorkouts.length > 0 ? sourceWorkouts : [{ name: 'Treino A — Corpo Inteiro', exercises: [] }])
    .map((workout: any, workoutIndex: number) => {
      const sourceExercises = Array.isArray(workout.exercises) && workout.exercises.length > 0
        ? workout.exercises
        : fallbackExercises.map((name, index) => ({ exercise_name: name, sort_order: index + 1 }));
      const id = `guest-workout-${now}-${workoutIndex}`;
      return {
        id,
        user_id: GUEST_USER_ID,
        folder_id: folderId,
        name: workout.name || `Treino ${String.fromCharCode(65 + workoutIndex)}`,
        description: workout.description || 'Plano salvo localmente no modo convidado.',
        duration_minutes: workout.duration_minutes || 45,
        created_at: new Date(now).toISOString(),
        exercises_count: sourceExercises.length,
        exercises: sourceExercises.map((exercise: any, exerciseIndex: number) => normalizeGuestExerciseSets({
          id: `guest-exercise-${now}-${workoutIndex}-${exerciseIndex}`,
          category_id: id,
          exercise_id: exercise.exercise_id || exercise.id || `guest-catalog-${exerciseIndex}`,
          exercise_name_snapshot: exercise.exercise_name || exercise.name || fallbackExercises[exerciseIndex % fallbackExercises.length],
          sets: Number(exercise.sets) || 3,
          reps: String(exercise.reps || '10-12'),
          weight: Number(exercise.weight) || 0,
          rest_time: Number(exercise.rest_time) || 60,
          sort_order: exercise.sort_order || exerciseIndex + 1,
          sets_json: exercise.sets_json || [],
        })),
      };
    });

  if (normalizedWorkouts.length === 0 || normalizedWorkouts.some((workout: any) => workout.exercises.length === 0)) {
    throw new Error('Não foi possível gerar um plano local completo.');
  }

  const profile = saveGuestProfile({
    ...formData,
    gender: formData.sex || formData.gender,
    goal: formData.primary_goal || formData.goal,
    frequency: String(formData.weekly_availability || formData.days_per_week || formData.frequency || 3),
    days_per_week: Number(formData.weekly_availability || formData.days_per_week || formData.frequency || 3) || null,
    onboarding_completed: true,
    active_protocol_id: protocol?.id || 'guest-local-protocol',
    active_plan_id: folderId,
    last_onboarding_update: new Date(now).toISOString(),
  });
  const dashboard: GuestDashboard = {
    profile,
    folders: [{ id: folderId, user_id: GUEST_USER_ID, name: protocol?.name || 'Meu plano local' }],
    workouts: normalizedWorkouts,
    history: [],
    stats: { sessions: 0 },
  };
  localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(dashboard));
  localStorage.setItem('favorite_workout_folder_id', folderId);
  localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(dashboard));
  return dashboard;
};

export const activateGuestPlan = (
  protocol: any,
  formData: Record<string, any>,
) => {
  saveGuestPlan(protocol, formData);
  const persisted = getGuestDashboard();
  const complete = persisted.folders.length > 0
    && persisted.workouts.length > 0
    && persisted.workouts.every((workout: any) => Array.isArray(workout.exercises) && workout.exercises.length > 0);
  if (!complete || !localStorage.getItem('favorite_workout_folder_id')) {
    throw new Error('O plano local não pôde ser confirmado neste aparelho.');
  }
  return persisted;
};

export const getGuestWorkout = (workoutId: string) => {
  const dashboard = getGuestDashboard();
  const matches = dashboard.workouts.filter((workout: any) => workout.id === workoutId);
  if (matches.length !== 1) return null;
  const workout = matches[0];
  const folderId = workout.folder_id || workout.workout_folder_id;
  if (!folderId || !dashboard.folders.some((folder: any) => folder.id === folderId)) return null;
  if (!Array.isArray(workout.exercises) || workout.exercises.some((exercise: any) =>
    exercise.category_id && exercise.category_id !== workoutId)) return null;
  return workout;
};

export const saveGuestWorkoutTemp = (workoutId: string, exercises: any[]) => {
  const workout = getGuestWorkout(workoutId);
  if (!workout) throw new Error('Ficha local não encontrada para salvar a sessão temporária.');
  localStorage.setItem(`workout_session_temp_${workoutId}`, JSON.stringify({
    schemaVersion: GUEST_STORAGE_SCHEMA_VERSION,
    workoutId,
    folderId: workout.folder_id || workout.workout_folder_id,
    exercises,
  }));
};

export const readGuestWorkoutTemp = (workoutId: string): any[] | null => {
  const workout = getGuestWorkout(workoutId);
  const key = `workout_session_temp_${workoutId}`;
  const temp = readJson<any>(key);
  const folderId = workout?.folder_id || workout?.workout_folder_id;
  const compatible = workout && temp?.schemaVersion === GUEST_STORAGE_SCHEMA_VERSION
    && temp.workoutId === workoutId
    && temp.folderId === folderId
    && Array.isArray(temp.exercises)
    && temp.exercises.every((exercise: any) => !exercise.category_id || exercise.category_id === workoutId);
  if (!compatible) {
    if (temp) localStorage.removeItem(key);
    return null;
  }
  return temp.exercises;
};

export const updateGuestWorkoutExercises = (workoutId: string, exercises: any[]) => {
  const dashboard = getGuestDashboard();
  const index = dashboard.workouts.findIndex((workout: any) => workout.id === workoutId);
  if (index < 0) throw new Error('Ficha local não encontrada.');
  dashboard.workouts[index] = {
    ...dashboard.workouts[index],
    exercises: exercises.map((exercise, order) => ({ ...exercise, sort_order: order + 1 })),
    exercises_count: exercises.length,
  };
  localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(dashboard));
  localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(dashboard));
  return dashboard.workouts[index];
};

const persistGuestDashboard = (dashboard: GuestDashboard) => {
  localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(dashboard));
  localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(dashboard));
};

/** Usa a pasta pedida se existir; senão a primeira disponível; senão cria uma padrão. */
const resolveGuestFolderId = (dashboard: GuestDashboard, requestedFolderId?: string | null): string => {
  if (requestedFolderId && dashboard.folders.some((folder: any) => folder.id === requestedFolderId)) {
    return requestedFolderId;
  }
  if (dashboard.folders.length > 0) return dashboard.folders[0].id;
  const folderId = `guest-folder-${Date.now()}`;
  dashboard.folders = [...dashboard.folders, { id: folderId, user_id: GUEST_USER_ID, name: 'Meus Treinos' }];
  return folderId;
};

/** Sempre cria uma pasta nova — mesmo comportamento de workoutApi.createFolder, sem deduplicar por nome. */
export const createGuestFolder = (name: string) => {
  const dashboard = getGuestDashboard();
  const folder = { id: `guest-folder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, user_id: GUEST_USER_ID, name };
  dashboard.folders = [...dashboard.folders, folder];
  persistGuestDashboard(dashboard);
  return folder;
};

/** Cria uma ficha nova no armazenamento local do convidado (Editor de Treino → "Criar Nova"). */
type GuestWorkoutPayload = {
  name: string;
  description?: string;
  folder_id?: string | null;
  exercises: any[];
};
const buildGuestWorkout = (dashboard: GuestDashboard, payload: GuestWorkoutPayload, fixedId?: string) => {
  const folderId = resolveGuestFolderId(dashboard, payload.folder_id);
  const now = Date.now();
  // Sufixo aleatório evita colisão de id quando várias fichas de um mesmo
  // protocolo são criadas em sequência rápida (mesmo milissegundo).
  const id = fixedId || `guest-workout-${now}-${Math.random().toString(36).slice(2, 8)}`;
  const exercises = (payload.exercises || []).map((exercise: any, index: number) => normalizeGuestExerciseSets({
    id: exercise.id || (fixedId?`guest-exercise-${fixedId}-${index}`:`guest-exercise-${now}-${index}`),
    category_id: id,
    exercise_id: exercise.exercise_id || `guest-catalog-${index}`,
    exercise_name_snapshot: exercise.exercise_name || exercise.exercise_name_snapshot,
    sets: Number(exercise.sets) || Number(exercise.sets_json?.length) || 3,
    reps: String(exercise.reps || '10-12'),
    weight: Number(exercise.weight) || 0,
    rest_time: Number(exercise.rest_time) || 60,
    superset_id: exercise.superset_id || null,
    sort_order: index + 1,
    sets_json: exercise.sets_json || [],
  }));
  const workout = {
    id,
    user_id: GUEST_USER_ID,
    folder_id: folderId,
    name: payload.name,
    description: payload.description || '',
    duration_minutes: 45,
    created_at: new Date(now).toISOString(),
    exercises_count: exercises.length,
    exercises,
  };
  return workout;
};

export const createGuestWorkout = (payload: GuestWorkoutPayload) => {
  const dashboard = getGuestDashboard();
  const workout = buildGuestWorkout(dashboard, payload);
  dashboard.workouts = [workout, ...dashboard.workouts];
  persistGuestDashboard(dashboard);
  return workout;
};

/** Atualiza nome/descrição/pasta de uma ficha existente do convidado. */
export const updateGuestWorkoutMeta = (
  workoutId: string,
  payload: { name?: string; description?: string; folder_id?: string | null },
) => {
  const dashboard = getGuestDashboard();
  const index = dashboard.workouts.findIndex((workout: any) => workout.id === workoutId);
  if (index < 0) throw new Error('Ficha local não encontrada.');
  const folderId = payload.folder_id !== undefined
    ? resolveGuestFolderId(dashboard, payload.folder_id)
    : dashboard.workouts[index].folder_id;
  dashboard.workouts[index] = {
    ...dashboard.workouts[index],
    name: payload.name ?? dashboard.workouts[index].name,
    description: payload.description ?? dashboard.workouts[index].description,
    folder_id: folderId,
  };
  persistGuestDashboard(dashboard);
  return dashboard.workouts[index];
};

/** Remove uma ficha do convidado — sem tabela remota para tocar, é só filtrar o array local. */
export const deleteGuestWorkout = (workoutId: string) => {
  const dashboard = getGuestDashboard();
  dashboard.workouts = dashboard.workouts.filter((workout: any) => workout.id !== workoutId);
  persistGuestDashboard(dashboard);
};

const newGuestSessionId = () => typeof globalThis.crypto?.randomUUID === 'function'
  ? globalThis.crypto.randomUUID()
  : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const guestDraftKey = (workoutId: string) => `guest_workout_session_${workoutId}`;
const guestDraftCleanupKeys = (workoutId: string) => [
  `workout_continuity_state_guest-history-${workoutId}`,
  `workout_session_temp_${workoutId}`,
  `workout_rest_start_${workoutId}`,
  `workout_rest_time_left_${workoutId}`,
  `kyron:finish-choice:guest-history-${workoutId}`,
];

export const getOrCreateGuestWorkoutSession = (workoutId: string) => {
  const key = guestDraftKey(workoutId);
  const existing = readJson<any>(key);
  if (existing) {
    if (!existing.sessionId) {
      // Migrate an active legacy draft once; historyId remains the continuity key.
      existing.sessionId = newGuestSessionId();
      localStorage.setItem(key, JSON.stringify(existing));
    }
    if (!getGuestDashboard().history.some(row => row.guest_session_id === existing.sessionId && row.workout_id === workoutId)) {
      return existing;
    }
    // A successful primary commit may have survived an interrupted cleanup.
    // Never resume its completed sets as a new session.
    guestDraftCleanupKeys(workoutId).forEach(key => localStorage.removeItem(key));
    localStorage.removeItem(key);
  }
  const priorStart=getGuestDashboard().history.filter(row=>row.workout_id===workoutId).reduce((latest,row)=>Math.max(latest,Number(row.guest_session_started_at)||0),0);
  const session = {
    historyId: `guest-history-${workoutId}`,
    sessionId: newGuestSessionId(),
    workoutId,
    // A persisted player snapshot from the previous session must not match a
    // newly created session, even if two starts occur in the same millisecond.
    startTime: Math.max(Date.now(),priorStart+1),
    currentIndex: 0,
    currentSet: 1,
  };
  localStorage.setItem(key, JSON.stringify(session));
  return session;
};

export const validateGuestWorkoutSession = (workoutId: string) => {
  const workout = getGuestWorkout(workoutId);
  const sessionKey = `guest_workout_session_${workoutId}`;
  const session = readJson<any>(sessionKey);
  if (!session) return { valid: true, reset: false };
  const continuityKey = `workout_continuity_state_${session.historyId}`;
  const continuity = readJson<any>(continuityKey);
  // A ficha base (workout.exercises) nunca muda quando o usuário substitui um
  // exercício durante a sessão — só workout_session_temp_ reflete isso. Sem
  // usar essa fonte aqui, toda substituição em sessão parecia "corrupção"
  // (exercise_id divergente da ficha base) e a sessão inteira era descartada
  // no próximo carregamento, junto com a própria substituição.
  const snapshot=verifiedRecoverySnapshot(continuity,{workoutId,historyId:session.historyId,ownerId:GUEST_USER_ID});
  const activeExercises = snapshot ? continuity.exerciseSnapshot : readGuestWorkoutTemp(workoutId) || workout?.exercises || [];
  const exerciseIds = activeExercises.map((exercise: any) => exercise.exercise_id);
  const storedIds = continuity?.exerciseIds;
  const continuityWorkoutMatches = !continuity?.workoutId || continuity.workoutId === workoutId;
  const idsMatch = !storedIds || (
    Array.isArray(storedIds)
    && storedIds.length === exerciseIds.length
    && storedIds.every((id: string, index: number) => id === exerciseIds[index])
  );
  const indexValid = !continuity || (
    Number(continuity.currentIndex || 0) >= 0
    && Number(continuity.currentIndex || 0) < exerciseIds.length
  );
  const completedValid = !continuity?.completedSetsByExercise || Object.entries(continuity.completedSetsByExercise)
    .every(([exerciseIndex, completed]: [string, any]) => {
      const exercise = activeExercises[Number(exerciseIndex)];
      const setCount = exercise?.sets_json?.length || exercise?.sets || 0;
      return Boolean(exercise) && Array.isArray(completed)
        && completed.every((setIndex: number) => setIndex >= 0 && setIndex < setCount);
    });
  const valid = Boolean(workout)
    && session.workoutId === workoutId
    && session.historyId === `guest-history-${workoutId}`
    && continuityWorkoutMatches
    && idsMatch
    && indexValid
    && completedValid;
  if (valid) return { valid: true, reset: false };
  localStorage.removeItem(sessionKey);
  localStorage.removeItem(continuityKey);
  localStorage.removeItem(`workout_session_temp_${workoutId}`);
  localStorage.removeItem(`workout_rest_start_${workoutId}`);
  localStorage.removeItem(`workout_rest_time_left_${workoutId}`);
  console.warn('[GuestWorkout] Sessão local incompatível descartada com segurança.', { workoutId });
  return { valid: false, reset: true };
};

export const clearLegacyGuestWorkoutState = (workoutId: string) => {
  const removed: string[] = [];
  const remove = (key: string) => {
    if (localStorage.getItem(key) !== null) {
      localStorage.removeItem(key);
      removed.push(key);
    }
  };
  ['workout_rest_start', 'workout_rest_time_left', 'last_valid_workout', 'workout_session', 'currentExercise']
    .forEach(remove);
  const persisted = readJson<any>('workout-storage');
  const persistedWorkoutId = persisted?.state?.currentWorkoutId;
  if (persistedWorkoutId && persistedWorkoutId !== workoutId) remove('workout-storage');
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);
    if (key && key.startsWith('rubi_partial_session_') && key !== `rubi_partial_session_${workoutId}`) remove(key);
  }
  return removed;
};

export type GuestStorageMigrationResult = {
  applied: boolean;
  fromVersion: number;
  toVersion: number;
  removedKeys: string[];
  reason: string;
  repairedWorkoutIds?: string[];
};

const GUEST_WORKOUT_ROLE_FALLBACKS: Record<'push' | 'pull' | 'legs', Array<[string, string]>> = {
  push: [
    ['Supino reto', 'Peito'], ['Supino inclinado', 'Peito'], ['Desenvolvimento com halteres', 'Ombros'],
    ['Elevação lateral', 'Ombros'], ['Tríceps corda', 'Tríceps'], ['Flexão de braços', 'Peito'],
  ],
  pull: [
    ['Puxada frontal', 'Costas'], ['Remada baixa', 'Costas'], ['Remada unilateral', 'Costas'],
    ['Rosca direta', 'Bíceps'], ['Rosca martelo', 'Bíceps'], ['Crucifixo inverso', 'Ombros'],
  ],
  legs: [
    ['Agachamento livre', 'Quadríceps'], ['Leg press', 'Quadríceps'], ['Mesa flexora', 'Posterior'],
    ['Elevação pélvica', 'Glúteos'], ['Panturrilha em pé', 'Panturrilha'], ['Prancha', 'Abdômen'],
  ],
};

const getWorkoutRole = (workout: any, index: number): 'push' | 'pull' | 'legs' => {
  const name = String(workout?.name || '').toLowerCase();
  if (/pux|costas|bíceps|pull/.test(name)) return 'pull';
  if (/perna|inferior|quad|glúte|leg/.test(name)) return 'legs';
  if (/empurr|peito|tríceps|push/.test(name)) return 'push';
  return index % 3 === 0 ? 'push' : index % 3 === 1 ? 'pull' : 'legs';
};

/**
 * Só repara corrupção estrutural real: exercício cujo `category_id` aponta
 * para outra ficha (dado vazado entre workouts). NÃO julga o conteúdo do
 * treino — um treino full-body legítimo, ou qualquer nome/combinação de
 * exercícios que não se pareça com um split push/pull/legs, é dado real do
 * usuário e nunca deve ser substituído por um fallback genérico.
 */
const repairGuestWorkoutIntegrity = () => {
  const dashboard = readJson<GuestDashboard>(GUEST_DASHBOARD_KEY);
  if (!dashboard?.workouts?.length) return [] as string[];
  const repairedWorkoutIds: string[] = [];
  let normalizedRuntimePayload = false;
  dashboard.workouts = dashboard.workouts.map((workout: any, workoutIndex: number) => {
    const role = getWorkoutRole(workout, workoutIndex);
    const exercises = Array.isArray(workout.exercises) ? workout.exercises : [];
    const categoryValid = exercises.length > 0 && exercises.every((exercise: any) =>
      !exercise.category_id || exercise.category_id === workout.id);
    if (categoryValid) {
      const normalizedExercises = exercises.map((exercise: any) => {
        const normalized = normalizeGuestExerciseSets(exercise);
        if (exercise.sets !== normalized.sets || exercise.set_count !== normalized.set_count
          || exercise.series !== normalized.series
          || !Array.isArray(exercise.sets_json) || exercise.sets_json.length !== normalized.sets_json.length) {
          normalizedRuntimePayload = true;
        }
        return normalized;
      });
      return { ...workout, exercises: normalizedExercises };
    }
    repairedWorkoutIds.push(workout.id);
    const rebuilt = GUEST_WORKOUT_ROLE_FALLBACKS[role].map(([name, muscleGroup], exerciseIndex) => ({
      id: `guest-v3-${workout.id}-${role}-${exerciseIndex}`,
      category_id: workout.id,
      exercise_id: `guest-v3-catalog-${role}-${exerciseIndex}`,
      exercise_name_snapshot: name,
      muscle_group: muscleGroup,
      sets: 3,
      set_count: 3,
      series: 3,
      reps: '10-12',
      weight: 0,
      rest_time: 60,
      sort_order: exerciseIndex + 1,
      sets_json: Array.from({ length: 3 }, () => ({ weight: 0, reps: '10-12', rpe: 0, rest_time: 60 })),
    }));
    return { ...workout, exercises: rebuilt, exercises_count: rebuilt.length };
  });
  if (repairedWorkoutIds.length > 0 || normalizedRuntimePayload) {
    localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(dashboard));
    localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(dashboard));
  }
  return repairedWorkoutIds;
};

export const migrateGuestStorage = (): GuestStorageMigrationResult => {
  const fromVersion = Number(localStorage.getItem(GUEST_STORAGE_VERSION_KEY) || 0);
  if (fromVersion >= GUEST_STORAGE_SCHEMA_VERSION) {
    return {
      applied: false,
      fromVersion,
      toVersion: GUEST_STORAGE_SCHEMA_VERSION,
      removedKeys: [],
      reason: 'schema-current',
    };
  }

  const repairedWorkoutIds = repairGuestWorkoutIntegrity();
  const removedKeys: string[] = [];
  const transientExact = new Set([
    'workout-storage',
    'workout_rest_start',
    'workout_rest_time_left',
    'last_valid_workout',
    'workout_session',
    'currentExercise',
    'current_exercise',
    'workout_current_exercise',
    'workout_start_time',
    'workoutStartTime',
    'startTime',
  ]);
  const transientPrefixes = [
    'workout_continuity_state_',
    'guest_workout_session_',
    'workout_rest_start_',
    'workout_rest_time_left_',
    // workout_session_temp_ NÃO entra aqui: é como uma substituição de
    // exercício em sessão sobrevive a um fechar/reabrir do app (ver
    // WorkoutPreparation.handleStartWorkout). readGuestWorkoutTemp já valida
    // schemaVersion/workoutId/folderId/category_id na leitura — dado de
    // schema antigo é descartado ali, com mais precisão do que uma limpeza
    // cega por prefixo, sem apagar uma substituição legítima e atual.
    'rubi_partial_session_',
    'workout_partial_session_',
    'currentExercise_',
    'workout_timer_',
    'workout_start_time_',
    'workout_elapsed_',
  ];
  for (let index = localStorage.length - 1; index >= 0; index--) {
    const key = localStorage.key(index);
    if (!key) continue;
    if (transientExact.has(key) || transientPrefixes.some(prefix => key.startsWith(prefix))) {
      localStorage.removeItem(key);
      removedKeys.push(key);
    }
  }

  const result: GuestStorageMigrationResult = {
    applied: true,
    fromVersion,
    toVersion: GUEST_STORAGE_SCHEMA_VERSION,
    removedKeys: removedKeys.sort(),
    reason: 'legacy-transient-state-incompatible',
    repairedWorkoutIds,
  };
  localStorage.setItem(GUEST_STORAGE_VERSION_KEY, String(GUEST_STORAGE_SCHEMA_VERSION));
  localStorage.setItem(GUEST_STORAGE_MIGRATION_NOTICE_KEY, JSON.stringify(result));
  return result;
};

export const consumeGuestStorageMigrationNotice = (remove = true): GuestStorageMigrationResult | null => {
  const notice = readJson<GuestStorageMigrationResult>(GUEST_STORAGE_MIGRATION_NOTICE_KEY);
  if (notice && remove) localStorage.removeItem(GUEST_STORAGE_MIGRATION_NOTICE_KEY);
  return notice;
};

export const claimGuestStorageMigrationNoticeDisplay = (notice: GuestStorageMigrationResult | null) => {
  if (!notice?.applied || typeof sessionStorage === 'undefined') return false;
  const key = `${GUEST_STORAGE_MIGRATION_DISPLAY_PREFIX}${notice.toVersion}`;
  if (sessionStorage.getItem(key) === 'true') return false;
  sessionStorage.setItem(key, 'true');
  return true;
};

export type GuestFinalizationPlan = {
  exercises: any[];
  diffs: string[];
  comparison?: {current:number;previous:number;pct:number};
};
type GuestFinishChoice = 'data'|'new'|'update';
export type GuestPendingFinalization = GuestFinalizationPlan & {
  sessionId:string;
  historyId:string;
  volume:number;
  logs:any[];
  partial:boolean;
  durationMinutes:number;
};

/** Primary dashboard contains both the history and the choice transaction.
 * A cache write or interrupted cleanup is not grounds to repeat a committed operation. */
const commitGuestFinalizationDashboard = (dashboard:GuestDashboard, verify:(stored:GuestDashboard)=>boolean) => {
  const json=JSON.stringify(dashboard);
  try {
    localStorage.setItem(GUEST_DASHBOARD_KEY,json);
  } catch(error) {
    const stored=readJson<GuestDashboard>(GUEST_DASHBOARD_KEY);
    if(!stored||!verify(stored))throw error;
  }
  const stored=readJson<GuestDashboard>(GUEST_DASHBOARD_KEY);
  if(!stored||!verify(stored))throw new Error('Não foi possível confirmar a gravação local. Tente novamente.');
  try { localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(stored)); } catch { /* secondary cache is not the source of truth */ }
  return stored;
};

const cleanupCommittedGuestDraft = (workoutId:string,sessionId:string) => {
  const session=readJson<any>(guestDraftKey(workoutId));
  if(!session||session.sessionId!==sessionId)return;
  // Retain the session marker until all auxiliary keys have cleared: a future
  // start can recognize and clear a committed draft if the app is interrupted.
  try {
    guestDraftCleanupKeys(workoutId).forEach(key=>localStorage.removeItem(key));
    localStorage.removeItem(guestDraftKey(workoutId));
  } catch { /* committed history is still authoritative */ }
};

export const getGuestFinalization = (workoutId:string,sessionId:string) =>
  getGuestDashboard().history.find(row=>row.workout_id===workoutId&&row.guest_session_id===sessionId);

export const getPendingGuestFinalization = (workoutId:string):GuestPendingFinalization|null => {
  const row=getGuestDashboard().history.find(entry=>entry.workout_id===workoutId&&entry.guest_session_id&&entry.pending_guest_finalization);
  if(!row)return null;
  const plan=row.pending_guest_finalization;
  if(!Array.isArray(plan.exercises)||!Array.isArray(plan.diffs)||!Array.isArray(row.workout_sets_logs))return null;
  return {exercises:plan.exercises,diffs:plan.diffs,comparison:plan.comparison,sessionId:row.guest_session_id,historyId:row.id,volume:Number(row.total_volume)||0,logs:row.workout_sets_logs,partial:!!row.partial,durationMinutes:Number(row.duration_minutes)||1};
};

export const resolveGuestFinalization = (workoutId:string,sessionId:string,destination:GuestFinishChoice,newName=''):GuestFinishChoice => {
  const dashboard=getGuestDashboard();
  const entry=dashboard.history.find(row=>row.workout_id===workoutId&&row.guest_session_id===sessionId);
  if(!entry)throw new Error('Treino registrado não encontrado neste dispositivo.');
  if(entry.guest_template_choice) return entry.guest_template_choice;
  const pending=entry.pending_guest_finalization;
  if(!pending||!Array.isArray(pending.exercises))throw new Error('Escolha de ficha indisponível.');
  const index=dashboard.workouts.findIndex(row=>row.id===workoutId&&row.user_id===GUEST_USER_ID);
  if(destination==='update'){
    if(index<0)throw new Error('Ficha local não encontrada. Mantenha apenas no histórico ou crie uma nova.');
    if(JSON.stringify(dashboard.workouts[index].exercises)!==pending.originalPlan)
      throw new Error('A ficha original foi alterada após o registro. Mantenha apenas no histórico ou crie uma nova.');
    if(!pending.exercises.length)throw new Error('A ficha precisa de pelo menos um exercício.');
    const rows=pending.exercises.map((exercise:any,order:number)=>({...exercise,sort_order:order+1,category_id:workoutId}));
    dashboard.workouts[index]={...dashboard.workouts[index],exercises:rows,exercises_count:rows.length};
  }else if(destination==='new'){
    const name=newName.trim();
    if(!name||name.length>100)throw new Error('Informe o nome da nova ficha.');
    if(!pending.exercises.length)throw new Error('A nova ficha precisa de um exercício.');
    const cloneId=`guest-workout-final-${sessionId}`;
    if(dashboard.workouts.some(row=>row.id===cloneId))throw new Error('Já existe uma ficha para esta sessão.');
    const copy=buildGuestWorkout(dashboard,{name,folder_id:dashboard.workouts[index]?.folder_id,exercises:pending.exercises.map(({id,...exercise}:any)=>exercise)},cloneId);
    dashboard.workouts=[copy,...dashboard.workouts];
    entry.guest_template_workout_id=copy.id;
  }else if(destination!=='data')throw new Error('Escolha inválida.');
  entry.guest_template_choice=destination;
  delete entry.pending_guest_finalization;
  commitGuestFinalizationDashboard(dashboard,stored=>stored.history.some(row=>row.workout_id===workoutId&&row.guest_session_id===sessionId&&row.guest_template_choice===destination&&!row.pending_guest_finalization)
    &&(destination!=='new'||stored.workouts.some(row=>row.id===entry.guest_template_workout_id)));
  cleanupCommittedGuestDraft(workoutId,sessionId);
  return destination;
};

/** Persist the actual set type when the source contains it; never guess for legacy data. */
const guestHistorySetType = (set: any) => ({
  ...(typeof (set.type ?? set.set_type) === 'string' && (set.type ?? set.set_type).trim() ? {set_type: set.type ?? set.set_type} : {}),
  ...(typeof set.is_warmup === 'boolean' ? {is_warmup: set.is_warmup} : {}),
});

export const finishGuestWorkout = (workoutId: string, result: Record<string, any>) => {
  const dashboard = getGuestDashboard();
  const workout = dashboard.workouts.find((item: any) => item.id === workoutId);
  if(!workout||workout.user_id!==GUEST_USER_ID)throw new Error('Ficha local não encontrada.');
  const {guestSessionId:requestedSessionId,pendingChoice,...record}=result;
  const existingDraft=readJson<any>(guestDraftKey(workoutId));
  const sessionId=requestedSessionId||(existingDraft?.sessionId??(existingDraft?getOrCreateGuestWorkoutSession(workoutId).sessionId:newGuestSessionId()));
  const committed=dashboard.history.find(row=>row.workout_id===workoutId&&row.guest_session_id===sessionId);
  if(committed){cleanupCommittedGuestDraft(workoutId,sessionId);return dashboard;}
  if(requestedSessionId&&existingDraft?.sessionId!==sessionId)throw new Error('Sessão local não corresponde à sessão ativa.');
  if(pendingChoice&&(!Array.isArray(pendingChoice.exercises)||!Array.isArray(pendingChoice.diffs)))throw new Error('Escolha de ficha inválida.');
  const performance = result.performance || {};
  const workoutSetsLogs = Object.entries(performance).flatMap(([exerciseIndex, sets]: [string, any]) =>
    (sets || []).map((set: any, setIndex: number) => ({
      exercise_id: (result.exercises || workout?.exercises)?.[Number(exerciseIndex)]?.exercise_id,
      exercise_name: (result.exercises || workout?.exercises)?.[Number(exerciseIndex)]?.exercise_name_snapshot,
      set_number: Number.isInteger(set.set_number)&&set.set_number>0?set.set_number:setIndex + 1,
      weight_achieved: Number(set.weight || 0),
      reps_achieved: Number(set.reps || 0),
      rpe: Number(set.rpe || 0),
      rest_time: Number(set.rest_time || 0),
      rest_time_actual: set.rest_time_actual ?? null,
      notes: set.note || null,
      ...guestHistorySetType(set),
    }))
  );
  (result.removedExecution || []).forEach(({ exercise, sets }: any) => sets.forEach((set: any) => workoutSetsLogs.push({ exercise_id: exercise.exercise_id, exercise_name: exercise.exercise_name, set_number: set.set_number, weight_achieved: Number(set.weight), reps_achieved: Number(set.reps), rpe: Number(set.rpe), rest_time: Number(set.rest_time || 0), rest_time_actual: set.rest_time_actual ?? null, notes:set.note||null, ...guestHistorySetType(set) })));
  const totalVolume = workoutSetsLogs.reduce((sum: number, set: any) =>
    sum + set.weight_achieved * set.reps_achieved, 0);
  const durationMinutes = result.duration_seconds !== undefined
    ? Math.max(1, Math.round(Number(result.duration_seconds) / 60))
    : Math.max(1, Math.round(Number(result.duration_minutes) || 0));
  dashboard.history = [{
    ...record,
    id: `guest-completed-${sessionId}`,
    guest_session_id: sessionId,
    guest_session_started_at: Number(existingDraft?.startTime)||Date.now(),
    ...(pendingChoice?{pending_guest_finalization:{...pendingChoice,originalPlan:JSON.stringify(workout.exercises)}}:{}),
    workout_id: workoutId,
    category_id: workoutId,
    workout_name: workout?.name || 'Treino local',
    completed_at: new Date().toISOString(),
    duration_minutes: durationMinutes,
    total_volume: totalVolume,
    workout_sets_logs: workoutSetsLogs,
  }, ...(dashboard.history || [])];
  dashboard.stats = { ...dashboard.stats, sessions: (dashboard.stats?.sessions || 0) + 1 };
  const stored=commitGuestFinalizationDashboard(dashboard,confirmed=>confirmed.history.some(row=>row.workout_id===workoutId&&row.guest_session_id===sessionId));
  cleanupCommittedGuestDraft(workoutId,sessionId);
  return stored;
};

/**
 * Corrige uma série já registrada numa sessão concluída do convidado (permite
 * editar peso/reps/RPE depois do fato, ex.: corrigir um valor digitado errado).
 * Localiza a série por (exercise_id, set_number) — o convidado não grava um
 * id próprio por série.
 */
export const updateGuestSessionSet = (
  historyId: string,
  exerciseId: string,
  setNumber: number,
  updates: HistorySetUpdates,
  logId?: string,
) => {
  validateHistorySetIdentity({ history_id: historyId, exercise_id: exerciseId, set_number: setNumber, id: logId });
  validateHistorySetUpdates(updates);
  const dashboard = getGuestDashboard();
  const entries = (dashboard.history || []).filter((item: any) => item.id === historyId);
  if (entries.length !== 1 || !isFinishedWorkout(entries[0]) || (entries[0].user_id && entries[0].user_id !== GUEST_USER_ID)) throw new HistorySetEditError('Sessão concluída local não encontrada ou ambígua.');
  const entry = entries[0];
  const logs: any[] = entry.workout_sets_logs || [];
  const matches = logs.map((log,index)=>({log,index})).filter(({log})=>log.exercise_id===exerciseId && Number(log.set_number)===setNumber && (!logId || log.id===logId));
  if (matches.length !== 1 || (logId && logs.filter(log=>log.id===logId).length!==1)) throw new HistorySetEditError('Série local não encontrada ou ambígua; nenhum registro foi alterado.');
  const idx = matches[0].index;
  logs[idx] = { ...logs[idx], ...updates };
  entry.workout_sets_logs = logs;
  const classified = classifyHistoryLogs(logs, historyId);
  const volume = classified.usable.reduce((sum,log)=>{const weight=historyNumber(log.weight_achieved),reps=historyPositiveInteger(log.reps_achieved);return weight===null||reps===null?sum:sum+weight*reps},0);
  entry.total_volume = classified.ambiguous.size || classified.display.length!==classified.usable.length || !Number.isFinite(volume) ? null : volume;
  localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(dashboard));
  try { localStorage.setItem(`rubi_dashboard_cache_${GUEST_USER_ID}`, JSON.stringify(dashboard)); }
  catch { try { localStorage.removeItem(`rubi_dashboard_cache_${GUEST_USER_ID}`); } catch { /* Primary history is already saved. */ } }
};

/** Deletes exactly one already-finished local history entry, never its workout template or active draft. */
export function deleteGuestHistoryEntry(historyId: string): void {
  if (!historyId) throw new Error('Sessão local não identificada.');
  const raw = localStorage.getItem(GUEST_DASHBOARD_KEY);
  if (!raw) throw new Error('Histórico local não encontrado.');
  const current: GuestDashboard = JSON.parse(raw);
  if (!current || !Array.isArray(current.history)) throw new Error('Histórico local inválido; nenhum registro foi apagado.');
  const matches = current.history.filter(entry => entry?.id === historyId);
  if (matches.length !== 1 || !isFinishedWorkout(matches[0])) {
    throw new Error('Sessão concluída local não encontrada ou ambígua; nenhum registro foi apagado.');
  }
  const history = current.history.filter(entry => entry?.id !== historyId);
  const next = { ...current, history, stats: { ...current.stats, sessions: countFinishedWorkouts(history) } };
  const serialized = JSON.stringify(next);
  localStorage.setItem(GUEST_DASHBOARD_KEY, serialized);
  if (localStorage.getItem(GUEST_DASHBOARD_KEY) !== serialized) throw new Error('Não foi possível confirmar a exclusão no histórico local.');
  // Once the authoritative dashboard is committed, a secondary cache failure must
  // not turn the completed deletion into an apparent failure or invite repetition.
  const cacheKey = `rubi_dashboard_cache_${GUEST_USER_ID}`;
  try { localStorage.setItem(cacheKey, serialized); }
  catch { try { localStorage.removeItem(cacheKey); } catch { /* primary remains authoritative */ } }
}
