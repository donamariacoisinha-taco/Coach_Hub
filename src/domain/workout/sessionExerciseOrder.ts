import type { WorkoutExercise } from '../../types';

/** Every reordered row preserves its identity and prescription; only the
 * transient position fields change. Never call template persistence here. */
export function renumberSessionExercises(rows: readonly WorkoutExercise[]):WorkoutExercise[]{
 return rows.map((row,index)=>({...row,order:index+1,sort_order:index}));
}
export function moveSessionExercise(rows:readonly WorkoutExercise[],from:number,to:number):WorkoutExercise[]{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=rows.length||to>=rows.length||from===to)return [...rows];
 const next=[...rows];const [row]=next.splice(from,1);next.splice(to,0,row);return renumberSessionExercises(next);
}
/** Template edits must not accidentally persist a temporary reorder. Keep
 * surviving original rows in template sequence. New rows keep their nearest
 * preceding session anchor (or prepend when there is no anchor). */
export function preserveTemplateOrder(rows:readonly WorkoutExercise[],originalIds:readonly string[]):WorkoutExercise[]{
 const byId=new Map(rows.map(row=>[row.id,row]));
 const original=new Set(originalIds);
 const ordered=originalIds.flatMap(id=>{const row=byId.get(id);return row?[row]:[]});
 for(let i=0;i<rows.length;i++){
  const row=rows[i];if(original.has(row.id))continue;
  let previous=-1;
  for(let j=i-1;j>=0;j--){previous=ordered.findIndex(existing=>existing.id===rows[j].id);if(previous>=0)break}
  ordered.splice(previous+1,0,row);
 }
 return renumberSessionExercises(ordered);
}
export function isSessionOrderChanged(original:readonly WorkoutExercise[],session:readonly WorkoutExercise[]):boolean{
 const originalSet=new Set(original.map(row=>row.id)),sessionSet=new Set(session.map(row=>row.id));
 const a=original.filter(row=>sessionSet.has(row.id)).map(row=>row.id),b=session.filter(row=>originalSet.has(row.id)).map(row=>row.id);
 return a.some((id,index)=>id!==b[index]);
}
