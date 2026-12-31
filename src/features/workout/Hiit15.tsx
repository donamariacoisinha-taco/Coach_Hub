import { TimedHistoryMetrics } from './TimedHistoryMetrics';
import {SavedTimedSummary} from './SavedWorkoutSummary';
import {useGuidedResume,GuidedResumeNotice} from './useGuidedResume';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, Moon, Sun, SkipBack, SkipForward, RotateCcw, MoreHorizontal, ArrowLeftRight, BookOpen, X, Volume2, VolumeX, Image as ImageIcon, CheckCircle2, Timer, Flame, Flag } from 'lucide-react';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { exerciseApi } from '../../lib/api/exerciseApi';
import { useUserStore } from '../../store/userStore';
import './hiit15Player.css';
import './guidedPlayerControls.css';
import {GuidedMediaStage} from './GuidedMediaStage';
import {GuidedUpcomingExercise,upcomingExercise} from './GuidedUpcomingExercise';
import './hiit15Compact.css';
import {TimedSetupRow,TimedInfoButton} from './TimedWorkoutLayout';
import { useWorkoutCountdownCue } from './useWorkoutCountdownCue';
import { useGuidedNarration } from './useGuidedNarration';
import { hiitNarrationTrack } from '../../domain/workout/hiitNarration';
import { ExerciseReplaceScreen } from '../../components/ExerciseReplaceScreen';
import { selectSetupDemo, SetupPreviewThumbnail, WorkoutSetupPreview } from './WorkoutSetupPreview';
import { Hiit15Media, HiitMediaAttribution, hiitMediaCandidates, type HiitMediaInfo } from './Hiit15Media';
import type { Exercise } from '../../types';
import { hybridProgress, initialHybridClock, restartHybridClock, timedExecutionTotals, moveHybridClock, pauseHybridClock, resumeHybridClock, tickHybridClock, HYBRID_PHASE_LABEL, type HybridClock } from '../../domain/workout/hybrid15';
import { defaultHiitPreference, enrichHiitExercise, HIIT_ALTERNATIVES, HIIT_DESCRIPTION, HIIT_LEVELS, HIIT_STANDARD, HIIT_TITLE, hiitPlan, readHiitHistory, readHiitPreference, saveHiitPreference, saveHiitSession, type HiitPhase, type HiitExercise, type HiitPreference, type HiitSession } from '../../domain/workout/hiit15';
import { accrueHiitEnergy, discardCurrentHiitEnergy, estimateActiveHiitCalories, hasPersonalRestingEstimate, plannedHiitEnergy, zeroHiitEnergy, type EnergyProfile } from '../../domain/workout/hiit15Energy';

const primary = 'min-h-12 rounded-2xl bg-slate-900 px-4 py-3 font-semibold text-white text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold text-slate-700 text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const format = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
const effortDescription=(value:number)=>value<=2?'Muito leve':value<=4?'Leve':value<=6?'Moderado':value<=8?'Intenso':value===9?'Muito intenso':'Máximo';
const safety = 'Técnica antes da velocidade. Escolha a intensidade conforme seu preparo; se estiver retomando, comece moderado e aqueça por mais tempo se necessário. Não force dor. Pare e procure avaliação se tiver dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional.';

const urgentSafety = 'Dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional? Pare e procure avaliação.';
const actionDock = 'shrink-0 border-t border-slate-200/80 bg-white px-3 pt-2 sm:px-6 [padding-bottom:max(0.5rem,env(safe-area-inset-bottom))]';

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

function SetupSheet({ title, subtitle, children, onClose, initialFocus, playerGuide = false }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; initialFocus?: string; playerGuide?: boolean }) {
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
  return <div className="hiit-setup-sheet-backdrop" onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div ref={panel} className={'hiit-setup-sheet'+(playerGuide?' hiit-player-guide':'')} role="dialog" aria-modal="true" aria-label={title} onKeyDown={keyDown}>
      <div className="hiit-sheet-handle" aria-hidden="true" onPointerDown={e=>{drag.current=e.clientY;try{e.currentTarget.setPointerCapture?.(e.pointerId);}catch{}}} onPointerCancel={()=>{drag.current=null;}} onPointerUp={e=>{if(drag.current!==null&&e.clientY-drag.current>65)onClose();drag.current=null;}}><span/></div>
      <header className="hiit-sheet-header"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><button ref={close} type="button" aria-label={'Fechar '+title.toLocaleLowerCase('pt-BR')} className="hiit-glass-control hiit-sheet-close" onClick={onClose}><X aria-hidden="true" className="size-5"/></button></header>
      <div className="hiit-sheet-content">{children}</div>
      <footer className="hiit-sheet-footer"><button type="button" className="hiit-glass-primary hiit-setup-start" onClick={onClose}>Concluir</button></footer>
    </div>
  </div>;
}

function SetupStationRow({ station, catalog, index, seconds, revealed, expanded, onReveal, onExpand, onReplace }: { key?: string; station: HiitExercise; catalog: readonly Exercise[]; index: number; seconds:number; revealed: boolean; expanded: boolean; onReveal: (open: boolean)=>void; onExpand: (open: boolean)=>void; onReplace:()=>void }) {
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
  const detailsId='hiit-station-details-'+index;
  const hasDetails=Boolean(station.instructions||station.description||station.technical_tips||station.equipment);
  return <li className="hiit-swipe-station" data-testid={'hiit-station-row-'+index}>
    <div ref={row} className="hiit-swipe-row" data-revealed={revealed} {...swipe} onKeyDown={e=>{if(e.key==='Escape'&&revealed){e.stopPropagation();e.preventDefault();pendingFocus.current='more';onReveal(false);}}}>
      <button ref={identity} type="button" aria-label={'Detalhes de '+station.name} aria-expanded={expanded} aria-controls={detailsId} className="hiit-station-identity" onClick={()=>{onReveal(false);onExpand(!expanded);}}>
        <StationThumbnail movement={station} catalog={catalog} index={index}/>
        <span className="hiit-station-name"><strong>{station.name}</strong><span>{seconds}s{station.impact?' · Impacto '+station.impact.toLowerCase():''}</span></span>
      </button>
      {revealed ? <div className="hiit-revealed-actions" role="group" aria-label={'Ações de '+station.name}>
        <button ref={replace} type="button" className="hiit-replace-action" aria-label={'Substituir '+station.name} onClick={onReplace}><ArrowLeftRight aria-hidden="true" className="size-5"/>Substituir</button>
        <button type="button" className="hiit-technique-action" aria-label={'Ver técnica de '+station.name} onClick={e=>{if(e.detail===0||document.activeElement===e.currentTarget)pendingFocus.current='identity';onReveal(false);onExpand(true);}}><BookOpen aria-hidden="true" className="size-5"/>Ver técnica</button>
      </div> : <button ref={more} type="button" className="hiit-more-action" aria-label={'Ações de '+station.name} aria-expanded={false} onClick={e=>{if(e.detail===0||document.activeElement===e.currentTarget)pendingFocus.current='replace';onExpand(false);onReveal(true);}}><MoreHorizontal aria-hidden="true" className="size-6"/></button>}
    </div>
    <div id={detailsId} hidden={!expanded} className="hiit-station-details">
      {(station.instructions||station.description)&&<p>{station.instructions||station.description}</p>}
      {station.technical_tips&&station.technical_tips!==(station.instructions||station.description)&&<p><b>Técnica:</b> {station.technical_tips}</p>}
      {station.equipment&&<p>Equipamento: {station.equipment}</p>}
      {expanded&&<WorkoutSetupPreview key={station.id} name={station.name} media={hiitSetupMedia(station,catalog)}/>}
      {!hasDetails&&<p>Descrição técnica indisponível na biblioteca.</p>}
    </div>
  </li>;
}

function phaseSetupMedia(phase:HiitPhase,catalog:readonly Exercise[]){return selectSetupDemo(hiitMediaCandidates(phase,catalog),phase.movement?.video_url);}
function hiitSetupMedia(movement:HiitExercise,catalog:readonly Exercise[]){
  return selectSetupDemo(hiitMediaCandidates({id:'setup-thumbnail',kind:'work',name:movement.name,seconds:1,instruction:'',movement},catalog),movement.video_url);
}
function StationThumbnail({ movement, catalog, index, showIndex = true }: { movement: HiitExercise; catalog: readonly Exercise[]; index: number; showIndex?: boolean }) {
  const media=hiitSetupMedia(movement,catalog);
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

function HiitPhaseThumbnail({phase,catalog}:{phase:HiitPhase;catalog:readonly Exercise[]}){
  const media=phaseSetupMedia(phase,catalog);
  const source=media?.kind==='video'?media.poster:media?.url;
  const [failed,setFailed]=useState<string>();
  return <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100 sm:h-14 sm:w-14">
    {source&&failed!==source?<img src={source} alt={'Demonstração: '+phase.name} loading="lazy" className="h-full w-full object-contain" onError={()=>setFailed(source)}/>:media?.kind==='video'?<Play aria-hidden="true" className="size-5 text-blue-700"/>:<ImageIcon aria-hidden="true" className="size-5 text-slate-500"/>}
  </span>;
}
function HiitFixedPhaseRows({phases,catalog,open,onToggle}:{phases:readonly HiitPhase[];catalog:readonly Exercise[];open:string|null;onToggle:(id:string)=>void}){
  return <ol className="hiit-station-list">{phases.map(phase=><li key={phase.id} className="hiit-fixed-phase">
    <button type="button" className="hiit-fixed-phase-row" aria-expanded={open===phase.id} aria-controls={'hiit-fixed-'+phase.id} onClick={()=>onToggle(phase.id)} aria-label={'Ver demonstração e técnica de '+phase.name}>
      <HiitPhaseThumbnail phase={phase} catalog={catalog}/><span className="min-w-0 flex-1 text-left"><strong>{phase.name}</strong><small>{phase.seconds}s{phase.kind==='rest'?' · após cada estação':''}</small></span><ChevronRight className={'size-4 shrink-0 '+(open===phase.id?'rotate-90':'')} aria-hidden="true"/>
    </button>
    <div id={'hiit-fixed-'+phase.id} hidden={open!==phase.id} className="hiit-station-details">{open===phase.id&&<WorkoutSetupPreview key={phase.id} name={phase.name} media={phaseSetupMedia(phase,catalog)} instruction={phase.instruction}/>}</div>
  </li>)}</ol>;
}
function HiitPhaseStrip({phases,catalog,label,onPreview}:{phases:readonly HiitPhase[];catalog:readonly Exercise[];label:string;onPreview:(phase:HiitPhase,opener:HTMLButtonElement)=>void}){
  return <ol className="timed-setup-list" aria-label={label}>{phases.map(phase=><TimedSetupRow key={phase.id} name={phase.name} detail={phase.seconds+" s"} onClick={e=>onPreview(phase,e.currentTarget)}><HiitPhaseThumbnail phase={phase} catalog={catalog}/></TimedSetupRow>)}</ol>;
}

export function Hiit15CatalogCard() {
  const { navigate } = useNavigation();
  return <article className={card + ' flex min-w-0 flex-col gap-3'}>
    <p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Cardio cronometrado</p>
    <h3 className="text-lg font-bold text-slate-900">{HIIT_TITLE}</h3>
    <p className="text-sm leading-relaxed text-slate-600">{HIIT_DESCRIPTION}</p>
    <div className="flex flex-wrap gap-2 text-xs text-slate-700">{['15 min', '3 intensidades', 'Ficha editável', 'Peso corporal'].map(tag => <span className="rounded-md bg-slate-100 px-2 py-1" key={tag}>{tag}</span>)}</div>
    <button className={primary + ' mt-auto w-full'} onClick={() => navigate('hiit15')}>Ver programa</button>
  </article>;
}
export function Hiit15History() {
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const [records, setRecords] = useState<HiitSession[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setRecords([]); setFailed(false);
    if (!user) return;
    try { setRecords(readHiitHistory(localStorage, user)); } catch { setFailed(true); }
  }, [user]);
  return <section className={card + ' mt-4 space-y-3'}>
    <h3 className="text-lg font-bold text-slate-900">{HIIT_TITLE} · sessões</h3>
    <p className="text-sm text-slate-500">Histórico neste aparelho, separado dos treinos de musculação e do Híbrido 15.</p>
    {failed ? <p role="alert" className="text-sm text-red-700">Não foi possível carregar o histórico local.</p> : records.length ? records.map(item => <details key={item.id} className="rounded-xl border border-slate-200 p-3 text-sm">
      <summary className="font-semibold text-slate-800">{new Date(item.completedAt).toLocaleString('pt-BR')} · {item.status === 'complete' ? 'Completa' : 'Parcial'}</summary>
      <p className="mt-2 text-slate-600">{HIIT_LEVELS.find(l => l.id === item.level)?.label} · {item.completedStations}/10 estações · esforço {item.effort}/10</p><TimedHistoryMetrics record={item}/><ul className="text-slate-600">{item.names.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </details>) : <p className="text-sm text-slate-600">Nenhuma sessão registrada.</p>}
  </section>;
}

export default function Hiit15() {
  const { navigate, goBack } = useNavigation();
  const user = useAuthStore(s => s.session?.user?.id as string | undefined);
  const profile = useUserStore(s => s.profile);
  const [preference, setPreference] = useState<HiitPreference>(() => user ? readHiitPreference(localStorage, user) : defaultHiitPreference());
  const [catalog, setCatalog] = useState<Exercise[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState(false);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [expandedStation, setExpandedStation] = useState<number | null>(null);
  const [expandedFixedPhase,setExpandedFixedPhase]=useState<string|null>(null);
  const [revealedStation,setRevealedStation] = useState<number|null>(null);
  const [setupSheet,setSetupSheet] = useState<'energy'|'stations'|'preview'|null>(null);
  const [previewPhase,setPreviewPhase]=useState<HiitPhase|null>(null);
  const sheetOpener = useRef<HTMLButtonElement|null>(null);
  const returnStationFocus=useRef<number|null>(null);
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [{ clock, energy }, setPlayerState] = useState(() => ({ clock: initialHybridClock(hiitPlan(preference.level, preference.stations)), energy: zeroHiitEnergy() }));
  const [playerTheme, setPlayerTheme] = useState<'light' | 'dark'>('light');
  const [sessionId, setSessionId] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [guideOpen,setGuideOpen] = useState(false);
  const [mediaInfo,setMediaInfo] = useState<HiitMediaInfo|null>(null);
  const guideOpener=useRef<HTMLButtonElement|null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [weight, setWeight] = useState('');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [sex, setSex] = useState<EnergyProfile['sex']>();
  const sessionOwner = useRef<string | undefined>();
  const previousUser = useRef(user);
  const energyEdits = useRef({weight:false,age:false,height:false,sex:false});
  const [error, setError] = useState('');
  const [runningPhases, setRunningPhases] = useState<ReturnType<typeof hiitPlan>>([]);
  const contentScroll = useRef<HTMLDivElement>(null);
  const selected = HIIT_LEVELS.find(l => l.id === preference.level) ?? HIIT_LEVELS[0];
  const stations = useMemo(() => preference.stations.map(e => enrichHiitExercise(e, catalog)), [preference.stations, catalog]);
  const setupPhases=useMemo(()=>hiitPlan(preference.level,stations),[preference.level,stations]);
  const warmupPhases=setupPhases.filter(p=>p.kind==='warmup');
  const workPhases=setupPhases.filter(p=>p.kind==='work'&&p.round===1);
  const restPhase=setupPhases.find(p=>p.kind==='rest')!;
  const cooldownPhases=setupPhases.filter(p=>p.kind==='cooldown');
  const totalWarm=warmupPhases.reduce((n,p)=>n+p.seconds,0);
  const totalCool=cooldownPhases.reduce((n,p)=>n+p.seconds,0);
  const totalWork=setupPhases.filter(p=>p.kind==='work').reduce((n,p)=>n+p.seconds,0);
  const totalRest=setupPhases.filter(p=>p.kind==='rest').reduce((n,p)=>n+p.seconds,0);
  const available = useMemo(() => {
    const curated = [...HIIT_STANDARD, ...HIIT_ALTERNATIVES].map(e => enrichHiitExercise(e, catalog));
    const known = new Set(curated.map(e => e.name.toLocaleLowerCase('pt-BR')));
    return [...curated, ...catalog.filter(e => e.is_active !== false && !known.has(e.name.toLocaleLowerCase('pt-BR')))];
  }, [catalog]);
  const favoriteIds = useMemo(() => new Set(favorites), [favorites]);
  const energyProfile: EnergyProfile = {weightKg: Number(weight), age: Number(age), heightCm: Number(height), sex};
  const estimate = estimateActiveHiitCalories(plannedHiitEnergy(hiitPlan(preference.level, stations), preference.level), energyProfile);
  const liveKcal = estimateActiveHiitCalories(energy, energyProfile);
  const darkPlayer = screen !== 'setup' && playerTheme === 'dark';
  const playerText = darkPlayer ? 'text-[#F4F8FE]' : 'text-[#111E33]';
  const playerMuted = darkPlayer ? 'text-[#9BAEC9]' : 'text-[#53637A]';
  const playerLine = darkPlayer ? 'border-[#243248]' : 'border-[#E1E7F0]';
  const playerSurface = darkPlayer ? 'bg-[#152133]' : 'bg-white';
  const playerAccent = darkPlayer ? 'text-[#79B8FF]' : 'text-[#0066E5]';
  const playerRecovery = darkPlayer ? 'text-[#75DEBB]' : 'text-[#087F78]';
  const metricCard = 'hiit-player-stat min-w-0 rounded-[1.15rem] border ' + (darkPlayer ? 'border-[#253953] bg-[#152133]' : 'border-[#D8E2EF] bg-white');
  const glassControl = 'hiit-glass-control ' + playerText;
  const changePreference = (next: HiitPreference) => {
    setPreference(next); setError('');
    if (user) try { saveHiitPreference(localStorage, user, next); } catch { setError('Não foi possível guardar a ficha neste aparelho. Você ainda pode treinar com esta configuração.'); }
  };

  const selectionIndex=Math.max(0,HIIT_LEVELS.findIndex(l=>l.id===preference.level));
  const chooseLevel=(index:number)=>{
    const level=HIIT_LEVELS[Math.max(0,Math.min(HIIT_LEVELS.length-1,index))]?.id;
    if(level&&level!==preference.level)changePreference({...preference,level});
  };
  const levelSwipe=useFinishedSwipe((direction,event)=>{
    const bounds=event.currentTarget.getBoundingClientRect();
    chooseLevel(bounds.width>0?Math.floor((event.clientX-bounds.left)/bounds.width*HIIT_LEVELS.length):selectionIndex+direction);
  });
  const openSetupSheet=(sheet:'energy'|'stations'|'preview',opener: HTMLButtonElement)=>{
    sheetOpener.current=opener;returnStationFocus.current=null;setRevealedStation(null);setExpandedStation(null);setExpandedFixedPhase(null);setSetupSheet(sheet);
  };
  const toggleFixedPhase=(id:string)=>{setExpandedStation(null);setRevealedStation(null);setExpandedFixedPhase(old=>old===id?null:id);};
  const openPhasePreview=(phase:HiitPhase,opener:HTMLButtonElement)=>{setPreviewPhase(phase);openSetupSheet('preview',opener);};
  const closeSetupSheet=()=>{setPreviewPhase(null);returnStationFocus.current=null;setRevealedStation(null);setExpandedStation(null);setExpandedFixedPhase(null);setSetupSheet(null);};
  useEffect(()=>{
    if(!setupSheet&&sheetOpener.current){const target=sheetOpener.current;sheetOpener.current=null;if(target.isConnected)target.focus();}
  },[setupSheet]);
  useEffect(() => {
    if (previousUser.current !== user) {
      previousUser.current = user;
      sessionOwner.current = undefined;
      const next = user ? readHiitPreference(localStorage, user) : defaultHiitPreference();
      setPreference(next); setScreen('setup'); setSessionId(''); setConfirmEnd(false); setConfirmDiscard(false); setGuideOpen(false); setMediaInfo(null);guideOpener.current=null;
      setEndedEarly(false); setEffort(''); setError(''); setRunningPhases([]); setFavorites([]); setReplacing(null); setExpandedStation(null);setRevealedStation(null);setSetupSheet(null);setPreviewPhase(null);sheetOpener.current=null;returnStationFocus.current=null;
      setPlayerState({clock:initialHybridClock(hiitPlan(next.level,next.stations)),energy:zeroHiitEnergy()});
    }
    energyEdits.current = {weight:false,age:false,height:false,sex:false};
    setWeight(''); setAge(''); setHeight(''); setSex(undefined);
  }, [user]);
  useEffect(() => {
    // App already hydrates the profile for both authenticated and guest (local) users.
    // Only same-account data is read; avoid a second network query and never write profile fields.
    if (!user || !profile || profile.id !== user || screen !== 'setup') return;
    const w=Number(profile.weight), a=Number(profile.age), rawHeight=Number(profile.height);
    const h=rawHeight>=1.2&&rawHeight<=2.3?Math.round(rawHeight*100):rawHeight;
    const s=String(profile.sex || profile.gender || '').trim().toLowerCase();
    if (!energyEdits.current.weight && w>=30&&w<=300) setWeight(String(w));
    if (!energyEdits.current.age && a>=19&&a<=78) setAge(String(a));
    if (!energyEdits.current.height && h>=120&&h<=230) setHeight(String(h));
    if (!energyEdits.current.sex) {
      if (['male','masculino','m'].includes(s)) setSex('male');
      if (['female','feminino','f'].includes(s)) setSex('female');
    }
  }, [user,profile,screen]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    setLibraryLoading(true); setLibraryError(false);
    void exerciseApi.getExercises().then(items => { if (active) setCatalog(items); }).catch(() => { if (active) setLibraryError(true); }).finally(() => { if (active) setLibraryLoading(false); });
    void exerciseApi.getFavorites(user).then(items => { if (active) setFavorites(items); }).catch(() => {});
    return () => { active = false; };
  }, [user]);
  const updateClock = (operation: (current: HybridClock, now: number) => HybridClock) => {
    if (sessionOwner.current !== user) return;
    const now = performance.now();
    setPlayerState(previous => {
      const next=operation(previous.clock, now);
      return next===previous.clock?previous:{clock:next,energy:accrueHiitEnergy(previous.energy,previous.clock,runningPhases,now,preference.level)};
    });
  };
  useEffect(() => {
    if (screen !== 'player' || clock.endAt === null) return;
    const update = () => updateClock((c, now) => tickHybridClock(c, runningPhases, now));
    const timer = window.setInterval(update, 100);
    const pauseIfHidden = () => { if (document.hidden) updateClock((c, now) => pauseHybridClock(c, runningPhases, now)); };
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
    const plan = hiitPlan(preference.level, stations);
    sessionOwner.current = user;
    const firstTrack=hiitNarrationTrack(plan[0]);
    if(firstTrack) narration.start({key:plan[0].id+':'+restartRevision,src:firstTrack,elapsed:0,running:true});
    if(narration.soundEnabled&&!countdown.soundEnabled)countdown.toggleSound();
    setSetupSheet(null);setPreviewPhase(null);setRevealedStation(null);setExpandedStation(null);
    setRunningPhases(plan); setEndedEarly(false); setConfirmEnd(false); setConfirmDiscard(false); setGuideOpen(false); setMediaInfo(null);guideOpener.current=null; setEffort(''); setError('');
    setSessionId(crypto.randomUUID()); setPlayerState({clock: resumeHybridClock(initialHybridClock(plan), plan, performance.now()), energy: zeroHiitEnergy()}); setScreen('player');
  };
  const phase = runningPhases[clock.index];
  const nextPhase = runningPhases[clock.index + 1];
  const upcoming=upcomingExercise(runningPhases,clock.index,clock.remainingMs);
  const upcomingMedia=upcoming?hiitMediaCandidates(upcoming.phase,catalog)[0]:undefined;
  useEffect(() => {
    if (screen !== 'player' || !nextPhase) return;
    const next = hiitMediaCandidates(nextPhase,catalog)[0];
    if (!next?.poster) return;
    const image = new Image(); image.src = next.poster;
  }, [screen,nextPhase,catalog]);
  const nextMovement = runningPhases.slice(clock.index + 1).find(item => item.kind === 'work');
  const openPlayerGuide=(opener:HTMLButtonElement)=>{
    guideOpener.current=opener;
    updateClock((c,now)=>pauseHybridClock(c,runningPhases,now));
    setGuideOpen(true);
  };
  useEffect(()=>{
    if(screen!=='player'){setGuideOpen(false);guideOpener.current=null;return;}
    if(!guideOpen&&guideOpener.current){const target=guideOpener.current;guideOpener.current=null;if(target.isConnected)target.focus();}
  },[screen,guideOpen]);
  useEffect(() => {
    // Each new phase starts at its timer and demonstration, even if the previous instructions were scrolled.
    if (contentScroll.current) contentScroll.current.scrollTop = 0;
  }, [screen, phase?.id]);
  const running = clock.endAt !== null;
  const [restartRevision,setRestartRevision]=useState(0);
  const restartCurrentPhase=()=>{
    if(sessionOwner.current!==user||!phase||confirmEnd||guideOpen)return;
    const now=performance.now();
    setPlayerState(previous=>({clock:restartHybridClock(previous.clock,runningPhases,now),energy:discardCurrentHiitEnergy(previous.energy,previous.clock,runningPhases,preference.level)}));
    setRestartRevision(value=>value+1);
  };
  const narrationKey=screen==='player'&&phase?phase.id+':'+restartRevision:undefined;
  const narrationTrack=narrationKey?hiitNarrationTrack(phase):undefined;
  const narration=useGuidedNarration(narrationKey&&narrationTrack&&phase?{key:narrationKey,src:narrationTrack,elapsed:Math.max(0,phase.seconds-clock.remainingMs/1000),running:running&&!confirmEnd&&!guideOpen&&sessionOwner.current===user}:undefined);
  const countdown = useWorkoutCountdownCue(narrationKey, clock.remainingMs, running&&narration.soundEnabled);
  const toggleWorkoutSound=()=>{if(narration.soundEnabled===countdown.soundEnabled||(!narration.soundEnabled&&!countdown.soundEnabled))countdown.toggleSound();narration.toggleSound();};
  const countdownColor = darkPlayer ? 'text-[#FFD37C]' : 'text-[#9A5800]';
  const elapsed = Math.floor(hybridProgress(clock, runningPhases));
  const phaseLabel = phase?.kind === 'rest' ? 'Recuperação ativa' : phase ? HYBRID_PHASE_LABEL[phase.kind] : '';
  const immersive = screen === 'setup' || screen === 'player';
  const done = !endedEarly && clock.completedWork.length === 10 && clock.index === runningPhases.length;
  // Accrued running time excludes skips and pauses, unlike planned position shown in the player.
  const actualSeconds=Math.floor(Math.max(0,energy.seconds)+0.000001);
  const hiddenBySheet=(screen==='setup'&&setupSheet!==null)||(screen==='player'&&guideOpen);
  const recovery=useGuidedResume({
    user,mode:'hiit15',
    snapshot:user===sessionOwner.current&&sessionId&&(screen==='player'||screen==='summary')&&runningPhases.length?{
      mode:'hiit15',id:sessionId,screen,clock,energy,preference:{level:preference.level,stations:runningPhases.filter(p=>p.kind==='work'&&p.round===1).map(p=>p.movement!)},
      theme:playerTheme,effort:effort===''?null:effort,endedEarly,weight:weight.length<=128?weight:'',age:age.length<=128?age:'',height:height.length<=128?height:'',sex
    }:null,
    alreadySaved:id=>!!user&&readHiitHistory(localStorage,user).some(row=>row.id===id),
    restore:s=>{
      if(s.mode!=='hiit15')return;
      sessionOwner.current=user;setSessionId(s.id);setPreference(s.preference);setRunningPhases(hiitPlan(s.preference.level,s.preference.stations));
      setPlayerState({clock:s.clock,energy:s.energy});setPlayerTheme(s.theme);setEndedEarly(s.endedEarly);setEffort(s.effort??'');
      energyEdits.current={weight:true,age:true,height:true,sex:true};setWeight(s.weight);setAge(s.age);setHeight(s.height);setSex(s.sex);
      setConfirmEnd(false);setConfirmDiscard(false);setGuideOpen(false);setSetupSheet(null);setScreen(s.screen);setError('');
    }
  });
  const discard = () => {
    if(!recovery.clear(sessionId,true)){setError('Não foi possível descartar a sessão neste aparelho. Tente novamente.');return;}
    sessionOwner.current = undefined;
    setConfirmDiscard(false); setEndedEarly(false); setEffort(''); setError(''); setGuideOpen(false);setMediaInfo(null);guideOpener.current=null;
    setSessionId(''); setRunningPhases([]); setPlayerState({clock:initialHybridClock(hiitPlan(preference.level, stations)), energy:zeroHiitEnergy()}); setScreen('setup');
  };
  const save = () => {
    if (!user || !sessionId || effort === '' || sessionOwner.current !== user) return;
    try {
      saveHiitSession(localStorage, user, { ...timedExecutionTotals(clock),calories:liveKcal??null, id: sessionId, completedAt: new Date().toISOString(), level: preference.level, names: runningPhases.filter(p => p.kind === 'work' && p.round === 1).map(p => p.name), completedStations: clock.completedWork.length, status: done ? 'complete' : 'partial', effort });
      recovery.clear(sessionId);setScreen('saved'); setError('');
    } catch { setError('Não foi possível salvar a sessão neste aparelho. Tente novamente.'); }
  };
  return <main data-testid="hiit-main" data-player-theme={screen === 'setup'?'light':playerTheme} data-timed-setup={screen==='setup'?true:undefined} data-hiit-setup={screen==='setup'?true:undefined} data-hiit-player={screen==='player'?true:undefined} data-hiit-summary={screen==='summary'||screen==='saved'?true:undefined} className={'mx-auto min-w-0 ' + (immersive ? (screen === 'player' ? 'max-w-5xl' : 'max-w-2xl') + ' flex h-full max-h-[100dvh] min-h-0 flex-col overflow-hidden ' + (darkPlayer ? 'bg-[#09111E]' : 'bg-[#F7F8FA]') : 'max-w-2xl hiit-summary-shell ' + (darkPlayer?'bg-[#09111E]':'bg-[#F7F8FA]'))} style={immersive ? { height: '100dvh' } : undefined}>
    <audio ref={narration.audioRef} preload="auto" onLoadedMetadata={narration.loadedMetadata} aria-hidden="true" hidden/>
    {screen==='player'&&running&&narration.soundEnabled&&narration.playbackBlocked&&<button type="button" onClick={narration.retryPlayback} className="fixed z-50 top-16 left-1/2 -translate-x-1/2 min-h-11 rounded-full bg-blue-600 text-white px-4 text-sm font-semibold shadow-lg">Toque para retomar a voz</button>}
    <GuidedResumeNotice recovered={recovery.recovered&&(screen==='summary'||(screen==='player'&&!running))} unavailable={recovery.unavailable} summary={screen==='summary'} dark={darkPlayer}/>
    <header inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} className={(screen==='player'?'guided-player-header ':'')+'flex items-center justify-between gap-1.5 ' + (immersive ? 'shrink-0 px-4 py-2 sm:px-6 sm:py-3' : 'hiit-summary-header')}>
      {screen==='setup'&&<button type="button" aria-label="Voltar" className="hiit-glass-control hiit-setup-back" onClick={goBack}><ChevronLeft aria-hidden="true" className="size-5"/></button>}
      <div className="min-w-0 flex-1"><p className={'hiit-player-kicker text-[10px] font-bold uppercase tracking-wide ' + playerMuted}>Kyron / HIIT 15</p><h1 className={(screen === 'player' ? 'hiit-player-title ' + playerText : screen==='setup'?'text-lg leading-tight sm:text-xl text-slate-900':'hiit-summary-title '+playerText) + ' font-bold tracking-tight'}>{screen === 'setup'?'Preparar treino':screen==='player'?'Cardio intenso':'Resultado do treino'}</h1></div>
      {screen === 'player' && <button type="button" aria-label={narration.soundEnabled?'Desativar som e narração':'Ativar som e narração'} aria-pressed={narration.soundEnabled} title={narration.soundEnabled?'Som e narração ativados':'Som e narração desativados'} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glassControl} onClick={toggleWorkoutSound}>{narration.soundEnabled?<Volume2 aria-hidden="true" className="size-5"/>:<VolumeX aria-hidden="true" className="size-5"/>}</button>}
      {screen!=='setup' && <button type="button" aria-label={darkPlayer ? 'Ativar tema claro' : 'Ativar tema escuro'} aria-pressed={darkPlayer} title={darkPlayer ? 'Tema claro' : 'Tema escuro'} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 ' + glassControl} onClick={() => setPlayerTheme(theme => theme === 'light' ? 'dark' : 'light')}>{darkPlayer ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}</button>}
      {screen==='player'&&<button type="button" aria-label="Encerrar treino" className={'hiit-glass-end min-h-11 shrink-0 rounded-full px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 ' + (darkPlayer ? 'text-[#FF9A9D]' : 'text-[#A82D36]')} disabled={confirmEnd} onClick={() => { updateClock((c, now) => pauseHybridClock(c, runningPhases, now)); setConfirmEnd(true); }}>Encerrar</button>}
    </header>
    {screen === 'player' && phase && <section data-testid="hiit-timer-panel" aria-label="Fase atual do treino" inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} className="hiit-player-timer shrink-0">
      <div className="hiit-player-phase-line guided-player-phase-line">
        <h2 aria-live="polite" aria-atomic="true" className={'hiit-player-phase-name font-bold tracking-tight ' + playerText}>{phase.name}</h2>
        <div className={'hiit-player-phase-meta guided-player-phase-meta text-right font-bold uppercase leading-tight ' + playerMuted}>
          <p>{phase.round ? 'Volta ' + phase.round + '/2 · Estação ' + phase.station + '/5' : selected.label + ' · 15 min'}</p>
          <p className={'inline-flex items-center gap-1 ' + ((phase.kind === 'rest' || phase.kind === 'cooldown') ? playerRecovery : playerAccent)}><span aria-hidden="true" className="size-2 rounded-full bg-current"/>{phase.kind === 'work' ? 'Atividade' : phase.kind === 'rest' ? 'Recuperação' : phaseLabel}</p>
        </div>
      </div>
      <div className="hiit-player-clock-line guided-player-clock-line">
        <p role="timer" aria-live="off" aria-label="Tempo restante" className={'hiit-player-clock font-bold tracking-[-0.055em] tabular-nums ' + (countdown.warning ? countdownColor : playerText)} data-countdown-warning={countdown.warning || undefined}>{format(Math.ceil(clock.remainingMs / 1000))}</p><button type="button" aria-label="Reiniciar fase atual" title="Reiniciar fase atual" disabled={confirmEnd} className="guided-phase-reset" onClick={restartCurrentPhase}><RotateCcw aria-hidden="true" className="size-5"/></button>
        <div className="min-w-0 text-right">
          <p className={'text-[11px] font-bold uppercase leading-tight ' + playerText}>{running ? (countdown.warning ? <span role="status" data-testid="hiit-countdown-warning" className={countdownColor}>Últimos 5 segundos</span> : 'Tempo restante') : <span role="status">Pausado</span>}</p>
          <p className={'mt-1 text-[11px] ' + playerMuted}>Fase de {phase.seconds} s</p>
          <div data-testid="hiit-phase-progress" role="progressbar" aria-label="Tempo restante da fase" aria-valuemin={0} aria-valuemax={phase.seconds} aria-valuenow={Math.ceil(clock.remainingMs / 1000)} aria-valuetext={Math.ceil(clock.remainingMs / 1000) + ' de ' + phase.seconds + ' segundos restantes'} className={'mt-1.5 h-1.5 overflow-hidden rounded-full ' + (darkPlayer ? 'bg-[#243248]' : 'bg-[#DCE5EF]')}>
            <div className={'h-full rounded-full ' + (countdown.warning ? (darkPlayer ? 'bg-[#FFD37C]' : 'bg-[#B86D09]') : phase.kind === 'rest' || phase.kind === 'cooldown' ? (darkPlayer ? 'bg-[#75DEBB]' : 'bg-[#087F78]') : (darkPlayer ? 'bg-[#79B8FF]' : 'bg-[#0066E5]'))} style={{width:Math.max(0,Math.min(100,clock.remainingMs/(phase.seconds*1000)*100)) + '%'}}/>
          </div>
        </div>
      </div>
    </section>}
    <div ref={contentScroll} inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} data-testid="hiit-scroll-content" className={screen==='setup'?'hiit-setup-content':screen==='player'?'hiit-player-content':'hiit-summary-content'}>

    {screen === 'setup' && <>
      <section className="hiit-setup-hero" aria-label="Duração e estrutura do treino">
        <p className="hiit-setup-duration">15 min</p><h2>Cardio intenso</h2><p>Corpo inteiro · Ficha padrão sem equipamentos</p>
        <div className="hiit-setup-timeline" aria-hidden="true"><span/><span/><span/></div>
        <div className="hiit-timeline-labels"><span>3 min aquecer</span><span>10 min circuito</span><span>2 min desacelerar</span></div>
      </section>
      <fieldset className="hiit-setup-intensity">
        <legend>Intensidade</legend>
        <p className="hiit-level-guide">Esforço / recuperação</p>
        <div data-testid="hiit-level-control" className="hiit-level-control" style={{'--hiit-level-index':selectionIndex} as React.CSSProperties} {...levelSwipe} onKeyDown={e=>{
          const step=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
          if(!step&&e.key!=='Home'&&e.key!=='End')return;
          e.preventDefault();const index=e.key==='Home'?0:e.key==='End'?HIIT_LEVELS.length-1:Math.max(0,Math.min(HIIT_LEVELS.length-1,selectionIndex+step));chooseLevel(index);
          (e.currentTarget as HTMLDivElement).querySelectorAll<HTMLButtonElement>('button')[index]?.focus();
        }}>
          <span aria-hidden="true" className="hiit-level-thumb"/>
          {HIIT_LEVELS.map(l=><button key={l.id} type="button" aria-label={l.label+' '+l.work+'s / '+l.rest+'s'} aria-pressed={preference.level===l.id} onClick={()=>changePreference({...preference,level:l.id})}><strong>{l.label}</strong><span>{l.work}s / {l.rest}s</span></button>)}
        </div>
        <div className="hiit-level-foot"><span>Toque ou deslize</span><span>Esforço alvo: {selected.effort}</span></div>
        <p data-testid="hiit-global-work-rest" className="sr-only">{selected.work}s esforço · {selected.rest}s recuperação em cada estação</p>
        <p className="sr-only">Sem esforço máximo; reduza a velocidade se perder o controle.</p>
      </fieldset>
      <section className="hiit-setup-section hiit-setup-overview-row">
        <div className="min-w-0">
          <h2>Energia estimada</h2>
          <p className="hiit-setup-energy" data-testid="hiit-setup-estimate">{estimate?'≈ '+estimate[0]+'–'+estimate[1]+' kcal ativas':'Sem estimativa'}</p>
          <p>{estimate?weight+' kg · '+(hasPersonalRestingEstimate(energyProfile)?'repouso personalizado':'por peso')+' · não é medição':'Informe o peso (opcional)'}</p>
        </div>
        <button type="button" className="hiit-setup-link" onClick={e=>openSetupSheet('energy',e.currentTarget)}>Editar dados<ChevronRight aria-hidden="true" className="size-4"/></button>
      </section>
      <section className="hiit-setup-section">
        <div className="hiit-setup-overview-row">
          <div><h2>Sua ficha</h2><p>5 estações · 2 voltas</p></div>
          <button type="button" className="hiit-setup-link" onClick={e=>openSetupSheet('stations',e.currentTarget)}>Editar ficha<ChevronRight aria-hidden="true" className="size-4"/></button>
        </div>
        <div className="hiit-preview-block" aria-label="Aquecimento"><h3>Aquecimento <span>{totalWarm/60} min</span></h3><HiitPhaseStrip phases={warmupPhases} catalog={catalog} label="Exercícios de aquecimento" onPreview={openPhasePreview}/></div>
        <div className="hiit-preview-block" aria-label="Circuito principal"><h3>Circuito principal <span>{(totalWork+totalRest)/60} min</span></h3><p>{selected.work}s esforço · {selected.rest}s recuperação · 2 voltas</p>
          <ol className="timed-setup-list" data-testid="hiit-station-preview" aria-label="Prévia das cinco estações">{workPhases.map((p,i)=><TimedSetupRow key={p.id} name={p.name} detail={p.seconds+" s · estação "+(i+1)} onClick={e=>openPhasePreview(p,e.currentTarget)}><StationThumbnail movement={p.movement!} catalog={catalog} index={i} showIndex={false}/></TimedSetupRow>)}</ol>
          <button type="button" className="hiit-preview-recovery" onClick={e=>openPhasePreview(restPhase,e.currentTarget)}><HiitPhaseThumbnail phase={restPhase} catalog={catalog}/><span><strong>Recuperação ativa</strong><small>{selected.rest}s após cada estação · {format(totalRest)} no circuito</small></span><ChevronRight aria-hidden="true" className="size-4 shrink-0"/></button>
        </div>
        <div className="hiit-preview-block" aria-label="Volta à calma"><h3>Volta à calma <span>{totalCool/60} min</span></h3><HiitPhaseStrip phases={cooldownPhases} catalog={catalog} label="Exercícios de volta à calma" onPreview={openPhasePreview}/></div>
        <p>Toque no exercício para ver o vídeo e a técnica.</p>
        {libraryLoading&&<p role="status">Carregando a biblioteca. As opções locais já estão disponíveis.</p>}
        {libraryError&&<p role="alert" className="text-amber-800">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      </section>
      <details className="hiit-setup-safety"><summary><ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-teal-700"/><span>Orientações de segurança</span><ChevronRight aria-hidden="true" className="size-4 shrink-0"/></summary><p>{safety} Sem esforço máximo; reduza a velocidade se perder o controle.</p></details>
    </>}
    {screen === 'player' && phase && <>
      <section aria-label="Demonstração e execução" className="hiit-player-demonstration">
        <GuidedMediaStage key={phase.id+':'+restartRevision} data-testid="hiit-demonstration-stage" data-phase-kind={phase.kind} className="hiit-player-stage">
          <Hiit15Media phase={phase} running={running} catalog={catalog} dark={darkPlayer} compact onMediaInfo={setMediaInfo}/><TimedInfoButton open={guideOpen} disabled={confirmEnd} onClick={e=>openPlayerGuide(e.currentTarget)}/>
        {upcoming&&<GuidedUpcomingExercise name={upcoming.phase.name} poster={upcomingMedia?.kind==='video'?upcomingMedia.poster:upcomingMedia?.url} afterRest={upcoming.afterRest}/>}</GuidedMediaStage>
      </section>
      <section aria-label="Indicadores do treino" data-testid="hiit-metrics" className="hiit-player-metrics grid min-w-0 grid-cols-3 gap-1.5 sm:gap-2">
        <div className={metricCard} role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={900} aria-valuenow={elapsed} aria-valuetext={format(elapsed) + ' de 15 minutos programados'}>
          <p className={'text-[10px] font-bold leading-tight ' + playerMuted}>Posição no treino</p><div className="flex min-w-0 items-center justify-between gap-1"><p className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums ' + playerText}>{format(elapsed)}</p><MetricRing dark={darkPlayer} fraction={elapsed/900}/></div><p className={'text-[10px] leading-tight ' + playerMuted}>de 15 min</p>
        </div>
        <div className={metricCard}>
          <p className={'text-[10px] font-bold leading-tight ' + playerMuted}>Kcal ativas (est.)</p><p data-testid="hiit-live-kcal" className={'mt-0.5 whitespace-nowrap text-[clamp(.9rem,4vw,1.15rem)] font-bold tabular-nums ' + playerText}>{liveKcal ? '≈ ' + liveKcal[0] + '–' + liveKcal[1] : '—'}</p><p className={'text-[10px] leading-tight ' + playerMuted}>{liveKcal ? 'aproximação' : 'informe o peso'}</p>
        </div>
        <div className={metricCard}>
          <p className={'text-[10px] font-bold leading-tight ' + playerMuted}>Estações</p><div className="flex min-w-0 items-center justify-between gap-1"><p title="Só conta estações executadas até o fim" data-testid="hiit-completed-stations" className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums ' + playerText}>{clock.completedWork.length}/10</p><MetricRing dark={darkPlayer} recovery fraction={clock.completedWork.length/10}/></div><p className={'text-[10px] leading-tight ' + playerMuted}>concluídas</p>
        </div>
      </section>
      <section aria-label="Próxima fase" className={'hiit-player-next ' + playerLine}>
        <span className={'hiit-next-label font-bold uppercase tracking-wide ' + playerRecovery}>A seguir</span>
        <p className={'hiit-next-name font-semibold leading-tight ' + playerText}>{nextPhase?.name || 'Registro da sessão'}</p>
        {nextPhase && <span className={'hiit-next-time shrink-0 font-bold tabular-nums ' + (nextPhase.kind === 'rest' || nextPhase.kind === 'cooldown' ? playerRecovery : playerText)}>{format(nextPhase.seconds)}</span>}
      </section>
    </>}
    {screen === 'summary' && <section className="hiit-result" data-result={done?'complete':'partial'}>
      <div className="hiit-result-hero">
        <div className="hiit-result-emblem" aria-hidden="true">{done?<CheckCircle2 size={38} strokeWidth={2.1}/>:<Flag size={32} strokeWidth={2.1}/>}</div>
        <p className="hiit-result-kicker">{done?'CONQUISTA DE HOJE':'SEU PROGRESSO DE HOJE'}</p>
        <h2 className={'hiit-result-heading '+playerText}>{done?'Treino concluído':'Sessão parcial'}</h2>
        <p className={'hiit-result-subtitle '+playerMuted}>{selected.label} · {done?'Você completou as estações previstas.':'Cada etapa realizada conta.'}</p>
      </div>
      <dl className="hiit-result-metrics" aria-label="Resumo da sessão">
        <div className="hiit-result-metric"><Timer aria-hidden="true" className="hiit-result-icon hiit-result-blue"/><dt>Tempo realizado</dt><dd><span data-testid="hiit-summary-duration">{format(actualSeconds)}</span><small>em atividade e recuperação</small></dd></div>
        <div className="hiit-result-metric"><CheckCircle2 aria-hidden="true" className="hiit-result-icon hiit-result-green"/><dt>Estações</dt><dd><span data-testid="hiit-summary-stations">{clock.completedWork.length}/10</span><small>concluídas</small></dd></div>
        <div className="hiit-result-metric"><Flame aria-hidden="true" className="hiit-result-icon hiit-result-amber"/><dt>Kcal ativas</dt><dd><span data-testid="hiit-summary-kcal">{liveKcal?'≈ '+liveKcal[0]+'–'+liveKcal[1]:'—'}</span><small>{liveKcal?'estimativa':'sem estimativa'}</small></dd></div>
      </dl>
      <div className="hiit-effort-card">
        <div className="hiit-effort-heading">
          <div><label htmlFor="hiit-effort" className="hiit-effort-label">Esforço percebido (1–10)</label><p id="hiit-effort-hint">Como você se sentiu? Deslize ou toque na escala.</p></div>
          <output htmlFor="hiit-effort" data-testid="hiit-effort-value" className="hiit-effort-value">{effort===''?'—':effort}<small>/10</small></output>
        </div>
        <input id="hiit-effort" type="range" min={1} max={10} step={1} value={effort===''?5:effort} aria-describedby="hiit-effort-hint hiit-effort-description" aria-valuetext={effort===''?'Não informado. Use as setas para ajustar ou Enter para confirmar 5.':effort+' de 10, '+effortDescription(effort)} className="hiit-effort-slider" data-unselected={effort===''} style={{'--hiit-effort-percent':effort===''?'0%':((effort-1)/9*100)+'%'} as React.CSSProperties} onChange={e=>setEffort(Number(e.currentTarget.value))} onPointerUp={e=>{if(effort==='')setEffort(Number(e.currentTarget.value));}} onKeyDown={e=>{if(effort===''&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setEffort(Number(e.currentTarget.value));}}}/>
        <div className="hiit-effort-scale" aria-hidden="true"><span>1 · Muito leve</span><span>10 · Máximo</span></div>
        <p id="hiit-effort-description" data-testid="hiit-effort-description" className="hiit-effort-description">{effort===''?'Selecione um número':effortDescription(effort)}</p>
      </div>
      <p className={'hiit-result-note '+playerMuted}>O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <div className="hiit-result-actions">
        <button type="button" className="hiit-result-save" disabled={effort === '' || !user || confirmDiscard} onClick={save}>Salvar sessão</button>
        {confirmDiscard ? <div role="group" aria-label="Confirmar descarte" className={'space-y-2 rounded-xl border p-3 '+playerSurface+' '+playerLine}><p className={'text-sm '+playerText}>Descartar esta sessão sem salvar? Seu histórico anterior não será alterado.</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary} onClick={() => setConfirmDiscard(false)}>Cancelar</button><button type="button" className={primary + ' !bg-red-700'} onClick={discard}>Descartar sessão</button></div></div> : <button type="button" className="hiit-result-discard" onClick={() => setConfirmDiscard(true)}>Voltar à ficha sem salvar</button>}
      </div>
    </section>}
    {screen === 'saved' && <section className="hiit-result"><SavedTimedSummary metrics={{...timedExecutionTotals(clock),completed:clock.completedWork.length,planned:10,effort:effort===''?null:effort,calories:liveKcal,partial:!done}} dark={darkPlayer}/><div className="hiit-result-actions"><button className="hiit-result-save" onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className="hiit-result-discard" onClick={() => navigate('dashboard')}>Voltar ao início</button></div></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
    {immersive && <div data-testid="hiit-action-dock" role="group" aria-label={screen === 'setup' ? 'Iniciar o treino' : 'Controles do treino'} inert={hiddenBySheet} aria-hidden={hiddenBySheet?true:undefined} className={screen === 'setup' ? actionDock+' hiit-setup-dock' : 'hiit-player-dock shrink-0 border-t ' + playerLine + ' hiit-glass-dock'}>
      {screen==='setup'&&<p className="mb-1 text-[11px] font-medium leading-tight text-[#80500E]">{urgentSafety}</p>}
      {screen === 'setup' ? <button type="button" className="hiit-glass-primary hiit-setup-start" onClick={start}><Play aria-hidden="true" className="size-5"/><span>Iniciar treino · 15 min</span></button> : <>
        <div className="guided-player-capsule">
          <button type="button" title="Voltar fase" aria-label="Voltar fase" className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerMuted} disabled={clock.index === 0 || confirmEnd} onClick={() => updateClock((c, now) => moveHybridClock(c, runningPhases, -1, now, phase?.id ?? ''))}><span className="guided-control-secondary"><SkipBack aria-hidden="true" className="size-6"/></span></button>
          <button type="button" aria-label={running ? 'Pausar' : 'Retomar'} title={running ? 'Pausar' : 'Retomar'} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-xs font-bold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerText} disabled={confirmEnd} onClick={() => updateClock((c, now) => c.endAt === null ? resumeHybridClock(c, runningPhases, now) : pauseHybridClock(c, runningPhases, now))}><span className="guided-control-primary">{running ? <Pause aria-hidden="true" className="size-8"/> : <Play aria-hidden="true" className="size-8"/>}</span></button>
          <button type="button" title="Pular fase" aria-label="Pular fase" className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 ' + playerMuted} disabled={confirmEnd} onClick={() => updateClock((c, now) => moveHybridClock(c, runningPhases, 1, now, phase?.id ?? ''))}><span className="guided-control-secondary"><SkipForward aria-hidden="true" className="size-6"/></span></button>
        </div>
        {confirmEnd && <section role="group" aria-label="Confirmar encerramento" className={'mt-2 rounded-xl border px-2.5 py-2 ' + playerLine + ' ' + playerSurface}><p className={'mb-1 text-sm font-semibold ' + playerText}>Encerrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary + ' !min-h-11'} onClick={() => setConfirmEnd(false)}>Continuar pausado</button><button type="button" className={primary + ' !min-h-11 !bg-red-700'} onClick={() => { setEndedEarly(true); setConfirmEnd(false); setScreen('summary'); }}>Encerrar</button></div></section>}
      </>}
    </div>}

    {screen==='player'&&guideOpen&&phase&&<SetupSheet title="Guia do exercício" subtitle={phase.name+' · treino pausado'} playerGuide onClose={()=>setGuideOpen(false)}>
      <div className="hiit-player-guide-content">
        <section aria-label="Como executar"><h3>Como executar</h3><p>{phase.instruction}</p>{phase.movement?.technical_tips&&phase.movement.technical_tips!==phase.instruction&&<><h3>Técnica e adaptações</h3><p>{phase.movement.technical_tips}</p></>}{phase.movement?.equipment&&phase.movement.equipment.toLocaleLowerCase('pt-BR')!=='peso corporal'&&<p><b>Equipamento:</b> {phase.movement.equipment}</p>}</section>
        {nextMovement&&nextMovement!==nextPhase&&<section><h3>Depois da próxima fase</h3><p>{nextMovement.name}</p></section>}
        <section className="hiit-player-guide-safety"><h3><ShieldCheck aria-hidden="true" className="size-4"/> Orientações de segurança</h3><p>{safety}</p></section>
        {mediaInfo&&<section aria-label="Fonte do vídeo"><h3>Fonte da demonstração</h3><p><HiitMediaAttribution info={mediaInfo} showLicense/></p></section>}
        <p className="hiit-guide-reminder">Ao fechar este guia, o treino continua pausado. Toque em Retomar quando estiver pronto.</p>
      </div>
    </SetupSheet>}
    {screen==='setup'&&setupSheet==='preview'&&previewPhase&&<SetupSheet title={previewPhase.name} subtitle={'Demonstração e técnica · '+previewPhase.seconds+'s'+(previewPhase.kind==='rest'?' após cada estação':'')} onClose={closeSetupSheet}>
      <WorkoutSetupPreview key={previewPhase.id} name={previewPhase.name} media={phaseSetupMedia(previewPhase,catalog)} instruction={previewPhase.instruction} technique={previewPhase.movement?.technical_tips} equipment={previewPhase.movement?.equipment} impact={previewPhase.movement?.impact}/>
    </SetupSheet>}
    {screen==='setup'&&setupSheet==='energy'&&<SetupSheet title="Editar dados" subtitle="Estimativa de energia ativa · dados desta sessão" onClose={closeSetupSheet}>
      <div className="hiit-energy-fields"><label className="block font-semibold text-sm">Seu peso (kg) para ativar o contador<input type="number" min={30} max={300} step="0.1" value={weight} onChange={e => {energyEdits.current.weight=true; setWeight(e.target.value);}} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2" /></label>
          <div className="grid grid-cols-2 gap-2"><label className="block font-semibold">Idade (anos)<input type="number" min={19} max={78} value={age} onChange={e => {energyEdits.current.age=true;setAge(e.target.value);}} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2" /></label><label className="block font-semibold">Altura (cm)<input type="number" min={120} max={230} value={height} onChange={e => {energyEdits.current.height=true;setHeight(e.target.value);}} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2" /></label></div>
          <label className="block font-semibold">Sexo biológico (opcional, para estimar o metabolismo de repouso)<select value={sex ?? ''} onChange={e => {energyEdits.current.sex=true;setSex(e.target.value === 'male' ? 'male' : e.target.value === 'female' ? 'female' : undefined);}} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-200 p-2"><option value="">Não informar</option><option value="male">Masculino</option><option value="female">Feminino</option></select></label>
          {estimate && <p className="text-base font-bold text-slate-900">≈ {estimate[0]}–{estimate[1]} kcal ativas em 15 min <span className="block text-xs font-normal text-slate-600">{hasPersonalRestingEstimate(energyProfile) ? 'Estimativa personalizada de repouso' : 'Estimativa padrão por peso'}</span></p>}
          <p className="text-xs leading-relaxed">Estimativa de energia acima do repouso, não medição de calorias. O contador usa somente tempo em execução, faixas de intensidade e peso. Idade, altura e sexo são opcionais para estimar o repouso. Ritmo real, substituições e preparo alteram o gasto. Os dados informados permanecem nesta sessão. Referência: <a href="https://pacompendium.com/conditioning-exercise/" target="_blank" rel="noreferrer" className="underline">2024 Adult Compendium</a>.</p>
        </div>
    </SetupSheet>}
    {screen==='setup'&&setupSheet==='stations'&&replacing===null&&<SetupSheet title="Editar ficha" subtitle="15 min · 5 estações · 2 voltas" onClose={closeSetupSheet} initialFocus={returnStationFocus.current===null?undefined:'[data-testid="hiit-station-row-'+returnStationFocus.current+'"] .hiit-more-action'}>
      <section className="hiit-editor-block"><h3>Aquecimento <span>{totalWarm/60} min</span></h3><HiitFixedPhaseRows phases={warmupPhases} catalog={catalog} open={expandedFixedPhase} onToggle={toggleFixedPhase}/></section>
      <section className="hiit-editor-block"><h3>Circuito principal <span>{(totalWork+totalRest)/60} min</span></h3><p className="hiit-sheet-hint">Deslize para revelar ações ou toque em <MoreHorizontal aria-hidden="true" className="size-4"/> na linha.</p>
      <ol data-testid="hiit-station-list" className="hiit-station-list">{stations.map((s,i)=><SetupStationRow key={i} station={s} catalog={catalog} index={i} seconds={selected.work} revealed={revealedStation===i} expanded={expandedStation===i} onReveal={opened=>setRevealedStation(opened?i:null)} onExpand={opened=>{setExpandedFixedPhase(null);setExpandedStation(opened?i:null);}} onReplace={()=>{returnStationFocus.current=i;setRevealedStation(null);setReplacing(i);}}/>)}</ol>
      <p className="hiit-sheet-hint">As trocas valem nas duas voltas sem alterar os 15 minutos; prefira movimentos de cardio. O circuito sempre mantém cinco estações.</p></section>
      <section className="hiit-editor-block"><h3>Recuperação <span>{format(totalRest)} no circuito</span></h3><HiitFixedPhaseRows phases={[restPhase]} catalog={catalog} open={expandedFixedPhase} onToggle={toggleFixedPhase}/></section>
      <section className="hiit-editor-block"><h3>Volta à calma <span>{totalCool/60} min</span></h3><HiitFixedPhaseRows phases={cooldownPhases} catalog={catalog} open={expandedFixedPhase} onToggle={toggleFixedPhase}/></section>
      <button type="button" className="hiit-restore-ficha" onClick={()=>{setExpandedStation(null);setRevealedStation(null);changePreference({...preference,stations:[...HIIT_STANDARD]});}}>Restaurar padrão</button>
      {libraryLoading&&<p role="status" className="text-xs text-slate-600">Carregando a biblioteca. As opções locais já estão disponíveis.</p>}
      {libraryError&&<p role="alert" className="text-xs text-amber-900">Biblioteca indisponível; você pode usar as opções locais do programa.</p>}
      {error&&<p role="alert" className="text-sm text-red-800">{error}</p>}
    </SetupSheet>}
    {screen === 'setup' && replacing !== null && <ExerciseReplaceScreen key={replacing} isOpen onClose={() => setReplacing(null)} availableExercises={available} currentExercise={{ ...stations[replacing], exercise_id: stations[replacing].id, replacement_context: 'cardio' }} replacingIndex={replacing} favoriteIds={favoriteIds} onSelect={(item: HiitExercise) => {
      if (!item?.id || !item?.name || item.is_active === false) return;
      const updated = [...preference.stations]; updated[replacing] = item;
      changePreference({ ...preference, stations: updated }); setExpandedStation(null);setRevealedStation(null); setReplacing(null);
    }} />}
  </main>;
}
