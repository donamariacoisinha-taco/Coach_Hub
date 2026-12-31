import React, {useMemo} from 'react';
import {ChevronRight, Trophy} from 'lucide-react';
import {historyDetail, type HistoryDetailLog, type SessionEntry} from '../domain/workout/historySessionDetail';
import {sessionDataBadge, summarizeSession, formatSetWeight} from '../domain/workout/sessionSummary';
import './historySessionDetail.css';
const fmt=(n:number)=>n.toLocaleString('pt-BR',{maximumFractionDigits:1});
const signed=(n:number)=>`${n>0?'+':''}${fmt(n)}`;
const date=(value:string)=>new Date(value).toLocaleDateString('pt-BR');
export function HistorySessionDetail({entry,logs,history,pastLogs,onExercise}: {entry:SessionEntry;logs:HistoryDetailLog[];history:SessionEntry[];pastLogs:HistoryDetailLog[]|null;onExercise:(id:string)=>void}) {
 const data=useMemo(()=>historyDetail(entry,logs,history,pastLogs),[entry,logs,history,pastLogs]);
 const badge=sessionDataBadge({...summarizeSession(entry,logs),loadKind:data.hasLoad?'measurable':data.hasBodyweight?'bodyweight':'no-data'});
 const volumeText=data.sets?data.hasLoad?`${fmt(data.totalVolume)} kg`:data.hasBodyweight?'Peso corporal':'—':'—';
 const metric=[['Volume',volumeText],['Repetições',data.repsAvailable?fmt(data.reps):'—'],['Séries',data.sets?String(data.sets):'—'],['Duração',entry.duration_minutes>0?`${fmt(entry.duration_minutes)} min`:'—'],['RPE médio',data.averageRpe!==null?data.averageRpe.toFixed(1):'—'],['Exercícios',data.exercises.length?String(data.exercises.length):'—']];
 return <div className="hsd" aria-label="Detalhes e estatísticas da sessão">
  <section className="hsd-card"><div className="hsd-head"><div><p className="hsd-kicker">Resumo da sessão</p><h3>Seus resultados</h3></div><span className="hsd-badge">{badge.label}</span></div>
    <p className="hsd-muted">{data.sets&&!data.hasLoad&&!data.hasBodyweight?'Carga não informada; o volume externo não pode ser calculado.':badge.description}{data.partial?' Treino parcial; apenas séries registradas entram nos números.':''}</p>
    <div className="hsd-metrics">{metric.map(([label,value])=><div key={label} className="hsd-metric"><span>{label}: </span><strong>{value}</strong></div>)}</div>
    <p className="hsd-note">Volume externo = carga registrada × repetições; peso corporal não atribui quilogramas.</p>
  </section>
  {data.sets>0?<>
   <section className="hsd-card"><div className="hsd-head"><h3>Distribuição muscular</h3><span className="hsd-kicker">Por séries</span></div><p className="hsd-muted">Grupos primários informados nos registros; não mede ativação muscular.</p><div className="hsd-bars">{data.groups.map(g=><div key={g.name}><div className="hsd-bar-title"><span>{g.name}</span><strong>{g.sets} {g.sets===1?'série':'séries'}{g.volume>0?` · ${fmt(g.volume)} kg`:''}</strong></div><div className="hsd-track" role="img" aria-label={`${g.name}: ${g.sets} de ${data.sets} séries`}><i style={{width:`${100*g.sets/data.sets}%`}}/></div></div>)}</div></section>
   <section className="hsd-card"><div className="hsd-head"><h3>Comparação com treino anterior</h3></div>{data.comparison?<><p className="hsd-muted">Mesmo protocolo, exercícios e séries registradas · {date(data.comparison.date)}</p><div className="hsd-comparison"><div><span>Antes</span><strong>{fmt(data.comparison.previousVolume)} kg</strong></div><div><span>Agora</span><strong>{fmt(data.totalVolume)} kg</strong></div><div><span>Variação</span><strong>{signed(data.comparison.delta)} kg ({signed(data.comparison.percent!)}%)</strong></div></div></>:<p className="hsd-muted">{data.partial?'Sessão parcial: comparação de volume indisponível.':pastLogs===null?'Histórico comparável indisponível.':'Nenhuma sessão anterior completa com os mesmos exercícios e séries e volume mensurável.'}</p>}</section>
   <section className="hsd-exercises"><div className="hsd-head"><div><p className="hsd-kicker">Séries realizadas</p><h3>Por exercício</h3></div></div>{data.exercises.map(ex=><article className="hsd-card" key={ex.id}><div className="hsd-head"><h4>{ex.name}</h4>{!ex.id.startsWith('unknown-')&&<button className="hsd-link" onClick={()=>onExercise(ex.id)} aria-label={`Ver evolução de ${ex.name}`}>Evolução <ChevronRight size={14}/></button>}</div><p className="hsd-muted">{ex.sets} {ex.sets===1?'série':'séries'} · {ex.reps} reps{ex.volume>0?` · ${fmt(ex.volume)} kg de volume`:''}</p>
    {ex.loads.some(w=>w!==null&&w>0)&&<div className="hsd-loads" role="img" aria-label={`Carga registrada por série de ${ex.name}: ${ex.loads.map((n,i)=>`série ${i+1}: ${n===null?'não informada':fmt(n)+' kg'}`).join(', ')}`}><span> Carga por série (kg)</span><div className="hsd-spark">{ex.loads.map((n,i)=><div key={i}><strong>{n!==null?fmt(n):'—'}</strong><i style={{height:`${n===null?0:(n/Math.max(1,...ex.loads.map(x=>x??0)))*44}px`}}/><small>S{i+1}</small></div>)}</div></div>}
    <table className="hsd-table"><thead><tr><th>Série</th><th>Carga</th><th>Reps</th><th>RPE</th></tr></thead><tbody>{ex.logs.map((set,i)=><tr key={set.id||`${i}`}><td>{set.set_number??i+1}</td><td>{set.weight_achieved==null||set.weight_achieved===''||!Number.isFinite(Number(set.weight_achieved))||Number(set.weight_achieved)<0?'—':formatSetWeight(set)}</td><td>{set.reps_achieved??'—'}</td><td>{Number(set.rpe)>0?fmt(Number(set.rpe)):'—'}</td></tr>)}</tbody></table>
    {ex.record?<p className="hsd-record"><Trophy size={16}/> Novo recorde comparável: {fmt(ex.record.weight)} kg × {ex.record.reps} reps (anterior {fmt(ex.record.prior)} kg)</p>:<p className="hsd-note">{data.partial?'Recorde não avaliado em sessão parcial.':ex.hasHistoricalComparison?'Nenhum novo recorde de carga para a mesma quantidade de repetições confirmado.':'Recorde histórico indisponível: registros comparáveis insuficientes.'}</p>}
   </article>)}</section>
  </>:<p className="hsd-muted">Nenhuma série registrada nesta sessão.</p>}
 </div>;
}
