import { TimedHistoryMetrics } from './TimedHistoryMetrics';
import {SavedTimedSummary} from './SavedWorkoutSummary';
import {useGuidedResume,GuidedResumeNotice} from './useGuidedResume';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Pause, Moon, Sun, SkipBack, SkipForward, RotateCcw, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import './hiit15Player.css';
import './guidedPlayerControls.css';
import {GuidedMediaStage} from './GuidedMediaStage';
import {GuidedUpcomingExercise,upcomingExercise} from './GuidedUpcomingExercise';
import './hybrid15Player.css';
import {TimedInfoButton,TimedWorkoutGuide} from './TimedWorkoutLayout';
import { useWorkoutCountdownCue } from './useWorkoutCountdownCue';
import {requestMediaPlayback,stopMediaPlayback} from './guardedMediaPlayback';
import Hybrid15Media from './Hybrid15Media';
import { videoForPhase, tickHybridPlayer, pauseHybridPlayer, moveHybridPlayer, syncHybridVideo } from '../../domain/workout/hybrid15Media';
import { approvedGymPlanLocalMedia, GYMPLAN_CREDIT } from '../../lib/exercises/gymPlanMedia';
import { WorkoutSetupPreview } from './WorkoutSetupPreview';
import { useNavigation } from '../../navigation/navigation';
import { useAuthStore } from '../../store/authStore';
import { HYBRID_TITLE, HYBRID_DESCRIPTION, HYBRID_EQUIPMENT, HYBRID_SAFETY, HYBRID_EXERCISES, HYBRID_GYMPLAN_OPTIONS, hybridGymPlanOption, type HybridGymPlanSelection, HYBRID_WEEKS, HYBRID_PHASE_LABEL, hybridPlan, hybridDuration, initialHybridClock, restartHybridClock, timedExecutionTotals, resumeHybridClock, hybridProgress, hybridRounds, readHybridHistory, saveHybridSession, type HybridWeek, type HybridSession, type HybridPhase } from '../../domain/workout/hybrid15';

const primary = 'min-h-12 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600';
const secondary = 'min-h-12 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-600';
const card = 'rounded-3xl border border-slate-100 bg-white p-5 shadow-sm';
const safety = 'rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950';
const formatTime = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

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


const stationPosters = ['agachamento-cadeira','flexao-inclinada','remada-mochila','marcha-rapida','dead-bug'];
const stationPoster = (index: number) => '/hybrid15-media/' + (index===1?'flexao-inclinada-pexels-v1':index===4?'dead-bug-owngym-v1':index===3?'marcha-rapida-shared-v4':index===2?'remada-mochila-rocketbox-v1':stationPosters[index]) + '-poster.webp';

function HybridStationPreview({ index, selectedId, phase, onChoose }: { key?: string; index: number; selectedId?:string; phase?:HybridPhase; onChoose:(id?:string)=>void }) {
  const selected = hybridGymPlanOption(index,selectedId);
  const local = approvedGymPlanLocalMedia(selected?.video);
  const localPoster = local?.poster;
  const video=selected?(local?.video||selected.video):videoForPhase(phase);
  const media=video?{url:video,kind:'video' as const,poster:selected?localPoster:stationPoster(index),...(selected?{credit:GYMPLAN_CREDIT}:{})}:undefined;
  const exercise = selected || HYBRID_EXERCISES[index];
  const [open, setOpen] = useState(false);
  const swipe = useFinishedSwipe(direction => setOpen(direction < 0));
  return <li className="hybrid-station" {...swipe}>
    <button type="button" className="hybrid-station-row" aria-expanded={open} aria-controls={'hybrid-technique-' + index} onClick={() => setOpen(value => !value)}>{selected?localPoster?<img src={localPoster} alt="" width={54} height={54} loading="lazy"/>:<span aria-label="Vídeo GymPlan" className="grid size-[52px] shrink-0 place-items-center rounded-lg bg-blue-50"><Play aria-hidden="true" className="size-6"/></span>:<img src={stationPoster(index)} alt="" width={54} height={54} loading="lazy"/>}<span className="min-w-0 flex-1 text-left"><strong>{index + 1}. {exercise.name}</strong><small>{phase?.seconds!==undefined?phase.seconds+" s · ":""}{exercise.muscles}{selected?' · GymPlan · sem narração':''}</small></span><ChevronRight aria-hidden="true" className={'size-5 shrink-0 ' + (open ? 'rotate-90' : '')}/></button>
    <div id={'hybrid-technique-' + index} hidden={!open} className="hiit-station-details">{open&&<WorkoutSetupPreview key={video} name={exercise.name} media={media}/>}<p>{exercise.instruction}</p><p><b>Técnica:</b> {exercise.technique}</p><p><b>Mais fácil:</b> {exercise.easier}</p><p><b>Mais difícil:</b> {exercise.harder}</p><p><b>Segurança:</b> {exercise.safety}</p>
      <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
        <p className="font-semibold text-slate-900">Substituir exercício</p>
        <p className="text-xs">A opção GymPlan mantém o mesmo tempo, mas não usa a narração do movimento original.</p>
        {selected&&<button type="button" className={secondary+' w-full'} onClick={()=>onChoose(undefined)}>Restaurar {HYBRID_EXERCISES[index].name}</button>}
        {HYBRID_GYMPLAN_OPTIONS[index].filter(option=>option.id!==selectedId).map(option=><button key={option.id} type="button" className={secondary+' w-full text-left'} onClick={()=>onChoose(option.id)}><span className="block font-semibold">Usar {option.name}</span><span className="block text-xs font-normal">{option.equipment} · sem narração</span></button>)}
      </div>
    </div>
  </li>;
}

function HybridFixedRows({phases,label}:{phases:readonly HybridPhase[];label:string}){
  const [open,setOpen]=useState<string|null>(null);
  return <div><h3 className="timed-setup-group-title">{label}<small>{formatTime(phases.reduce((n,p)=>n+p.seconds,0))}</small></h3><ol className="timed-setup-list">{phases.map(p=>{const video=videoForPhase(p);const poster=video?.replace(/-\d+s\.mp4$/,'-poster.webp');return <li className="timed-setup-row" key={p.id}><button type="button" aria-expanded={open===p.id} onClick={()=>setOpen(id=>id===p.id?null:p.id)}><span className="timed-setup-thumb">{poster?<img src={poster} alt="" loading="lazy"/>:<ShieldCheck aria-hidden="true" className="size-5"/>}</span><span className="timed-setup-row-name"><strong>{p.name}</strong><small>{formatTime(p.seconds)}{p.kind==='rest'?' · após cada estação':''}</small></span><ChevronRight aria-hidden="true" className="size-4"/></button>{open===p.id&&<WorkoutSetupPreview key={p.id} name={p.name} media={video?{url:video,kind:'video',poster}:undefined} instruction={p.instruction}/>}</li>})}</ol></div>;
}

export function Hybrid15CatalogCard() {
  const { navigate } = useNavigation();
  return <article className={card + ' flex min-w-0 flex-col gap-3'}>
    <p className="text-[10px] font-black uppercase tracking-widest text-blue-700">Programa cronometrado</p>
    <h3 className="text-lg font-bold text-slate-900">{HYBRID_TITLE}</h3>
    <p className="text-sm text-slate-600">{HYBRID_DESCRIPTION}</p>
    <div className="flex flex-wrap gap-2 text-xs text-slate-700">
      {['15 min', 'Iniciante', '3x/semana', 'calistenia', 'HIIT', 'sem impacto'].map(tag => <span key={tag} className="rounded-md bg-slate-100 px-2 py-1">{tag}</span>)}
    </div>
    <p className="text-xs text-slate-600">{HYBRID_EQUIPMENT}</p>
    <button className={primary + ' mt-auto w-full'} onClick={() => navigate('hybrid15')}>Ver programa</button>
  </article>;
}

export function Hybrid15History() {
  const userId = useAuthStore(state => state.session?.user?.id as string | undefined);
  const [records, setRecords] = useState<HybridSession[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    setRecords([]); setError('');
    if (!userId) return;
    try { setRecords(readHybridHistory(localStorage, userId)); }
    catch { setError('Não foi possível ler o histórico neste aparelho.'); }
  }, [userId]);
  return <section className={card + ' space-y-4'}>
    <h3 className="text-lg font-bold text-slate-900">Híbrido 15 · sessões cronometradas</h3>
    <p className="text-sm text-slate-500">Histórico deste aparelho, separado das cargas e séries de musculação.</p>
    {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : !records.length ? <p className="text-sm text-slate-600">Nenhuma sessão registrada.</p> : <>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Sessões completas</p><p className="text-xl font-bold">{records.filter(r => r.status === 'complete').length}</p></div>
        <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Estações realizadas</p><p className="text-xl font-bold">{records.reduce((n, r) => n + r.stations.length, 0)}</p></div>
      </div>
      {records.map(record => <details key={record.id} className="rounded-2xl border border-slate-200 p-3 text-sm">
        <summary className="cursor-pointer font-semibold text-slate-900">{new Date(record.completedAt).toLocaleString('pt-BR')} · Semana {record.week} · {record.status === 'complete' ? 'Completa' : 'Parcial'}</summary>
        <p className="mt-2 text-slate-700">{record.rounds}/2 voltas · {record.stations.length}/10 estações · esforço {record.effort}/10</p>
        <TimedHistoryMetrics record={record}/><p className="text-slate-600">Dor/desconforto: {record.discomfort ? 'Sim' : 'Não'}{record.alternative ? ' · Alternativa 35/25' : ''}</p>
        {record.notes && <p className="mt-2 break-words whitespace-pre-wrap text-slate-600">{record.notes}</p>}
        {Object.entries(record.reps).map(([id, count]) => <p key={id} className="text-xs text-slate-600">{record.stationNames?.[id] || hybridPlan(record.week, record.alternative).find(p => p.id === id)?.name || id} ({id.slice(1, 2)}ª volta): {count} rep.</p>)}
      </details>)}
    </>}
  </section>;
}

export default function Hybrid15() {
  const { navigate, goBack } = useNavigation();
  const userId = useAuthStore(state => state.session?.user?.id as string | undefined);
  const [week, setWeek] = useState<HybridWeek>(1);
  const [alternative, setAlternative] = useState(false);
  const [gymPlanSelection,setGymPlanSelection] = useState<HybridGymPlanSelection>({});
  const phases = useMemo(() => hybridPlan(week, alternative,gymPlanSelection), [week, alternative,gymPlanSelection]);
  const [screen, setScreen] = useState<'setup' | 'player' | 'summary' | 'saved'>('setup');
  const [clock, setClock] = useState(() => initialHybridClock(hybridPlan(1)));
  const [sessionId, setSessionId] = useState('');
  const sessionOwner=useRef<string|undefined>();
  const previousUser=useRef(userId);
  const [endedEarly, setEndedEarly] = useState(false);
  const [effort, setEffort] = useState<number | ''>('');
  const [reps, setReps] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [discomfort, setDiscomfort] = useState(false);
  const [error, setError] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [narration, setNarration] = useState(true);
  const [playerTheme, setPlayerTheme] = useState<'light'|'dark'>('light');
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  const [guideOpen,setGuideOpen]=useState(false);
  const [detailsHost,setDetailsHost]=useState<HTMLDivElement|null>(null);
  const guideOpener=useRef<HTMLButtonElement|null>(null);
  const mediaStage=useRef<HTMLDivElement|null>(null);
  const contentScroll=useRef<HTMLDivElement>(null);
  const chooseWeek=(index:number)=>{const selected=Math.max(1, Math.min(4,index+1)) as HybridWeek; if(selected!==week){setWeek(selected);setAlternative(false);}};
  const weekSwipe=useFinishedSwipe((direction,event)=>{const bounds=event.currentTarget.getBoundingClientRect();chooseWeek(bounds.width>0?Math.floor((event.clientX-bounds.left)/bounds.width*4):week-1+direction);});
  useEffect(() => {
    if (screen !== 'player' || clock.endAt === null) return;
    const update = () => setClock(c => tickHybridPlayer(c, phases, performance.now()));
    const timer = videoForPhase(phases[clock.index]) ? undefined : window.setInterval(update, 100);
    const onVisibility = () => { if (document.hidden) setClock(c => pauseHybridPlayer(c, phases, performance.now())); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => { if (timer !== undefined) window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisibility); };
  }, [screen, clock.endAt, clock.index, phases]);
  useEffect(() => {
    if (screen === 'player' && clock.index === phases.length) setScreen('summary');
  }, [screen, clock.index, phases.length]);
  useEffect(() => {
    if (screen !== 'player' && screen !== 'summary') return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [screen]);

  useEffect(()=>{
    if(previousUser.current===userId)return;
    previousUser.current=userId;sessionOwner.current=undefined;
    setWeek(1);setAlternative(false);setGymPlanSelection({});setNarration(true);setPlayerTheme('light');setClock(initialHybridClock(hybridPlan(1)));setSessionId('');setEndedEarly(false);setEffort('');setReps({});setNotes('');setDiscomfort(false);setConfirmEnd(false);setConfirmDiscard(false);setError('');setScreen('setup');
  },[userId]);
  const start = () => {
    if (!userId) { setError('Entre na sua conta ou no modo visitante para começar.'); return; }
    setError(''); setEndedEarly(false); setConfirmDiscard(false); setEffort(''); setReps({}); setNotes(''); setDiscomfort(false);
    sessionOwner.current=userId;setSessionId(crypto.randomUUID());
    setClock(resumeHybridClock(initialHybridClock(phases), phases, performance.now()));
    setScreen('player');
  };
  const [restartRevision,setRestartRevision]=useState(0);
  const restartRef=useRef(0);
  const restartCurrentPhase=()=>{
    if(!phase||confirmEnd||guideOpen)return;
    restartRef.current++;
    setRestartRevision(restartRef.current);
    setClock(c=>restartHybridClock(c,phases,performance.now()));
  };
  const onVideoProgress = useCallback((id: string, elapsed: number, ended: boolean) => {
    if(restartRef.current!==restartRevision)return;
    setClock(c => syncHybridVideo(c, phases, id, elapsed, ended, performance.now()));
  }, [phases,restartRevision]);
  const phase = phases[clock.index];
  const next = phases[clock.index + 1];
  const upcoming=upcomingExercise(phases,clock.index,clock.remainingMs);
  const upcomingVideo=videoForPhase(upcoming?.phase);
  const upcomingPoster=upcoming?.phase.gymPlanOption?approvedGymPlanLocalMedia(upcoming.phase.gymPlanOption.video)?.poster:upcomingVideo?.replace(/-\d+s\.mp4$/,'-poster.webp');
  const progress = hybridProgress(clock, phases);
  const elapsed = Math.floor(progress);
  const running=clock.endAt!==null;
  const countdown=useWorkoutCountdownCue(screen==='player'&&phase?phase.id+':'+restartRevision:undefined,clock.remainingMs,running);
  const soundOn=narration||countdown.soundEnabled;
  const toggleSound=()=>{const enabled=!soundOn;const video=mediaStage.current?.querySelector('video');const audio=mediaStage.current?.querySelector('audio');if(video&&videoForPhase(phase)&&!phase?.gymPlanOption){video.muted=!!audio||!enabled;if(audio){if(!enabled)stopMediaPlayback(audio);else if(running&&!video.paused){audio.currentTime=video.currentTime;void requestMediaPlayback(audio,true).catch(()=>{});}}}setNarration(enabled);if(countdown.soundEnabled!==enabled)countdown.toggleSound();};
  const openGuide=(opener:HTMLButtonElement)=>{guideOpener.current=opener;setClock(c=>pauseHybridPlayer(c,phases,performance.now()));setGuideOpen(true);};
  useEffect(()=>{if(screen!=='player'){setGuideOpen(false);guideOpener.current=null;return;}if(!guideOpen&&guideOpener.current){guideOpener.current.focus();guideOpener.current=null;}},[screen,guideOpen]);
  useEffect(()=>{if(contentScroll.current)contentScroll.current.scrollTop=0;},[screen,phase?.id]);
  const dark=screen==='player'&&playerTheme==='dark';
  const immersive=screen==='setup'||screen==='player';
  const text=dark?'text-[#F4F8FE]':'text-[#111E33]';
  const muted=dark?'text-[#9BAEC9]':'text-[#53637A]';
  const accent=dark?'text-[#79B8FF]':'text-[#0066E5]';
  const recovery=dark?'text-[#75DEBB]':'text-[#087F78]';
  const line=dark?'border-[#243248]':'border-[#E1E7F0]';
  const surface=dark?'bg-[#152133]':'bg-white';
  const warn=dark?'text-[#FFD37C]':'text-[#9A5800]';
  const rest=phase?.kind==='rest'||phase?.kind==='round-break'||phase?.kind==='cooldown';
  const alternatingStretch=phase?.id==='cool-2'||phase?.id==='cool-4';
  const switchSideCue=alternatingStretch&&clock.remainingMs<=phase.seconds*500&&clock.remainingMs>phase.seconds*500-5000;
  const secondStretchSide=alternatingStretch&&clock.remainingMs<=phase.seconds*500;
  const metric='min-w-0 rounded-[1.15rem] border px-3 py-2 sm:py-3 '+(dark?'border-[#253953] bg-[#152133]':'border-[#D8E2EF] bg-white');
  const glass='hiit-glass-control '+text;
  const nextMovement=phases.slice(clock.index+1).find(p=>p.kind==='work'||p.kind==='warmup'||p.kind==='cooldown');
  const work=week===4&&alternative?35:HYBRID_WEEKS[week-1].work;
  const guidedRecovery=useGuidedResume({
    user:userId,mode:'hybrid15',
    snapshot:userId===sessionOwner.current&&sessionId&&(screen==='player'||screen==='summary')?{mode:'hybrid15',id:sessionId,screen,clock,week,alternative,selection:gymPlanSelection,theme:playerTheme,narration,endedEarly,effort:effort===''?null:effort,reps,notes,discomfort}:null,
    alreadySaved:id=>!!userId&&readHybridHistory(localStorage,userId).some(row=>row.id===id),
    restore:s=>{
      if(s.mode!=='hybrid15')return;
      sessionOwner.current=userId;setSessionId(s.id);setWeek(s.week);setAlternative(s.alternative);setGymPlanSelection(s.selection);setClock(s.clock);setPlayerTheme(s.theme);setNarration(s.narration);
      setEndedEarly(s.endedEarly);setEffort(s.effort??'');setReps(s.reps);setNotes(s.notes);setDiscomfort(s.discomfort);setConfirmEnd(false);setConfirmDiscard(false);setGuideOpen(false);setScreen(s.screen);setError('');
    }
  });
  const discard=()=>{if(!guidedRecovery.clear(sessionId,true)){setError('Não foi possível descartar a sessão neste aparelho. Tente novamente.');return;}sessionOwner.current=undefined;setClock(initialHybridClock(phases));setSessionId('');setEndedEarly(false);setEffort('');setReps({});setNotes('');setDiscomfort(false);setConfirmDiscard(false);setError('');setScreen('setup');};
  const complete = !endedEarly && clock.index === phases.length && clock.completedWork.length === 10;
  const save = () => {
    if (!userId || sessionOwner.current!==userId || effort === '' || effort < 1 || effort > 10 || !Number.isInteger(effort) || !sessionId || saving || confirmDiscard) return;
    setSaving(true); setError('');
    try {
      const stations = clock.completedWork;
      const savedReps: Record<string, number> = {};
      for (const id of stations) { const count = reps[id]; if (typeof count === 'number') savedReps[id] = count; }
      saveHybridSession(localStorage, userId, { ...timedExecutionTotals(clock), id: sessionId, completedAt: new Date().toISOString(), week, alternative: week === 4 && alternative, status: complete ? 'complete' : 'partial', stations, rounds: hybridRounds(stations), effort, reps: savedReps, notes: notes.trim(), discomfort, ...(phases.some(p=>p.gymPlanOption)?{stationNames:Object.fromEntries(phases.filter(p=>p.kind==='work').map(p=>[p.id,p.name]))}:{}) });
      guidedRecovery.clear(sessionId);setScreen('saved');
    } catch { setError('Não foi possível salvar neste aparelho. Seus dados permanecem nesta tela; tente novamente.'); }
    finally { setSaving(false); }
  };

  return <main data-testid="hybrid-main" data-player-theme={screen==='setup'?'light':screen==='player'?playerTheme:undefined} data-hiit-setup={screen==='setup'?true:undefined} data-timed-setup={screen==='setup'?true:undefined} data-timed-player={screen==='player'?true:undefined} data-hybrid-setup={screen==='setup'?true:undefined} data-hybrid-player={screen==='player'?true:undefined} className={'mx-auto min-w-0 '+(immersive?(screen==='player'?'max-w-5xl':'max-w-2xl')+' flex h-full max-h-[100dvh] min-h-0 flex-col overflow-hidden '+(dark?'bg-[#09111E]':'bg-[#F7F8FA]'):'max-w-2xl space-y-4 px-4 pb-12 pt-6 sm:px-6')} style={immersive?{height:'100dvh'}:undefined}>
    <GuidedResumeNotice recovered={guidedRecovery.recovered&&(screen==='summary'||(screen==='player'&&!running))} unavailable={guidedRecovery.unavailable} summary={screen==='summary'} dark={dark}/>
    <header inert={guideOpen} aria-hidden={guideOpen?true:undefined} className={(screen==='player'?'guided-player-header ':'')+'flex items-center justify-between gap-1.5 '+(immersive?'shrink-0 px-4 py-2 sm:px-6 sm:py-3':'')}>
      {screen==='setup'&&<button type="button" aria-label="Voltar" className="hiit-glass-control hiit-setup-back" onClick={goBack}><ChevronLeft aria-hidden="true" className="size-5"/></button>}
      <div className="min-w-0 flex-1"><p className={'text-[10px] font-bold uppercase tracking-wide '+muted}>Kyron / Híbrido 15</p><h1 className={'font-bold tracking-tight leading-tight '+(immersive?'text-[clamp(1.05rem,4.3vw,1.6rem)] ':'text-2xl ')+text}>{screen==='player'?'Calistenia + HIIT':HYBRID_TITLE}</h1></div>
      {screen==='player'&&<><button type="button" aria-label={soundOn?'Silenciar narração e aviso sonoro':'Ativar narração e aviso sonoro'} aria-pressed={soundOn} title="Som do treino: narração e aviso sonoro" className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glass} onClick={toggleSound}>{soundOn?<Volume2 aria-hidden="true" className="size-5"/>:<VolumeX aria-hidden="true" className="size-5"/>}</button><button type="button" aria-label={dark?'Ativar tema claro':'Ativar tema escuro'} aria-pressed={dark} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glass} onClick={()=>setPlayerTheme(t=>t==='light'?'dark':'light')}>{dark?<Sun aria-hidden="true" className="size-5"/>:<Moon aria-hidden="true" className="size-5"/>}</button><button type="button" aria-label="Encerrar treino" className={'hiit-glass-end min-h-11 shrink-0 rounded-full px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-40 '+(dark?'text-[#FF9A9D]':'text-[#A82D36]')} disabled={confirmEnd} onClick={()=>{setClock(c=>pauseHybridPlayer(c,phases,performance.now()));setConfirmEnd(true);}}>Encerrar</button></>}
    </header>
    {screen==='player'&&phase&&<section inert={guideOpen} aria-hidden={guideOpen?true:undefined} data-testid="hybrid-timer-panel" aria-label="Fase atual do treino" className="shrink-0 px-4 pb-2 sm:px-6"><div className="guided-player-phase-line flex min-w-0 items-start justify-between gap-2"><h2 aria-live="polite" aria-atomic="true" className={'min-w-0 flex-1 break-words text-[clamp(1.1rem,3.6dvh,1.75rem)] font-bold leading-tight tracking-tight '+text}>{phase.name}</h2><div className={'guided-player-phase-meta shrink-0 space-y-0.5 text-right text-[10px] font-bold uppercase leading-tight '+muted}><p>{phase.round?'Volta '+phase.round+'/2 · Estação '+phase.station+'/5':'Semana '+week+' · 15 min'}</p><p className={'inline-flex items-center gap-1 '+(rest?recovery:accent)}><span aria-hidden="true" className="size-2 rounded-full bg-current"/>{HYBRID_PHASE_LABEL[phase.kind]}</p></div></div><div className="mt-1.5 guided-player-clock-line"><p role="timer" aria-live="off" aria-label="Tempo restante" data-countdown-warning={countdown.warning||undefined} className={'text-[clamp(3.25rem,9.3dvh,4.85rem)] font-bold leading-[0.9] tracking-[-0.055em] tabular-nums '+(countdown.warning?warn:text)}>{formatTime(Math.ceil(clock.remainingMs/1000))}</p><button type="button" aria-label="Reiniciar fase atual" title="Reiniciar fase atual" disabled={confirmEnd} className="guided-phase-reset" onClick={restartCurrentPhase}><RotateCcw aria-hidden="true" className="size-5"/></button><div className="min-w-0 text-right"><p className={'text-[11px] font-bold uppercase leading-tight '+text}>{running?(countdown.warning?<span role="status" data-testid="hybrid-countdown-warning" className={warn}>Últimos 5 segundos</span>:'Tempo restante'):<span role="status">Pausado</span>}</p><p className={'mt-1 text-[11px] '+muted}>Fase de {phase.seconds} s</p><div role="progressbar" aria-label="Tempo restante da fase" aria-valuemin={0} aria-valuemax={phase.seconds} aria-valuenow={Math.ceil(clock.remainingMs/1000)} className={'mt-1.5 h-1.5 overflow-hidden rounded-full '+(dark?'bg-[#243248]':'bg-[#DCE5EF]')}><div className={'h-full rounded-full '+(countdown.warning?(dark?'bg-[#FFD37C]':'bg-[#B86D09]'):rest?(dark?'bg-[#75DEBB]':'bg-[#087F78]'):(dark?'bg-[#79B8FF]':'bg-[#0066E5]'))} style={{width:Math.max(0,Math.min(100,clock.remainingMs/(phase.seconds*1000)*100))+'%'}}/></div></div></div></section>}
    <div ref={contentScroll} inert={guideOpen} aria-hidden={guideOpen?true:undefined} data-testid="hybrid-scroll-content" className={screen==='setup'?'hiit-setup-content':screen==='player'?'timed-player-content':'space-y-4'}>
    {screen==='setup'&&<>
      <section className="hiit-setup-hero" aria-label="Duração e estrutura do treino"><p className="hiit-setup-duration">15 min</p><h2>Calistenia + HIIT</h2><p>Força e condicionamento · Iniciante · sem saltos</p><div className="hiit-setup-timeline" aria-hidden="true"><span/><span/><span/></div><div className="hiit-timeline-labels"><span>2 min aquecer</span><span>11 min circuito</span><span>2 min desacelerar</span></div></section>
      <fieldset className="hiit-setup-intensity"><legend>Semana de treino</legend><p className="hiit-level-guide">Esforço / recuperação</p><div className="hiit-level-control hybrid-level-control" style={{'--hiit-level-index':week-1} as React.CSSProperties} {...weekSwipe} onKeyDown={e=>{const delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!delta&&e.key!=='Home'&&e.key!=='End')return;e.preventDefault();const index=e.key==='Home'?0:e.key==='End'?3:Math.max(0,Math.min(3,week-1+delta));chooseWeek(index);(e.currentTarget as HTMLDivElement).querySelectorAll<HTMLButtonElement>('button')[index]?.focus();}}><span className="hiit-level-thumb" aria-hidden="true"/>{HYBRID_WEEKS.map(w=><button type="button" key={w.week} aria-pressed={week===w.week} onClick={()=>chooseWeek(w.week-1)}><strong>Semana {w.week}</strong><span>{w.work}s / {w.rest}s</span></button>)}</div><div className="hiit-level-foot"><span>Toque ou deslize</span><span>Esforço alvo: {HYBRID_WEEKS[week-1].effort}</span></div>{week===4&&<label className="hybrid-alternative"><input type="checkbox" className="size-5 shrink-0" checked={alternative} onChange={e=>setAlternative(e.target.checked)}/><span>Manter 35/25 e usar variação mais difícil, se a técnica estiver boa.</span></label>}<p className="mt-2 text-xs text-slate-600" data-testid="hybrid-work-rest">{work}s esforço · {60-work}s recuperação{week>=3?' · Avance somente com técnica e recuperação boas.':''}</p></fieldset>
      <section className="hiit-setup-section"><div className="hiit-setup-overview-row"><div><h2>Sua ficha</h2><p>5 estações · 2 voltas · pausa de 1 min entre voltas</p></div></div><HybridFixedRows phases={phases.filter(p=>p.kind==='warmup')} label="Aquecimento"/><h3 className="timed-setup-group-title">Circuito principal <small>{work}s esforço · {60-work}s recuperação</small></h3><ol className="hiit-station-list mt-3 hybrid-station-list" aria-label="Prévia das cinco estações">{HYBRID_EXERCISES.map((e,i)=><HybridStationPreview key={e.name} index={i} selectedId={gymPlanSelection[i]} phase={phases.find(p=>p.kind==='work'&&p.station===i+1)} onChoose={id=>setGymPlanSelection(old=>{const next={...old};if(id)next[i]=id;else delete next[i];return next;})}/>)}</ol><HybridFixedRows phases={phases.filter(p=>p.kind==='rest').slice(0,1)} label="Recuperação ativa"/><HybridFixedRows phases={phases.filter(p=>p.kind==='round-break')} label="Pausa entre voltas"/><HybridFixedRows phases={phases.filter(p=>p.kind==='cooldown')} label="Volta à calma"/><p>Toque ou deslize para ver o vídeo, técnica, variações e segurança. As estações originais mantêm a narração. Você pode escolher uma alternativa GymPlan sem narração.</p></section>
      <details className="hiit-setup-safety"><summary><ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-teal-700"/><span>Equipamentos, frequência e segurança</span><ChevronRight aria-hidden="true" className="size-4 shrink-0"/></summary><p>{HYBRID_DESCRIPTION} {HYBRID_EQUIPMENT}</p><p>Sugestão: segunda, quarta e sexta, com descanso entre sessões. Caminhada leve nos outros dias é opcional. Reavalie após a semana 4.</p><p>{HYBRID_SAFETY}</p></details>
    </>}
    {screen==='player'&&phase&&<>
      <section aria-label="Demonstração e execução" className="timed-player-demonstration"><GuidedMediaStage key={phase.id+':'+restartRevision} ref={mediaStage} data-testid="hybrid-demonstration-stage" data-phase-kind={phase.kind} className="timed-player-stage"><Hybrid15Media phase={phase} running={running} resumePosition={guidedRecovery.recovered?Math.max(0,phase.seconds-clock.remainingMs/1000):undefined} narration={narration} onNarrationChange={setNarration} onVideoProgress={onVideoProgress} dark={dark} compact detailsHost={detailsHost}/>{!videoForPhase(phase)&&!phase.gymPlanOption&&<div className={'hybrid-rest-surface rounded-[1.65rem] border p-5 '+line+' '+surface}><ShieldCheck aria-hidden="true" className={'size-10 '+recovery}/><p className={'text-lg font-bold '+text}>Recupere a respiração</p><p className={'text-sm '+muted}>Prepare-se para {nextMovement?.name||'a próxima fase'}.</p></div>}<TimedInfoButton open={guideOpen} disabled={confirmEnd} onClick={e=>openGuide(e.currentTarget)}/><div className="absolute bottom-1 left-2 z-[5]">{alternatingStretch&&<div role="status" aria-atomic="true" data-testid="hybrid-stretch-side-cue" className={'mt-2 inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold '+(dark?'border-[#284B42] bg-[#132E2A] text-[#75DEBB]':'border-[#C9E9DF] bg-[#EAF8F3] text-[#08695F]')}>{switchSideCue?'Troque o lado agora':secondStretchSide?'Segundo lado':'Primeiro lado'}</div>}</div>{upcoming&&<GuidedUpcomingExercise name={upcoming.phase.name} poster={upcomingPoster} afterRest={upcoming.afterRest}/>}</GuidedMediaStage></section>
      <section aria-label="Indicadores do treino" className="timed-player-metrics grid min-w-0 grid-cols-2 gap-2"><div className={metric} role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={hybridDuration(phases)} aria-valuenow={elapsed} aria-valuetext={formatTime(elapsed)+' de 15 minutos programados'}><p className={'text-[10px] font-bold '+muted}>Posição no treino</p><div className="flex min-w-0 items-center justify-between gap-1"><p className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums '+text}>{formatTime(elapsed)}</p><MetricRing fraction={elapsed/hybridDuration(phases)} dark={dark}/></div><p className={'text-[10px] '+muted}>de 15 min</p></div><div className={metric}><p className={'text-[10px] font-bold '+muted}>Estações</p><div className="flex items-center justify-between gap-1"><p data-testid="hybrid-completed-stations" title="Só conta estações executadas até o fim" className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums '+text}>{clock.completedWork.length}/10</p><MetricRing fraction={clock.completedWork.length/10} dark={dark} recovery/></div><p className={'text-[10px] '+muted}>concluídas</p></div></section>
      <section aria-label="Próxima fase" className={'timed-player-next border-t '+line}><span className={'text-[10px] font-bold uppercase '+recovery}>A seguir</span><span className={'timed-player-next-name '+text}>{next?.name||'Registro da sessão'}</span>{next&&<span className={'shrink-0 font-bold tabular-nums '+recovery}>{formatTime(next.seconds)}</span>}</section>
          </>}
    {screen === 'summary' && <section className={card + ' space-y-4'}>
      <h2 className="text-xl font-bold text-slate-900">{complete ? 'Treino concluído' : 'Sessão parcial'}</h2>
      <p className="text-sm text-slate-600">Semana {week} · {hybridRounds(clock.completedWork)}/2 voltas · {clock.completedWork.length}/10 estações</p>
      <label className="block text-sm font-semibold text-slate-800">Esforço percebido (1–10)<select className="mt-2 block min-h-12 w-full rounded-xl border border-slate-200 p-2" value={effort} onChange={e => setEffort(e.target.value ? Number(e.target.value) : '')}><option value="">Selecione</option>{Array.from({length: 10}, (_, i) => i + 1).map(i => <option key={i} value={i}>{i}</option>)}</select></label>
      <details className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer font-semibold text-sm">Repetições por estação (opcional)</summary><div className="mt-3 space-y-2">{phases.filter(p => p.kind === 'work' && clock.completedWork.includes(p.id)).map(p => <label key={p.id} className="flex items-center justify-between gap-2 text-xs text-slate-700"><span>{p.round}ª volta · {p.name}</span><input aria-label={'Repetições ' + p.round + 'ª volta ' + p.name} type="number" inputMode="numeric" min={0} max={999} className="min-h-10 w-20 rounded-lg border border-slate-200 p-2" value={reps[p.id] ?? ''} onChange={e => { const raw = e.target.value; setReps(old => { const result = {...old}; if (!raw) delete result[p.id]; else if (Number.isInteger(Number(raw)) && Number(raw) >= 0 && Number(raw) <= 999) result[p.id] = Number(raw); return result; }); }} /></label>)}</div></details>
      <label className="block text-sm font-semibold text-slate-800">Observações<textarea rows={3} maxLength={1000} value={notes} onChange={e => setNotes(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal" /></label>
      <label className="flex items-center gap-2 text-sm text-slate-800"><input type="checkbox" checked={discomfort} onChange={e => setDiscomfort(e.target.checked)} className="size-5" /> Senti dor ou desconforto</label>
      {discomfort && <p className={safety}>Não force dor articular. {HYBRID_SAFETY}</p>}
      <p className="text-xs text-slate-500">O registro fica neste aparelho, sem alterar métricas de musculação.</p>
      <button className={primary + ' w-full'} disabled={effort === '' || !userId || saving || confirmDiscard} onClick={save}>Salvar sessão</button>
      {confirmDiscard?<section role="group" aria-label="Confirmar descarte" className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-sm text-slate-700">Descartar esta sessão sem salvar? Seu histórico anterior não será alterado.</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary} onClick={()=>setConfirmDiscard(false)}>Cancelar</button><button type="button" className={primary+' !bg-red-700'} onClick={discard}>Descartar sessão</button></div></section>:<button type="button" className={secondary+' w-full'} onClick={()=>setConfirmDiscard(true)}>Voltar à ficha sem salvar</button>}
    </section>}
    {screen === 'saved' && <section className={card + ' space-y-4'}><SavedTimedSummary metrics={{...timedExecutionTotals(clock),completed:clock.completedWork.length,planned:10,effort:effort===''?null:effort,partial:!complete}} dark={dark}/><p className="text-sm text-slate-600">Descanse pelo menos um dia antes do próximo circuito.</p><button className={primary + ' w-full'} onClick={() => navigate('history', { tab: 'timed' })}>Ver histórico</button><button className={secondary + ' w-full'} onClick={() => navigate('dashboard')}>Voltar ao início</button></section>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    </div>
    {immersive&&<div inert={guideOpen} aria-hidden={guideOpen?true:undefined} data-testid="hybrid-action-dock" role="group" aria-label={screen==='setup'?'Iniciar o treino':'Controles do treino'} className={screen==='setup'?'shrink-0 hiit-setup-dock':'timed-player-dock shrink-0 border-t '+line+' hiit-glass-dock'}>{screen==='setup'&&<p className="mb-1 text-[11px] font-medium leading-tight text-[#80500E]">Dor no peito, tontura, desmaio ou falta de ar desproporcional? Pare e procure avaliação.</p>}{screen==='setup'?<button type="button" className="hiit-glass-primary hiit-setup-start" onClick={start}><Play aria-hidden="true" className="size-5"/><span>Iniciar · 15:00</span></button>:<><div className="guided-player-capsule"><button type="button" title="Voltar fase" aria-label="Voltar fase" disabled={clock.index===0||confirmEnd} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 '+muted} onClick={()=>setClock(c=>moveHybridPlayer(c,phases,-1,performance.now(),phase?.id??''))}><span className="guided-control-secondary"><SkipBack aria-hidden="true" className="size-6"/></span></button><button type="button" aria-label={running?'Pausar':'Retomar'} title={running?'Pausar':'Retomar'} disabled={confirmEnd} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-xs font-bold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 '+text} onClick={()=>setClock(c=>c.endAt===null?resumeHybridClock(c,phases,performance.now()):pauseHybridPlayer(c,phases,performance.now()))}><span className="guided-control-primary">{running?<Pause aria-hidden="true" className="size-8"/>:<Play aria-hidden="true" className="size-8"/>}</span></button><button type="button" title="Pular fase" aria-label="Pular fase" disabled={confirmEnd} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 '+muted} onClick={()=>setClock(c=>moveHybridPlayer(c,phases,1,performance.now(),phase?.id??''))}><span className="guided-control-secondary"><SkipForward aria-hidden="true" className="size-6"/></span></button></div>{confirmEnd&&<section role="group" aria-label="Confirmar encerramento" className={'mt-2 rounded-xl border px-2.5 py-2 '+line+' '+surface}><p className={'mb-1 text-sm font-semibold '+text}>Encerrar e registrar a sessão parcial?</p><div className="grid grid-cols-2 gap-2"><button type="button" className={secondary+' !min-h-11'} onClick={()=>setConfirmEnd(false)}>Continuar pausado</button><button type="button" className={primary+' !min-h-11 !bg-red-700'} onClick={()=>{setEndedEarly(true);setConfirmEnd(false);setScreen('summary');}}>Encerrar</button></div></section>}</>}</div>}
    {screen==='player'&&guideOpen&&phase&&<TimedWorkoutGuide dark={dark} name={phase.name} onClose={()=>setGuideOpen(false)} mediaHost={videoForPhase(phase)||phase.gymPlanOption?setDetailsHost:undefined}><section><h3>Como executar</h3><p>{phase.instruction}</p>{phase.exercise&&<><h3>Técnica e adaptações</h3><p>{phase.exercise.technique}</p><p>Músculos-alvo: {phase.exercise.muscles}</p><p>Mais fácil: {phase.exercise.easier}</p><p>Mais difícil: {phase.exercise.harder}</p><p>Segurança: {phase.exercise.safety}</p></>}{nextMovement&&nextMovement!==next&&<><h3>Depois da próxima fase</h3><p>{nextMovement.name}</p></>}</section><section className="timed-guide-safety"><h3>Orientações de segurança</h3><p>{HYBRID_SAFETY}</p></section></TimedWorkoutGuide>}
  </main>;
}
