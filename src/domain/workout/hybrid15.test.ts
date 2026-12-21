import { describe, expect, it } from 'vitest';
import { hybridPlan, hybridDuration, initialHybridClock, resumeHybridClock, tickHybridClock, pauseHybridClock, moveHybridClock, hybridRounds, readHybridHistory, saveHybridSession, type HybridSession } from './hybrid15';
describe('Híbrido 15', () => {
  it.each([[1, false, 25], [2, false, 30], [3, false, 35], [4, false, 40], [4, true, 35]] as const)('semana %i (alternativa %s): exatamente 900 s', (week, alternative, work) => {
    const phases = hybridPlan(week, alternative);
    expect(hybridDuration(phases)).toBe(900);
    expect(phases.filter(p => p.kind === 'work').map(p => p.seconds)).toEqual(Array(10).fill(work));
    expect(phases.filter(p => p.kind === 'rest').map(p => p.seconds)).toEqual(Array(10).fill(60 - work));
    expect(phases.filter(p => p.kind === 'round-break').map(p => p.seconds)).toEqual([60]);
    expect(phases.filter(p => p.kind === 'warmup').reduce((n,p) => n+p.seconds,0)).toBe(120);
    expect(phases.filter(p => p.kind === 'cooldown').reduce((n,p) => n+p.seconds,0)).toBe(120);
  });
  it('avança precisamente e conclui duas voltas', () => {
    const phases = hybridPlan(1);
    const start = resumeHybridClock(initialHybridClock(phases), phases, 1000);
    expect(tickHybridClock(start, phases, 121000).index).toBe(3);
    const end = tickHybridClock(start, phases, 901000);
    expect(end.index).toBe(phases.length);
    expect(end.completedWork).toHaveLength(10);
    expect(hybridRounds(end.completedWork)).toBe(2);
    expect(end.endAt).toBeNull();
  });
  it('pausa e retoma sem consumir tempo durante a pausa', () => {
    const phases = hybridPlan(1);
    let clock = resumeHybridClock(initialHybridClock(phases), phases, 0);
    clock = pauseHybridClock(clock, phases, 10000);
    expect(clock.remainingMs).toBe(30000);
    expect(tickHybridClock(clock, phases, 50000)).toEqual(clock);
    clock = resumeHybridClock(clock, phases, 50000);
    expect(tickHybridClock(clock, phases, 80000).index).toBe(1);
  });
  it('pular não conta estação; voltar permite refazer', () => {
    const phases = hybridPlan(1);
    let clock = resumeHybridClock(initialHybridClock(phases), phases, 0);
    clock = tickHybridClock(clock, phases, 120000);
    clock = moveHybridClock(clock, phases, 1, 125000);
    expect(clock.completedWork).toEqual([]);
    clock = moveHybridClock(clock, phases, -1, 126000);
    clock = tickHybridClock(clock, phases, 151000);
    expect(clock.completedWork).toEqual(['r1-s1-work']);
    clock = moveHybridClock(clock, phases, -1, 152000);
    expect(clock.completedWork).toEqual([]);
  });
  it('persiste por usuário e evita registros duplicados', () => {
    const values = new Map<string,string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key,value); } };
    const session: HybridSession = { id: 'test', completedAt: '2026-12-21T12:00:00Z', week: 1, alternative: false, status: 'partial', stations: ['r1-s1-work'], rounds: 0, effort: 6, reps: {'r1-s1-work': 8}, notes: 'teste', discomfort: false };
    saveHybridSession(storage, 'a', session);
    saveHybridSession(storage, 'a', {...session, effort: 7});
    expect(readHybridHistory(storage, 'a')).toEqual([{...session, effort: 7}]);
    expect(readHybridHistory(storage, 'b')).toEqual([]);
    expect(() => saveHybridSession(storage, '', session)).toThrow();
  });
});
