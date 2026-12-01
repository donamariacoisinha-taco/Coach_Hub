import { describe, expect, it } from 'vitest';
import { replicateCompletedSet } from '../../lib/exercisePrescriptions';
import {
  hasSetNote,
  normalizeSetNote,
  rememberedRepeatUpcoming,
  repeatUpcomingForSession,
  resolveSetNote,
  setNoteStorageKey,
  writeStoredSetNote,
} from './setNote';

describe('nota da série', () => {
  it('guarda o texto por sessão, exercício e série', () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    };
    expect(setNoteStorageKey('h1', 'ex', 2)).toBe('kyron_set_note:h1:ex:2');
    expect(writeStoredSetNote(storage, 'h1', 'ex', 2, '  joelho direito  ')).toBe('joelho direito');
    expect(storage.getItem('kyron_set_note:h1:ex:2')).toBe('joelho direito');
    expect(writeStoredSetNote(storage, 'h1', 'ex', 2, '   ')).toBe('');
    expect(storage.getItem('kyron_set_note:h1:ex:2')).toBeNull();
    expect(hasSetNote('  a ')).toBe(true);
    expect(hasSetNote(' ')).toBe(false);
    expect(normalizeSetNote(null)).toBe('');
  });

  it('prefere a nota local, depois o log e o aparelho', () => {
    expect(resolveSetNote('local', 'banco', 'aparelho')).toBe('local');
    expect(resolveSetNote('  ', 'banco', 'aparelho')).toBe('banco');
    expect(resolveSetNote('', '', 'aparelho')).toBe('aparelho');
  });

  it('não copia a nota quando a carga da série se repete', () => {
    const sets = [
      { weight: 40, reps: 8, rpe: 8, rest_time: 60, note: 'primeira' },
      { weight: 0, reps: 8, rpe: 8, rest_time: 60, note: 'segunda' },
    ];
    const next = replicateCompletedSet(sets, 0, new Set(), true);
    expect(next[1].weight).toBe(40);
    expect(next[1].note).toBe('segunda');
  });
});

describe('repetir nas próximas séries', () => {
  it('começa desligado e só liga quando a pessoa escolhe', () => {
    expect(rememberedRepeatUpcoming(null)).toBe(false);
    expect(rememberedRepeatUpcoming('0')).toBe(false);
    expect(rememberedRepeatUpcoming('1')).toBe(true);
    expect(repeatUpcomingForSession(undefined, false)).toBe(false);
    expect(repeatUpcomingForSession(true, false)).toBe(true);
    expect(repeatUpcomingForSession(false, true)).toBe(false);
  });
});
