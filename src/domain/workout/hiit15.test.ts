import { describe, expect, it } from 'vitest';
import { defaultHiitPreference, enrichHiitExercise, estimateHiitCalories, HIIT_ALTERNATIVES, HIIT_LEVELS, HIIT_STANDARD, hiitPlan, readHiitHistory, readHiitPreference, saveHiitPreference, saveHiitSession } from './hiit15';
import { hybridDuration, initialHybridClock, moveHybridClock, pauseHybridClock, resumeHybridClock, tickHybridClock } from './hybrid15';
import type { Exercise } from '../../types';

describe('HIIT 15', () => {
  for (const level of HIIT_LEVELS) {
    it('preserva 3+10+2 minutos e 10 estações em ' + level.label, () => {
      const phases = hiitPlan(level.id);
      expect(hybridDuration(phases)).toBe(900);
      expect(phases.filter(p => p.kind === 'warmup').reduce((n, p) => n + p.seconds, 0)).toBe(180);
      expect(phases.filter(p => p.kind === 'cooldown').reduce((n, p) => n + p.seconds, 0)).toBe(120);
      expect(phases.filter(p => p.kind === 'work').map(p => p.seconds)).toEqual(Array(10).fill(level.work));
      expect(phases.filter(p => p.kind === 'rest').map(p => p.seconds)).toEqual(Array(10).fill(level.rest));
      expect(phases.filter(p => p.kind === 'work').map(p => p.name)).toEqual([...HIIT_STANDARD, ...HIIT_STANDARD].map(e => e.name));
    });
  }
  it('substitui a estação nas duas voltas sem alterar a duração', () => {
    const replacement = [...HIIT_STANDARD];
    replacement[1] = HIIT_ALTERNATIVES[1];
    const phases = hiitPlan('high', replacement);
    expect(phases.filter(p => p.kind === 'work' && p.station === 2).map(p => p.name)).toEqual(['Burpee sem salto', 'Burpee sem salto']);
    expect(hybridDuration(phases)).toBe(900);
  });
  it('distingue fases puladas de completas e pausa sem descontar tempo', () => {
    const phases = hiitPlan('high');
    let clock = resumeHybridClock(initialHybridClock(phases), phases, 0);
    clock = tickHybridClock(clock, phases, 180000);
    expect(clock.index).toBe(3);
    clock = pauseHybridClock(clock, phases, 185000);
    expect(clock.remainingMs).toBe(35000);
    clock = tickHybridClock(clock, phases, 190000);
    expect(clock.remainingMs).toBe(35000);
    clock = moveHybridClock(clock, phases, 1, 191000);
    expect(clock.completedWork).toHaveLength(0);
    expect(phases[clock.index].kind).toBe('rest');
  });
  it('só utiliza mídia do mesmo movimento identificado sem ambiguidade', () => {
    const base = HIIT_STANDARD[1];
    const another = { ...base, id: 'other', name: 'Burpee sem salto', video_url: '/incorrect.mp4' } as Exercise;
    const exact = { ...base, id: 'exact', name: 'Burpees', video_url: '/correct.mp4' } as Exercise;
    expect(enrichHiitExercise(base, [another]).video_url).toBeUndefined();
    expect(enrichHiitExercise(base, [another, exact]).video_url).toBe('/correct.mp4');
    expect(enrichHiitExercise(base, [exact, { ...exact, id: 'ambiguous' }]).video_url).toBeUndefined();
  });
  it('persiste ficha e histórico por usuário sem misturar Híbrido 15', () => {
    const map = new Map<string, string>();
    const storage = { getItem: (key: string) => map.get(key) ?? null, setItem: (key: string, value: string) => { map.set(key, value); } };
    const edited = defaultHiitPreference();
    edited.level = 'veryHigh';
    edited.stations[0] = HIIT_ALTERNATIVES[0];
    saveHiitPreference(storage, 'owner-1', edited);
    expect(readHiitPreference(storage, 'owner-1')).toEqual(edited);
    expect(readHiitPreference(storage, 'owner-2')).toEqual(defaultHiitPreference());
    const record = { id: 'session-1', completedAt: '2026-12-26T00:00:00Z', level: 'veryHigh' as const, names: edited.stations.map(s => s.name), completedStations: 8, status: 'partial' as const, effort: 7 };
    saveHiitSession(storage, 'owner-1', record); saveHiitSession(storage, 'owner-1', record);
    expect(readHiitHistory(storage, 'owner-1')).toEqual([record]);
    expect(readHiitHistory(storage, 'owner-2')).toEqual([]);
    expect([...map.keys()].every(k => k.startsWith('kyron:hiit15:'))).toBe(true);
  });
  it('estima faixa de gasto por peso sem prometer equivalência', () => {
    expect(estimateHiitCalories('high', 89)).toEqual([140, 187]);
    expect(estimateHiitCalories('high', 0)).toBeUndefined();
    expect(estimateHiitCalories('veryHigh', NaN)).toBeUndefined();
  });
});
