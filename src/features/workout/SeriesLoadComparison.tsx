import { useEffect, useId, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { cumulativeSetVolume } from '../../domain/workout/exerciseComparison';

export function SeriesActions({number, hasNote, dark, actions}: {
  number:number; hasNote:boolean; dark:boolean; actions:{label:string;run:()=>void}[];
}) {
  const [open,setOpen]=useState(false);
  const id=useId();
  const wrapper=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open) return;
    const outside=(event:PointerEvent)=>{
      if(event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  return <div ref={wrapper} className="contents" onKeyDown={event=>{
    if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false);trigger.current?.focus();}
  }}>
    <button ref={trigger} type="button" aria-label={`Opções da série ${number}`} aria-expanded={open}
      aria-controls={id} onClick={()=>setOpen(value=>!value)}
      className={`absolute right-1.5 top-1 z-10 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-600 ${dark?'text-slate-200':'text-slate-600'}`}>
      <span className="grid size-6 place-items-center rounded-full border border-current">
        <MoreHorizontal size={15} aria-hidden="true" />
      </span>
      {hasNote && <span className="absolute right-2 top-1.5 size-2 rounded-full bg-blue-600" aria-hidden="true" />}
    </button>
    <div id={id} hidden={!open} className={`order-last mt-2 rounded-lg border ${dark?'border-slate-600':'border-slate-200'}`}>
      {actions.map(({label,run})=><button key={label} type="button" onClick={()=>{
        setOpen(false);trigger.current?.focus();run();
      }} className={`block min-h-11 w-full px-3 text-left text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 ${dark?'text-slate-100':'text-slate-700'}`}>{label}</button>)}
    </div>
  </div>;
}

const kg=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2});
/** Single compact summary for the *current* series. No visual comparison bars. */
export function SeriesLoadComparison({data,seriesNumber,dark=false,pending=false,failed=false}:{
  data:ReturnType<typeof cumulativeSetVolume>; seriesNumber:number; dark?:boolean; pending?:boolean; failed?:boolean;
}) {
  if(!data) return null;
  const {total,lastTotal,preview}=data;
  const delta=lastTotal===null?null:Number((total-lastTotal).toFixed(2));
  return <section aria-label="Comparação de volume acumulado da série atual" data-testid="current-series-volume"
    className={`mb-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border px-2 py-2 text-[11px] min-[430px]:text-xs leading-relaxed tabular-nums ${dark?'border-slate-700 bg-slate-900 text-slate-200':'border-slate-200 bg-slate-50 text-slate-700'}`}>
    <span title="Soma de peso × repetições até esta série" className="whitespace-nowrap font-bold">Volume · série {seriesNumber}</span>
    <span aria-hidden="true" className={dark?'text-slate-500':'text-slate-300'}>|</span>
    <span className="whitespace-nowrap font-semibold">{preview?'Atual (prévia)':'Atual'} {kg.format(total)} kg</span>
    {lastTotal===null ? <span className={dark?'text-slate-400':'text-slate-600'}>{failed?'Histórico indisponível':pending?'Carregando histórico…':'Sem série equivalente no último treino'}</span> :
      <span className="whitespace-nowrap">· Último {kg.format(lastTotal)} kg</span>}
    {delta!==null&&<span className={`ml-auto whitespace-nowrap rounded-full px-1.5 py-0.5 font-semibold ${delta>0?(dark?'bg-emerald-900/40 text-emerald-300':'bg-emerald-100 text-emerald-800'):(dark?'bg-slate-800 text-slate-300':'bg-slate-200 text-slate-700')}`}>
      {delta===0?'Sem mudança':`${delta>0?'+':''}${kg.format(delta)} kg`}
    </span>}
  </section>;
}
