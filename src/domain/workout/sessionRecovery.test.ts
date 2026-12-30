import {expect,it} from 'vitest';
import {readRecoveryRecord,verifiedRecoverySnapshot,remapRecoveryRecord} from './sessionRecovery';
import type {WorkoutExercise} from '../../types';
const id={workoutId:'workout',historyId:'history',ownerId:'owner'};
const row=(name:string)=>({category_id:id.workoutId,id:'row-'+name,exercise_id:name,sets:2}) as WorkoutExercise;
const original=[row('a'),row('b')];
const snapshot={...id,recoverySchema:1,exerciseSnapshot:original,exerciseIds:['a','b'],currentIndex:0,currentSet:1,activeSetsData:[{reps:7}],previousSet:{reps:7},isResting:true,pendingSetToComplete:0,workoutPerformance:{0:[{reps:7}],1:[{reps:5}]},completedSetsByExercise:{0:[0]},confirmedSets:{0:[0]},restActualBySet:{'0:0':31}};
it('limits recovery to exact account, workout and server history; rejects malformed exercise identity',()=>{
 expect(verifiedRecoverySnapshot(snapshot,id)).toBe(true);
 expect(verifiedRecoverySnapshot(snapshot,{...id,ownerId:'other'})).toBe(false);
 expect(verifiedRecoverySnapshot({...snapshot,exerciseIds:['wrong','b']},id)).toBe(false);
 const storage={getItem:()=>JSON.stringify(snapshot)};
 expect(readRecoveryRecord(storage,{...id,historyId:'different'})).toBeNull();
 expect(readRecoveryRecord(storage,{...id,ownerId:'different'})).toBeNull();
 expect(readRecoveryRecord(storage,id)).toEqual(snapshot);
});
it('remaps ordered execution progress by unambiguous exercise identity and preserves the rest of the active exercise',()=>{
 const result=remapRecoveryRecord(snapshot,[row('b'),row('a'),row('new')],{currentIndex:1,currentSet:1});
 expect(result.workoutPerformance).toEqual({0:[{reps:5}],1:[{reps:7}]});
 expect(result.completedSetsByExercise).toEqual({1:[0]});
 expect(result.restActualBySet).toEqual({'1:0':31});
 expect(result.isResting).toBe(true);
 expect(result.pendingSetToComplete).toBe(0);
 expect(result.currentIndex).toBe(1);
});
it('does not transfer completed sets or active recovery to a replacement or ambiguous duplicate',()=>{
 const result=remapRecoveryRecord(snapshot,[row('replacement'),row('b')],{currentIndex:0,currentSet:1});
 expect(result.workoutPerformance).toEqual({1:[{reps:5}]});
 expect(result.completedSetsByExercise).toEqual({});
 expect(result.isResting).toBe(false);
 expect(result.activeSetsData).toBeUndefined();
 const duplicate=remapRecoveryRecord(snapshot,[row('a'),row('a')],{currentIndex:0,currentSet:1});
 expect(duplicate.completedSetsByExercise).toEqual({});
});
