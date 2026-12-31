import { TimedHistoryMetrics } from './TimedHistoryMetrics';
import {SavedTimedSummary} from './SavedWorkoutSummary';
import {useGuidedResume,GuidedResumeNotice} from './useGuidedResume';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, Moon, Sun, SkipBack, SkipForward, RotateCcw, MoreHorizontal, ArrowLeftRight, BookOpen, X, Volume2, VolumeX, Image as ImageIcon } from 'lucide-react';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { exerciseApi } from '../../lib/api/exerciseApi';
import './funcional15Player.css';
import './guidedPlayerControls.css';
import {GuidedMediaStage} from './GuidedMediaStage';
import {GuidedUpcomingExercise,upcomingExercise} from './GuidedUpcomingExercise';
import {TimedSetupRow,TimedInfoButton,TimedWorkoutGuide} from './TimedWorkoutLayout';
import {hiitMediaCandidates,HiitMediaAttribution,type HiitMediaInfo} from './Hiit15Media';
import { useWorkoutCountdownCue } from './useWorkoutCountdownCue';
import { gymplanNarrationTrack } from '../../domain/workout/gymplanNarration';
import { useGuidedNarration } from './useGuidedNarration';
import { funcionalNarrationTrack } from '../../domain/workout/funcionalNarration';
import { ExerciseReplaceScreen } from '../../components/ExerciseReplaceScreen';
import { isApprovedGymPlanVideo } from '../../lib/exercises/gymPlanMedia';
import { GymPlanSetupVideo } from './GymPlanSetupVideo';
import { selectSetupDemo, SetupPreviewThumbnail, WorkoutSetupPreview } from './WorkoutSetupPreview';
import { Funcional15Media, funcionalMediaCandidates } from './Funcional15Media';
import { GymPlan15Media, GymPlan15Preview } from './GymPlan15Media';
import { GYMPLAN_TITLE, GYMPLAN_DESCRIPTION, GYMPLAN_LEVELS, GYMPLAN_STANDARD, GYMPLAN_ALTERNATIVES, GYMPLAN_TOTAL_SECONDS, GYMPLAN_WORK_STATIONS, GYMPLAN_MOBILITY, GYMPLAN_SOURCE, defaultGymplanPreference, gymplanStation, gymplanPlan, readGymplanPreference, saveGymplanPreference, readGymplanHistory, saveGymplanSession } from '../../domain/workout/gymplan15';
import type { Exercise } from '../../types';
import { hybridDuration, hybridProgress, initialHybridClock, restartHybridClock, timedExecutionTotals, moveHybridClock, pauseHybridClock, resumeHybridClock, tickHybridClock, HYBRID_PHASE_LABEL } from '../../domain/workout/hybrid15';
import { defaultFuncionalPreference, enrichFuncionalExercise, FUNCIONAL_ALTERNATIVES, FUNCIONAL_DESCRIPTION, FUNCIONAL_LEVELS, FUNCIONAL_STANDARD, FUNCIONAL_TITLE, FUNCIONAL_TOTAL_SECONDS, FUNCIONAL_WORK_STATIONS, FUNCIONAL_CHILD_POSE, funcionalPlan, readFuncionalHistory, readFuncionalPreference, saveFuncionalPreference, saveFuncionalSession, type FuncionalExercise, type FuncionalPhase, type FuncionalPreference, type FuncionalSession } from '../../domain/workout/funcional15';

const primary = 'min-h-12 rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const format = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const safety = 'Técnica antes da velocidade. O circuito tem 15 minutos, além de 5 minutos de aquecimento e 5 de volta à calma; níveis vigorosos podem exigir aquecer e desacelerar por 5–10 minutos cada. Pause o cronômetro se precisar de mais tempo. Se estiver retomando, escolha a intensidade moderada. Não force dor ou amplitude. Pare e procure avaliação se sentir dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional.';

const gymplanSafety = 'Treino de força em ritmo controlado, com carga leve. São 3 minutos de mobilidade, 10 de circuito e 2 de volta à calma. Aqueça e desacelere por mais tempo (5–10 min cada) se necessário, principalmente em intensidade alta. Pare se perder a técnica, doer ou precisar recuperar o fôlego. Não faça esforço máximo. Se estiver retomando, escolha o nível leve.';
const urgentSafety = 'Dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional? Pare e procure avaliação.';
const actionDock = 'shrink-0 border-t border-slate-200/80 bg-white px-3 pt-2 sm:px-6 [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]';

function SafetyDetails({ dark = false, gymplan = false }: { dark?: boolean; gymplan?: boolean }) {
  return <details className={'group rounded-xl px-3 text-xs leading-relaxed ' + (dark ? 'border border-[#344157] bg-[#111D2D] text-[#F1C26D]' : 'border border-amber-200/70 bg-amber-50/60 text-amber-950')}>
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold [&::-webkit-details-marker]:hidden"><ShieldCheck aria-hidden="true" className="size-4 shrink-0" /><span className="flex-1">Orientações de segurança</span><ChevronRight aria-hidden="true" className="size-4 shrink-0 group-open:rotate-90" /></summary>
    {gymplan&&<p className="pb-2 font-semibold">{urgentSafety}</p>}
    <p className="pb-3">{gymplan ? gymplanSafety : safety} <a className="font-semibold underline" href="https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/warm-up-cool-down" rel="noreferrer" target="_blank">Orientações de aquecimento e volta à calma (AHA)</a>.</p>
  </details>;
}

function MetricRing({ fraction, dark, recovery = false }: { fraction: number; dark: boolean; recovery?: boolean }) {
  const safe = Math.max(0,Math.min(1,fraction));
  return <svg aria-hidden="true" viewBox="0 0 36 36" className="hidden size-7 shrink-0 min-[360px]:block sm:size-9" fill="none"><circle cx="18" cy="18" r="14" stroke={dark ? '#243248' : '#dce5ef'} strokeWidth="4"/><circle cx="18" cy="18" r="14" stroke={recovery ? (dark ? '#75DEBB' : '#087F78') : (dark ? '#79B8FF' : '#0066E5')} strokeWidth="4" strokeLinecap="round" strokeDasharray={(2*Math.PI*14*safe) + ' ' + (2*Math.PI*14)} transform="rotate(-90 18 18)"/></svg>;
}


/** Horizontal gestures reveal or choose, never invoke a destructive or replacement action.
 * touch-action: pan-y leaves the native vertical scroll intact. */
function useFinishedSwipe(onFinish: (direction: -1 | 1, event: React.PointerEvent<HTMLElement>) => void, threshold = 36) {
  const start = useRef<{x: number; y: number; pointer: number} | null>(null);
  const swallowClick = useRef(false);
  return {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      if (event.button > 0 || event.isPrimary === false) return;
      swallowClick.current = false;
      start.current = {x:event.clientX,y:event.clientY,pointer:event.pointerId};
    },
    onPointerMove(event: React.PointerEvent<HTMLElement>) {
      const initial=start.current;
      if (!initial || initial.pointer!==event.pointerId) return;
      const dx=event.clientX-initial.x,dy=event.clientY-initial.y;
      if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4) {
        try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* optional in older browsers */ }
      }
    },
    onPointerUp(event: React.PointerEvent<HTMLElement>) {
      const initial=start.current;
      start.current=null;
      if(!initial || initial.pointer!==event.pointerId) return;
      const dx=event.clientX-initial.x,dy=event.clientY-initial.y;
      if(Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*1.4) {
        swallowClick.current=true;
        onFinish(dx<0?-1:1,event);
      }
    },
    onPointerCancel() {start.current=null;swallowClick.current=false;},
    onClickCapture(event: React.MouseEvent<HTMLElement>) {
      if(swallowClick.current&&event.detail!==0) {event.preventDefault();event.stopPropagation();}
      swallowClick.current=false;
    },
  };
}

function SetupSheet({ title, subtitle, children, onClose, initialFocus }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; initialFocus?: string }) {
  const panel=useRef<HTMLDivElement>(null);
  const close=useRef<HTMLButtonElement>(null);
  const drag=useRef<number|null>(null);
  useEffect(()=>{
    const target=initialFocus?(panel.current as HTMLDivElement|null)?.querySelector<HTMLElement>(initialFocus):null;
    (target??close.current)?.focus();
  },[]);
  const keyDown=(event: React.KeyboardEvent<HTMLDivElement>)=>{
    if(event.key==='Escape'){event.preventDefault();onClose();return;}
    if(event.key!=='Tab'||!panel.current)return;
    const controls=Array.from((panel.current as HTMLDivElement).querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href],summary,[tabindex="0"]')).filter(el=>!el.closest('[hidden]')&&!el.closest('[inert]'));
    if(!controls.length)return;
    const first=controls[0],last=controls[controls.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  };
  return <div className="funcional-setup-sheet-backdrop" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div ref={panel} className="funcional-setup-sheet" role="dialog" aria-modal="true" aria-label={title} onKeyDown={keyDown}>
      <div className="funcional-sheet-handle" aria-hidden="true" onPointerDown={e=>{drag.current=e.clientY;try{e.currentTarget.setPointerCapture?.(e.pointerId);}catch{}}} onPointerCancel={()=>{drag.current=null;}} onPointerUp={e=>{if(drag.current!==null&&e.clientY-drag.current>65)onClose();drag.current=null;}}><span/></div>
      <header className="funcional-sheet-header"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button ref={close} type="button" aria-label={'Fechar '+title.toLocaleLowerCase('pt-BR')} className="funcional-glass-control funcional-sheet-close" onClick={onClose}><X aria-hidden="true" className="size-5"/></button></header>
      <div className="funcional-sheet-content">{children}</div>
      <footer className="funcional-sheet-footer"><button type="button" className="funcional-glass-primary funcional-setup-start" onClick={onClose}>Concluir</button></footer>
    </div>
  </div>;
}

function SetupStationRow({ station, catalog, index, revealed, expanded, onReveal, onExpand, onReplace, onPreview }: { key?: string; station: FuncionalExercise; catalog: readonly Exercise[]; index: number; revealed: boolean; expanded: boolean; onReveal: (open: boolean)=>void; onExpand: (open: boolean)=>void; onReplace:()=>void; onPreview?:()=>void }) {
  const identity=useRef<HTMLButtonElement>(null);
  const more=useRef<HTMLButtonElement>(null);
  const replace=useRef<HTMLButtonElement>(null);
  const row=useRef<HTMLDivElement>(null);
  const pendingFocus=useRef<'identity'|'more'|'replace'|null>(null);
  useEffect(()=>{
    const target=pendingFocus.current;
    if(!target)return;
    const element=target==='identity'?identity.current:target==='more'?more.current:replace.current;
    if(element){pendingFocus.current=null;element.focus();}
  },[revealed,expanded]);
  const swipe=useFinishedSwipe(direction=>{
    // A gesture alone should not move focus. Restore only if it removes a focused control.
    const focused=document.activeElement;
    if(direction<0&&focused===more.current)pendingFocus.current='replace';
    if(direction>0&&revealed&&focused&&row.current?.contains(focused)&&focused!==identity.current)pendingFocus.current='more';
    onReveal(direction<0);if(direction<0)onExpand(false);
  });
  const detailsId='funcional-station-details-'+index;
  const hasDetails=Boolean(station.instructions||station.description||station.technical_tips||station.equipment);
  return <li className="funcional-swipe-station" data-testid={'funcional-station-row-'+index}>
    <div ref={row} className="funcional-swipe-row" data-revealed={revealed} {...swipe} onKeyDown={e=>{if(e.key==='Escape'&&revealed){e.stopPropagation();e.preventDefault();pendingFocus.current='more';onReveal(false);}}}>
      <button ref={identity} type="button" aria-label={'Detalhes de '+station.name} aria-haspopup={onPreview?'dialog':undefined} aria-expanded={onPreview?undefined:expanded} aria-controls={onPreview?undefined:detailsId} className="funcional-station-identity" onClick={()=>{if(onPreview){onReveal(false);onPreview();return;}onReveal(false);onExpand(!expanded);}}>
        <StationThumbnail movement={station} catalog={catalog} index={index}/>
        <span className="funcional-station-name"><strong>{station.name}</strong>{station.impact&&<span>Impacto {station.impact.toLowerCase()}</span>}{station.id.startsWith("gymplan15:")&&<span>{station.equipment}</span>}</span>
      </button>
      {revealed ? <div className="funcional-revealed-actions" role="group" aria-label={'Ações de '+station.name}>
        <button ref={replace} type="button" className="funcional-replace-action" aria-label={'Substituir '+station.name} onClick={onReplace}><ArrowLeftRight aria-hidden="true" className="size-5"/>Substituir</button>
        <button type="button" className="funcional-technique-action" aria-label={'Ver técnica de '+station.name} onClick={e=>{if(onPreview){onReveal(false);onPreview();return;}if(e.detail===0||document.activeElement===e.currentTarget)pendingFocus.current='identity';onReveal(false);onExpand(true);}}><BookOpen aria-hidden="true" className="size-5"/>Ver técnica</button>
      </div> : <button ref={more} type="button" className="funcional-more-action" aria-label={'Ações de '+station.name} aria-expanded={false} onClick={e=>{if(e.detail===0||document.activeElement===e.currentTarget)pendingFocus.current='replace';onExpand(false);onReveal(true);}}><MoreHorizontal aria-hidden="true" className="size-6"/></button>}
    </div>
    <div id={detailsId} hidden={!expanded} className="funcional-station-details">
      {(station.instructions||station.description)&&<p>{station.instructions||station.description}</p>}
      {station.technical_tips&&station.technical_tips!==(station.instructions||station.description)&&<p><b>Técnica:</b> {station.technical_tips}</p>}
      {station.equipment&&<p>Equipamento: {station.equipment}</p>}
      {expanded&&!onPreview&&isApprovedGymPlanVideo(station.video_url)&&<GymPlanSetupVideo key={station.video_url} name={station.name} video={station.video_url}/>}
      {!hasDetails&&<p>Descrição técnica indisponível na biblioteca.</p>}
    </div>
  </li>;
}

function funcionalSetupMedia(movement:FuncionalExercise,catalog:readonly Exercise[]){
  if(movement.id.startsWith('gymplan15:')&&movement.video_url)return {url:movement.video_url,kind:'video' as const,poster:movement.image_url};
  return selectSetupDemo(funcionalMediaCandidates({id:'setup-thumbnail',kind:'work',name:movement.name,seconds:1,instruction:'',movement},catalog),movement.video_url);
}
function StationThumbnail({ movement, catalog, index, showIndex = true }: { movement: FuncionalExercise; catalog: readonly Exercise[]; index: number; showIndex?: boolean }) {
  const media=funcionalSetupMedia(movement,catalog);
  const source=media?.kind==='video'?media.poster:media?.url;
  const [failedSources,setFailedSources]=useState<ReadonlySet<string>>(()=>new Set());
  const usableSource=source&&!failedSources.has(source)?source:undefined;
  return <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 sm:h-14 sm:w-14">
    {usableSource
      ? <img src={usableSource} alt={'Demonstração: ' + movement.name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-contain" onError={() => setFailedSources(previous=>new Set([...previous,usableSource]))} />
      : media?.kind==='video' ? <span role="img" aria-label={'Vídeo disponível: ' + movement.name} className="grid h-full w-full place-items-center text-blue-700"><Play aria-hidden="true" className="size-5" /></span> : <span role="img" aria-label={'Sem imagem: ' + movement.name} className="grid h-full w-full place-items-center text-slate-500"><ImageIcon aria-hidden="true" className="size-5" /></span>}
    {showIndex&&<span aria-hidden="true" className="absolute left-0.5 top-0.5 grid size-4 place-items-center rounded bg-slate-900/90 text-[10px] font-semibold text-white">{index + 1}</span>}
  </span>;
}

export function Funcional15CatalogCard({ gymplan = false }: {gymplan?: boolean} = {}) {
  const { navigate } = useNavigation();
  return <article className={card + ' flex min-w-0 flex-col gap-3'}>
    <p className="text-[10px] font-black uppercase tracking-widest text-blue-700">{gymplan?'Força cronometrada · GymPlan':'Funcional cronometrado'}</p>
    <h3 className="text-lg font-bold text-slate-900">{gymplan?GYMPLAN_TITLE:FUNCIONAL_TITLE}</h3>
    <p className="text-sm leading-relaxed text-slate-600">{gymplan?GYMPLAN_DESCRIPTION:FUNCIONAL_DESCRIPTION}</p>
    <div className="flex flex-wrap gap-2 text-xs text-slate-700">{(gymplan?['15 min total','3 intensidades','Ficha editável','Halteres leves','Vídeos GymPlan CC0']:['15 min de circuito', '25 min total', '3 intensidades', 'Ficha editável', 'Peso corporal']).map(tag => <span className="rounded-md bg-slate-100 px-2 py-1" key={tag}>{tag}</span>)}</div>
    <button className={primary + ' mt-auto w-full'} onClick={() => navigate(gymplan?'gymplan15':'funcional15')}>Ver programa</button>
  </article>;
}
export function GymPlan15CatalogCard(){return <Funcional15CatalogCard gymplan/>;}
export function GymPlan15History(){return <Funcional15History gymplan/>;}
export function Funcional15History({gymplan=false}:{gymplan?:boolean}={}) {
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const [records, setRecords] = useState<FuncionalSession[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setRecords([]); setFailed(false);
    if (!user) return;
    try { setRecords((gymplan?readGymplanHistory:readFuncionalHistory)(localStorage, user)); } catch { setFailed(true); }
  }, [user,gymplan]);
  return <section className={card + ' mt-4 space-y-3'}>
    <h3 className="text-lg font-bold text-slate-900">{gymplan?GYMPLAN_TITLE:FUNCIONAL_TITLE} · sessões</h3>
    <p className="text-sm text-slate-500">Histórico neste aparelho, separado dos demais programas.</p>
    {failed ? <p role="alert" className="text-sm text-red-700">Não foi possível carregar o histórico local.</p> : records.length ? records.map(item => <details key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
      <summary className="font-semibold text-slate-800">{new Date(item.completedAt).toLocaleString('pt-BR')} · {item.status === 'complete' ? 'Completa' : 'Parcial'}</summary>
      <p className="mt-2 text-slate-600">{(gymplan?GYMPLAN_LEVELS:FUNCIONAL_LEVELS).find(l => l.id === item.level)?.label} · {item.completedStations}/{gymplan?GYMPLAN_WORK_STATIONS:FUNCIONAL_WORK_STATIONS} estações · esforço {item.effort}/10</p><TimedHistoryMetrics record={item}/><ul className="text-slate-600">{item.names.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </details>) : <p className="text-sm text-slate-600">Nenhuma sessão registrada.</p>}
  </section>;
}

export default function Funcional15({gymplan=false}:{gymplan?:boolean}={}) {
  return gymplan ? <React.Fragment key="gymplan15"><TimedStrengthProgram gymplan/></React.Fragment> : <React.Fragment key="funcional15"><TimedStrengthProgram/></React.Fragment>;
}
function TimedStrengthProgram({gymplan=false}:{gymplan?:boolean}={}) {
  const levels=gymplan?GYMPLAN_LEVELS:FUNCIONAL_LEVELS;
  const standard=gymplan?GYMPLAN_STANDARD:FUNCIONAL_STANDARD;
  const alternatives=gymplan?GYMPLAN_ALTERNATIVES:FUNCIONAL_ALTERNATIVES;
  const title=gymplan?GYMPLAN_TITLE:FUNCIONAL_TITLE;
  const totalSeconds=gymplan?GYMPLAN_TOTAL_SECONDS:FUNCIONAL_TOTAL_SECONDS;
  const workStations=gymplan?GYMPLAN_WORK_STATIONS:FUNCIONAL_WORK_STATIONS;
  const totalMinutes=gymplan?15:25; const rounds=gymplan?2:3;
  const planFor=gymplan?gymplanPlan:funcionalPlan;
  const defaultPreference=gymplan?defaultGymplanPreference:defaultFuncionalPreference;
  const readPreference=gymplan?readGymplanPreference:readFuncionalPreference;
  const savePreference=gymplan?saveGymplanPreference:saveFuncionalPreference;
  const saveSession=gymplan?saveGymplanSession:saveFuncionalSession;
  const { navigate, goBack } = useNavigation();
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const [preference, setPreference] = useState<FuncionalPreference>(() => user ? readPreference(localStorage, user) : defaultPreference());
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState(false);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [expandedStation, setExpandedStation] = useState<number | null>(null);
  const [revealedStation,setRevealedStation]=useState<number|null>(null);
  const [setupSheet,setSetupSheet]=useState<'stations'|'preview'|'fixed'|null>(null);
  const [previewStation,setPreviewStation]=useState<number|null>(null);
  const [fixedPreview,setFixedPreview]=useState<FuncionalPhase|null>(null);
  const [guideOpen,setGuideOpen]=useState(false);
  const [detailsHost,setDetailsHost]=useState<HTMLDivElement|null>(null);
  const [mediaInfo,setMediaInfo]=useState<HiitMediaInfo|null>(null);
  const guideOpener=useRef<HTMLButtonElement|null>(null);
  const previewReturnToEdit=useRef(false);
  const returnStationFocusTarget=useRef<'identity'|'more'>('more');
  const sheetOpener=useRef<HTMLButtonElement|null>(null);
  const returnStationFocus=useRef<number|null>(null);
  const [playerTheme,setPlayerTheme]=useState<'light'|'dark'>('light');
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  const previousUser=useRef(user);
  const sessionOwner=useRef<string|undefined>();
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [clock, setClock] = useState(() => initialHybridClock(planFor(preference.level, preference.stations)));
  const [sessionId, setSessionId] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [error, setError] = useState('');
  const [runningPhases, setRunningPhases] = useState<ReturnType<typeof planFor>>([]);
  const contentScroll = useRef<HTMLDivElement>(null);
  const selected = levels.find(l => l.id === preference.level) ?? levels[0];
  const stations = useMemo(() => preference.stations.map(e => gymplan ? (gymplanStation(e)||standard[0]) : enrichFuncionalExercise(e, catalog)), [preference.stations, catalog,gymplan]);
  const preparationPhases=useMemo(()=>planFor(preference.level,stations),[planFor,preference.level,stations]);
  const available = useMemo(() => {
    const curated = [...standard, ...alternatives].map(e => gymplan?e:enrichFuncionalExercise(e, catalog));
    if(gymplan)return curated;
    const known = new Set(curated.map(e => e.name.toLocaleLowerCase('pt-BR')));
    return [...curated, ...catalog.filter(e => e.is_active !== false && !known.has(e.name.toLocaleLowerCase('pt-BR')))];
  }, [catalog,gymplan]);
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const gymplanEquipment = [...new Set(stations.flatMap(s=>(s.equipment||"").split(" e ").map(item=>item==="Halter leve"?"Halteres leves":item)).filter(e=>e&&e!=="Peso corporal"))];
  const darkPlayer = screen === 'player' && playerTheme === 'dark';
  const playerText = darkPlayer ? 'text-[#F4F8FE]' : 'text-[#111E33]';
  const playerMuted = darkPlayer ? 'text-[#9BAEC9]' : 'text-[#53637A]';
  const playerLine = darkPlayer ? 'border-[#243248]' : 'border-[#E1E7F0]';
  const playerSurface = darkPlayer ? 'bg-[#152133]' : 'bg-white';
  const playerAccent = darkPlayer ? 'text-[#79B8FF]' : 'text-[#0066E5]';
  const playerRecovery = darkPlayer ? 'text-[#75DEBB]' : 'text-[#087F78]';
  const metricCard = 'min-w-0 rounded-[1.15rem] border px-2 py-2 sm:px-3 sm:py-3 ' + (darkPlayer ? 'border-[#253953] bg-[#152133]' : 'border-[#D8E2EF] bg-white');
  const glassControl = 'funcional-glass-control ' + playerText;
  const changePreference = (next: FuncionalPreference) => {
    setPreference(next); setError('');
    if (user) try { savePreference(localStorage, user, next); } catch { setError('Não foi possível guardar a ficha neste aparelho. Você ainda pode treinar com esta configuração.'); }
  };
  const selectionIndex=Math.max(0,levels.findIndex(l=>l.id===preference.level));
  const chooseLevel=(index:number)=>{
    const level=levels[Math.max(0,Math.min(levels.length-1,index))]?.id;
    if(level&&level!==preference.level)changePreference({...preference,level});
  };
  const levelSwipe=useFinishedSwipe((direction,event)=>{
    const bounds=event.currentTarget.getBoundingClientRect();
    chooseLevel(bounds.width>0?Math.floor((event.clientX-bounds.left)/bounds.width*levels.length):selectionIndex+direction);
  });
  const openSetupSheet=(sheet:'stations',opener: HTMLButtonElement)=>{
    sheetOpener.current=opener;returnStationFocus.current=null;returnStationFocusTarget.current='more';previewReturnToEdit.current=false;setPreviewStation(null);setRevealedStation(null);setExpandedStation(null);setSetupSheet(sheet);
  };
  const closeSetupSheet=()=>{setFixedPreview(null);returnStationFocus.current=null;returnStationFocusTarget.current='more';previewReturnToEdit.current=false;setPreviewStation(null);setRevealedStation(null);setExpandedStation(null);setSetupSheet(null);};
  const openGymplanPreview=(index:number,opener?:HTMLButtonElement)=>{
    previewReturnToEdit.current=setupSheet==='stations';
    if(opener)sheetOpener.current=opener;
    setPreviewStation(index);setRevealedStation(null);setExpandedStation(null);setSetupSheet('preview');
  };
  const closeGymplanPreview=()=>{
    const index=previewStation;setPreviewStation(null);
    if(previewReturnToEdit.current&&index!==null){
      previewReturnToEdit.current=false;returnStationFocus.current=index;returnStationFocusTarget.current='identity';setSetupSheet('stations');
    }else closeSetupSheet();
  };
  useEffect(()=>{
    if(!setupSheet&&sheetOpener.current){const target=sheetOpener.current;sheetOpener.current=null;if(target.isConnected)target.focus();}
  },[setupSheet]);
  useEffect(()=>{
    if(previousUser.current===user)return;
    previousUser.current=user;sessionOwner.current=undefined;
    const next=user?readPreference(localStorage,user):defaultPreference();
    setPreference(next);setScreen('setup');setSessionId('');setConfirmEnd(false);setConfirmDiscard(false);setEndedEarly(false);setEffort('');setError('');
    setExpandedStation(null);setRevealedStation(null);setReplacing(null);setSetupSheet(null);setPreviewStation(null);previewReturnToEdit.current=false;sheetOpener.current=null;returnStationFocus.current=null;returnStationFocusTarget.current='more';
    setFavorites([]);setRunningPhases([]);setClock(initialHybridClock(planFor(next.level,next.stations)));
  },[user]);
  useEffect(() => {
    if (!user || gymplan) return;
    let active = true;
    setLibraryLoading(true); setLibraryError(false);
    void exerciseApi.getExercises().then(items => { if (active) setCatalog(items); }).catch(() => { if (active) setLibraryError(true); }).finally(() => { if (active) setLibraryLoading(false); });
    void exerciseApi.getFavorites(user).then(items => { if (active) setFavorites(items); }).catch(() => {});
    return () => { active = false; };
  }, [user,gymplan]);
  useEffect(() => {
    if (screen !== 'player' || clock.endAt === null) return;
    const update = () => setClock(c => tickHybridClock(c, runningPhases, performance.now()));
    const timer = window.setInterval(update, 100);
    const pauseIfHidden = () => { if (document.hidden) setClock(c => pauseHybridClock(c, runningPhases, performance.now())); };
    document.addEventListener('visibilitychange', pauseIfHidden);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', pauseIfHidden); };
  }, [screen, clock.endAt, runningPhases]);
  useEffect(() => {
    if (screen === 'player' && runningPhases.length > 0 && clock.index >= runningPhases.length) setScreen('summary');
  }, [screen, clock.index, runningPhases.length]);
  useEffect(() => {
    if (screen !== 'player' && screen !== 'summary') return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [screen]);
  const start = () => {
    if (!user) { setError('Entre ou continue como convidado para iniciar.'); return; }
    const plan = planFor(preference.level, stations);
    sessionOwner.current=user;
    {const firstTrack=(gymplan?gymplanNarrationTrack:funcionalNarrationTrack)(plan[0]);if(firstTrack)narration.start({key:plan[0].id+':'+restartRevision,src:firstTrack,elapsed:0,running:true});if(narration.soundEnabled&&!countdown.soundEnabled)countdown.toggleSound();}
    setSetupSheet(null);setPreviewStation(null);setRevealedStation(null);setExpandedStation(null);setConfirmDiscard(false);
    setRunningPhases(plan); setEndedEarly(false); setConfirmEnd(false); setEffort(''); setError('');
    setSessionId(crypto.randomUUID()); setClock(resumeHybridClock(initialHybridClock(plan), plan, performance.now())); setScreen('player');
  };
  const phase = runningPhases[clock.index];
  const openGuide=(opener:HTMLButtonElement)=>{guideOpener.current=opener;setClock(c=>pauseHybridClock(c,runningPhases,performance.now()));setGuideOpen(true);};
  useEffect(()=>{if(screen!=='player'){setGuideOpen(false);guideOpener.current=null;return;}if(!guideOpen&&guideOpener.current){guideOpener.current.focus();guideOpener.current=null;}},[screen,guideOpen]);
  const hiddenBySheet=(screen==='setup'&&setupSheet!==null)||(screen==='player'&&guideOpen);
  const fixedMedia=(p:FuncionalPhase)=>p.movement?funcionalSetupMedia(p.movement,catalog):gymplan?undefined:selectSetupDemo(hiitMediaCandidates(p,catalog));
  const fixedRows=(group:readonly FuncionalPhase[],label:string)=><div><h3 className="timed-setup-group-title">{label}<small>{format(group.reduce((n,p)=>n+p.seconds,0))}</small></h3><ol className="timed-setup-list">{group.map(p=>{const media=fixedMedia(p);const poster=media?.kind==='video'?media.poster:media?.url;return <TimedSetupRow key={p.id} name={p.name} detail={format(p.seconds)} onClick={e=>{sheetOpener.current=e.currentTarget;setFixedPreview(p);setSetupSheet('fixed');}}>{poster?<img src={poster} alt="" loading="lazy"/>:<ShieldCheck aria-hidden="true" className="size-5"/>}</TimedSetupRow>})}</ol></div>;

  const nextPhase = runningPhases[clock.index + 1];
  const upcoming=upcomingExercise<FuncionalPhase>(runningPhases,clock.index,clock.remainingMs);
  const upcomingMedia=upcoming?(gymplan?upcoming.phase.movement?.image_url:undefined):undefined;
  const upcomingDemo=upcoming&&!gymplan?(upcoming.phase.movement?funcionalMediaCandidates(upcoming.phase,catalog)[0]:hiitMediaCandidates(upcoming.phase,catalog)[0]):undefined;
  const gymplanRecovery = gymplan && phase?.kind === 'rest';
  const gymplanRecoveryHasNext = gymplanRecovery && Boolean(nextPhase?.movement);
  const nextMovement=runningPhases.slice(clock.index+1).find(item=>item.kind==='work');
  useEffect(() => {
    // Each new phase starts at its timer and demonstration, even if the previous instructions were scrolled.
    if (contentScroll.current) contentScroll.current.scrollTop = 0;
  }, [screen, phase?.id]);
  const running = clock.endAt !== null;
  const [restartRevision,setRestartRevision]=useState(0);
  const restartCurrentPhase=()=>{
    if(sessionOwner.current!==user||!phase||confirmEnd||guideOpen)return;
    setClock(c=>restartHybridClock(c,runningPhases,performance.now()));
    setRestartRevision(value=>value+1);
  };
  const phaseKey=screen==='player'&&phase?phase.id+':'+restartRevision:undefined;
  const narrationTrack=phaseKey?(gymplan?gymplanNarrationTrack:funcionalNarrationTrack)(phase):undefined;
  const narration=useGuidedNarration(phaseKey&&narrationTrack&&phase?{key:phaseKey,src:narrationTrack,elapsed:Math.max(0,phase.seconds-clock.remainingMs/1000),running:running&&!confirmEnd&&!guideOpen&&sessionOwner.current===user}:undefined);
  const countdown=useWorkoutCountdownCue(phaseKey,clock.remainingMs,running&&narration.soundEnabled);
  const soundEnabled=narration.soundEnabled;
  const toggleWorkoutSound=()=>{if(narration.soundEnabled===countdown.soundEnabled)countdown.toggleSound();narration.toggleSound();};
  const countdownColor=darkPlayer?'text-[#FFD37C]':'text-[#9A5800]';
  const elapsed = Math.floor(hybridProgress(clock, runningPhases));
  const phaseLabel = phase?.kind === 'rest' ? (gymplan?'Recuperação':'Recuperação ativa') : phase ? HYBRID_PHASE_LABEL[phase.kind] : '';
  const immersive = screen === 'setup' || screen === 'player';
  const done = !endedEarly && clock.completedWork.length === workStations && clock.index === runningPhases.length;
  const recovery=useGuidedResume({
    user,mode:gymplan?'gymplan15':'funcional15',
    snapshot:user===sessionOwner.current&&sessionId&&(screen==='player'||screen==='summary')&&runningPhases.length?{
      mode:gymplan?'gymplan15':'funcional15',id:sessionId,screen,clock,preference:{level:preference.level,stations:runningPhases.filter(p=>p.kind==='work'&&p.round===1).map(p=>p.movement!)},
      theme:playerTheme,effort:effort===''?null:effort,endedEarly
    }:null,
    alreadySaved:id=>!!user&&(gymplan?readGymplanHistory:readFuncionalHistory)(localStorage,user).some(row=>row.id===id),
    restore:s=>{
      if(s.mode!==(gymplan?'gymplan15':'funcional15'))return;
      sessionOwner.current=user;setSessionId(s.id);setPreference(s.preference);setRunningPhases(planFor(s.preference.level,s.preference.stations));setClock(s.clock);
      setPlayerTheme(s.theme);setEndedEarly(s.endedEarly);setEffort(s.effort??'');setConfirmEnd(false);setConfirmDiscard(false);setGuideOpen(false);setSetupSheet(null);setScreen(s.screen);setError('');
    }
  });
  const discard=()=>{
    if(!recovery.clear(sessionId,true)){setError('Não foi possível descartar a sessão neste aparelho. Tente novamente.');return;}
    sessionOwner.current=undefined;setConfirmDiscard(false);setEndedEarly(false);setEffort('');setError('');setSessionId('');setRunningPhases([]);setClock(initialHybridClock(planFor(preference.level,stations)));setScreen('setup');
  };
  const save = () => {
    if (!user || !sessionId || effort === '' || sessionOwner.current!==user) return;
    try {
      saveSession(localStorage, user, { ...timedExecutionTotals(clock), id: sessionId, completedAt: new Date().toISOString(), level: preference.level, names: runningPhases.filter(p => p.kind === 'work' && p.round === 1).map(p => p.name), completedStations: clock.completedWork.length, status: done ? 'complete' : 'partial', effort });
      recovery.clear(sessionId);setScreen('saved'); setError('');
    } catch { setError('Não foi possível salvar a sessão neste aparelho. Tente novamente.'); }
  };
  return <main data-testid="funcional-main" data-funcional-theme={screen === 'player' ? playerTheme : screen === 'setup' ? 'light' : undefined} data-timed-setup={screen==='setup'?true:undefined} data-timed-player={screen==='player'?true:undefined} data-funcional-setup={screen==='setup'?true:undefined} className={'mx-auto min-w-0 ' + (immersive ? (screen === 'player' ? 'max-w-5xl' : 'max-w-2xl') + ' flex h-full max-h-[100dvh] min-h-0 flex-col overflow-hidden ' + (darkPlayer ? 'bg-[#09111E]' : 'bg-[#F7F8FA]') : 'max-w-2xl space-y-4 px-4 pb-12 pt-6 sm:px-6')} style={immersive ? { height: '100dvh' } : undefined}>
    <audio ref={narration.audioRef} preload="auto" onLoadedMetadata={narration.loadedMetadata} aria-hidden="true" hidden/>
    {screen==='player'&&running&&narration.soundEnabled&&narration.playbackBlocked&&<button type="button" onClick={narration.retryPlayback} className="fixed z-50 top-16 left-1/2 -translate-x-1/2 min-h-11 rounded-full bg-blue-600 text-white px-4 text-sm font-semibold shadow-lg">Toque para retomar a voz</button>}
    <GuidedResumeNotice recovered={recovery.recovered&&(screen==='summary'||(screen==='player'&&!running))} unavailable={recovery.unavailable} summary={screen==='summary'} dark={darkPlayer}/>
    <header inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} className={(screen==='player'?'guided-player-header ':'')+'flex items-center justify-between gap-1.5 ' + (immersive ? 'shrink-0 px-4 py-2 sm:px-6 sm:py-3' : '')}>
      {screen==='setup'&&<button type="button" aria-label="Voltar" className="funcional-glass-control funcional-setup-back" onClick={goBack}><ChevronLeft aria-hidden="true" className="size-5"/></button>}
      <div className="min-w-0 flex-1">{(screen === 'player'||screen==='setup') && <p className={'text-[10px] font-bold uppercase tracking-wide ' + playerMuted}>{gymplan?'Kyron / GymPlan 15':'Kyron / Funcional 15'}</p>}<h1 className={(screen === 'player' ? 'text-[clamp(1.15rem,5.3vw,1.6rem)] leading-tight ' + playerText : (immersive ? 'text-lg leading-tight sm:text-xl' : 'text-2xl') + ' text-slate-900') + ' font-bold tracking-tight'}>{screen === 'player' ? (gymplan?'Força e mobilidade':'Corpo inteiro') : screen==='setup'?'Preparar treino':title}</h1></div>
      {screen === 'player' && <><button type="button" aria-label={soundEnabled?'Desativar som e narração':'Ativar som e narração'} aria-pressed={soundEnabled} title={soundEnabled?'Som e narração ativados':'Som e narração desativados'} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glassControl} onClick={toggleWorkoutSound}>{soundEnabled?<Volume2 aria-hidden="true" className="size-5"/>:<VolumeX aria-hidden="true" className="size-5"/>}</button><button type="button" aria-label={darkPlayer ? 'Ativar tema claro' : 'Ativar tema escuro'} aria-pressed={darkPlayer} title={darkPlayer ? 'Tema claro' : 'Tema escuro'} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 ' + glassControl} onClick={() => setPlayerTheme(theme => theme === 'light' ? 'dark' : 'light')}>{darkPlayer ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}</button>
      <button type="button" aria-label="Encerrar treino" className={'funcional-glass-end min-h-11 shrink-0 rounded-full px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 ' + (darkPlayer ? 'text-[#FF9A9D]' : 'text-[#A82D36]')} disabled={confirmEnd} onClick={() => { setClock(c => pauseHybridClock(c,runningPhases,performance.now())); setConfirmEnd(true); }}>Encerrar</button></>}
    </header>
    {screen === 'player' && phase && <section inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} data-testid="funcional-timer-panel" aria-label="Fase atual do treino" className="shrink-0 px-4 pb-2 sm:px-6">
      <div className="guided-player-phase-line flex min-w-0 items-start justify-between gap-2">
        <h2 aria-live="polite" aria-atomic="true" className={'min-w-0 flex-1 break-words text-[clamp(1.2rem,3.6dvh,1.75rem)] font-bold leading-tight tracking-tight ' + playerText}>{phase.name}</h2>
        <div className={'guided-player-phase-meta shrink-0 space-y-0.5 text-right text-[10px] font-bold uppercase leading-tight ' + playerMuted}>
          <p>{phase.round ? 'Volta ' + phase.round + '/'+rounds+' · Estação ' + phase.station + '/5' : selected.label + ' · '+totalMinutes+' min'}</p>
          <p className={'inline-flex items-center gap-1 ' + ((phase.kind === 'rest' || phase.kind === 'cooldown') ? playerRecovery : playerAccent)}><span aria-hidden="true" className="size-2 rounded-full bg-current"/>{phase.kind === 'work' ? 'Atividade' : phase.kind === 'rest' ? 'Recuperação' : phaseLabel}</p>
        </div>
      </div>
      <div className="mt-1.5 guided-player-clock-line">
        <p role="timer" aria-live="off" aria-label="Tempo restante" className={'text-[clamp(3.25rem,9.3dvh,4.85rem)] font-bold leading-[0.9] tracking-[-0.055em] tabular-nums ' + (countdown.warning ? countdownColor : playerText)} data-countdown-warning={countdown.warning || undefined}>{format(Math.ceil(clock.remainingMs / 1000))}</p><button type="button" aria-label="Reiniciar fase atual" title="Reiniciar fase atual" disabled={confirmEnd} className="guided-phase-reset" onClick={restartCurrentPhase}><RotateCcw aria-hidden="true" className="size-5"/></button>
        <div className="min-w-0 text-right">
          <p className={'text-[11px] font-bold uppercase leading-tight ' + playerText}>{running ? (countdown.warning ? <span role="status" data-testid="funcional-countdown-warning" className={countdownColor}>Últimos 5 segundos</span> : 'Tempo restante') : <span role="status">Pausado</span>}</p>
          <p className={'mt-1 text-[11px] ' + playerMuted}>Fase de {phase.seconds} s</p>
          <div data-testid="funcional-phase-progress" role="progressbar" aria-label="Tempo restante da fase" aria-valuemin={0} aria-valuemax={phase.seconds} aria-valuenow={Math.ceil(clock.remainingMs / 1000)} aria-valuetext={Math.ceil(clock.remainingMs / 1000) + ' de ' + phase.seconds + ' segundos restantes'} className={'mt-1.5 h-1.5 overflow-hidden rounded-full ' + (darkPlayer ? 'bg-[#243248]' : 'bg-[#DCE5EF]')}>
            <div className={'h-full rounded-full ' + (countdown.warning ? (darkPlayer ? 'bg-[#FFD37C]' : 'bg-[#B86D09]') : phase.kind === 'rest' || phase.kind === 'cooldown' ? (darkPlayer ? 'bg-[#75DEBB]' : 'bg-[#087F78]') : (darkPlayer ? 'bg-[#79B8FF]' : 'bg-[#0066E5]'))} style={{width:Math.max(0,Math.min(100,clock.remainingMs/(phase.seconds*1000)*100)) + '%'}}/>
          </div>
        </div>
      </div>
    </section>}
    <div ref={contentScroll} inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} data-testid="funcional-scroll-content" className={screen==='setup'?'funcional-setup-content':immersive ? 'timed-player-content' : 'space-y-4'}>

    {screen === 'setup' && <>
      <section className="funcional-setup-hero" aria-label="Duração e estrutura do treino">
        <p className="funcional-setup-duration">{totalMinutes} min</p><h2>{gymplan?"10 min de circuito de força":"15 min de circuito funcional"}</h2><p>{gymplan?("Corpo inteiro · Colchonete"+(gymplanEquipment.length?" + "+gymplanEquipment.join(" / "):"")):"Corpo inteiro · Ficha padrão sem equipamentos"}</p>
        <div className="funcional-setup-timeline" style={gymplan?{gridTemplateColumns:"3fr 10fr 2fr"}:undefined} aria-hidden="true"><span/><span/><span/></div>
        <div className="funcional-timeline-labels"><span>{gymplan?3:5} min aquecer</span><span>{gymplan?10:15} min circuito</span><span>{gymplan?2:5} min desacelerar</span></div>{gymplan&&<p className="mt-2">15 minutos programados. Aqueça e desacelere por mais tempo se precisar.</p>}
      </section>
      <fieldset className="funcional-setup-intensity">
        <legend>Intensidade</legend>
        <p className="funcional-level-guide">Esforço / recuperação</p>
        <div data-testid="funcional-level-control" className="funcional-level-control" style={{'--funcional-level-index':selectionIndex} as React.CSSProperties} {...levelSwipe} onKeyDown={e=>{
          const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
          if(!step&&e.key!=='Home'&&e.key!=='End')return;
          e.preventDefault();const index=e.key==='Home'?0:e.key==='End'?levels.length-1:Math.max(0,Math.min(levels.length-1,selectionIndex+step));chooseLevel(index);
          (e.currentTarget as HTMLDivElement).querySelectorAll<HTMLButtonElement>('button')[index]?.focus();
        }}>
          <span aria-hidden="true" className="funcional-level-thumb"/>
          {levels.map(l=><button key={l.id} type="button" aria-label={l.label+' '+l.work+'s / '+l.rest+'s'} aria-pressed={preference.level===l.id} onClick={()=>changePreference({...preference,level:l.id})}><strong>{l.label}</strong><span>{l.work}s / {l.rest}s</span></button>)}
        </div>
        <div className="funcional-level-foot"><span>Toque ou deslize</span><span>Esforço alvo: {selected.effort}</span></div>
        <p data-testid="funcional-global-work-rest" className="sr-only">{selected.work}s esforço · {selected.rest}s recuperação em cada estação</p>
        <p className="sr-only">Sem esforço máximo; reduza a velocidade se perder o controle.</p>
      </fieldset>
      <section className="funcional-setup-section">
        <div className="funcional-setup-overview-row">
          <div><h2>Sua ficha</h2><p>5 estações · {rounds} voltas</p></div>
          <button type="button" className="funcional-setup-link" onClick={e=>openSetupSheet('stations',e.currentTarget)}>Editar ficha<ChevronRight aria-hidden="true" className="size-4"/></button>
        </div>
        {fixedRows(preparationPhases.filter(p=>p.kind==='warmup'),'Aquecimento')}
        <h3 className="timed-setup-group-title">Circuito principal <small>{selected.work}s esforço · {selected.rest}s recuperação</small></h3>
        <ol className="timed-setup-list" data-testid="funcional-station-preview" aria-label="Prévia das cinco estações">{stations.map((s,i)=><TimedSetupRow key={i} name={s.name} detail={selected.work+' s · estação '+(i+1)} onClick={e=>openGymplanPreview(i,e.currentTarget)}><StationThumbnail movement={s} catalog={catalog} index={i} showIndex={false}/></TimedSetupRow>)}</ol>
        {fixedRows(preparationPhases.filter(p=>p.kind==='rest').slice(0,1),'Recuperação após cada estação')}
        {fixedRows(preparationPhases.filter(p=>p.kind==='cooldown'),'Volta à calma')}
        <p>Toque no exercício para ver o vídeo e a técnica.</p>{gymplan?<p>Vídeos exclusivamente <a href={GYMPLAN_SOURCE} className="font-semibold underline" target="_blank" rel="noreferrer">GymPlan (CC0)</a> · 12 opções de estação.</p>:<p>Volta à calma inclui 30s na posição da criança, se confortável.</p>}
        {libraryLoading&&<p role="status">Carregando a biblioteca. As opções locais já estão disponíveis.</p>}
        {libraryError&&<p role="alert" className="text-amber-800">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      </section>
      <details className="funcional-setup-safety"><summary><ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-teal-700"/><span>Orientações de segurança</span><ChevronRight aria-hidden="true" className="size-4 shrink-0"/></summary><p>{gymplan?gymplanSafety:safety} Sem esforço máximo; reduza a velocidade se perder o controle. {gymplan&&<strong>{urgentSafety} </strong>}<a className="font-semibold underline" href="https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/warm-up-cool-down" rel="noreferrer" target="_blank">Orientações AHA</a>.</p></details>
    </>}
    {screen === 'player' && phase && <>
      <section aria-label="Demonstração e execução" className="timed-player-demonstration"><GuidedMediaStage key={phase.id+':'+restartRevision} data-testid="funcional-demonstration-stage" data-phase-kind={phase.kind} className="timed-player-stage">
      {gymplan?<GymPlan15Media phase={phase} running={running} dark={darkPlayer} nextPhase={nextPhase} compact detailsHost={detailsHost}/>:<Funcional15Media phase={phase} running={running} catalog={catalog} dark={darkPlayer} compact detailsHost={detailsHost} onMediaInfo={setMediaInfo}/>}<TimedInfoButton open={guideOpen} disabled={confirmEnd} onClick={e=>openGuide(e.currentTarget)}/>{upcoming&&<GuidedUpcomingExercise name={upcoming.phase.name} poster={upcomingMedia||(upcomingDemo?.kind==='video'?upcomingDemo.poster:upcomingDemo?.url)} afterRest={upcoming.afterRest}/>}</GuidedMediaStage></section>
      <section aria-label="Indicadores do treino" data-testid="funcional-metrics" className="timed-player-metrics grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
        <div className={metricCard} role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={totalSeconds} aria-valuenow={elapsed} aria-valuetext={format(elapsed) + ' de '+totalMinutes+' minutos programados'}>
          <p className={'text-[10px] font-bold leading-tight ' + playerMuted}>Posição no treino</p><div className="flex min-w-0 items-center justify-between gap-1"><p className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums ' + playerText}>{format(elapsed)}</p><MetricRing dark={darkPlayer} fraction={elapsed/totalSeconds}/></div><p className={'text-[10px] leading-tight ' + playerMuted}>de {totalMinutes} min</p>
        </div>
        <div className={metricCard}>
          <p className={'text-[10px] font-bold leading-tight ' + playerMuted}>Estações</p><div className="flex min-w-0 items-center justify-between gap-1"><p title="Só conta estações executadas até o fim" data-testid="funcional-completed-stations" className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums ' + playerText}>{clock.completedWork.length}/{workStations}</p><MetricRing dark={darkPlayer} recovery fraction={clock.completedWork.length/workStations}/></div><p className={'text-[10px] leading-tight ' + playerMuted}>concluídas</p>
        </div>
      </section>
      {!gymplanRecoveryHasNext&&<section aria-label="Próxima fase" className={'timed-player-next border-t '+playerLine}><span className={'text-[10px] font-bold uppercase '+playerRecovery}>A seguir</span><span className={'timed-player-next-name '+playerText}>{nextPhase?.name||'Registro da sessão'}</span>{nextPhase&&<span className={'shrink-0 font-bold tabular-nums '+playerRecovery}>{format(nextPhase.seconds)}</span>}</section>}
          </>}
    {screen === 'summary' && <section className={card + ' space-y-4'}>
      <h2 className="text-xl font-bold text-slate-900">{done ? 'Treino concluído' : 'Sessão parcial'}</h2>
      <p className="text-sm text-slate-600">{selected.label} · {clock.completedWork.length}/{workStations} estações concluídas.</p>
      <label className="block text-sm font-semibold text-slate-800">Esforço percebido (1–10)<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 p-2" value={effort} onChange={e => setEffort(e.target.value ? Number(e.target.value) : '')}><option value="">Selecione</option>{Array.from({ length: 10 }, (_, i) => i + 1).map(i => <option key={i} value={i}>{i}</option>)}</select></label>
      <p className="text-xs text-slate-600">O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <button className={primary + ' w-full'} disabled={effort === '' || !user || confirmDiscard} onClick={save}>Salvar sessão</button>
      {confirmDiscard ? <div role="group" aria-label="Confirmar descarte" className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-sm text-slate-700">Descartar esta sessão sem salvar? Seu histórico anterior não será alterado.</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary} onClick={() => setConfirmDiscard(false)}>Cancelar</button><button type="button" className={primary + ' !bg-red-700'} onClick={discard}>Descartar sessão</button></div></div> : <button type="button" className={secondary + ' w-full'} onClick={() => setConfirmDiscard(true)}>Voltar à ficha sem salvar</button>}
    </section>}
    {screen === 'saved' && <section className={card + ' space-y-4'}><SavedTimedSummary metrics={{...timedExecutionTotals(clock),completed:clock.completedWork.length,planned:workStations,effort:effort===''?null:effort,partial:!done}} dark={darkPlayer}/><p className="text-sm text-slate-600">Inclua dias de recuperação entre sessões intensas.</p><button className={primary + ' w-full'} onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className={secondary + ' w-full'} onClick={() => navigate('dashboard')}>Voltar ao início</button></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
    {immersive && <div data-testid="funcional-action-dock" role="group" aria-label={screen === 'setup' ? 'Iniciar o treino' : 'Controles do treino'} inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} className={screen === 'setup' ? actionDock+' funcional-setup-dock' : 'timed-player-dock shrink-0 border-t ' + playerLine + ' funcional-glass-dock'}>
      {screen==='setup'&&<p className="mb-1 text-[11px] font-medium leading-tight text-[#80500E]">{urgentSafety}</p>}
      {screen === 'setup' ? <button type="button" className="funcional-glass-primary funcional-setup-start" onClick={start}><Play aria-hidden="true" className="size-5"/><span>Iniciar treino · {totalMinutes} min</span></button> : <>
        <div className="guided-player-capsule">
          <button type="button" title="Voltar fase" aria-label="Voltar fase" className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerMuted} disabled={clock.index === 0 || confirmEnd} onClick={() => setClock(c=>moveHybridClock(c,runningPhases,-1,performance.now(),phase?.id??''))}><span className="guided-control-secondary"><SkipBack aria-hidden="true" className="size-6"/></span></button>
          <button type="button" aria-label={running ? 'Pausar' : 'Retomar'} title={running ? 'Pausar' : 'Retomar'} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-xs font-bold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerText} disabled={confirmEnd} onClick={() => setClock(c=>c.endAt===null?resumeHybridClock(c,runningPhases,performance.now()):pauseHybridClock(c,runningPhases,performance.now()))}><span className="guided-control-primary">{running ? <Pause aria-hidden="true" className="size-8"/> : <Play aria-hidden="true" className="size-8"/>}</span></button>
          <button type="button" title="Pular fase" aria-label="Pular fase" className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerMuted} disabled={confirmEnd} onClick={() => setClock(c=>moveHybridClock(c,runningPhases,1,performance.now(),phase?.id??''))}><span className="guided-control-secondary"><SkipForward aria-hidden="true" className="size-6"/></span></button>
        </div>
        {confirmEnd && <section role="group" aria-label="Confirmar encerramento" className={'mt-2 rounded-xl border px-2.5 py-2 ' + playerLine + ' ' + playerSurface}><p className={'mb-1 text-sm font-semibold ' + playerText}>Encerrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary + ' !min-h-11'} onClick={() => setConfirmEnd(false)}>Continuar pausado</button><button type="button" className={primary + ' !min-h-11 !bg-red-700'} onClick={() => { setEndedEarly(true); setConfirmEnd(false); setScreen('summary'); }}>Encerrar</button></div></section>}
      </>}
    </div>}

    {screen==='setup'&&setupSheet==='fixed'&&fixedPreview&&<SetupSheet title={fixedPreview.name} subtitle="Demonstração e técnica" onClose={closeSetupSheet}>{gymplan&&fixedPreview.movement?<GymPlan15Preview exercise={fixedPreview.movement}/>:<WorkoutSetupPreview name={fixedPreview.name} media={fixedMedia(fixedPreview)} instruction={fixedPreview.instruction}/>}</SetupSheet>}
    {screen==='player'&&guideOpen&&phase&&<TimedWorkoutGuide dark={darkPlayer} name={phase.name} onClose={()=>setGuideOpen(false)} mediaHost={gymplan&&phase.movement||!gymplan&&phase.movement?setDetailsHost:undefined}><section><h3>Como executar</h3><p>{phase.instruction}</p>{phase.movement?.technical_tips&&phase.movement.technical_tips!==phase.instruction&&<><h3>Técnica e adaptações</h3><p>{phase.movement.technical_tips}</p></>}{phase.movement?.equipment&&<p>Equipamento: {phase.movement.equipment}</p>}{nextMovement&&nextMovement!==nextPhase&&<><h3>Depois da próxima fase</h3><p>{nextMovement.name}</p></>}</section><section className="timed-guide-safety"><h3>Orientações de segurança</h3><p>{gymplan?gymplanSafety+' '+urgentSafety:safety}</p><a href="https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/warm-up-cool-down" target="_blank" rel="noreferrer">Orientações AHA</a></section>{!gymplan&&!phase.movement&&mediaInfo&&<section><h3>Fonte da demonstração</h3><HiitMediaAttribution info={mediaInfo} showLicense/></section>}{gymplan&&!phase.movement&&nextPhase?.movement&&<section><h3>Fonte da prévia estática</h3><p><a href={GYMPLAN_SOURCE} target="_blank" rel="noreferrer">GymPlan / namnq</a> · <a href="/gymplan15-media/LICENSE-GymPlan-CC0.txt" target="_blank" rel="noreferrer">CC0</a></p></section>}</TimedWorkoutGuide>}
    {screen==='setup'&&setupSheet==='preview'&&previewStation!==null&&stations[previewStation]&&<SetupSheet title={stations[previewStation].name} subtitle="Demonstração e técnica" onClose={closeGymplanPreview}>
      {gymplan?<GymPlan15Preview exercise={stations[previewStation]}/>:<WorkoutSetupPreview key={stations[previewStation].id} name={stations[previewStation].name} media={funcionalSetupMedia(stations[previewStation],catalog)} instruction={stations[previewStation].instructions||stations[previewStation].description} technique={stations[previewStation].technical_tips} equipment={stations[previewStation].equipment} impact={stations[previewStation].impact}/>}
    </SetupSheet>}
    {screen==='setup'&&setupSheet==='stations'&&replacing===null&&<SetupSheet title="Editar ficha" subtitle={"5 estações · "+rounds+" voltas"} onClose={closeSetupSheet} initialFocus={returnStationFocus.current===null?undefined:'[data-testid="funcional-station-row-'+returnStationFocus.current+'"] '+(returnStationFocusTarget.current==='identity'?'.funcional-station-identity':'.funcional-more-action')}>
      <p className="funcional-sheet-hint">Deslize para revelar ações ou toque em <MoreHorizontal aria-hidden="true" className="size-4"/> na linha.</p>
      <ol data-testid="funcional-station-list" className="funcional-station-list">{stations.map((s,i)=><SetupStationRow key={i} station={s} catalog={catalog} index={i} revealed={revealedStation===i} expanded={expandedStation===i} onReveal={opened=>setRevealedStation(opened?i:null)} onExpand={opened=>setExpandedStation(opened?i:null)} onPreview={gymplan?()=>openGymplanPreview(i):undefined} onReplace={()=>{returnStationFocus.current=i;returnStationFocusTarget.current='more';setRevealedStation(null);setReplacing(i);}}/>)}</ol>
      {gymplan?<div className="space-y-2 border-t border-slate-100 py-3"><p className="text-sm font-bold text-slate-900">Mobilidade e volta à calma</p>{GYMPLAN_MOBILITY.map(m=><div key={m.id} className="flex items-center gap-3"><img src={m.image_url} alt={'Demonstração: '+m.name} className="h-12 w-[4.25rem] shrink-0 rounded-lg bg-slate-100 object-contain" loading="lazy"/><p className="text-sm text-slate-900">{m.name}</p></div>)}</div>:<div className="flex items-center gap-3 border-t border-slate-100 py-3"><img className="h-12 w-[4.25rem] shrink-0 rounded-lg bg-slate-100 object-contain" src="/funcional15-media/childs-pose-pexels-v1.webp" alt="Demonstração: Posição da criança" loading="lazy" decoding="async" /><div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-900">{FUNCIONAL_CHILD_POSE.name} · 30s</p><p className="text-xs text-slate-600">Na volta à calma. Opcional se confortável; não faz parte das estações intensas.</p></div></div>}
      <p className="funcional-sheet-hint">As trocas valem nas {gymplan?'duas':'três'} voltas sem alterar os {gymplan?10:15} minutos de circuito; prefira movimentos equivalentes. {gymplan?'Apenas vídeos GymPlan revisados. Confira o equipamento da alternativa.':'O circuito sempre mantém cinco estações.'}</p>
      <button type="button" className="funcional-restore-ficha" onClick={()=>{setExpandedStation(null);setRevealedStation(null);changePreference({...preference,stations:[...standard]});}}>Restaurar padrão</button>
      {libraryLoading&&<p role="status" className="text-xs text-slate-600">Carregando a biblioteca. As opções locais já estão disponíveis.</p>}
      {libraryError&&<p role="alert" className="text-xs text-amber-900">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    </SetupSheet>}
    {screen === 'setup' && replacing !== null && <ExerciseReplaceScreen key={replacing} isOpen onClose={() => setReplacing(null)} availableExercises={available} currentExercise={{ ...stations[replacing], exercise_id: stations[replacing].id,  }} replacingIndex={replacing} favoriteIds={favoriteIds} onSelect={(item: FuncionalExercise) => {
      if (!item?.id || !item?.name || item.is_active === false) return;
      const choice=gymplan?gymplanStation(item):item;if(!choice)return;
      const updated = [...preference.stations]; updated[replacing] = choice;
      changePreference({ ...preference, stations: updated }); setExpandedStation(null);setRevealedStation(null); setReplacing(null);
    }} />}
  </main>;
}
