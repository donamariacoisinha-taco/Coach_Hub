import {describe,it,expect} from 'vitest';
import {garminPlan,GARMIN_MOVES,garminCue,saveGarminSession,readGarminHistory} from './garmin15';
import {initialHybridClock,resumeHybridClock,tickHybridClock,moveHybridClock} from './hybrid15';
describe('Garmin',()=>{
 it('conserva duas voltas com sete exercícios de 60 s e descanso final de 30 s em cada volta',()=>{
  const plan=garminPlan();expect(plan).toHaveLength(16);expect(plan.reduce((n,p)=>n+p.seconds,0)).toBe(900);
  for(const round of [1,2]){
   const phases=plan.filter(p=>p.round===round);expect(phases.slice(0,7).map(p=>p.name)).toEqual(GARMIN_MOVES.map(m=>m.name));expect(phases.slice(0,7).every(p=>p.seconds===60)).toBe(true);expect(phases[7]).toMatchObject({kind:'rest',seconds:30});
  }
 });
 it('não termina antes do descanso final',()=>{
  const p=garminPlan();const c=resumeHybridClock(initialHybridClock(p),p,0);
  expect(tickHybridClock(c,p,870000)).toMatchObject({index:15,remainingMs:30000});
  expect(tickHybridClock(c,p,900000)).toMatchObject({index:16,remainingMs:0,endAt:null});
  expect(tickHybridClock(c,p,900000).completedWork).toHaveLength(14);
 });
 it('pular fase não conta como concluída',()=>{
  const p=garminPlan();const c=resumeHybridClock(initialHybridClock(p),p,0);expect(moveHybridClock(c,p,1,100).completedWork).toEqual([]);
 });
 it('locução muda apenas nos marcos previstos',()=>{const p=garminPlan()[0];expect([60,40,30,15,5,0].map(n=>garminCue(p,n)?.key)).toEqual(['start','start','30','15','5',undefined]);});
 it('histórico separado por pessoa, sem duplicar sessão',()=>{const m=new Map<string,string>();const storage={getItem:(k:string)=>m.get(k)||null,setItem:(k:string,v:string)=>{m.set(k,v)}};const session={id:'id',date:'2026-12-30',elapsedSeconds:900,completedStations:14,effort:5,calories:null};saveGarminSession(storage,'a',session);saveGarminSession(storage,'a',session);expect(readGarminHistory(storage,'a')).toEqual([session]);expect(readGarminHistory(storage,'b')).toEqual([]);});
});
