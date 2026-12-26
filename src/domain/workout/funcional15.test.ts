import { describe, expect, it } from 'vitest';
import { FUNCIONAL_STANDARD, FUNCIONAL_ALTERNATIVES, FUNCIONAL_LEVELS, FUNCIONAL_CHILD_POSE, FUNCIONAL_TOTAL_SECONDS, defaultFuncionalPreference, funcionalPlan, enrichFuncionalExercise, readFuncionalHistory, readFuncionalPreference, saveFuncionalPreference, saveFuncionalSession } from './funcional15';
import { hybridDuration, initialHybridClock, resumeHybridClock, tickHybridClock, pauseHybridClock, moveHybridClock } from './hybrid15';
import { readHiitHistory, readHiitPreference } from './hiit15';
import type { Exercise } from '../../types';

describe('Funcional 15', () => {
  for (const level of FUNCIONAL_LEVELS) {
    it('preserva os 15 minutos de circuito e o total de 25 em ' + level.label, () => {
      const plan = funcionalPlan(level.id);
      expect(hybridDuration(plan)).toBe(FUNCIONAL_TOTAL_SECONDS);
      expect(hybridDuration(plan)).toBe(1500);
      expect(plan.filter(p => p.kind === 'warmup').reduce((n,p) => n+p.seconds,0)).toBe(300);
      expect(plan.filter(p => p.kind === 'cooldown').reduce((n,p) => n+p.seconds,0)).toBe(300);
      expect(plan.filter(p => p.kind === 'work').map(p => p.seconds)).toEqual(Array(15).fill(level.work));
      expect(plan.filter(p => p.kind === 'rest').map(p => p.seconds)).toEqual(Array(15).fill(level.rest));
      expect(plan.filter(p => p.kind === 'work').map(p => p.name)).toEqual([...FUNCIONAL_STANDARD,...FUNCIONAL_STANDARD,...FUNCIONAL_STANDARD].map(p=>p.name));
      expect(new Set(plan.map(p=>p.id)).size).toBe(plan.length);
      expect(plan.find(p=>p.id==='cool-child')).toMatchObject({kind:'cooldown',seconds:30,movement:FUNCIONAL_CHILD_POSE});
    });
  }
  it('mantém técnica, duração e nível ao substituir estação nas três voltas', () => {
    const stations = [...FUNCIONAL_STANDARD];
    stations[1] = FUNCIONAL_ALTERNATIVES[1];
    const plan=funcionalPlan('veryHigh', stations);
    expect(plan.filter(p=>p.kind==='work'&&p.station===2).map(p=>p.name)).toEqual(Array(3).fill(FUNCIONAL_ALTERNATIVES[1].name));
    expect(plan.filter(p=>p.kind==='work'&&p.station===2).map(p=>p.seconds)).toEqual([45,45,45]);
    expect(hybridDuration(plan)).toBe(1500);
  });
  it('usa relógio monotônico, respeita pausa, não conta estação pulada e termina com 15 completas', () => {
    const plan = funcionalPlan('high');
    let clock=resumeHybridClock(initialHybridClock(plan),plan,0);
    clock=tickHybridClock(clock,plan,300000);
    expect(plan[clock.index].id).toBe('r1-s1-work');
    clock=pauseHybridClock(clock,plan,305000);
    expect(clock.remainingMs).toBe(35000);
    expect(tickHybridClock(clock,plan,310000).remainingMs).toBe(35000);
    clock=moveHybridClock(clock,plan,1,311000);
    expect(clock.completedWork).toHaveLength(0);
    expect(plan[clock.index].kind).toBe('rest');
    const complete = tickHybridClock(resumeHybridClock(initialHybridClock(plan),plan,0),plan,1500000);
    expect(complete.completedWork).toHaveLength(15);
    expect(complete.index).toBe(plan.length);
  });
  it('usa mídia de catálogo apenas para correspondência única e exata', () => {
    const base=FUNCIONAL_STANDARD[1];
    const wrong={...base,id:'similar',name:'Flexão inclinada',video_url:'/incorrect.mp4'} as Exercise;
    const correct={...base,id:'exact',name:'Push-up',video_url:'/correct.mp4'} as Exercise;
    expect(enrichFuncionalExercise(base,[wrong]).video_url).toBeUndefined();
    expect(enrichFuncionalExercise(base,[correct,wrong]).video_url).toBe('/correct.mp4');
    expect(enrichFuncionalExercise(base,[correct,{...correct,id:'duplicate'}]).video_url).toBeUndefined();
  });
  it('guarda ficha e histórico independentes por usuário, sem modificar os outros programas', () => {
    const map = new Map<string,string>();
    const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};
    const edited=defaultFuncionalPreference();
    expect(edited.level).toBe('high');
    edited.level='veryHigh';
    edited.stations[1]=FUNCIONAL_ALTERNATIVES[1];
    saveFuncionalPreference(storage,'owner1',edited);
    expect(readFuncionalPreference(storage,'owner1')).toEqual(edited);
    expect(readFuncionalPreference(storage,'owner2')).toEqual(defaultFuncionalPreference());
    const session={id:'test',completedAt:'2026-12-26T00:00:00Z',level:'high' as const,names:edited.stations.map(s=>s.name),completedStations:14,status:'partial' as const,effort:7};
    saveFuncionalSession(storage,'owner1',session);saveFuncionalSession(storage,'owner1',session);
    expect(readFuncionalHistory(storage,'owner1')).toEqual([session]);
    expect(readFuncionalHistory(storage,'owner2')).toEqual([]);
    expect(readHiitPreference(storage,'owner1').level).toBe('moderate');
    expect(readHiitHistory(storage,'owner1')).toEqual([]);
    expect([...map.keys()].every(k=>k.startsWith('kyron:funcional15:'))).toBe(true);
  });
});
