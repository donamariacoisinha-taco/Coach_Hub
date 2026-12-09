import {describe,expect,it} from 'vitest';
import {completedExerciseSets,exerciseComparison,exerciseComparisonHistory} from './exerciseComparison';

const log=(exercise_id:string,set_number:number,weight_achieved:unknown,reps_achieved:unknown)=>({exercise_id,set_number,weight_achieved,reps_achieved});
const set=(number:number,weight:number,reps:number)=>({number,weight,reps});

describe('exercise comparison',()=>{
 it('uses only real completed sets and preserves series numbers with gaps',()=>{
   expect(completedExerciseSets([{weight:30,reps:12},{weight:30,reps:10},{weight:30,reps:12}],new Set([0,2,9])))
     .toEqual([set(1,30,12),set(3,30,12)]);
   expect(completedExerciseSets([{weight:0,reps:12},{weight:null,reps:8}],new Set([0,1]))).toEqual([set(1,0,12)]);
 });
 it('compares equal series on both sides, not a partial total against a full workout',()=>{
   const out=exerciseComparison([set(1,30,12),set(2,30,10)],[set(1,27.5,12),set(2,27.5,10),set(3,27.5,12)],3);
   expect(out).toMatchObject({todayVolume:660,lastVolume:605,comparableCount:2,percent:9});
   expect(out.rows[2].today).toBeUndefined();
 });
 it('never claims a percentage for missing data or a set without external load',()=>{
   const out=exerciseComparison([set(1,0,12)],[set(1,27.5,12),set(2,30,10)],3);
   expect(out).toMatchObject({comparableCount:0,percent:null});
 });
 it('uses the same exercise, excludes the active session, sorts by date, and keeps the most recent log per series',()=>{
   const h=exerciseComparisonHistory([
    {id:'a',date:'2026-12-01',logs:[log('target',1,25,10)]},
    {id:'active',date:'2026-12-09',logs:[log('target',1,999,10)]},
    {id:'b',date:'2026-12-07',logs:[log('target',1,27.5,12),log('target',1,25,12),log('other',2,60,12)]},
    {id:'other',date:'2026-12-08',logs:[log('other',1,60,10)]},
    {id:'bad',date:'2026-12-08',logs:[log('target',1,null,10)]},
   ],'target','active');
   expect(h.map(s=>s.id)).toEqual(['b','a']);
   expect(h[0].sets).toEqual([set(1,27.5,12)]);
 });
});
