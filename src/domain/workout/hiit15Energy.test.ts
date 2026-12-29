import {describe,it,expect} from 'vitest';
import {accrueHiitEnergy,estimateActiveHiitCalories,hasPersonalRestingEstimate,plannedHiitEnergy,zeroHiitEnergy} from './hiit15Energy';
import {hiitPlan} from './hiit15';
import {initialHybridClock,resumeHybridClock,tickHybridClock,moveHybridClock,pauseHybridClock} from './hybrid15';
describe('Calorias ativas estimadas HIIT 15',()=>{
 it('acumula somente tempo em execução e separa saltos/pausas do progresso programado',()=>{
  const phases=hiitPlan('high');
  let c=resumeHybridClock(initialHybridClock(phases),phases,0);
  let e=accrueHiitEnergy(zeroHiitEnergy(),c,phases,5000,'high');
  expect(e.seconds).toBe(5);
  c=pauseHybridClock(c,phases,5000);
  expect(accrueHiitEnergy(e,c,phases,180000,'high')).toEqual(e);
  c=moveHybridClock(c,phases,1,180000);
  expect(accrueHiitEnergy(e,c,phases,190000,'high')).toEqual(e);
  c=resumeHybridClock(c,phases,190000);
  e=accrueHiitEnergy(e,c,phases,200000,'high');
  expect(e.seconds).toBe(15);
  c=tickHybridClock(c,phases,200000);
  expect(accrueHiitEnergy(e,c,phases,200000,'high')).toEqual(e);
 });
 it('integra travessia natural de fases e nunca ultrapassa duração restante',()=>{
  const phases=hiitPlan('veryHigh'), c=resumeHybridClock(initialHybridClock(phases),phases,0);
  expect(accrueHiitEnergy(zeroHiitEnergy(),c,phases,999999,'veryHigh')).toEqual(plannedHiitEnergy(phases,'veryHigh'));
  expect(plannedHiitEnergy(phases,'veryHigh').seconds).toBe(900);
 });
 it('usa peso e intensidade, sexo apenas quando idade e altura permitem estimar metabolismo',()=>{
  const e=plannedHiitEnergy(hiitPlan('high'),'high');
  expect(estimateActiveHiitCalories(e,{weightKg:0})).toBeUndefined();
  expect(estimateActiveHiitCalories(e,{weightKg:89,sex:'male'})).toEqual(estimateActiveHiitCalories(e,{weightKg:89}));
  const male={weightKg:89,age:49,heightCm:181,sex:'male' as const};
  const female={...male,sex:'female' as const};
  expect(hasPersonalRestingEstimate(male)).toBe(true);
  expect(estimateActiveHiitCalories(e,male)).not.toEqual(estimateActiveHiitCalories(e,female));
  expect(estimateActiveHiitCalories(zeroHiitEnergy(),male)).toEqual([0,0]);
  const mod=estimateActiveHiitCalories(plannedHiitEnergy(hiitPlan('moderate'),'moderate'),male)!;
  expect(estimateActiveHiitCalories(e,male)![0]).toBeGreaterThan(mod[0]);
  expect(estimateActiveHiitCalories(e,{weightKg:100})![0]).toBeGreaterThan(estimateActiveHiitCalories(e,{weightKg:70})![0]);
 });
});
