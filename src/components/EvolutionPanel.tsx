import React, { useEffect, useMemo, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import './evolutionPanel.css';
import type { WorkoutHistory } from '../types';
import { workoutApi } from '../lib/api/workoutApi';
import { classifyHistoryLogs, historySetKind } from '../domain/workout/historyLogQuality';
import { buildEvolution, evolutionChange, evolutionRecord, periodPoints, type EvolutionLog, type EvolutionPeriod, type EvolutionMetric } from '../domain/progression/evolutionMetrics';

const number = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const date = (value: string | number) => new Date(value).toLocaleDateString('pt-BR');
const shortDate = (value: number) => new Date(value).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
const labels: Record<EvolutionMetric, string> = { load: 'Carga máxima', reps: 'Repetições por série', estimatedMax: '1RM estimado', volume: 'Volume por sessão' };
const units: Record<EvolutionMetric, string> = { load: 'kg', reps: 'reps', estimatedMax: 'kg', volume: 'kg·reps' };
const card = 'evolution-card rounded-2xl bg-white border border-slate-200 p-5';
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function EvolutionPanel({ history, revision, mode, onExercise, onSession, initialExerciseId }: {
  history: WorkoutHistory[]; revision: number; mode: 'summary' | 'exercises'; onExercise: () => void; onSession?: (id: string) => void; initialExerciseId?: string;
}) {
  const [logs, setLogs] = useState<EvolutionLog[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [retry, setRetry] = useState(0);
  const [period, setPeriod] = useState<EvolutionPeriod>(90);
  const [selected, setSelected] = useState(initialExerciseId || '');
  useEffect(()=>{if(initialExerciseId)setSelected(initialExerciseId);},[initialExerciseId]);
  const [search, setSearch] = useState('');
  const [metric, setMetric] = useState<EvolutionMetric>('load');
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    workoutApi.getEvolutionLogs(history).then(rows => { if (!cancelled) { setLogs(rows); setStatus('ready'); } })
      .catch(() => { if (!cancelled) { setLogs([]); setStatus('error'); } });
    return () => { cancelled = true; };
  }, [history, revision, retry]);
  const exercises = useMemo(() => buildEvolution(history, logs), [history, logs]);
  const quality = useMemo(() => classifyHistoryLogs(logs), [logs]);
  const legacyTypes = quality.display.some(log => historySetKind(log) === null);
  const visible = exercises.filter(e => normalize(e.name).includes(normalize(search)));
  const chosen = visible.find(e => e.id === selected) || visible[0];
  const now = Date.now();
  const current = chosen ? periodPoints(chosen, period, now) : [];
  const hasLoad = chosen?.points.some(p => p.load !== null);
  const activeMetric = !hasLoad && (metric === 'load' || metric === 'estimatedMax' || metric === 'volume') ? 'reps' : metric;
  const chartPoints = current.filter(p => p[activeMetric] !== null && (activeMetric !== 'volume' || p.load !== null));
  const chartData = chartPoints.map(p => ({...p, timestamp: Date.parse(p.date)}));
  const latest = chartPoints.at(-1);
  const domain: [number,number] | ['dataMin','dataMax'] = chartData.length>0 && chartData[0].timestamp===chartData.at(-1)?.timestamp ? [chartData[0].timestamp-86400000,chartData[0].timestamp+86400000] : ['dataMin','dataMax'];
  const record = evolutionRecord(current, activeMetric);
  const change = evolutionChange(current, activeMetric);
  const active = exercises.filter(e => periodPoints(e, period, now).length > 0);
  const sessions = new Set(active.flatMap(e => periodPoints(e, period, now).map(p=>p.historyId)));
  const periodLabel = period === 'all' ? 'Todo o histórico' : `Últimos ${period} dias`;
  const highlights = active.map(e => { const points = periodPoints(e, period, now); const metric: EvolutionMetric = points.some(p => p.load !== null) ? 'load' : 'reps'; return { exercise: e, points, metric, change: evolutionChange(points, metric) }; });
  if (status === 'loading') return <div role="status" className={`${card} text-slate-500`}>Carregando seus resultados…</div>;
  if (status === 'error') return <div role="alert" className={card}><p>Não foi possível carregar sua evolução. Seus registros continuam preservados.</p><button onClick={() => setRetry(n => n + 1)} className="mt-4 text-blue-600 font-semibold">Tentar novamente</button></div>;
  return <div className="evolution-panel space-y-5 pb-8">
    <div className="flex flex-wrap gap-2" aria-label="Período de evolução">
      {([30, 90, 'all'] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)} className={`evolution-option px-4 py-2 rounded-xl text-sm font-semibold ${period === value ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{value === 'all' ? 'Tudo' : `${value} dias`}</button>)}
    </div>
    {quality.ambiguous.size > 0 && <p className="text-xs text-slate-500" role="status">Registros com identidade de série ambígua não entram nos gráficos ou comparações. Consulte os dados originais no histórico.</p>}
    {legacyTypes && <p className="text-xs text-slate-500">Registros antigos sem tipo de série exibem apenas valores registrados; não determinam se foi aquecimento ou trabalho.</p>}
    {mode === 'summary' ? <>
      <div className="grid grid-cols-3 gap-2">
        {[['Sessões com séries', sessions.size], ['Exercícios', active.length], ['Séries registradas', active.reduce((sum, e) => sum + periodPoints(e, period, now).reduce((n, p) => n + p.sets, 0), 0)]].map(([label, value]) => <div key={label} className="rounded-2xl bg-white border border-slate-200 p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-bold mt-2">{value}</p></div>)}
      </div>
      <section className={card}><h3 className="font-semibold text-lg">O que mudou no período</h3><p className="text-sm text-slate-500 mt-1">{periodLabel}. Primeiro e último resultado registrado, sem comparar exercícios diferentes.</p>
        {highlights.length === 0 ? <p className="py-6 text-slate-500">Nenhum exercício registrado neste período. Escolha um período maior para consultar seu histórico.</p> : <div className="divide-y divide-slate-100 mt-3">{highlights.slice(0, 5).map(item => <button key={item.exercise.id} onClick={() => { setSelected(item.exercise.id); setMetric(item.metric); onExercise(); }} className="w-full text-left py-4 flex justify-between gap-4 items-center"><div className="min-w-0"><p className="font-semibold text-slate-900">{item.exercise.name}</p><p className="text-xs text-slate-500 mt-1">{item.points.length} sessão(ões) · {date(item.points[0].date)} a {date(item.points.at(-1)!.date)}</p></div><span className={`text-sm font-semibold shrink-0 ${item.change !== null && item.change > 0 ? 'text-emerald-700' : 'text-slate-600'}`}>{item.change === null ? 'Sem comparação' : `${item.change > 0 ? '+' : ''}${number(item.change)} ${units[item.metric]}`} →</span></button>)}</div>}
        <button onClick={onExercise} className="text-blue-600 font-semibold text-sm mt-3">Ver todos os exercícios</button>
      </section>
      <p className="text-xs text-slate-500">Inclui sessões registradas, inclusive parciais e de conclusão não confirmada; apenas séries com repetições válidas entram nos cálculos. Volume é carga × repetições e não mede força por si só.</p>
    </> : <>
      <label className="block text-sm font-semibold text-slate-700">Buscar exercício<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Nome do exercício" className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" /></label>
      <label className="block text-sm font-semibold text-slate-700">Exercício<select value={visible.some(e => e.id === chosen?.id) ? chosen?.id : ''} onChange={e => setSelected(e.target.value)} className="block mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal"><option value="" disabled>{visible.length ? 'Selecione um exercício' : 'Nenhum exercício encontrado'}</option>{visible.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
      {chosen ? <section className={card}><h3 className="font-semibold text-lg">{chosen.name}</h3><p className="text-sm text-slate-500 mt-1">{periodLabel} · {current.length} {current.length===1?'sessão':'sessões'}</p>
        <div className="flex flex-wrap gap-2 mt-4">{(hasLoad ? ['load', 'reps', 'estimatedMax', 'volume'] : ['reps']).map((value: EvolutionMetric) => <button key={value} aria-pressed={activeMetric === value} onClick={() => setMetric(value)} className={`evolution-option px-3 py-2 text-xs rounded-lg ${activeMetric === value ? 'bg-blue-50 text-blue-700 font-semibold' : 'bg-slate-50 text-slate-600'}`}>{labels[value]}</button>)}</div>
        {record ? <><div className="evolution-result-grid mt-5">
          <div><p className="text-xs text-slate-500">Melhor resultado no período</p><p className="evolution-value">{number(Number(record[activeMetric]))} <span>{units[activeMetric]}</span></p><p className="text-xs text-slate-500">{date(record.date)}{activeMetric === 'load' ? ` · ${record.bestRepsAtLoad} reps` : ''}</p></div>
          <div><p className="text-xs text-slate-500">Primeiro → último registro</p><p className="evolution-value">{change === null ? 'Sem comparação suficiente' : `${change > 0 ? '+' : ''}${number(change)} ${units[activeMetric]}`}</p></div>
        </div>
        <p className="evolution-chart-note">{chartPoints.length} {chartPoints.length===1?'registro real':'registros reais'} desta métrica{chartPoints.length!==current.length?` · ${current.length-chartPoints.length} sem dados para o gráfico`:''}</p>
          <div className="evolution-chart" role="img" aria-label={`Gráfico de ${labels[activeMetric]} de ${chosen.name}, ${periodLabel}, ${chartPoints.length} pontos reais`}><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 12, left: 0, right: 12, bottom: 8 }}>
            <CartesianGrid stroke="var(--evo-grid)" strokeDasharray="3 4" vertical={false}/>
            <XAxis dataKey="timestamp" type="number" domain={domain} tickFormatter={shortDate} minTickGap={32} tick={{ fontSize: 11, fill:'var(--evo-muted)' }} axisLine={{stroke:'var(--evo-border)'}} tickLine={false}/>
            <YAxis width={39} tick={{ fontSize: 11, fill:'var(--evo-muted)' }} domain={[0, 'auto']} axisLine={false} tickLine={false}/>
            <Tooltip offset={9} cursor={{stroke:'var(--evo-border)',strokeDasharray:'3 3'}} content={({active,payload})=>{const point=payload?.[0]?.payload;if(!active||!point)return null;return <div className="evolution-chart-tooltip"><span>{date(point.date)}</span><strong>{number(Number(point[activeMetric]))} {units[activeMetric]}</strong></div>}}/>
            <Line type="linear" dataKey={activeMetric} stroke="var(--evo-blue)" strokeWidth={2} dot={{ r: 3 }} activeDot={{r:5}} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>
        </> : <p className="py-8 text-sm text-slate-500">Não há registros suficientes para esta métrica no período.</p>}
        {activeMetric === 'estimatedMax' ? <p className="text-xs text-slate-500">Estimativa pela fórmula de Epley, apenas para séries de 1 a 12 repetições. Não representa uma carga máxima testada.</p> : null}
        {!hasLoad ? <p className="text-xs text-slate-500">Sem carga válida registrada. Exibimos repetições, sem atribuir quilogramas ou inferir tempo e distância.</p> : null}
        <div className="evolution-result-grid mt-5">
          <div><p className="text-xs text-slate-500">Volume no período</p><p className="evolution-value">{current.some(p => p.load !== null) ? `${number(current.reduce((sum, p) => sum + p.volume, 0))} kg·reps` : 'Não disponível'}</p></div>
          <div><p className="text-xs text-slate-500">Último resultado · {labels[activeMetric]}</p><p className="evolution-value">{latest ? `${number(Number(latest[activeMetric]))} ${units[activeMetric]}` : 'Não disponível'}</p>{latest&&<p className="text-xs text-slate-500">{date(latest.date)}</p>}</div>
        </div>
        <h4 className="font-semibold mt-6 mb-3">Registros que compõem o gráfico</h4>
        {chartPoints.length!==current.length&&<p className="text-xs text-slate-500 mb-3">As sessões sem registro válido para esta métrica podem ser consultadas em outras métricas ou no histórico.</p>}
        {chartPoints.length===0?<p className="text-sm text-slate-500">Nenhum registro válido para este gráfico.</p>:<div className="evolution-records"><table className="evolution-records-table w-full text-sm text-left"><thead className="text-xs text-slate-500"><tr><th scope="col">Data</th><th scope="col">Carga × reps</th><th scope="col">Reps máx.</th><th scope="col">Sessão</th></tr></thead><tbody>{[...chartPoints].reverse().map(p => <tr key={p.historyId} data-history-id={p.historyId}>
          <td data-field="date">{onSession ? <button className="evolution-date-link" onClick={() => onSession(p.historyId)} aria-label={`Abrir sessão de ${date(p.date)}`}>{date(p.date)}</button> : <span className="evolution-date-link">{date(p.date)}</span>}</td>
          <td data-field="load"><span className="evolution-mobile-label" aria-hidden="true">Carga × reps</span><span className="evolution-data-value">{p.load !== null ? `${number(p.load)} kg × ${p.bestRepsAtLoad}` : '—'}</span></td>
          <td data-field="reps"><span className="evolution-mobile-label" aria-hidden="true">Reps máx.</span><span className="evolution-data-value">{p.reps ?? '—'}</span></td>
          <td data-field="status"><span className={`evolution-status ${p.completionKnown===false?'unknown':p.partial?'partial':'complete'}`}>{p.completionKnown === false ? 'Conclusão não confirmada' : p.partial ? 'Parcial' : 'Concluída'}</span></td>
        </tr>)}</tbody></table></div>}
      </section> : <p className={card}>{search ? 'Nenhum exercício encontrado para esta busca.' : 'Seus treinos existem, mas não há séries disponíveis para comparar exercícios.'}</p>}
    </>}
  </div>;
}
