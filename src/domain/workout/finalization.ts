import {confirmedSetIndexes,volumeKg} from './sessionRecord';

export type ReviewRow={key:string;exerciseName:string;setNumber:number;weight:number;reps:number;rpe?:number;restActual?:number};
type RawSet={weight?:unknown;reps?:unknown;rpe?:unknown;rest_time_actual?:unknown;set_number?:unknown;rest_time?:unknown;type?:unknown;note?:unknown};
type ExerciseRow={id?:string;exercise_id?:string;exercise_name?:string;exercise_name_snapshot?:string;sets?:number;sets_json?:unknown[]};
export type CompletedRow=ReviewRow&{exerciseId:string;exerciseIndex?:number;archiveIndex?:number;setIndex:number;source:RawSet};
type Archive={exercise:ExerciseRow;sets:RawSet[]};
const number=(value:unknown):number|undefined=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?Number(value):undefined;
export function collectedCompletedRows(exercises:ExerciseRow[],performance:Record<number,RawSet[]>,confirmed:Record<number,Iterable<number>>,archives:Archive[],actualRest:Record<string,number>={}):CompletedRow[]{
 const rows:CompletedRow[]=[];
 const add=(exercise:ExerciseRow,raw:RawSet|undefined,setIndex:number,exerciseIndex?:number,archiveIndex?:number)=>{
  if(!exercise.exercise_id||!raw)return;
  const weight=number(raw.weight),reps=number(raw.reps);
  if(weight===undefined||weight<0||reps===undefined||!Number.isInteger(reps)||reps<=0)return;
  const setNumber=archiveIndex===undefined?setIndex+1:Number(raw.set_number);
  if(!Number.isInteger(setNumber)||setNumber<1)return;
  const rpe=number(raw.rpe),restActual=number(raw.rest_time_actual??(exerciseIndex!==undefined?actualRest[`${exerciseIndex}:${setIndex}`]:undefined));
  rows.push({key:JSON.stringify([exerciseIndex===undefined?'archive':'active',exerciseIndex??archiveIndex,exercise.exercise_id,setNumber]),exerciseId:exercise.exercise_id,exerciseName:exercise.exercise_name||exercise.exercise_name_snapshot||'Exercício',setNumber,weight,reps,rpe:rpe!==undefined&&rpe>=1&&rpe<=10?rpe:undefined,restActual:restActual!==undefined&&restActual>=0?restActual:undefined,exerciseIndex,archiveIndex,setIndex,source:raw});
 };
 exercises.forEach((ex,index)=>{const sets=performance[index]||[];confirmedSetIndexes(confirmed[index]||[],sets.length).forEach(i=>add(ex,sets[i],i,index));});
 archives.forEach(({exercise,sets},archiveIndex)=>sets.forEach((set,setIndex)=>add(exercise,set,setIndex,undefined,archiveIndex)));
 return rows;
}
export function validReview(original:CompletedRow[],review:ReviewRow[]):boolean{
 if(original.length!==review.length||new Set(review.map(r=>r.key)).size!==review.length)return false;
 const map=new Map(original.map(r=>[r.key,r]));
 return review.every(r=>{const o=map.get(r.key);return !!o&&r.setNumber===o.setNumber&&Number.isFinite(r.weight)&&r.weight>=0&&r.weight<=500&&Number.isInteger(r.reps)&&r.reps>0&&r.reps<=1000&&(r.rpe===undefined?o.rpe===undefined:Number.isFinite(r.rpe)&&r.rpe>=1&&r.rpe<=10)&&(o.restActual===undefined?r.restActual===undefined:r.restActual!==undefined&&Number.isInteger(r.restActual)&&r.restActual>=0&&r.restActual<=86400)});
}
export function hasAmbiguousCompletedIdentity(rows:CompletedRow[]):boolean{
 const keys=rows.map(r=>JSON.stringify([r.exerciseId,r.setNumber]));return new Set(keys).size!==keys.length;
}
export type PreviousSet={exercise_id?:string;set_number?:unknown;weight_achieved?:unknown;reps_achieved?:unknown};
export function equivalentVolume(rows:CompletedRow[],previous:PreviousSet[]){
 if(!rows.length||hasAmbiguousCompletedIdentity(rows))return undefined;
 const index=new Map<string,PreviousSet>(),ambiguous=new Set<string>();
 previous.forEach(s=>{const key=JSON.stringify([s.exercise_id,Number(s.set_number)]);if(index.has(key))ambiguous.add(key);index.set(key,s)});
 const equivalent=rows.map(row=>{const key=JSON.stringify([row.exerciseId,row.setNumber]);return ambiguous.has(key)?undefined:index.get(key)});
 if(equivalent.some(s=>!s||number(s.weight_achieved)===undefined||Number(s.weight_achieved)<0||number(s.reps_achieved)===undefined||Number(s.reps_achieved)<=0))return undefined;
 const current=volumeKg(rows),past=volumeKg(equivalent as PreviousSet[]);
 if(past<=0)return undefined;
 return {current,previous:past,pct:(current-past)/past*100};
}
