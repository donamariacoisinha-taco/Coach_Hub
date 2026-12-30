import {describe,expect,it} from 'vitest';
import {moveSessionExercise,preserveTemplateOrder,isSessionOrderChanged} from './sessionExerciseOrder';
import {SetType,type WorkoutExercise} from '../../types';
const row=(id:string,order:number)=>({id,exercise_id:id,exercise_name:id,category_id:'test',order,sort_order:order-1,sets:2,reps:'12',weight:17.5,rest_time:45,sets_json:[{reps:'12',weight:17.5,rest_time:45,type:SetType.NORMAL}]}) as WorkoutExercise;
describe('ordem temporária de ficha',()=>{
 const original=[row('a',1),row('b',2),row('c',3)];
 it('reordena sem mutar original nem perder dados/prescrição',()=>{
  const session=moveSessionExercise(original,2,0);
  expect(session.map(x=>x.id)).toEqual(['c','a','b']);
  expect(session.map(x=>x.order)).toEqual([1,2,3]);
  expect(session.map(x=>(x as WorkoutExercise & {sort_order:number}).sort_order)).toEqual([0,1,2]);
  expect(session[0].sets_json).toBe(original[2].sets_json);
  expect(session[0]).toMatchObject({weight:17.5,reps:'12',rest_time:45,exercise_id:'c'});
  expect(original.map(x=>x.id)).toEqual(['a','b','c']);
  expect(isSessionOrderChanged(original,session)).toBe(true);
  expect(moveSessionExercise(original,-1,0)).toEqual(original);
 });
 it('salvar outros ajustes ou evolução preserva a ordem original mesmo depois de reordenar',()=>{
  const session=moveSessionExercise(original,2,0).map(x=>x.id==='c'?{...x,weight:20}:x);
  const saved=preserveTemplateOrder(session,['a','b','c']);
  expect(saved.map(x=>x.id)).toEqual(['a','b','c']);expect(saved[2].weight).toBe(20);
 });
 it('exclusão e inclusão explícitas são conservadas e não trocam posições de outros exercícios',()=>{
  const session=[row('c',1),row('new',2),row('a',3)];
  expect(preserveTemplateOrder(session,['a','b','c']).map(x=>x.id)).toEqual(['a','c','new']);
 });
});
