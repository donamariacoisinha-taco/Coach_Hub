import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { type SessionProgress } from '../../domain/workout/sessionProgress';
import { setVolume } from '../../domain/workout/exerciseComparison';

const views = ['Resumo', 'Séries', 'Evolução'] as const;
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const kg = (n: number) => number.format(n) + ' kg';
const muted = 'text-xs leading-relaxed text-slate-600';

function SessionCurve({points}:{points:number[]}) {
  const max = Math.max(1, points[points.length-1]);
  const coords = points.map((value, i) => [10 + i*260/(points.length-1), 60-value*50/max]);
  return <svg className="h-14 w-full" viewBox="0 0 280 68" role="img"
    aria-label={'Volume acumulado de 0 a ' + kg(points[points.length-1]) + ' em ' + (points.length-1) + ' séries concluídas'}>
    <path d="M10 10H270 M10 35H270 M10 60H270" stroke="#cbd5e1" strokeDasharray="3 3" />
    <polyline points={coords.map(([x,y])=>x+','+y).join(' ')} stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" fill="none"/>
    <circle cx="270" cy={coords[coords.length-1][1]} r="4" fill="#2563eb"/>
  </svg>;
}

export function SessionProgressCarousel({progress}: {progress: SessionProgress | null}) {
  const id = useId();
  const deck = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const navigate = (index: number) => {
    const el = deck.current;
    if(!el) return;
    const dest = Math.min(views.length-1, Math.max(0,index));
    setPage(dest);
    el.scrollTo({left:dest*el.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  const keyNav = (event: KeyboardEvent<HTMLDivElement>) => {
    if(event.target!==event.currentTarget || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    navigate(event.key==='Home'?0:event.key==='End'?views.length-1:page+(event.key==='ArrowLeft'?-1:1));
  };
  const wrap = (label:string, order:number, content:ReactNode) => <div role="group" aria-label={label}
    aria-roledescription="página" aria-hidden={page!==order} inert={page!==order}
    className={`h-full w-full min-w-0 shrink-0 snap-start snap-always p-3 ${order===1?'overflow-hidden':'overflow-y-auto'}`}>{content}</div>;
  const empty = <p className={muted}>{progress ? 'Conclua uma série para acompanhar o treino.' : 'Carregando os dados da sessão…'}</p>;

  return <section aria-label="Acumulado do treino atual" className="min-w-0 space-y-2">
    <h3 className="text-lg font-bold leading-tight tracking-tight text-slate-900">Treino atual</h3>
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
      <div id={id} ref={deck} tabIndex={0} role="region" aria-label="Deslize ou use as setas para ver os três painéis"
        onPointerDownCapture={event=>event.stopPropagation()} onKeyDown={keyNav}
        onScroll={event=>{const el=event.currentTarget;if(el.clientWidth)setPage(Math.min(2,Math.max(0,Math.round(el.scrollLeft/el.clientWidth))));}}
        className="flex h-36 items-start snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain scrollbar-none focus-visible:outline-2 focus-visible:outline-blue-700">
        {wrap('1 de 3: Resumo da sessão',0,<div className="space-y-1.5">
          <h4 className="text-sm font-bold">Volume acumulado</h4>
          {progress?.series ? <>
            <p className="text-xl font-bold tabular-nums text-blue-800">{kg(progress.volume)}</p>
            <p className={muted}>{progress.groups.length} {progress.groups.length===1?'exercício':'exercícios'} · {progress.series} {progress.series===1?'série concluída':'séries concluídas'} · {progress.reps} reps</p>
            <p className={muted}>Carga × repetições, só das séries concluídas</p>
          </> : empty}
        </div>)}
        {wrap('2 de 3: Séries do treino',1,<div className="flex h-full min-h-0 flex-col gap-1">
          <h4 className="shrink-0 text-sm font-bold">Séries concluídas</h4>
          {progress?.series ? <div role="region" aria-label="Detalhes das séries" tabIndex={0}
            className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-blue-700">
            {progress.groups.map(group=><div key={group.index} className="space-y-1 border-t border-slate-200 pt-1">
              <h5 className="flex justify-between gap-2 text-xs font-semibold"><span>{group.name}</span><span className="shrink-0 tabular-nums">{kg(group.volume)}</span></h5>
              <ul className={muted}>{group.sets.map(set=><li key={set.number}>Série {set.number}: {kg(set.weight)} × {set.reps} = {kg(setVolume(set))}</li>)}</ul>
            </div>)}
          </div>:empty}
        </div>)}
        {wrap('3 de 3: Evolução da sessão',2,<div className="space-y-1">
          <h4 className="text-sm font-bold">Evolução do volume</h4>
          {progress?.series ? <><p className={muted}>Volume por série concluída, na ordem da ficha</p><SessionCurve points={progress.points}/></> : empty}
        </div>)}
      </div>
      <nav aria-label="Painéis do treino atual" className="grid grid-cols-3 border-t border-slate-200 bg-white">
        {views.map((view,index)=><button key={view} type="button" aria-controls={id} aria-current={index===page?'true':undefined}
          onClick={()=>navigate(index)}
          className={`min-h-11 min-w-0 border-b-2 px-0.5 text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-700 ${index===page?'border-blue-600 bg-blue-50/60 text-blue-800':'border-transparent text-slate-600'}`}>{view}</button>)}
      </nav>
    </div>
  </section>;
}
