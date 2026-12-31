import type { WorkoutHistory } from '../../types';
import type { SetLog } from './sessionSummary';

export type HistoryDetailLog = SetLog & { exercise_id?: string; history_id?: string; exercises?: {name?: string; muscle_group?: string} };
export type SessionEntry = WorkoutHistory & { logged_sets?: number; planned_sets?: number };
const number = (value: unknown): number | null => value === null || value === undefined || value === '' ? null : Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
const rep = (log: HistoryDetailLog) => { const n=number(log.reps_achieved); return n !== null && n > 0 && Number.isInteger(n) ? n : null; };
const load = (log: HistoryDetailLog) => number(log.weight_achieved);
const volume = (log: HistoryDetailLog) => {const w=load(log), r=rep(log); return w !== null && r !== null ? w*r : 0;};
const setOrder = (log: HistoryDetailLog) => number(log.set_number);
const byName = (log: HistoryDetailLog) => log.exercise_name_snapshot || log.exercises?.name || log.exercise_name || 'Exercício indisponível';
const muscleName = (log: HistoryDetailLog) => {const group=[log.muscle_group_snapshot, log.muscle_group, log.exercises?.muscle_group].map(x=>String(x||'').trim()).find(x=>x&&x.toLocaleLowerCase('pt-BR')!=='outros') || ''; return group && group.toLocaleLowerCase('pt-BR') !== 'outros' ? group : 'Grupo não informado';};
export const isPartialDetail = (entry: SessionEntry) => Boolean(entry.partial) || (typeof entry.planned_sets === 'number' && entry.planned_sets>0 && typeof entry.logged_sets === 'number' && entry.logged_sets<entry.planned_sets);
function clean(logs: HistoryDetailLog[]) {const used=new Set<string>();return logs.filter(log=>{if(log.id && used.has(log.id))return false;if(log.id)used.add(log.id);return true;});}
export function historyDetail(entry: SessionEntry, currentLogs: HistoryDetailLog[], history: SessionEntry[], historyLogs: HistoryDetailLog[] | null) {
 const logs=clean(currentLogs), sets=logs.length, reps=logs.reduce((s,l)=>s+(rep(l)??0),0), totalVolume=logs.reduce((s,l)=>s+volume(l),0), rates=logs.map(l=>number(l.rpe)).filter((n):n is number=>n!==null && n>0 && n<=10);
 const groups=new Map<string,{name:string;sets:number;volume:number}>();
 const exercises=new Map<string,{id:string;name:string;logs:HistoryDetailLog[]}>();
 for(const [index,l] of logs.entries()){
  const name=muscleName(l), g=groups.get(name) || {name,sets:0,volume:0};g.sets++;g.volume+=volume(l);groups.set(name,g);
  const id=l.exercise_id || `unknown-${index}`, e=exercises.get(id)||{id,name:byName(l),logs:[]};e.logs.push(l);exercises.set(id,e);
 }
 const past=history.filter(h=>h.id!==entry.id && h.user_id===entry.user_id && Boolean(h.completed_at) && Date.parse(h.completed_at!)<Date.parse(entry.completed_at||'') && !isPartialDetail(h));
 const previousLogs=historyLogs === null ? null : clean(historyLogs).filter(l=>past.some(h=>h.id===l.history_id));
 const partial=isPartialDetail(entry); const hasLoad=logs.some(l=>(load(l)??0)>0&&(rep(l)??0)>0); const hasBodyweight=logs.some(l=>load(l)===0&&rep(l)!==null); const repsAvailable=logs.some(l=>rep(l)!==null);
 const signature=(ls:HistoryDetailLog[])=>{if(!ls.length || ls.some(l=>!l.exercise_id||rep(l)===null||setOrder(l)===null||load(l)===null))return null;return ls.map(l=>`${l.exercise_id}:${setOrder(l)}:${l.set_type||'normal'}`).sort().join('|');};
 const sig=signature(logs); let comparison: {date:string;previousVolume:number;delta:number;percent:number|null} | null=null;
 if(!partial && sig && hasLoad && previousLogs){
  for(const h of [...past].filter(h=>h.category_id===entry.category_id && h.category_id).sort((a,b)=>Date.parse(b.completed_at!)-Date.parse(a.completed_at!))){
   const prev=previousLogs.filter(l=>l.history_id===h.id);if(signature(prev)!==sig) continue;
   const v=prev.reduce((s,l)=>s+volume(l),0);if(v<=0) continue;
   comparison={date:h.completed_at!,previousVolume:v,delta:totalVolume-v,percent:100*(totalVolume-v)/v};break;
  }
 }
 const exerciseRows=[...exercises.values()].map(ex=>{
  const ordered=[...ex.logs].sort((a,b)=>(setOrder(a)??0)-(setOrder(b)??0));
  const prior=previousLogs?.filter(l=>l.exercise_id===ex.id && !l.is_warmup && l.set_type!=='warmup') || [];
  let record: {weight:number;reps:number;prior:number} | null=null; let hasHistoricalComparison=false;
  if(!partial && previousLogs){for(const l of ordered){const w=load(l),r=rep(l);if(w===null||w<=0||r===null||l.is_warmup||l.set_type==='warmup')continue;const comps=prior.filter(p=>rep(p)===r && (p.set_type||'normal')===(l.set_type||'normal')).map(load).filter((n):n is number=>n!==null&&n>0);if(!comps.length)continue;hasHistoricalComparison=true;const best=Math.max(...comps);if(w>best && (!record || w-best>record.weight-record.prior || (w-best===record.weight-record.prior && w>record.weight)))record={weight:w,reps:r,prior:best};}}
  return {...ex,logs:ordered,sets:ordered.length,reps:ordered.reduce((s,l)=>s+(rep(l)??0),0),volume:ordered.reduce((s,l)=>s+volume(l),0),loads:ordered.map(load),record,hasHistoricalComparison};
 });
 return {sets,reps,repsAvailable,totalVolume,hasBodyweight,averageRpe:rates.length?rates.reduce((s,n)=>s+n,0)/rates.length:null,hasLoad,partial,groups:[...groups.values()].sort((a,b)=>b.sets-a.sets||a.name.localeCompare(b.name,'pt-BR')),exercises:exerciseRows,comparison,historyAvailable:historyLogs!==null};
}
