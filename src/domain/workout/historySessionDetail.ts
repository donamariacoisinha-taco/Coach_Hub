import type { WorkoutHistory } from '../../types';
import { historyCompletionEvidence, type SetLog } from './sessionSummary';
import { classifyHistoryLogs, historyExerciseKey, historyNumber, historyPositiveInteger, historyProtocolSignature, historySetKind } from './historyLogQuality';

export type HistoryDetailLog = SetLog & { exercise_id?: string; history_id?: string; exercises?: {name?: string; muscle_group?: string} };
export type SessionEntry = WorkoutHistory & { logged_sets?: number; planned_sets?: number };
const rep = (log: HistoryDetailLog) => historyPositiveInteger(log.reps_achieved);
const load = (log: HistoryDetailLog) => historyNumber(log.weight_achieved);
const volume = (log: HistoryDetailLog) => { const w=load(log), r=rep(log); return w !== null && r !== null && Number.isFinite(w*r) ? w*r : 0; };
const setOrder = (log: HistoryDetailLog) => historyPositiveInteger(log.set_number);
const byName = (log: HistoryDetailLog) => log.exercise_name_snapshot || log.exercises?.name || log.exercise_name || 'Exercício indisponível';
const muscleName = (log: HistoryDetailLog) => {const group=[log.muscle_group_snapshot, log.muscle_group, log.exercises?.muscle_group].map(x=>String(x||'').trim()).find(x=>x&&x.toLocaleLowerCase('pt-BR')!=='outros') || ''; return group && group.toLocaleLowerCase('pt-BR') !== 'outros' ? group : 'Grupo não informado';};
export const isPartialDetail = (entry: SessionEntry) => historyCompletionEvidence(entry).partial;

export function historyDetail(entry: SessionEntry, currentLogs: HistoryDetailLog[], history: SessionEntry[], historyLogs: HistoryDetailLog[] | null) {
  const current = classifyHistoryLogs(currentLogs.filter(log=>!log.history_id||log.history_id===entry.id),entry.id);
  const usable = new Set(current.usable);
  const logs = current.usable, sets = logs.length, reps = logs.reduce((s,l)=>s+(rep(l)??0),0), totalVolume=logs.reduce((s,l)=>s+volume(l),0);
  const rates=logs.map(l=>historyNumber(l.rpe)).filter((n):n is number=>n!==null && n>=1 && n<=10);
  const groups=new Map<string,{name:string;sets:number;volume:number}>();
  const exercises=new Map<string,{id:string;name:string;logs:HistoryDetailLog[]}>();
  for(const [index,l] of current.display.entries()){
    if (usable.has(l)) {
      const name=muscleName(l), g=groups.get(name) || {name,sets:0,volume:0};g.sets++;g.volume+=volume(l);groups.set(name,g);
    }
    const id=l.exercise_id || `unknown-${index}`, e=exercises.get(id)||{id,name:byName(l),logs:[]};e.logs.push(l);exercises.set(id,e);
  }
  const earlier=history.filter(h=>h.id!==entry.id && h.user_id===entry.user_id && Boolean(h.completed_at) && Date.parse(h.completed_at!)<Date.parse(entry.completed_at||''));
  const past=earlier.filter(h=>historyCompletionEvidence(h).known && !isPartialDetail(h));
  const unconfirmedIds=new Set(earlier.filter(h=>!historyCompletionEvidence(h).known).map(h=>h.id));
  const priorData=historyLogs === null ? null : classifyHistoryLogs(historyLogs.filter(l=>past.some(h=>h.id===l.history_id)));
  const previousLogs=priorData?.usable || [];
  const {known:completionKnown,partial}=historyCompletionEvidence(entry); const hasLoad=logs.some(l=>volume(l)>0); const hasBodyweight=logs.some(l=>load(l)===0); const repsAvailable=logs.length>0;
  const excludedCount=current.display.length-logs.length;
  const legacyTypes=current.display.some(l=>historySetKind(l)===null);
  const sig=excludedCount||current.ambiguous.size?null:historyProtocolSignature(logs);
  let comparison: {date:string;previousVolume:number;delta:number;percent:number|null} | null=null;
  if(completionKnown && !partial && sig && hasLoad && priorData){
    for(const h of [...past].filter(h=>h.category_id===entry.category_id && h.category_id).sort((a,b)=>Date.parse(b.completed_at!)-Date.parse(a.completed_at!))){
      const raw=priorData.display.filter(l=>l.history_id===h.id), prev=previousLogs.filter(l=>l.history_id===h.id);
      if(raw.length!==prev.length || raw.some(l=>priorData.ambiguous.has(l)) || historyProtocolSignature(prev)!==sig) continue;
      const v=prev.reduce((s,l)=>s+volume(l),0);if(v<=0 || !Number.isFinite(v)) continue;
      const delta=totalVolume-v, percent=100*delta/v;
      if (Number.isFinite(totalVolume) && Number.isFinite(percent)) { comparison={date:h.completed_at!,previousVolume:v,delta,percent};break; }
    }
  }
  const exerciseRows=[...exercises.values()].map(ex=>{
    const ordered=[...ex.logs].sort((a,b)=>(setOrder(a)??0)-(setOrder(b)??0));
    const measured=ordered.filter(l=>usable.has(l));
    const prior=previousLogs.filter(l=>l.exercise_id===ex.id && historySetKind(l)!=='warmup');
    const rawPrior=priorData?.display.filter(l=>l.exercise_id===ex.id) || [];
    // Excluding a conflicting or unknown-type prior row could manufacture a "new record".
    const recordsUnavailable=ordered.some(l=>!usable.has(l)||historySetKind(l)===null)
      || rawPrior.some(l=>priorData?.ambiguous.has(l)||historySetKind(l)===null||rep(l)===null||load(l)===null)
      || Boolean(historyLogs?.some(l=>l.exercise_id===ex.id && l.history_id && unconfirmedIds.has(l.history_id)));
    let record: {weight:number;reps:number;prior:number} | null=null; let hasHistoricalComparison=false;
    if(completionKnown && !partial && priorData && !recordsUnavailable){for(const l of measured){const w=load(l),r=rep(l),type=historySetKind(l);if(w===null||w<=0||r===null||type===null||type==='warmup')continue;const comps=prior.filter(p=>rep(p)===r && historySetKind(p)===type).map(load).filter((n):n is number=>n!==null&&n>0);if(!comps.length)continue;hasHistoricalComparison=true;const best=Math.max(...comps);if(w>best && (!record || w-best>record.weight-record.prior || (w-best===record.weight-record.prior && w>record.weight)))record={weight:w,reps:r,prior:best};}}
    return {...ex,logs:ordered,sets:measured.length,reps:measured.reduce((s,l)=>s+(rep(l)??0),0),volume:measured.reduce((s,l)=>s+volume(l),0),loads:measured.map(load),loadNumbers:measured.map(setOrder),excludedCount:ordered.length-measured.length,record,hasHistoricalComparison};
  });
  return {sets,reps,repsAvailable,totalVolume,hasBodyweight,averageRpe:rates.length?rates.reduce((s,n)=>s+n,0)/rates.length:null,hasLoad,partial,completionKnown,groups:[...groups.values()].sort((a,b)=>b.sets-a.sets||a.name.localeCompare(b.name,'pt-BR')),exercises:exerciseRows,comparison,excludedCount,legacyTypes,historyAvailable:historyLogs!==null};
}
