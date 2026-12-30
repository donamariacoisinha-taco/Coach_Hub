import {describe,expect,it} from 'vitest';
import {garminProfileAge,garminProfileSex,normalizeGarminHeight,garminRestingKcal,garminRelativeIntensity,estimateGarminActiveCalories} from './garminEnergy';
import {estimateActiveHiitCalories} from './hiit15Energy';
const p={weightKg:90,heightCm:180,age:45,sex:'male' as const};
const work={seconds:60,lowMetSeconds:240,highMetSeconds:360};
describe('Estimativa Garmin com base no Compendium',()=>{
 it('normaliza metros e centímetros, idade/sexo reais, e não assume campos ausentes',()=>{
  expect(normalizeGarminHeight(1.81)).toBe(181);expect(normalizeGarminHeight(181)).toBe(181);expect(normalizeGarminHeight(0)).toBeUndefined();
  expect(garminProfileSex('Masculino')).toBe('male');expect(garminProfileSex('Feminino')).toBe('female');expect(garminProfileSex('não informado')).toBeUndefined();
  expect(garminProfileAge(45)).toBe(45);expect(garminProfileAge(undefined)).toBeUndefined();
  expect(garminRelativeIntensity(work,{weightKg:90,heightCm:180})).toBeUndefined();
 });
 it('reproduz as equações de repouso e correção dos METs em ambos os sexos',()=>{
  expect(garminRestingKcal(p)).toBeCloseTo(1900.736,3);
  const relative=garminRelativeIntensity(work,p)!;expect(relative[0]).toBeCloseTo(4.772888,5);expect(relative[1]).toBeCloseTo(7.159332,5);
  const f={sex:'female' as const,heightCm:165,weightKg:65,age:40};
  expect(garminRestingKcal(f)).toBeCloseTo(1394.8765,3);
  expect(garminRelativeIntensity(work,f)![0]).toBeCloseTo(4.69719,5);
 });
 it('altura altera o esforço relativo sem alterar faixa padrão selecionada',()=>{
  const short=garminRelativeIntensity(work,{...p,heightCm:160})!,tall=garminRelativeIntensity(work,{...p,heightCm:200})!;
  expect(short[0]).toBeGreaterThan(tall[0]);expect(short[1]).toBeGreaterThan(tall[1]);
 });
 it('energia ativa desconta repouso uma vez e conserva fallback sem dados completos',()=>{
  const t={seconds:600,lowMetSeconds:2400,highMetSeconds:3600};
  expect(estimateGarminActiveCalories(t,p)).toEqual([50,81]);
  expect(estimateGarminActiveCalories(t,{weightKg:90})).toEqual(estimateActiveHiitCalories(t,{weightKg:90}));
  expect(estimateGarminActiveCalories(t,{heightCm:180})).toBeUndefined();
 });
});
