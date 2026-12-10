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
export function SeriesLoadComparison({data,baseline,dark=false,pending=false,failed=false}:{
  data:ReturnType<typeof cumulativeSetVolume>; baseline?:number; dark?:boolean; pending?:boolean; failed?:boolean;
}) {
  if(!data) return null;
  const {total,lastTotal,count,preview}=data;
  // Shared axis with headroom: not automatically 100% on every keystroke.
  const target=Math.max(1,total,(baseline??total)*1.25,(lastTotal??0)*1.25);
  const tick=10**Math.floor(Math.log10(target));
  const max=Math.ceil(target/tick)*tick;
  const delta=lastTotal===null?null:Number((total-lastTotal).toFixed(2));
  const neutral=dark?'bg-slate-700 text-slate-200':'bg-slate-100 text-slate-700';
  const bar=(value:number,prior=false)=><div aria-hidden="true" data-volume-bar={prior?'last':'current'} className={`h-1.5 rounded-full ${dark?'bg-slate-700':'bg-slate-100'}`}>
    <div className={`h-full rounded-full ${prior?'bg-slate-500':'bg-blue-500'}`} style={{width:`${value/max*100}%`}}/>
  </div>;
  return <section aria-label="Comparação de volume acumulado" className={`mt-3 space-y-1.5 ${dark?'text-slate-200':'text-slate-700'}`}>
    <p title="Soma de peso × repetições" className="text-[11px] font-bold">Volume acumulado <span className="font-medium">· {count} {count===1?'série':'séries'}</span></p>
    {bar(total)}
    {lastTotal!==null && bar(lastTotal,true)}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] tabular-nums">
      <span className="font-semibold"><span className="mr-1 inline-block size-1.5 rounded-full bg-blue-500" aria-hidden="true"/>{preview?'Atual (prévia)':'Atual'} {kg.format(total)} kg</span>
      {lastTotal===null ? <span>{failed?'Histórico indisponível':pending?'Carregando histórico…':'Sem série equivalente no último treino'}</span> :
        <span><span className="mr-1 inline-block size-1.5 rounded-full bg-slate-500" aria-hidden="true"/>Último treino {kg.format(lastTotal)} kg</span>}
      {delta!==null && <span className={`ml-auto rounded-full px-2 py-0.5 font-bold ${delta>0?'bg-emerald-100 text-emerald-800':neutral}`}>
        {delta===0?'Sem mudança':`${delta>0?'+':''}${kg.format(delta)} kg`}
      </span>}
    </div>
  </section>;
}
