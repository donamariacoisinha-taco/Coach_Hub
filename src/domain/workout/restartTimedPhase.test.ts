import {describe,it,expect} from 'vitest';
import {initialHybridClock,resumeHybridClock,tickHybridClock,pauseHybridClock,restartHybridClock,hybridProgress,timedExecutionTotals,moveHybridClock,type HybridPhase} from './hybrid15';
import {accrueHiitEnergy,discardCurrentHiitEnergy,zeroHiitEnergy,plannedHiitEnergy} from './hiit15Energy';
const phases:HybridPhase[]=[{id:'a',kind:'work',name:'A',seconds:30,instruction:''},{id:'b',kind:'work',name:'B',seconds:60,instruction:''},{id:'c',kind:'rest',name:'C',seconds:30,instruction:''}];
describe('reiniciar somente fase atual',()=>{
 it('mantém índice, estado de execução e estações anteriores, inclusive na primeira fase',()=>{
  let c=resumeHybridClock(initialHybridClock(phases),phases,0);
  c=tickHybridClock(c,phases,45000);
  expect(c.completedWork).toEqual(['a']);expect(c.index).toBe(1);expect(c.remainingMs).toBe(45000);
  c=restartHybridClock(c,phases,48000);
  expect(c).toMatchObject({index:1,remainingMs:60000,endAt:108000,completedWork:['a']});
  expect(hybridProgress(c,phases)).toBe(30);
  c=tickHybridClock(c,phases,108000);expect(c.completedWork).toEqual(['a','b']);
  expect(c.index).toBe(2);expect(c.remainingMs).toBe(30000);
 });
 it('permanece pausado, reiniciar novamente não duplica nem altera outras etapas',()=>{
  let c=resumeHybridClock(initialHybridClock(phases),phases,0);
  c=pauseHybridClock(c,phases,5000);expect(c.remainingMs).toBe(25000);
  c=restartHybridClock(c,phases,5000);expect(c.index).toBe(0);expect(c.endAt).toBeNull();expect(c.remainingMs).toBe(30000);
  expect(restartHybridClock(c,phases,20000)).toEqual(c);
  expect(tickHybridClock(c,phases,30000)).toEqual(c);
 });
 it('retira a energia apenas da tentativa atual, sem duplicar tempo/kcal quando repetir',()=>{
  let c=resumeHybridClock(initialHybridClock(phases),phases,0);
  let e=accrueHiitEnergy(zeroHiitEnergy(),c,phases,45000,'moderate');
  c=tickHybridClock(c,phases,45000);expect(e.seconds).toBe(45);
  e=discardCurrentHiitEnergy(e,c,phases,'moderate');
  c=restartHybridClock(c,phases,45000);
  expect(e).toEqual(plannedHiitEnergy(phases.slice(0,1),'moderate'));
  e=accrueHiitEnergy(e,c,phases,105000,'moderate');
  expect(e).toEqual(plannedHiitEnergy(phases.slice(0,2),'moderate'));
  expect(tickHybridClock(c,phases,105000).completedWork).toEqual(['a','b']);
 });

 it('contabiliza só execução efetiva por tipo de fase, sem pausas, saltos e repetição após reiniciar',()=>{
  let c=resumeHybridClock(initialHybridClock(phases),phases,0);
  c=tickHybridClock(c,phases,12000);
  c=pauseHybridClock(c,phases,12000);
  expect(timedExecutionTotals(c)).toEqual({activeSeconds:12,recoverySeconds:0});
  c=moveHybridClock(c,phases,1,25000);
  expect(timedExecutionTotals(c)).toEqual({activeSeconds:12,recoverySeconds:0});
  c=resumeHybridClock(c,phases,25000);
  c=tickHybridClock(c,phases,35000);
  c=restartHybridClock(c,phases,35000);
  expect(timedExecutionTotals(c)).toEqual({activeSeconds:12,recoverySeconds:0});
  c=tickHybridClock(c,phases,100000);
  expect(timedExecutionTotals(c)).toEqual({activeSeconds:72,recoverySeconds:5});
 });
});
