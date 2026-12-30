import React from 'react';
import {CheckCircle2,Clock3,Flame,Activity} from 'lucide-react';
import './savedWorkoutSummary.css';
const format=(n:number)=>{const seconds=Math.max(0,Math.floor(n));return String(Math.floor(seconds/60))+':'+String(seconds%60).padStart(2,'0')};
const safe=(n:number)=>Number.isFinite(n)?Math.max(0,n):0;
export type TimedSavedMetrics={activeSeconds:number;recoverySeconds:number;completed:number;planned:number;effort:number|null;calories?:[number,number]|null;partial:boolean};
export function SavedTimedSummary({metrics:m,dark=false,title='Sessão registrada'}:{metrics:TimedSavedMetrics;dark?:boolean;title?:string}){
 const a=safe(m.activeSeconds),r=safe(m.recoverySeconds),total=a+r,finished=safe(m.completed),planned=safe(m.planned);
 const completion=planned>0?Math.min(100,finished/planned*100):0;
 const validEffort=typeof m.effort==='number'&&m.effort>=1&&m.effort<=10;
 return <section className="saved-workout-summary" data-summary-theme={dark?'dark':'light'} aria-label="Resumo da sessão salva">
  <header><span className="saved-summary-emblem"><CheckCircle2 aria-hidden="true" size={36}/></span><p>Sessão {m.partial?'parcial':'concluída'}</p><h2>{title}</h2></header>
  <div className="saved-summary-metric-grid">
   <article><Clock3 size={20} aria-hidden="true"/><span>Tempo registrado</span><b>{format(total)}</b></article>
   <article><Flame size={20} aria-hidden="true"/><span>Kcal ativas (est.)</span><b>{m.calories?'≈ '+m.calories.join('–'):'—'}</b><small>{m.calories?'Estimativa':'Não disponíveis'}</small></article>
  </div>
  <section className="saved-summary-card" aria-label="Distribuição do tempo executado">
   <h3>Movimento e recuperação</h3>
   <div role="img" aria-label={format(a)+' de movimento, '+format(r)+' de recuperação'} className="saved-summary-distribution"><span style={{width:total?a/total*100+'%':'0%'}}/><span style={{width:total?r/total*100+'%':'0%'}}/></div>
   <div className="saved-summary-legend"><p><i/>Movimento <b>{format(a)}</b></p><p><i/>Recuperação <b>{format(r)}</b></p></div>
   <small>Tempo de fases em execução; não inclui pausas, trechos pulados ou tentativas reiniciadas.</small>
  </section>
  <section className="saved-summary-card" aria-label="Estações concluídas"><h3>Seu progresso <b>{finished}/{planned}</b></h3><progress aria-label="Progresso das estações" max={100} value={completion}/></section>
  <section className="saved-summary-card" aria-label="Esforço percebido"><h3><Activity aria-hidden="true" size={18}/> Esforço percebido <b>{validEffort?m.effort+'/10':'Não informado'}</b></h3>{validEffort&&<progress aria-label="Esforço de um a dez" max={10} value={m.effort!}/>}</section>
 </section>;
}
export type SavedSetLog={exercise_id?:string;exercise_name?:string;weight_achieved?:number;reps_achieved?:number;rpe?:number};
export function summarizeSavedSets(logs:readonly SavedSetLog[]){
 const groups=new Map<string,{name:string;sets:number;reps:number;volume:number}>();
 let reps=0,volume=0,effortSum=0,effortCount=0;
 for(const set of logs){
  const n=Number(set.reps_achieved),w=Number(set.weight_achieved),rpe=Number(set.rpe);
  const count=Number.isFinite(n)&&n>=0?n:0,load=Number.isFinite(w)&&w>=0?w:0;
  const key=set.exercise_id||set.exercise_name||'unknown';const found=groups.get(key)||{name:set.exercise_name||'Exercício registrado',sets:0,reps:0,volume:0};
  found.sets++;found.reps+=count;found.volume+=count*load;groups.set(key,found);reps+=count;volume+=count*load;
  if(Number.isFinite(rpe)&&rpe>=1&&rpe<=10){effortSum+=rpe;effortCount++}
 }
 return {sets:logs.length,reps,volume,exercises:groups.size,effort:effortCount?effortSum/effortCount:null,groups:Array.from(groups.values())};
}
export function SavedStrengthMetrics({logs}:{logs:readonly SavedSetLog[]}){
 const s=summarizeSavedSets(logs);const max=Math.max(1,...s.groups.map(g=>g.volume));const total=s.volume.toLocaleString('pt-BR',{maximumFractionDigits:1});
 return <section className="saved-workout-summary saved-strength-summary" aria-label="Resultados registrados">
  <div className="saved-summary-metric-grid">
   <article><span>Séries registradas</span><b>{s.sets}</b></article><article><span>Repetições</span><b>{s.reps}</b></article>
   <article><span>Exercícios</span><b>{s.exercises}</b></article><article><span>Volume registrado</span><b>{total} kg</b><small>carga × repetições</small></article>
  </div>
  <section className="saved-summary-card"><h3>Volume por exercício</h3>
  {s.groups.map((g,i)=><div key={i} className="saved-strength-row"><div><span>{g.name}</span><b>{g.volume.toLocaleString('pt-BR',{maximumFractionDigits:1})} kg</b></div><progress aria-label={'Volume de '+g.name} max={max} value={g.volume}/><small>{g.sets} séries · {g.reps} repetições</small></div>)}
  {!s.groups.length&&<p>Sem séries registradas disponíveis.</p>}</section>
  {s.effort!==null&&<section className="saved-summary-card"><h3>Esforço médio <b>{s.effort.toLocaleString('pt-BR',{maximumFractionDigits:1})}/10</b></h3><progress aria-label="Esforço médio" max={10} value={s.effort}/></section>}
 </section>
}
