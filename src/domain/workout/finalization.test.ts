import {describe,it,expect} from 'vitest';
import {collectedCompletedRows,equivalentVolume,hasAmbiguousCompletedIdentity,validReview} from './finalization';
describe('Finalização',()=>{
 const ex=[{id:'a',exercise_id:'b',exercise_name:'B'},{id:'c',exercise_id:'c'}];
 const rows=collectedCompletedRows(ex,{0:[{weight:20,reps:10,rpe:8},{weight:40,reps:10}],1:[{weight:90,reps:10}]},{0:[0],1:[]},[{exercise:{exercise_id:'d'},sets:[{set_number:2,weight:5,reps:10,rest_time_actual:0}]}]);
 it('conta somente confirmadas, incluindo arquivadas e numeração exata',()=>{expect(rows.map(r=>[r.exerciseId,r.setNumber,r.weight*r.reps])).toEqual([['b',1,200],['d',2,50]]);expect(rows[1].restActual).toBe(0)});
 it('exige a mesma série e identidade e uma sessão completa de comparação',()=>{
  expect(equivalentVolume(rows,[{exercise_id:'a',set_number:1,weight_achieved:20,reps_achieved:10}])).toBeUndefined();
  expect(equivalentVolume(rows,[{exercise_id:'b',set_number:1,weight_achieved:10,reps_achieved:10},{exercise_id:'d',set_number:2,weight_achieved:5,reps_achieved:10}])).toEqual({current:250,previous:150,pct:100/150*100});
  expect(equivalentVolume(rows,[{exercise_id:'b',set_number:1,weight_achieved:10,reps_achieved:10},{exercise_id:'b',set_number:1,weight_achieved:20,reps_achieved:10},{exercise_id:'d',set_number:2,weight_achieved:5,reps_achieved:10}])).toBeUndefined();
 });
 it('valida correções sem aceitar séries novas, descanso inventado ou IDs ambíguos',()=>{
  expect(validReview(rows,rows.map((r,i)=>i===0?{...r,weight:22}:r))).toBe(true);
  expect(validReview(rows,rows.map((r,i)=>i===0?{...r,restActual:10}:r))).toBe(false);
  expect(validReview(rows,rows.map((r,i)=>i===0?{...r,reps:0}:r))).toBe(false);
  expect(hasAmbiguousCompletedIdentity([...rows,rows[0]])).toBe(true);
 });
});
