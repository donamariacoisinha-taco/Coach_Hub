import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { supabase } from '../../lib/api/supabase';
import { getGuestDashboard } from '../../lib/guest/guestPersistence';
import { exerciseComparison, exerciseComparisonHistory, setVolume, type ComparedSet, type ComparisonSession } from '../../domain/workout/exerciseComparison';

const views = ['Resumo', 'Séries', 'Evolução'] as const;
const number = new Intl.NumberFormat('pt-BR', {maximumFractionDigits: 2});
const shortDate = new Intl.DateTimeFormat('pt-BR', {day:'2-digit',month:'short'});
type Props = { name: string; exerciseId: string | undefined; historyId: string | null; userId?: string; guest: boolean; today: ComparedSet[]; planned: number; history?: ComparisonHistory };
type ReadState = {key:string;status:'loading'|'ready'|'error';sessions:ComparisonSession[]};

function Bar({label,value,max,past=false}:{label:string;value:number;max:number;past?:boolean}) {
  return <div className="grid min-w-0 grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-1.5 text-[11px]">
    <span className="text-slate-600">{label}</span><span aria-hidden="true" className="h-1.5 rounded bg-slate-100">
      <span className={`block h-full rounded ${past?'bg-slate-400':'bg-blue-600'}`} style={{width:`${value/max*100}%`}}/>
    </span><span className="font-semibold tabular-nums">{number.format(value)} kg</span>
  </div>;
}

type DatedSet = { label:string; weight:number };
function Trend({points}:{points:DatedSet[]}) {
  const top=Math.max(...points.map(p=>p.weight)), bottom=Math.min(...points.map(p=>p.weight));
  const scale=Math.max(top-bottom,1);
  const pos=points.map((p,i)=>({x:44+i*192/(points.length-1),y:67-(p.weight-bottom)*43/scale}));
  return <svg className="h-16 w-full" viewBox="0 0 280 94" role="img"
      aria-label={points.map(p=>`${p.label}: ${number.format(p.weight)} kg`).join('; ')}>
    <path d="M8 23H272M8 68H272" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
    <polyline points={pos.map(p=>`${p.x},${p.y}`).join(' ')} fill="none" stroke="#6488b9" strokeWidth="2"/>
    {pos.map((p,i)=><g key={i}>
      <circle cx={p.x} cy={p.y} r="4.2" fill={points[i].label==='Hoje'?'#2563eb':'#fff'} stroke="#2563eb" strokeWidth="1.6"/>
      <text x={p.x} y={p.y-8} textAnchor="middle" fontSize="10" fill="#334155">{number.format(points[i].weight)} kg</text>
      <text x={p.x} y="88" textAnchor="middle" fontSize="9.5" fill="#475569">{points[i].label}</text>
    </g>)}
  </svg>;
}

type ComparisonHistory = { available: boolean; ready: boolean; failed: boolean; sessions: ComparisonSession[]; retry: () => void };

export function useExerciseComparisonHistory(
  {exerciseId,historyId,userId,guest}: Pick<Props,'exerciseId'|'historyId'|'userId'|'guest'>,
  enabled=true,
): ComparisonHistory {
  const owner=guest?'guest':userId;
  const key=JSON.stringify([owner,historyId,exerciseId]);
  const [read,setRead]=useState<ReadState>({key:'',status:'loading',sessions:[]});
  const [retry,setRetry]=useState(0);
  const available=Boolean(enabled&&exerciseId&&owner&&(guest||historyId));
  useEffect(()=>{
    if (!available) return;
    let cancelled=false;
    const controller=new AbortController();
    const load=async()=>{
      try {
        let sessions:ComparisonSession[];
        if (guest) {
          const data=getGuestDashboard().history;
          sessions=exerciseComparisonHistory((data??[]).map(item=>({id:item?.id,date:item?.completed_at,logs:item?.workout_sets_logs})),exerciseId,historyId??undefined);
        } else {
          // Read only: only this account, this exercise, and closed workouts. Keep the active workout out.
          const {data,error}=await supabase.from('workout_sets_log')
            .select('history_id, exercise_id, set_number, weight_achieved, reps_achieved, workout_history!inner(completed_at)')
            .eq('exercise_id',exerciseId).eq('user_id',owner).neq('history_id',historyId!)
            .not('workout_history.completed_at','is',null).order('created_at',{ascending:false})
            .limit(150).abortSignal(controller.signal);
          if(error) throw error;
          const grouped=new Map<string,{id:string;date:string;logs:NonNullable<typeof data>}>();
          for (const row of data??[]) {
            const history = Array.isArray(row.workout_history) ? row.workout_history[0] : row.workout_history;
            if (!row.history_id || !history?.completed_at) continue;
            if(!grouped.has(row.history_id)) grouped.set(row.history_id,{id:row.history_id,date:history.completed_at,logs:[]});
            grouped.get(row.history_id)!.logs.push(row);
          }
          sessions=exerciseComparisonHistory([...grouped.values()],exerciseId,historyId??undefined);
        }
        if(!cancelled)setRead({key,status:'ready',sessions});
      } catch {
        if(!cancelled)setRead({key,status:'error',sessions:[]});
      }
    };
    void load();
    return ()=>{cancelled=true;controller.abort();};
  },[exerciseId,historyId,guest,key,owner,retry,available]);

  const loaded=available&&read.key===key;
  const ready=loaded&&read.status==='ready';
  const failed=loaded&&read.status==='error';
  const sessions=ready?read.sessions:[];
  return {available, ready, failed, sessions, retry:()=>{setRead({key,status:'loading',sessions:[]});setRetry(n=>n+1);}};
}

export function ExerciseComparisonCarousel({name,exerciseId,historyId,userId,guest,today,planned,history}:Props) {
  const id=useId();
  const deck=useRef<HTMLDivElement>(null);
  const [page,setPage]=useState(0);
  const localHistory=useExerciseComparisonHistory({exerciseId,historyId,userId,guest}, !history);
  const {available,ready,failed,sessions,retry:retryHistory}=history??localHistory;
  const last=sessions[0];
  const stats=useMemo(()=>exerciseComparison(today,last?.sets??[],planned),[today,last,planned]);
  const seriesMax=Math.max(1,...stats.rows.flatMap(row=>[row.today?setVolume(row.today):0,row.last?setVolume(row.last):0]));
  const first=today.find(s=>s.number===1);
  const priorFirst=last?.sets.find(s=>s.number===1);
  const points:DatedSet[]=sessions.slice().reverse().flatMap(s=>{
    const set=s.sets.find(r=>r.number===1);
    return set?[{weight:set.weight,label:s===last?'Último':shortDate.format(new Date(s.date))}]:[];
  });
  if(first) points.push({label:'Hoje',weight:first.weight});

  const navigate=(index:number)=>{
    const el=deck.current;
    if(!el) return;
    const dest=Math.min(views.length-1,Math.max(0,index));
    setPage(dest);
    el.scrollTo({left:dest*el.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  const keyNav=(event:KeyboardEvent<HTMLDivElement>)=>{
    if(event.target!==event.currentTarget||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();
    navigate(event.key==='Home'?0:event.key==='End'?views.length-1:page+(event.key==='ArrowLeft'?-1:1));
  };
  const notice = !available ? 'O histórico aparece quando este treino estiver carregado.'
    : failed ? 'Não foi possível carregar o histórico.'
      : !ready ? 'Carregando o último treino…'
        : !last ? 'Ainda não há outro treino registrado deste exercício.' : null;
  const wrap=(label:string,order:number,content:ReactNode)=><div aria-label={label} role="group" aria-roledescription="página"
        aria-hidden={page!==order} inert={page!==order} className={`h-full w-full min-w-0 shrink-0 snap-start snap-always p-3 ${order===1?'overflow-hidden':'overflow-y-auto'}`}>
    {content}
  </div>;
  const muted='text-xs leading-relaxed text-slate-600';

  return <section aria-label="Comparação do exercício" className="min-w-0 space-y-2">
    <h3 className="break-words text-lg font-bold leading-tight tracking-tight text-slate-900">{name || 'Exercício'}</h3>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
      <div id={id} ref={deck} tabIndex={0} role="region" aria-label="Deslize ou use as setas para ver as três comparações"
        onPointerDownCapture={event=>event.stopPropagation()}
        onKeyDown={keyNav} onScroll={event=>{
          const el=event.currentTarget;
          if(el.clientWidth) setPage(Math.min(2,Math.max(0,Math.round(el.scrollLeft/el.clientWidth))));
        }}
        className="flex h-36 items-start snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain scrollbar-none focus-visible:outline-2 focus-visible:outline-blue-700">
        {wrap('1 de 3: Comparação rápida',0,<div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div><h4 className="text-sm font-bold">Hoje × último treino</h4><p className={muted}>Volume · carga × repetições</p></div>
            {stats.percent!==null&&<span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-xs font-bold tabular-nums text-blue-800">{stats.percent>0?'+':''}{stats.percent}%</span>}
          </div>
          {stats.comparableCount>0?<><Bar label="Hoje" value={stats.todayVolume} max={Math.max(stats.todayVolume,stats.lastVolume)}/>
            <Bar label="Último treino" value={stats.lastVolume} max={Math.max(stats.todayVolume,stats.lastVolume)} past/>
            <p className="text-[11px] leading-snug text-slate-600">Só séries concluídas nos dois treinos ({stats.comparableCount}).</p></>:
            <p className={muted}>{notice??(!today.length?'Registre uma série para comparar.':'Sem séries com carga comparável nos dois treinos.')}</p>}
          {failed&&<button type="button" className="min-h-11 rounded-md text-xs font-semibold text-blue-800 underline" onClick={retryHistory}>Tentar carregar de novo</button>}
        </div>)}
        {wrap('2 de 3: Comparação por série',1,<div className="flex h-full min-h-0 flex-col gap-1">
          <div className="shrink-0"><h4 className="text-sm font-bold">Série por série</h4><p className={muted}>Volume em kg · carga × repetições</p></div>
          <div role="region" aria-label="Detalhes das séries" tabIndex={0}
            className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-blue-700">
            {notice&&<p className={muted}>{notice}</p>}
            {stats.rows.map(row=>{
            const a=row.today&&row.today.weight>0?setVolume(row.today):null;
            const b=row.last&&row.last.weight>0?setVolume(row.last):null;
            return <div key={row.number} className="space-y-1 border-t border-slate-200 pt-1.5">
              <h5 className="text-xs font-semibold">Série {row.number}</h5>
              {a!==null?<Bar label="Hoje" value={a} max={seriesMax}/>:<p className={muted}>{row.today?'Hoje: sem carga externa.':'Ainda não feita hoje.'}</p>}
              {b!==null?<Bar label="Último treino" value={b} max={seriesMax} past/>:last&&<p className={muted}>{row.last?'Último: sem carga externa.':'Sem registro desta série no último treino.'}</p>}
            </div>;
          })}</div>
        </div>)}
        {wrap('3 de 3: Evolução da carga',2,<div className="space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2"><h4 className="text-sm font-bold">Evolução</h4><p className={muted}>Carga da 1ª série concluída</p></div>
          <p className="text-xs font-semibold tabular-nums">Hoje: {first?`${number.format(first.weight)} kg`:'—'} <span className="text-slate-600">· Último: {priorFirst?`${number.format(priorFirst.weight)} kg`:'—'}</span></p>
          {points.length>1?<Trend points={points}/>:<p className={muted}>{notice??'O gráfico precisa de duas séries registradas em treinos distintos.'}</p>}
        </div>)}
      </div>
      <nav aria-label="Perspectivas do exercício" className="grid grid-cols-3 border-t border-slate-200 bg-white">
        {views.map((view,index)=><button key={view} type="button" aria-controls={id} aria-current={index===page?'true':undefined}
          onClick={()=>navigate(index)}
          className={`min-h-11 min-w-0 border-b-2 px-0.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 ${index===page?'border-blue-600 bg-blue-50/60 text-blue-800':'border-transparent text-slate-600'}`}>{view}</button>)}
      </nav>
    </div>
  </section>;
}
