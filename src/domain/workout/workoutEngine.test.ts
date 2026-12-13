import { describe, expect, it, vi } from 'vitest';
import { workoutEngine } from './workoutEngine';

describe('workoutEngine.prepareSavePayload', () => {
  it('grava reps, descanso, carga e quantidade a partir de sets_json', () => {
    const [supino, extensora] = workoutEngine.prepareSavePayload([
      {
        exercise_id: 'supino',
        exercise_name: 'Supino',
        reps: '12',
        rest_time: 60,
        weight: 0,
        sets: 3,
        sets_json: [{ reps: '8', weight: 20, rest_time: 90 }],
      },
      {
        exercise_id: 'extensora',
        exercise_name: 'Extensora',
        reps: '12',
        rest_time: 60,
        sets_json: [{ reps: '10', weight: 15, rest_time: 60 }],
      },
    ], 'ficha-1');

    expect(supino).toMatchObject({ reps: '8', rest_time: 90, weight: 20, sets: 1, category_id: 'ficha-1' });
    expect(extensora).toMatchObject({ reps: '10', rest_time: 60, weight: 15, sets: 1 });
  });

  it('não copia a carga do exercício anterior e não compartilha o array de séries', () => {
    const shared = [{ reps: '12', weight: 80, rest_time: 60 }];
    const [agachamento, legPress] = workoutEngine.prepareSavePayload([
      { exercise_id: 'ag', exercise_name: 'Agachamento', sets_json: [{ reps: '8', weight: 80, rest_time: 90 }] },
      { exercise_id: 'leg', exercise_name: 'Leg press', sets_json: [{ reps: '1', weight: 0, rest_time: 60 }] },
      { exercise_id: 'a', exercise_name: 'A', sets_json: shared },
      { exercise_id: 'b', exercise_name: 'B', sets_json: shared },
    ], 'ficha-1');

    expect(agachamento).toMatchObject({ reps: '8', weight: 80 });
    expect(legPress).toMatchObject({ reps: '1', weight: 0 });
    expect(legPress.sets_json).not.toBe(agachamento.sets_json);

    const payload = workoutEngine.prepareSavePayload([
      { exercise_id: 'a', exercise_name: 'A', sets_json: shared },
      { exercise_id: 'b', exercise_name: 'B', sets_json: shared },
    ], 'ficha-1');
    payload[0].sets_json[0].weight = 10;
    expect(payload[1].sets_json[0].weight).toBe(80);
    expect(shared[0].weight).toBe(80);
  });
});

describe('workoutEngine.initializeSession', () => {
  it('resumes a valid partial session', () => {
    const result = workoutEngine.initializeSession({
      history_id: 'history-1',
      start_time: '2026-07-27T10:00:00.000Z',
      current_index: 2,
      current_set: 3,
    }, null);

    expect(result).toEqual({
      historyId: 'history-1',
      startTime: Date.parse('2026-07-27T10:00:00.000Z'),
      currentIndex: 2,
      currentSet: 3,
    });
  });

  it('normalizes invalid restored coordinates', () => {
    const result = workoutEngine.initializeSession({
      history_id: 'history-2',
      start_time: '2026-07-27T10:00:00.000Z',
      current_index: -9,
      current_set: 0,
    }, null);

    expect(result.currentIndex).toBe(0);
    expect(result.currentSet).toBe(1);
  });

  it('normalizes non-numeric restored coordinates', () => {
    const result = workoutEngine.initializeSession({
      history_id: 'history-3',
      current_index: 'invalid',
      current_set: Number.NaN,
    }, null);

    expect(result.currentIndex).toBe(0);
    expect(result.currentSet).toBe(1);
  });

  it('starts a new session from a valid history', () => {
    const result = workoutEngine.initializeSession(null, {
      id: 'history-new',
      created_at: '2026-07-27T11:00:00.000Z',
    } as any);

    expect(result).toEqual({
      historyId: 'history-new',
      startTime: Date.parse('2026-07-27T11:00:00.000Z'),
      currentIndex: 0,
      currentSet: 1,
    });
  });

  it('rejects a new history without an id', () => {
    expect(() => workoutEngine.initializeSession(null, { id: '' } as any))
      .toThrow('ID do Histórico Ausente');
  });

  it('rejects initialization without partial session or new history', () => {
    expect(() => workoutEngine.initializeSession(null, null))
      .toThrow('Histórico Ausente');
  });

  it('falls back to the current time for an invalid date', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-27T12:00:00.000Z'));

    const result = workoutEngine.initializeSession({
      history_id: 'history-invalid-date',
      start_time: 'not-a-date',
    }, null);

    expect(result.startTime).toBe(Date.parse('2026-07-27T12:00:00.000Z'));
    vi.useRealTimers();
  });
});
