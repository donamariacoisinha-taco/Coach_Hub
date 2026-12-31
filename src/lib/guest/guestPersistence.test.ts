import { beforeEach, describe, expect, it, vi } from 'vitest';
import { decideWorkoutAdvance, getWorkoutSetCount, shouldConfirmPartialBeforeTerminalSet } from '../../domain/workout/workoutReliability';
import {
  GUEST_DASHBOARD_KEY,
  GUEST_STORAGE_SCHEMA_VERSION,
  GUEST_STORAGE_VERSION_KEY,
  finishGuestWorkout,
  claimGuestStorageMigrationNoticeDisplay,
  clearLegacyGuestWorkoutState,
  getGuestDashboard,
  getGuestProfile,
  getGuestWorkout,
  getOrCreateGuestWorkoutSession,
  migrateGuestStorage,
  readGuestWorkoutTemp,
  saveGuestWorkoutTemp,
  saveGuestPlan,
  saveGuestProfile,
  updateGuestSessionSet,
  updateGuestWorkoutExercises,
  validateGuestWorkoutSession,
} from './guestPersistence';

const createStorage = () => {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    setItem: (key: string, value: string) => values.set(key, String(value)),
    removeItem: (key: string) => values.delete(key),
    clear: () => values.clear(),
  };
};

describe('séries prescritas em planos de convidado', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage());
    vi.stubGlobal('sessionStorage', createStorage());
  });

  const planWith = (exercise: Record<string, any>) => saveGuestPlan({
    id: 'local-protocol',
    name: 'Plano teste',
    workouts: [{ name: 'Treino A', exercises: [exercise] }],
  }, { name: 'Maria' }).workouts[0].exercises[0];

  it('cria as 3 séries quando sets_json vem vazio', () => {
    const exercise = planWith({ exercise_name: 'Supino', sets: 3, reps: '10', sets_json: [] });
    expect(exercise.sets).toBe(3);
    expect(exercise.sets_json).toHaveLength(3);
  });

  it('replica a configuração-base quando sets_json vem com um único item', () => {
    const exercise = planWith({
      exercise_name: 'Supino', sets: 3, reps: '10',
      sets_json: [{ weight: 40, reps: '8', rpe: 0, rest_time: 90 }],
    });
    expect(exercise.sets).toBe(3);
    expect(exercise.sets_json).toHaveLength(3);
    expect(exercise.sets_json.every((set: any) => set.weight === 40 && set.rest_time === 90)).toBe(true);
  });

  it('descarta o excedente quando sets_json tem mais itens que sets', () => {
    const exercise = planWith({
      exercise_name: 'Supino', sets: 2, reps: '10',
      sets_json: [{ weight: 10 }, { weight: 20 }, { weight: 30 }],
    });
    expect(exercise.sets).toBe(2);
    expect(exercise.sets_json.map((set: any) => set.weight)).toEqual([10, 20]);
  });

  it('repara planos v4 persistidos com sets_json curto ao migrar para v5', () => {
    localStorage.setItem(GUEST_STORAGE_VERSION_KEY, '4');
    localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify({
      profile: getGuestProfile(),
      folders: [{ id: 'f1', name: 'Plano' }],
      workouts: [{
        id: 'w1', name: 'Treino A — Empurrar', folder_id: 'f1',
        exercises: [
          { category_id: 'w1', exercise_name_snapshot: 'Supino reto', sets: 3, reps: '10', sets_json: [{ weight: 20, reps: '10', rpe: 0, rest_time: 60 }] },
          { category_id: 'w1', exercise_name_snapshot: 'Tríceps corda', sets: 3, reps: '12', sets_json: [] },
        ],
      }],
      history: [],
      stats: { sessions: 0 },
    }));

    const result = migrateGuestStorage();

    expect(result.applied).toBe(true);
    expect(result.toVersion).toBe(5);
    expect(GUEST_STORAGE_SCHEMA_VERSION).toBe(5);
    const exercises = getGuestDashboard().workouts[0].exercises;
    expect(exercises[0].sets_json).toHaveLength(3);
    expect(exercises[1].sets_json).toHaveLength(3);
    expect(getWorkoutSetCount(exercises[0])).toBe(3);
  });

  it('avança 1/3 → 2/3 → 3/3 antes de trocar de exercício', () => {
    const workout = saveGuestPlan({
      id: 'local-protocol', name: 'Plano teste',
      workouts: [{
        name: 'Treino A',
        exercises: [
          { exercise_name: 'Supino', sets: 3, reps: '10', sets_json: [] },
          { exercise_name: 'Remada', sets: 3, reps: '10', sets_json: [] },
        ],
      }],
    }, { name: 'Maria' }).workouts[0];

    const exercises = workout.exercises;
    const setCount = getWorkoutSetCount(exercises[0]);
    expect(setCount).toBe(3);

    const advance = (currentSet: number) => decideWorkoutAdvance({
      currentIndex: 0,
      currentSet,
      exerciseCount: exercises.length,
      runtimeSetCount: setCount,
    });

    expect(advance(1)).toMatchObject({ action: 'NEXT_SET', currentIndex: 0, currentSet: 2 });
    expect(advance(2)).toMatchObject({ action: 'NEXT_SET', currentIndex: 0, currentSet: 3 });
    expect(advance(3)).toMatchObject({ action: 'NEXT_EXERCISE', currentIndex: 1, currentSet: 1 });
  });

  it('mantém o marcador de sessão parcial no histórico local', () => {
    const workout = saveGuestPlan({
      id: 'local-protocol', name: 'Plano teste',
      workouts: [{ name: 'Treino A', exercises: [{ exercise_name: 'Supino', sets: 3, reps: '10' }] }],
    }, { name: 'Maria' }).workouts[0];

    finishGuestWorkout(workout.id, {
      duration_seconds: 600,
      performance: { 0: [{ weight: 0, reps: 10, rpe: 7 }] },
      partial: true,
    });

    const [entry] = getGuestDashboard().history;
    expect(entry.partial).toBe(true);
    expect(entry.total_volume).toBe(0);
    expect(entry.workout_sets_logs[0].rpe).toBe(7);
  });
});

describe('guest lifecycle persistence', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage());
    vi.stubGlobal('sessionStorage', createStorage());
  });

  it('persists profile changes across a fresh read', () => {
    saveGuestProfile({ name: 'Maria', weight: 68 });
    expect(getGuestProfile()).toMatchObject({ name: 'Maria', weight: 68, is_admin: false });
  });

  it('creates a complete local plan and hydrates the dashboard after reload', () => {
    const dashboard = saveGuestPlan({
      id: 'local-protocol',
      name: 'Plano teste',
      workouts: [{
        name: 'Treino A',
        exercises: [{ exercise_name: 'Supino', sets: 3, reps: '10' }],
      }],
    }, { name: 'Maria', primary_goal: 'hypertrophy' });

    expect(dashboard.workouts[0].exercises).toHaveLength(1);
    expect(localStorage.getItem(GUEST_DASHBOARD_KEY)).not.toBeNull();
    expect(getGuestDashboard()).toMatchObject({
      folders: [{ name: 'Plano teste' }],
      workouts: [{ name: 'Treino A', exercises_count: 1 }],
      profile: { name: 'Maria', onboarding_completed: true },
    });
  });

  it('uses a complete six-exercise fallback when a protocol has no workouts', () => {
    const dashboard = saveGuestPlan({ id: 'empty', name: 'Plano local' }, {});
    expect(dashboard.workouts).toHaveLength(1);
    expect(dashboard.workouts[0].exercises).toHaveLength(6);
  });

  it('treats a new guest without a plan as an empty state, not an error', () => {
    expect(getGuestDashboard()).toMatchObject({ workouts: [], folders: [], stats: { sessions: 0 } });
  });

  it('supports preparation, reload, keep/discard and local workout history', () => {
    const dashboard = saveGuestPlan({
      name: 'Plano player',
      workouts: [{
        name: 'Treino local',
        exercises: [
          { exercise_name: 'Supino', weight: 10, reps: '10' },
          { exercise_name: 'Remada', weight: 12, reps: '12' },
        ],
      }],
    }, {});
    const workoutId = dashboard.workouts[0].id;
    const base = getGuestWorkout(workoutId);
    const reordered = [base.exercises[1], base.exercises[0]];
    updateGuestWorkoutExercises(workoutId, reordered);
    expect(getGuestWorkout(workoutId).exercises.map((exercise: any) => exercise.exercise_name_snapshot))
      .toEqual(['Remada', 'Supino']);

    const session = getOrCreateGuestWorkoutSession(workoutId);
    localStorage.setItem(`workout_continuity_state_${session.historyId}`, JSON.stringify({
      currentIndex: 1,
      currentSet: 2,
      workoutPerformance: { 1: [{ weight: 20, reps: 8, rpe: 9, rest_time: 75 }] },
    }));
    expect(getOrCreateGuestWorkoutSession(workoutId)).toEqual(session);

    const discardedDraft = reordered.map((exercise: any) => ({ ...exercise, weight: 99 }));
    localStorage.setItem(`workout_session_temp_${workoutId}`, JSON.stringify(discardedDraft));
    localStorage.removeItem(`workout_session_temp_${workoutId}`);
    expect(getGuestWorkout(workoutId).exercises[0].weight).toBe(12);

    updateGuestWorkoutExercises(workoutId, discardedDraft);
    expect(getGuestWorkout(workoutId).exercises[0].weight).toBe(99);
    finishGuestWorkout(workoutId, { duration_minutes: 30, performance: { 0: [{ weight: 99, reps: 8, rpe: 9 }] } });
    expect(getGuestDashboard()).toMatchObject({ stats: { sessions: 1 } });
    expect(getGuestDashboard().history).toHaveLength(1);
  });

  it('isolates sequential workout sessions and normalizes seconds, volume and completion fields', () => {
    const dashboard = saveGuestPlan({ workouts: [
      { name: 'Ficha A', exercises: [{ exercise_name: 'Supino', weight: 20, reps: '12' }] },
      { name: 'Ficha B', exercises: [{ exercise_name: 'Prancha', weight: 0, reps: '30' }] },
    ] }, {});
    const [first, second] = dashboard.workouts;
    const firstSession = getOrCreateGuestWorkoutSession(first.id);
    const secondSession = getOrCreateGuestWorkoutSession(second.id);
    expect(firstSession.historyId).not.toBe(secondSession.historyId);
    expect(getGuestWorkout(first.id).exercises[0].exercise_name_snapshot).toBe('Supino');
    expect(getGuestWorkout(second.id).exercises[0].exercise_name_snapshot).toBe('Prancha');

    finishGuestWorkout(first.id, {
      duration_seconds: 84,
      performance: { 0: [{ weight: 20, reps: 12, rpe: 8, rest_time: 60 }] },
    });
    const completed = getGuestDashboard().history[0];
    expect(completed).toMatchObject({
      category_id: first.id,
      workout_id: first.id,
      duration_minutes: 1,
      total_volume: 240,
    });
    expect(completed.workout_sets_logs[0]).toMatchObject({ weight_achieved: 20, reps_achieved: 12 });
    expect(localStorage.getItem(`guest_workout_session_${first.id}`)).toBeNull();
    expect(getOrCreateGuestWorkoutSession(second.id)).toEqual(secondSession);
  });

  it('persists only supplied completed sets and marks a confirmed partial session', () => {
    const dashboard = saveGuestPlan({ workouts: [{
      name: 'Ficha parcial',
      exercises: [{ exercise_name: 'Supino', sets: 3 }, { exercise_name: 'Remada', sets: 3 }],
    }] }, {});
    const workoutId = dashboard.workouts[0].id;
    finishGuestWorkout(workoutId, {
      duration_seconds: 45,
      partial: true,
      performance: { 0: [{ weight: 20, reps: 10, rpe: 8 }] },
    });
    const history = getGuestDashboard().history[0];
    expect(history).toMatchObject({ workout_id: workoutId, partial: true });
    expect(history.workout_sets_logs).toHaveLength(1);
    expect(history.workout_sets_logs[0]).toMatchObject({ exercise_name: 'Supino', set_number: 1 });
  });

  it('invalidates a legacy continuity state that belongs to another workout', () => {
    const dashboard = saveGuestPlan({ workouts: [{
      name: 'Ficha segura',
      exercises: [{ exercise_name: 'Supino', sets: 3 }],
    }] }, {});
    const workoutId = dashboard.workouts[0].id;
    const session = getOrCreateGuestWorkoutSession(workoutId);
    localStorage.setItem(`workout_continuity_state_${session.historyId}`, JSON.stringify({
      workoutId: 'guest-workout-outra-ficha',
      exerciseIds: ['exercise-from-another-workout'],
      currentIndex: 7,
      completedSetsByExercise: { 0: [0, 8] },
    }));

    expect(validateGuestWorkoutSession(workoutId)).toEqual({ valid: false, reset: true });
    expect(localStorage.getItem(`guest_workout_session_${workoutId}`)).toBeNull();
    expect(localStorage.getItem(`workout_continuity_state_${session.historyId}`)).toBeNull();
    const fresh = getOrCreateGuestWorkoutSession(workoutId);
    expect(fresh).toMatchObject({ workoutId, currentIndex: 0, currentSet: 1 });
  });

  it('does not treat an in-session exercise substitution as a corrupted session', () => {
    // A ficha base (workout.exercises) nunca reflete uma substituição feita
    // durante a sessão — só workout_session_temp_ reflete isso. Reproduz o
    // bug real: convidado substitui um exercício, fecha o app no meio do
    // treino, reabre — a sessão inteira (posição, séries concluídas, a
    // própria substituição) era descartada por "incompatibilidade", porque
    // exercise_id da ficha base (original) não batia com o gravado na
    // continuidade (o substituto).
    const dashboard = saveGuestPlan({ workouts: [{
      name: 'Ficha', exercises: [{ exercise_name: 'Supino reto', exercise_id: 'ex-original', sets: 3 }],
    }] }, {});
    const workoutId = dashboard.workouts[0].id;
    const session = getOrCreateGuestWorkoutSession(workoutId);

    const substituted = [{ ...dashboard.workouts[0].exercises[0], exercise_id: 'ex-substituto', exercise_name_snapshot: 'Crucifixo reto' }];
    saveGuestWorkoutTemp(workoutId, substituted);
    localStorage.setItem(`workout_continuity_state_${session.historyId}`, JSON.stringify({
      workoutId,
      exerciseIds: ['ex-substituto'],
      currentIndex: 0,
      completedSetsByExercise: { 0: [0, 1] },
    }));

    expect(validateGuestWorkoutSession(workoutId)).toEqual({ valid: true, reset: false });
    expect(readGuestWorkoutTemp(workoutId)?.[0].exercise_name_snapshot).toBe('Crucifixo reto');
    expect(localStorage.getItem(`guest_workout_session_${workoutId}`)).not.toBeNull();
  });

  it('clears every legacy global workout source before opening another guest workout', () => {
    const legacyExercise = [{ exercise_id: 'prancha', weight: 240 }];
    localStorage.setItem('workout-storage', JSON.stringify({ state: {
      currentWorkoutId: 'guest-workout-a', exercises: legacyExercise, currentIndex: 5,
    } }));
    localStorage.setItem('workout_rest_start', '123');
    localStorage.setItem('workout_rest_time_left', '60');
    localStorage.setItem('last_valid_workout', JSON.stringify(legacyExercise));
    localStorage.setItem('workout_session', JSON.stringify(legacyExercise));
    localStorage.setItem('currentExercise', JSON.stringify(legacyExercise[0]));
    localStorage.setItem('rubi_partial_session_guest-workout-a', JSON.stringify(legacyExercise));

    const removed = clearLegacyGuestWorkoutState('guest-workout-b');
    expect(removed).toEqual(expect.arrayContaining([
      'workout-storage', 'workout_rest_start', 'workout_rest_time_left',
      'last_valid_workout', 'workout_session', 'currentExercise',
      'rubi_partial_session_guest-workout-a',
    ]));
    expect(localStorage.getItem('workout-storage')).toBeNull();
  });

  it('migrates A/B/C legacy sessions once while preserving durable plans, order, profile and history', () => {
    saveGuestProfile({ name: 'Maria preservada' });
    const dashboard = saveGuestPlan({ name: 'Plano ABC', workouts: [
      { name: 'Ficha A', exercises: [{ exercise_name: 'Supino A', weight: 0 }, { exercise_name: 'Tríceps A', weight: 0 }] },
      { name: 'Ficha B', exercises: [{ exercise_name: 'Puxada B', weight: 0 }, { exercise_name: 'Rosca B', weight: 0 }] },
      { name: 'Ficha C', exercises: [{ exercise_name: 'Agachamento C', weight: 0 }, { exercise_name: 'Panturrilha C', weight: 0 }] },
    ] }, { name: 'Maria preservada' });
    updateGuestWorkoutExercises(dashboard.workouts[0].id, [
      dashboard.workouts[0].exercises[1], dashboard.workouts[0].exercises[0],
    ]);
    finishGuestWorkout(dashboard.workouts[0].id, {
      duration_seconds: 60,
      performance: { 0: [{ weight: 20, reps: 12, rpe: 8 }] },
    });
    const durableBefore = getGuestDashboard();
    const legacy = JSON.stringify({ currentIndex: 5, exerciseIds: ['prancha'], weight: 240 });
    ['A', 'B', 'C'].forEach(label => {
      localStorage.setItem(`workout_continuity_state_guest-history-${label}`, legacy);
      localStorage.setItem(`guest_workout_session_guest-workout-${label}`, legacy);
      localStorage.setItem(`workout_session_temp_guest-workout-${label}`, legacy);
      localStorage.setItem(`workout_rest_start_guest-workout-${label}`, '1');
      localStorage.setItem(`workout_rest_time_left_guest-workout-${label}`, '60');
      localStorage.setItem(`rubi_partial_session_guest-workout-${label}`, legacy);
    });
    localStorage.setItem('workout-storage', legacy);
    localStorage.setItem('currentExercise', legacy);

    const first = migrateGuestStorage();
    expect(first.applied).toBe(true);
    expect(localStorage.getItem(GUEST_STORAGE_VERSION_KEY)).toBe(String(GUEST_STORAGE_SCHEMA_VERSION));
    expect(first.removedKeys.length).toBeGreaterThan(10);
    expect(getGuestProfile().name).toBe('Maria preservada');
    expect(getGuestDashboard().history).toEqual(durableBefore.history);
    expect(getGuestDashboard().workouts.map((workout: any) => workout.name)).toEqual(['Ficha A', 'Ficha B', 'Ficha C']);
    const [aId, bId, cId] = getGuestDashboard().workouts.map((workout: any) => workout.id);
    expect([aId, bId, cId].map(id => getGuestWorkout(id).exercises.map((exercise: any) =>
      exercise.exercise_name_snapshot))).toEqual([
      ['Tríceps A', 'Supino A'],
      ['Puxada B', 'Rosca B'],
      ['Agachamento C', 'Panturrilha C'],
    ]);
    expect([aId, bId, cId].map(id => getGuestWorkout(id).exercises[0].weight)).toEqual([0, 0, 0]);

    localStorage.setItem(`workout_session_temp_${bId}`, JSON.stringify({
      schemaVersion: GUEST_STORAGE_SCHEMA_VERSION,
      workoutId: cId,
      folderId: getGuestWorkout(cId).folder_id,
      exercises: getGuestWorkout(cId).exercises,
    }));
    expect(readGuestWorkoutTemp(bId)).toBeNull();
    saveGuestWorkoutTemp(aId, getGuestWorkout(aId).exercises);
    expect(readGuestWorkoutTemp(aId)?.[0].exercise_name_snapshot).toBe('Tríceps A');

    const durableAfterFirstRun = JSON.stringify(getGuestDashboard());
    const second = migrateGuestStorage();
    expect(second).toMatchObject({ applied: false, reason: 'schema-current' });
    expect(JSON.stringify(getGuestDashboard())).toBe(durableAfterFirstRun);
    expect(shouldConfirmPartialBeforeTerminalSet({
      requiredSetCounts: [3, 3],
      completedSetsByExercise: { 0: new Set(), 1: new Set([0, 1]) },
      currentIndex: 1,
      currentSetIndex: 2,
    })).toBe(true);
  });

  it('repairs the exact v2 production corruption where A/B/C all contain the C sequence', () => {
    const dashboard = saveGuestPlan({ name: 'Plano produção', workouts: [
      { name: 'Superior Empurrar A', exercises: [{ exercise_name: 'Supino original', weight: 0 }] },
      { name: 'Superior Puxar B', exercises: [{ exercise_name: 'Puxada original', weight: 0 }] },
      { name: 'Pernas C', exercises: [
        { exercise_name: 'Agachamento livre', weight: 0 },
        { exercise_name: 'Leg press', weight: 0 },
        { exercise_name: 'Mesa flexora', weight: 0 },
      ] },
    ] }, { name: 'Perfil mantido' });
    const corrupted = getGuestDashboard();
    const cExercises = corrupted.workouts[2].exercises;
    corrupted.workouts[0].exercises = cExercises;
    corrupted.workouts[1].exercises = cExercises;
    localStorage.setItem(GUEST_DASHBOARD_KEY, JSON.stringify(corrupted));
    localStorage.setItem(GUEST_STORAGE_VERSION_KEY, '3');
    localStorage.setItem('workout-storage', JSON.stringify({ state: {
      currentWorkoutId: corrupted.workouts[0].id,
      exercises: cExercises,
      currentIndex: 5,
      currentSet: 3,
      startTime: Date.now() - 478000,
    } }));
    localStorage.setItem('workout_start_time', String(Date.now() - 478000));
    localStorage.setItem('workoutStartTime', String(Date.now() - 453000));
    localStorage.setItem('startTime', String(Date.now() - 453000));
    corrupted.workouts.forEach((workout: any, index: number) => {
      localStorage.setItem(`guest_workout_session_${workout.id}`, JSON.stringify({
        workoutId: workout.id, historyId: `guest-history-${workout.id}`, startTime: Date.now() - (453000 + index),
      }));
      localStorage.setItem(`workout_continuity_state_guest-history-${workout.id}`, JSON.stringify({
        workoutId: workout.id, exerciseIds: cExercises.map((exercise: any) => exercise.exercise_id), currentIndex: 5,
      }));
      localStorage.setItem(`workout_rest_start_${workout.id}`, String(Date.now() - 10000));
      localStorage.setItem(`workout_timer_${workout.id}`, String(478 - index));
      localStorage.setItem(`workout_elapsed_${workout.id}`, String(453 - index));
    });

    const result = migrateGuestStorage();
    expect(result).toMatchObject({ applied: true, fromVersion: 3, toVersion: GUEST_STORAGE_SCHEMA_VERSION });
    expect(result.repairedWorkoutIds).toEqual([dashboard.workouts[0].id, dashboard.workouts[1].id]);
    const repaired = getGuestDashboard();
    expect(repaired.workouts[0].exercises[0]).toMatchObject({ exercise_name_snapshot: 'Supino reto', weight: 0, sort_order: 1 });
    expect(repaired.workouts[1].exercises[0]).toMatchObject({ exercise_name_snapshot: 'Puxada frontal', weight: 0, sort_order: 1 });
    expect(repaired.workouts[2].exercises[0].exercise_name_snapshot).toBe('Agachamento livre');
    repaired.workouts.forEach((workout: any) => {
      expect(workout.exercises.every((exercise: any) => exercise.category_id === workout.id)).toBe(true);
      expect(workout.exercises.every((exercise: any) => exercise.sets === 3)).toBe(true);
      expect(workout.exercises.every((exercise: any) => exercise.set_count === 3)).toBe(true);
      expect(workout.exercises.every((exercise: any) => exercise.series === 3)).toBe(true);
      expect(workout.exercises.every((exercise: any) => exercise.sets_json.length === 3)).toBe(true);
      expect(localStorage.getItem(`guest_workout_session_${workout.id}`)).toBeNull();
      expect(localStorage.getItem(`workout_rest_start_${workout.id}`)).toBeNull();
      expect(localStorage.getItem(`workout_timer_${workout.id}`)).toBeNull();
      expect(localStorage.getItem(`workout_elapsed_${workout.id}`)).toBeNull();
      const totalSets = getWorkoutSetCount(workout.exercises[0]);
      expect(totalSets).toBe(3);
      expect(decideWorkoutAdvance({
        currentIndex: 0, currentSet: 1, exerciseCount: workout.exercises.length, runtimeSetCount: totalSets,
      })).toMatchObject({ action: 'NEXT_SET', currentSet: 2 });
    });
    expect(localStorage.getItem('workout-storage')).toBeNull();
    expect(localStorage.getItem('workout_start_time')).toBeNull();
    expect(localStorage.getItem('workoutStartTime')).toBeNull();
    expect(localStorage.getItem('startTime')).toBeNull();
    expect(getGuestProfile().name).toBe('Perfil mantido');
    expect(migrateGuestStorage().applied).toBe(false);
  });

  it('preserves a legitimate full-body workout that does not match any push/pull/legs pattern', () => {
    // Nome genérico e exercícios de grupos musculares misturados: nada aqui
    // bate com os regex de push/pull/legs, mas os dados são reais e
    // estruturalmente corretos (category_id de cada exercício aponta para a
    // própria ficha). Reproduz o caso visto ao vivo: um convidado cria um
    // treino full-body pelo Editor manual ou pela Biblioteca, e a migração
    // de integridade o substituía por exercícios fabricados na primeira
    // sessão, mesmo sem nenhuma corrupção real.
    saveGuestPlan({
      name: 'Plano QA', workouts: [{
        name: 'Treino QA',
        exercises: [
          { exercise_name: 'Supino reto', weight: 40 },
          { exercise_name: 'Agachamento livre', weight: 50 },
          { exercise_name: 'Remada baixa', weight: 30 },
          { exercise_name: 'Rosca direta', weight: 15 },
        ],
      }],
    }, { name: 'Atleta QA' });
    localStorage.setItem(GUEST_STORAGE_VERSION_KEY, '0');

    const result = migrateGuestStorage();

    expect(result.applied).toBe(true);
    expect(result.repairedWorkoutIds).toEqual([]);
    const workout = getGuestDashboard().workouts[0];
    expect(workout.exercises.map((exercise: any) => exercise.exercise_name_snapshot)).toEqual([
      'Supino reto', 'Agachamento livre', 'Remada baixa', 'Rosca direta',
    ]);
    expect(workout.exercises.map((exercise: any) => exercise.weight)).toEqual([40, 50, 30, 15]);
  });

  it('preserves an in-session exercise substitution across a migration run', () => {
    // workout_session_temp_ guarda a substituição de exercício feita durante
    // uma sessão (ver WorkoutPreparation.handleStartWorkout: "deixamos essa
    // chave persistida de propósito, o WorkoutPlayer vai lê-la"). Uma
    // limpeza cega por prefixo na migração apagava isso, fazendo o app
    // esquecer a substituição assim que a migração rodasse de verdade —
    // por exemplo, no primeiro carregamento após o navegador ser limpo.
    const dashboard = saveGuestPlan({ name: 'Plano', workouts: [
      { name: 'Treino', exercises: [{ exercise_name: 'Supino reto', weight: 40 }] },
    ] }, { name: 'Atleta' });
    const workoutId = dashboard.workouts[0].id;
    const substituted = [{
      ...dashboard.workouts[0].exercises[0],
      exercise_id: 'exercicio-real-uuid',
      exercise_name_snapshot: 'Crucifixo reto',
    }];
    saveGuestWorkoutTemp(workoutId, substituted);
    localStorage.setItem(GUEST_STORAGE_VERSION_KEY, '0');

    const result = migrateGuestStorage();

    expect(result.applied).toBe(true);
    expect(readGuestWorkoutTemp(workoutId)?.[0].exercise_name_snapshot).toBe('Crucifixo reto');
  });

  it('claims the recovery notice only once per browser session while it remains persisted', () => {
    const notice = { applied: true, fromVersion: 3, toVersion: 4, removedKeys: [], reason: 'recovery' };
    expect(claimGuestStorageMigrationNoticeDisplay(notice)).toBe(true);
    expect(claimGuestStorageMigrationNoticeDisplay(notice)).toBe(false);
    sessionStorage.clear();
    expect(claimGuestStorageMigrationNoticeDisplay(notice)).toBe(true);
  });
});

describe('metadados de séries para comparação histórica',()=>{
  beforeEach(()=>{vi.stubGlobal('localStorage',createStorage());vi.stubGlobal('sessionStorage',createStorage());});
  it('preserva tipos explícitos de séries ativas e arquivadas, sem inferir legado',()=>{
    const dashboard=saveGuestPlan({workouts:[{name:'Treino tipo',exercises:[{exercise_id:'a',exercise_name:'Ex A',sets:2,reps:'10'}]}]},{});
    finishGuestWorkout(dashboard.workouts[0].id,{duration_minutes:5,performance:{0:[{weight:20,reps:10,rpe:8,type:'Trabalho'},{weight:10,reps:10,rpe:6}]},removedExecution:[{exercise:{exercise_id:'b',exercise_name:'B'},sets:[{weight:5,reps:10,rpe:5,set_number:1,type:'Aquecimento',is_warmup:true}]}]});
    const [a,legacy,b]=getGuestDashboard().history[0].workout_sets_logs;
    expect(a.set_type).toBe('Trabalho');expect(legacy).not.toHaveProperty('set_type');expect(b).toMatchObject({set_type:'Aquecimento',is_warmup:true});
  });
});

describe('edição de séries de sessões concluídas (Evolução → Sessões)', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createStorage());
    vi.stubGlobal('sessionStorage', createStorage());
  });

  it('corrige peso, reps e RPE de uma série já registrada', () => {
    const dashboard = saveGuestPlan({
      workouts: [{ name: 'Treino A', exercises: [{ exercise_name: 'Supino', weight: 20, reps: '10' }] }],
    }, {});
    const workoutId = dashboard.workouts[0].id;
    const exerciseId = getGuestWorkout(workoutId).exercises[0].exercise_id;

    finishGuestWorkout(workoutId, {
      duration_minutes: 30,
      performance: { 0: [{ weight: 20, reps: 10, rpe: 7 }] },
    });
    const historyId = getGuestDashboard().history[0].id;

    updateGuestSessionSet(historyId, exerciseId, 1, { weight_achieved: 22.5, reps_achieved: 8, rpe: 9 });

    expect(getGuestDashboard().history[0].workout_sets_logs[0]).toMatchObject({
      weight_achieved: 22.5,
      reps_achieved: 8,
      rpe: 9,
    });
  });

  it('rejeita a sessão ou série inexistente, em vez de informar sucesso', () => {
    expect(() => updateGuestSessionSet('sessao-inexistente', 'ex-1', 1, { weight_achieved: 10 })).toThrow();
  });
});


describe('histórico após alterar a lista da sessão', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', createStorage()); vi.stubGlobal('sessionStorage', createStorage()); });
  it('usa a identidade atual e preserva séries de exercícios removidos', () => {
    const dashboard = saveGuestPlan({ id: 'list-test', name: 'Plano', workouts: [{ name: 'A', exercises: [{ exercise_id: 'old', exercise_name: 'Antigo', sets: 2, reps: '10' }] }] }, { name: 'Maria' });
    const workout = dashboard.workouts[0];
    finishGuestWorkout(workout.id, { duration_seconds: 600, exercises: [{ exercise_id: 'new', exercise_name_snapshot: 'Novo' }], performance: {0: [{weight:50,reps:8,rpe:7}]}, removedExecution: [{exercise:{exercise_id:'old',exercise_name:'Antigo'},sets:[{set_number:2,weight:30,reps:10,rpe:8,rest_time:90}]}] });
    const history = getGuestDashboard().history[0];
    expect(history.workout_sets_logs.map((set: any) => set.exercise_id)).toEqual(['new','old']);
    expect(history.workout_sets_logs[1].set_number).toBe(2);
    expect(history.total_volume).toBe(700);
  });
});

it('cria uma nova ficha mantendo original e histórico local', async () => {
  vi.stubGlobal('localStorage', createStorage());
  const { createGuestWorkout } = await import('./guestPersistence');
  const original = saveGuestPlan({ name: 'Plano', workouts: [{ name: 'Original', exercises: [
    { exercise_id: 'supino', exercise_name: 'Supino', sets: 1, weight: 30 },
  ] }] }, { name: 'Maria' }).workouts[0];
  finishGuestWorkout(original.id, { exercises: original.exercises,
    performance: { 0: [{ weight: 35, reps: 8 }] }, duration_seconds: 60 });
  const before = getGuestDashboard();
  const copy = createGuestWorkout({ name: 'Nova', folder_id: original.folder_id,
    exercises: [{ exercise_id: 'remada', exercise_name: 'Remada', sets: 1, weight: 40 }] });
  const after = getGuestDashboard();
  expect(copy.id).not.toBe(original.id);
  expect(after.workouts.find((w: any) => w.id === original.id)).toEqual(before.workouts.find((w: any) => w.id === original.id));
  expect(after.history).toEqual(before.history);
  expect(after.workouts).toHaveLength(2);
});
