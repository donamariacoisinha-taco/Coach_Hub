import {describe,expect,it} from 'vitest';
import {hybridPlan,initialHybridClock,moveHybridClock,pauseHybridClock,restartHybridClock,resumeHybridClock,tickHybridClock,timedExecutionTotals,type HybridPhase} from './hybrid15';
import {hiitPlan} from './hiit15';
import {funcionalPlan} from './funcional15';
import {gymplanPlan} from './gymplan15';
import {garminPlan} from './garmin15';
import {moveHybridPlayer,pauseHybridPlayer,syncHybridVideo,tickHybridPlayer} from './hybrid15Media';

function phaseAt(plan:HybridPhase[],index:number){return resumeHybridClock({...initialHybridClock(plan),index,remainingMs:plan[index].seconds*1000},plan,0);}
const plans=[['HIIT',hiitPlan('moderate')],['Funcional',funcionalPlan('high')],['GymPlan',gymplanPlan('veryHigh')],['Garmin',garminPlan()]] as const;

describe('navegação da fase exibida',()=>{
 it.each(plans)('%s: expiração simultânea com avançar não pula a fase seguinte',(_name,plan)=>{
  const i=plan.findIndex(p=>p.kind==='work');const start=phaseAt(plan,i);const end=start.endAt!;
  const visible=tickHybridClock(start,plan,end-1);expect(visible.remainingMs).toBe(1);
  const next=moveHybridClock(visible,plan,1,end,plan[i].id);
  expect(next).toEqual(tickHybridClock(visible,plan,end));expect(next.index).toBe(i+1);
  expect(next.completedWork).toContain(plan[i].id);expect(next.completedWork).not.toContain(plan[i+1].id);
  expect(timedExecutionTotals(next)).toEqual({activeSeconds:plan[i].seconds,recoverySeconds:0});
  // A second action queued against this same render is a no-op.
  expect(moveHybridClock(next,plan,1,end+25,plan[i].id)).toBe(next);
  expect(moveHybridClock(next,plan,-1,end+25,plan[i].id)).toBe(next);
 });
 it.each(plans)('%s: clique legítimo antes da expiração preserva execução parcial sem completar fase',(_name,plan)=>{
  const i=plan.findIndex(p=>p.kind==='work');const start=phaseAt(plan,i);
  const next=moveHybridClock(start,plan,1,5000,plan[i].id);
  expect(next.index).toBe(i+1);expect(next.completedWork).toEqual([]);expect(timedExecutionTotals(next).activeSeconds).toBe(5);
  // A click after an actual new render targets the new phase normally.
  expect(moveHybridClock(next,plan,1,5010,plan[i+1].id).index).toBe(i+2);
 });
 it('voltar no limite é relativo à fase exibida e permite refazer',()=>{
  const plan=garminPlan();const i=1;const start=phaseAt(plan,i);const next=moveHybridClock(start,plan,-1,start.endAt!,plan[i].id);
  expect(next.index).toBe(0);expect(next.completedWork).toEqual([]);expect(timedExecutionTotals(next).activeSeconds).toBe(60);
  expect(next.remainingMs).toBe(plan[0].seconds*1000);
 });
 it('última fase conclui apenas uma vez, e ações antigas não reabrem resumo',()=>{
  const plan=garminPlan();const i=plan.length-1;const start=phaseAt(plan,i);const next=moveHybridClock(start,plan,1,start.endAt!,plan[i].id);
  expect(next.index).toBe(plan.length);expect(next.endAt).toBeNull();expect(next.remainingMs).toBe(0);
  expect(moveHybridClock(next,plan,-1,50000,plan[i].id)).toBe(next);
 });
 it('pausa/reinício mantêm cronômetro e a mudança de fase preserva pausa e ledger',()=>{
  const plan=hiitPlan('moderate');const i=plan.findIndex(p=>p.kind==='work');const start=phaseAt(plan,i);
  const paused=pauseHybridClock(start,plan,5000);const restarted=restartHybridClock(paused,plan,7000);
  const next=moveHybridClock(restarted,plan,1,9000,plan[i].id);
  expect(next.index).toBe(i+1);expect(next.endAt).toBeNull();expect(timedExecutionTotals(next)).toEqual({activeSeconds:0,recoverySeconds:0});
 });
});

describe('transições do Híbrido com relógio e vídeo',()=>{
 it('contabiliza recuperação efetiva entre ticks antes do clique de avanço',()=>{
  const plan=hybridPlan(1);const i=plan.findIndex(p=>p.kind==='rest');const start=phaseAt(plan,i);
  const next=moveHybridPlayer(start,plan,1,5000,plan[i].id);
  expect(next.index).toBe(i+1);expect(timedExecutionTotals(next)).toEqual({activeSeconds:0,recoverySeconds:5});
 });
 it('não pula o vídeo seguinte se o descanso terminar no mesmo instante; não conta atraso como movimento',()=>{
  const plan=hybridPlan(1);const i=plan.findIndex(p=>p.kind==='rest');const start=phaseAt(plan,i);const now=start.endAt!+5000;
  const next=moveHybridPlayer(start,plan,1,now,plan[i].id);
  expect(next).toEqual(tickHybridPlayer(start,plan,now));expect(next.index).toBe(i+1);
  expect(next.remainingMs).toBe(plan[i+1].seconds*1000);expect(next.endAt).toBe(now+next.remainingMs);
  expect(timedExecutionTotals(next)).toEqual({activeSeconds:0,recoverySeconds:plan[i].seconds});
  expect(moveHybridPlayer(next,plan,1,now+10,plan[i].id)).toBe(next);
 });
 it('não usa tempo de carregamento de vídeo em avanço manual',()=>{
  const plan=hybridPlan(1);const start=phaseAt(plan,0);const partial=syncHybridVideo(start,plan,plan[0].id,3,false,3000);
  const next=moveHybridPlayer(partial,plan,1,100000,plan[0].id);
  expect(next.index).toBe(1);expect(timedExecutionTotals(next).activeSeconds).toBe(3);
 });
 it('callbacks atrasados em pausa não mudam cronômetro/ledger; retomada reconcilia uma só vez',()=>{
  const plan=hybridPlan(1);const phase=plan[0];let c=phaseAt(plan,0);
  c=syncHybridVideo(c,plan,phase.id,3,false,3000);c=pauseHybridPlayer(c,plan,3000);
  expect(c.remainingMs).toBe(37000);expect(timedExecutionTotals(c).activeSeconds).toBe(3);
  expect(syncHybridVideo(c,plan,phase.id,5,false,10000)).toBe(c);
  expect(syncHybridVideo(c,plan,phase.id,40,true,10001)).toBe(c);
  c=resumeHybridClock(c,plan,11000);c=syncHybridVideo(c,plan,phase.id,5,false,13000);
  expect(c.remainingMs).toBe(35000);expect(timedExecutionTotals(c).activeSeconds).toBe(5);
  expect(syncHybridVideo(c,plan,phase.id,4,false,14000)).toBe(c);
  expect(syncHybridVideo(c,plan,phase.id,5,false,15000)).toBe(c);
  c=syncHybridVideo(c,plan,phase.id,40,true,50000);expect(c.index).toBe(1);
  expect(timedExecutionTotals(c).activeSeconds).toBe(40);expect(syncHybridVideo(c,plan,phase.id,40,true,51000)).toBe(c);
 });
});
