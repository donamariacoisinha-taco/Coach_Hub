import { TimedHistoryMetrics } from './TimedHistoryMetrics';
import {useModalIsolation} from '../../hooks/useModalIsolation';
import {SavedTimedSummary} from './SavedWorkoutSummary';
import {useGuidedResume,GuidedResumeNotice} from './useGuidedResume';
import React,{useEffect,useRef,useState} from 'react';
import {requestMediaPlayback,stopMediaPlayback} from './guardedMediaPlayback';
import {ArrowLeft,ChevronRight,Check,Pause,Play,SkipBack,SkipForward,RotateCcw,Sun,Moon,Volume2,VolumeX,Info,ImageOff,X} from 'lucide-react';
import './hiit15Player.css';
import './guidedPlayerControls.css';
import {GuidedMediaStage} from './GuidedMediaStage';
import {GuidedUpcomingExercise,upcomingExercise} from './GuidedUpcomingExercise';
import './hiit15Compact.css';
import './garminSetupControls.css';
import {useNavigation} from '../../navigation/navigation';
import {useAuthStore} from '../../store/authStore';
import {useUserStore} from '../../store/userStore';
import {garminPlan,GARMIN_MOVES,GARMIN_STATIONS,saveGarminSession,readGarminHistory,type GarminMove} from '../../domain/workout/garmin15';
import {initialHybridClock,restartHybridClock,timedExecutionTotals,tickHybridClock,moveHybridClock,resumeHybridClock,pauseHybridClock,hybridProgress,type HybridClock} from '../../domain/workout/hybrid15';
import {accrueHiitEnergy,discardCurrentHiitEnergy,plannedHiitEnergy,zeroHiitEnergy} from '../../domain/workout/hiit15Energy';

import {normalizeGarminHeight,validGarminWeight,garminProfileAge,garminProfileSex,garminRestingKcal,garminRelativeIntensity,estimateGarminActiveCalories,type GarminEnergyProfile} from '../../domain/workout/garminEnergy';

type GarminIntensity='moderate'|'high'|'veryHigh';
const intensityOptions:readonly {value:GarminIntensity;label:string}[]=[{value:'moderate',label:'Moderada'},{value:'high',label:'Alta'},{value:'veryHigh',label:'Muito alta'}];
const validWeight=validGarminWeight;
const weightKey=(user:string)=>'kyron:garmin15:weight:v1:'+encodeURIComponent(user);
const heightKey=(user:string)=>'kyron:garmin15:height:v1:'+encodeURIComponent(user);
const formatWeight=(value:number)=>value.toLocaleString('pt-BR',{maximumFractionDigits:1});
function EnergySetup({level,setLevel,weight,setWeight,height,setHeight,dark,weightSource,heightSource,relative,personalized,plannedCalories}:{level:GarminIntensity;setLevel:(value:GarminIntensity)=>void;weight:number|undefined;setWeight:(value:number|undefined)=>void;height:number|undefined;setHeight:(value:number|undefined)=>void;dark:boolean;weightSource:string;heightSource:string;relative:[number,number]|undefined;personalized:boolean;plannedCalories:[number,number]|undefined}){
 const index=intensityOptions.findIndex(option=>option.value===level);
 const intensityId='garmin-intensity-slider',weightId='garmin-weight-slider',heightId='garmin-height-slider';
 return <section className={'garmin-energy-setup rounded-3xl border p-4 '+(dark?'bg-slate-900 border-slate-700':'bg-white border-slate-200')} data-energy-theme={dark?'dark':'light'}>
  <div className="garmin-slider-heading"><label htmlFor={intensityId}>Intensidade <span className="garmin-slider-context">estimativa de calorias</span></label><output htmlFor={intensityId}>{intensityOptions[index].label}</output></div>
  <input id={intensityId} aria-label="Intensidade para estimativa de calorias" aria-valuetext={intensityOptions[index].label} type="range" min="0" max="2" step="1" value={index} onChange={e=>setLevel(intensityOptions[Number(e.currentTarget.value)].value)} className="garmin-energy-slider" style={{'--garmin-fill':(index/2*100)+'%'} as React.CSSProperties}/>
  <div className="garmin-intensity-labels">{intensityOptions.map(option=><button type="button" key={option.value} aria-pressed={level===option.value} onClick={()=>setLevel(option.value)}>{option.label}</button>)}</div>
  <div className="garmin-planned-calories garmin-slider-heading"><div><h3>Calorias ativas estimadas</h3><p className="garmin-slider-context">{plannedCalories?'Treino completo · 15 min':'Informe o peso nos dados abaixo'}</p></div><output data-testid="garmin-planned-calories">{plannedCalories?'≈ '+plannedCalories.join('–')+' kcal':'— kcal'}</output></div>
  <details className="garmin-energy-disclosure" data-testid="garmin-energy-details">
   <summary className="garmin-energy-summary"><span>Dados para estimativa de calorias</span><ChevronRight aria-hidden="true" className="size-5"/></summary>
   <div className="garmin-energy-detail-content">
  <div className="garmin-weight-heading garmin-slider-heading"><label htmlFor={weightId}>Peso atual <span className="garmin-slider-context">opcional</span></label><output htmlFor={weightId}>{weight!==undefined?formatWeight(weight)+' kg':'— kg'}</output></div>
  <div className="garmin-weight-controls">
   <button type="button" aria-label="Reduzir peso em 0,1 kg" disabled={weight===undefined||weight<=30} onClick={()=>setWeight(Math.max(30,Math.round((weight!-0.1)*10)/10))}>−</button>
   <input id={weightId} aria-label="Peso atual em kg (opcional)" aria-valuetext={weight===undefined?'Não informado. Deslize para informar o peso.':formatWeight(weight)+' kg'} type="range" min="30" max="300" step="0.1" value={weight??30} data-unselected={weight===undefined} className="garmin-energy-slider" style={{'--garmin-fill':weight===undefined?'0%':((weight-30)/270*100)+'%'} as React.CSSProperties} onChange={e=>setWeight(Number(e.currentTarget.value))} onPointerUp={e=>{if(weight===undefined)setWeight(Number(e.currentTarget.value))}} onKeyDown={e=>{if(weight===undefined&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setWeight(Number(e.currentTarget.value));}}}/>
   <button type="button" aria-label="Aumentar peso em 0,1 kg" disabled={weight===undefined||weight>=300} onClick={()=>setWeight(Math.min(300,Math.round((weight!+0.1)*10)/10))}>+</button>
  </div>
  <div className="garmin-weight-scale" aria-hidden="true"><span>30 kg</span><span>300 kg</span></div>
  <div className="garmin-weight-note"><p>{weight===undefined?'Deslize para informar o peso; sem estimativa até selecionar.':weightSource}</p>{weight!==undefined&&<button type="button" onClick={()=>setWeight(undefined)}>Não informar</button>}</div>
  <div className="garmin-weight-heading garmin-slider-heading"><label htmlFor={heightId}>Altura <span className="garmin-slider-context">opcional</span></label><output htmlFor={heightId}>{height!==undefined?height+' cm':'— cm'}</output></div>
  <div className="garmin-weight-controls">
   <button type="button" aria-label="Reduzir altura em 1 cm" disabled={height===undefined||height<=120} onClick={()=>setHeight(Math.max(120,height!-1))}>−</button>
   <input id={heightId} aria-label="Altura em cm (opcional)" aria-valuetext={height===undefined?'Não informada. Deslize para informar a altura.':height+' cm'} type="range" min="120" max="230" step="1" value={height??120} data-unselected={height===undefined} className="garmin-energy-slider" style={{'--garmin-fill':height===undefined?'0%':((height-120)/110*100)+'%'} as React.CSSProperties} onChange={e=>setHeight(Number(e.currentTarget.value))} onPointerUp={e=>{if(height===undefined)setHeight(Number(e.currentTarget.value))}} onKeyDown={e=>{if(height===undefined&&(e.key==='Enter'||e.key===' ')){e.preventDefault();setHeight(Number(e.currentTarget.value));}}}/>
   <button type="button" aria-label="Aumentar altura em 1 cm" disabled={height===undefined||height>=230} onClick={()=>setHeight(Math.min(230,height!+1))}>+</button>
  </div>
  <div className="garmin-weight-scale" aria-hidden="true"><span>120 cm</span><span>230 cm</span></div>
  <div className="garmin-weight-note"><p>{height===undefined?'Deslize para informar a altura.':heightSource}</p>{height!==undefined&&<button type="button" aria-label="Não informar altura" onClick={()=>setHeight(undefined)}>Não informar</button>}</div>
  <div className="garmin-relative-intensity" aria-label="Gasto de energia em relação ao repouso">
   <h3>Gasto de energia em relação ao repouso</h3>
   <output className="garmin-relative-explanation" data-testid="garmin-relative-intensity">{relative?'Neste ritmo, seu corpo pode gastar cerca de '+formatWeight(relative[0])+' a '+formatWeight(relative[1])+' vezes a energia que gastaria em repouso no mesmo período.':'—'}</output>
   <p>{relative?'Estimativa com base no peso, altura, idade e sexo informados. Não é uma medição do relógio.':'Personalização disponível com peso, altura e idade/sexo informados no perfil.'}</p>
   <p>{personalized?'Kcal ativas: gasto estimado menos repouso personalizado.':'Kcal ativas: estimativa por peso; sem peso, não há cálculo.'} <a href="https://pacompendium.com/corrected-mets/" target="_blank" rel="noreferrer">Metodologia</a></p>
  </div>
   </div>
  </details>
  <p className="garmin-intensity-note">A intensidade não altera os tempos originais.</p>
 </section>
}

const garminVoiceTrack=(phase:ReturnType<typeof garminPlan>[number])=>phase.kind==='work'&&phase.station===2?'/garmin15-audio/legraise-v1/s2-leg-raise.mp3':'/garmin15-audio/natural-v2/'+(phase.kind==='rest'?(phase.round===2?'final-rest':'rest'):'s'+phase.station)+'.mp3';
const plan=garminPlan();
const energyPlan=plan.map(({movement,...phase})=>phase);
const format=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const button='min-h-11 rounded-2xl px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-blue-600';
const safety='Aqueça antes de iniciar; adapte o ritmo e a amplitude. Pare e procure avaliação se sentir dor no peito, sensação de desmaio, tontura ou falta de ar desproporcional.';
function MetricRing({fraction,dark,recovery=false}:{fraction:number;dark:boolean;recovery?:boolean}){
 const safe=Math.max(0,Math.min(1,fraction));
 return <svg aria-hidden="true" viewBox="0 0 36 36" className="hidden size-7 shrink-0 min-[360px]:block sm:size-9" fill="none"><circle cx="18" cy="18" r="14" stroke={dark?'#243248':'#dce5ef'} strokeWidth="4"/><circle cx="18" cy="18" r="14" stroke={recovery?(dark?'#75DEBB':'#087F78'):(dark?'#79B8FF':'#0066E5')} strokeWidth="4" strokeLinecap="round" strokeDasharray={(2*Math.PI*14*safe)+' '+(2*Math.PI*14)} transform="rotate(-90 18 18)"/></svg>
}
function Media({move,running=true,preview=false,compact=false,dark=false}:{move:GarminMove;running?:boolean;preview?:boolean;compact?:boolean;dark?:boolean}){
 const ref=useRef<HTMLVideoElement>(null); const [error,setError]=useState(false),[fallbackUsed,setFallbackUsed]=useState(false);
 const media=fallbackUsed?move.media?.fallback:move.media;
 const fail=()=>{if(!fallbackUsed&&move.media?.fallback)setFallbackUsed(true);else setError(true)};
 useEffect(()=>{setError(false);setFallbackUsed(false)},[move.name]);
 useEffect(()=>{const video=ref.current;if(!video)return; if(running)void video.play().catch(()=>{});else video.pause()},[running,move.name,media?.video]);
 const mediaClass=compact?"h-full w-full object-contain object-center":"max-h-[38dvh] w-full object-contain";
 return <div className={compact?"relative h-full min-h-0 w-full overflow-hidden rounded-[1.45rem] border "+(dark?"border-[#243248] bg-[#0E1A2C]":"border-[#E1E7F0] bg-[#EDF2F8]"):"min-h-32 max-h-[38dvh] overflow-hidden rounded-3xl bg-white/25"}>
  {media?.video&&!error?<video ref={ref} key={media.video} aria-label={'Demonstração: '+move.name} src={media.video} poster={media.poster} muted loop playsInline autoPlay={running} controls={preview} onError={fail} className={mediaClass}/>:media?.poster&&!error?<img src={media.poster} onError={fail} alt={(move.name==='Elevação de pernas deitado'?'Referência visual: ':'Referência de duas posições: ')+move.name} className={mediaClass}/>:<div className="grid min-h-32 place-content-center p-5 text-center text-sm"><ImageOff className="mx-auto mb-2"/><strong>Demonstração exata ainda indisponível</strong><span>Use a referência do Garmin.</span></div>}
  {compact&&!fallbackUsed&&move.media?.generated&&!error&&<span className="guided-media-source-label sr-only">{move.media.approximate?'IA · APROXIMADO':'IA · DEMONSTRAÇÃO'}</span>}
 </div>
}
export function Garmin15CatalogCard(){const{navigate}=useNavigation();return <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-bold text-slate-900">Garmin</h3><p className="text-sm text-slate-600">2 voltas · 7 exercícios · 15 min</p><button type="button" className={button+' mt-4 w-full bg-slate-900 text-white'} onClick={()=>navigate('garmin15')}>Ver programa</button></article>}
export function Garmin15History(){
 const user=useAuthStore(s=>s.session?.user?.id as string|undefined);
 const [items,setItems]=useState<ReturnType<typeof readGarminHistory>>([]),[error,setError]=useState(false);
 useEffect(()=>{setItems([]);setError(false);if(user)try{setItems(readGarminHistory(localStorage,user))}catch{setError(true)}},[user]);
 return <section className="mt-4 rounded-3xl border border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">Garmin · sessões</h3><p className="text-sm text-slate-600">Histórico exclusivo neste aparelho.</p>{error?<p role="alert">Histórico indisponível.</p>:items.length?items.map(i=><div key={i.id} className="mt-3 text-sm"><p>{new Date(i.date).toLocaleString('pt-BR')} · {format(i.elapsedSeconds)} · {i.completedStations}/14 estações · esforço {i.effort??'não informado'} · {i.status==='complete'?'Completa':i.status==='partial'?'Parcial':'Situação não registrada'}</p><TimedHistoryMetrics record={i}/></div>):<p className="text-sm">Nenhuma sessão registrada.</p>}</section>
}
export default function Garmin15(){
 const {navigate}=useNavigation();const user=useAuthStore(s=>s.session?.user?.id as string|undefined);const profile=useUserStore(s=>s.profile);
 const [screen,setScreen]=useState<'setup'|'player'|'summary'|'saved'>('setup');
 const [state,setState]=useState(()=>({clock:initialHybridClock(plan),energy:zeroHiitEnergy()}));
 const {clock,energy}=state;const phase=plan[clock.index];const running=clock.endAt!==null;
 const [dark,setDark]=useState(false),[preview,setPreview]=useState<GarminMove|null>(null),[sound,setSound]=useState(true),[effort,setEffort]=useState<number|null>(null),[error,setError]=useState(''),[confirmEnd,setConfirmEnd]=useState(false);
 const [weight,setWeightState]=useState<number|undefined>();
 const [weightSource,setWeightSource]=useState('');
 const weightOwner=useRef<string|undefined>();
 const weightTouched=useRef(false);
 useEffect(()=>{
  if(weightOwner.current!==user){weightOwner.current=user;weightTouched.current=false;setWeightState(undefined);setWeightSource('')}
  if(!user||weightTouched.current)return;
  let saved:number|undefined;try{saved=validWeight(localStorage.getItem(weightKey(user)))}catch{/* local storage may be unavailable */}
  const profileWeight=profile?.id===user?validWeight(profile.weight):undefined;
  setWeightState(saved??profileWeight);setWeightSource(saved!==undefined?'Último peso informado neste aparelho.':profileWeight!==undefined?'Peso atual do seu perfil.':'');
 },[user,profile?.id,profile?.weight]);
 const setWeight=(value:number|undefined)=>{
  weightTouched.current=true;setWeightState(value);
  setWeightSource(value===undefined?'':'Peso selecionado neste aparelho.');
  // Save only a deliberate valid selection, locally and under this account.
  // Omitting a weight for this workout does not erase the last known value.
  if(user&&validWeight(value)!==undefined)try{localStorage.setItem(weightKey(user),String(value))}catch{/* session can still use the current selection */}
 };
 const [height,setHeightState]=useState<number|undefined>();
 const [heightSource,setHeightSource]=useState('');
 const heightOwner=useRef<string|undefined>();
 const heightTouched=useRef(false);
 useEffect(()=>{
  if(heightOwner.current!==user){heightOwner.current=user;heightTouched.current=false;setHeightState(undefined);setHeightSource('')}
  if(!user||heightTouched.current)return;
  let saved:number|undefined;try{saved=normalizeGarminHeight(localStorage.getItem(heightKey(user)))}catch{/* session still works */}
  const current=profile?.id===user?normalizeGarminHeight(profile.height):undefined;
  setHeightState(saved??current);setHeightSource(saved!==undefined?'Última altura informada neste aparelho.':current!==undefined?'Altura do seu perfil.':'');
 },[user,profile?.id,profile?.height]);
 const setHeight=(value:number|undefined)=>{
  heightTouched.current=true;setHeightState(value);setHeightSource(value===undefined?'':'Altura selecionada neste aparelho.');
  if(user&&normalizeGarminHeight(value)!==undefined)try{localStorage.setItem(heightKey(user),String(value))}catch{/* session still works */}
 };
 const focusBeforePreview=useRef<HTMLButtonElement|null>(null);
 const [guideOpen,setGuideOpen]=useState(false);
 const guideOpener=useRef<HTMLButtonElement|null>(null);
 const closeGuide=()=>{setGuideOpen(false);requestAnimationFrame(()=>guideOpener.current?.focus());};
 const openGuide=(opener:HTMLButtonElement)=>{guideOpener.current=opener;update((c,n)=>pauseHybridClock(c,plan,n));setGuideOpen(true);};
 useEffect(()=>{if(screen!=='player')setGuideOpen(false)},[screen]);
 const closePreview=()=>{setPreview(null);requestAnimationFrame(()=>focusBeforePreview.current?.focus());};
 const previewDialog=useRef<HTMLDivElement>(null),guideDialog=useRef<HTMLElement>(null),exitDialog=useRef<HTMLDivElement>(null);
 useModalIsolation(previewDialog,!!preview,closePreview);
 useModalIsolation(guideDialog,guideOpen,closeGuide);
 useModalIsolation(exitDialog,confirmEnd,()=>setConfirmEnd(false));

 const [level,setLevel]=useState<GarminIntensity>('moderate');
 const owner=useRef<string|undefined>();const id=useRef('');
 const recoveredProfile=useRef<Pick<GarminEnergyProfile,'age'|'sex'>|null>(null);
 const voice=useRef<HTMLAudioElement|null>(null);
 const voicePhase=useRef<string|null>(null);
 const voiceDesired=useRef({play:false,seconds:0});
 // One recorded timeline per phase, referenced to the real workout clock.
 // Time spent paused or muted never replays; seek to the actual phase position.
 const alignVoice=(audio:HTMLAudioElement,seconds:number,force=false)=>{
  if(!force&&(audio.readyState<1||audio.seeking))return;
  const target=Math.max(0,Number.isFinite(audio.duration)?Math.min(seconds,audio.duration):seconds);
  if(force||Math.abs(audio.currentTime-target)>.65){try{audio.currentTime=target}catch{/* metadata may not have arrived */}}
 };
 const playVoice=(audio:HTMLAudioElement,explicitGesture=false)=>{void requestMediaPlayback(audio,explicitGesture).catch(()=>{})};
 const syncVoiceMetadata=()=>{const audio=voice.current;if(!audio)return;alignVoice(audio,voiceDesired.current.seconds,true);if(voiceDesired.current.play&&audio.paused)playVoice(audio)};

 const update=(op:(c:HybridClock,n:number)=>HybridClock)=>{const n=performance.now();setState(s=>{const next=op(s.clock,n);return next===s.clock?s:{clock:next,energy:accrueHiitEnergy(s.energy,s.clock,energyPlan,n,level)}})};
 const garminEnergy:GarminEnergyProfile={weightKg:weight,heightCm:height,age:recoveredProfile.current?recoveredProfile.current.age:profile?.id===user?garminProfileAge(profile?.age):undefined,sex:recoveredProfile.current?recoveredProfile.current.sex:profile?.id===user?garminProfileSex(profile?.sex||profile?.gender):undefined};
 const relative=garminRelativeIntensity(plannedHiitEnergy(energyPlan.filter(p=>p.kind==='work'),level),garminEnergy);
 const personalized=garminRestingKcal(garminEnergy)!==undefined;
 const plannedCalories=estimateGarminActiveCalories(plannedHiitEnergy(energyPlan,level),garminEnergy);
 const elapsed=Math.floor(energy.seconds), remaining=Math.ceil(clock.remainingMs/1000), calories=estimateGarminActiveCalories(energy,garminEnergy);
 useEffect(()=>{if(screen!=='player'||!running)return;const interval=window.setInterval(()=>update((c,n)=>tickHybridClock(c,plan,n)),100);const visibility=()=>{if(document.hidden)update((c,n)=>pauseHybridClock(c,plan,n))};document.addEventListener('visibilitychange',visibility);return()=>{clearInterval(interval);document.removeEventListener('visibilitychange',visibility)}},[screen,running,clock.endAt,level]);
 useEffect(()=>{if(screen==='player'&&!phase)setScreen('summary')},[screen,phase]);
 useEffect(()=>{if(screen!=='setup'&&owner.current!==user){stopMediaPlayback(voice.current);owner.current=undefined;id.current='';recoveredProfile.current=null;setScreen('setup');setEffort(null);setConfirmEnd(false);setState({clock:initialHybridClock(plan),energy:zeroHiitEnergy()})}},[screen,user]);
 const [restartRevision,setRestartRevision]=useState(0);
 const restartCurrentPhase=()=>{
  if(!phase||hidden||owner.current!==user)return;
  const now=performance.now();
  voicePhase.current=null;
  voiceDesired.current={play:running&&sound,seconds:0};
  stopMediaPlayback(voice.current);
  setState(previous=>({clock:restartHybridClock(previous.clock,plan,now),energy:discardCurrentHiitEnergy(previous.energy,previous.clock,energyPlan,level)}));
  setRestartRevision(value=>value+1);
 };
 const voiceSeconds=phase?Math.max(0,phase.seconds-clock.remainingMs/1000):0;
 useEffect(()=>{
  const audio=voice.current;if(!audio)return;
  const active=screen==='player'&&!!phase&&owner.current===user;
  const shouldPlay=active&&running&&sound;
  voiceDesired.current={play:shouldPlay,seconds:voiceSeconds};
  if(!active){stopMediaPlayback(audio);voicePhase.current=null;return}
  const track=garminVoiceTrack(phase!);
  if(voicePhase.current!==phase!.id){
   stopMediaPlayback(audio);voicePhase.current=phase!.id;
   if(audio.getAttribute('src')!==track)audio.src=track;
  }
  alignVoice(audio,voiceSeconds,true);
  if(shouldPlay){if(audio.paused)playVoice(audio)}else{stopMediaPlayback(audio)}
 },[screen,phase?.id,running,sound,user,restartRevision]);
 useEffect(()=>{
  voiceDesired.current.seconds=voiceSeconds;
  const audio=voice.current;
  if(audio&&voiceDesired.current.play)alignVoice(audio,voiceSeconds);
 },[voiceSeconds]);
 useEffect(()=>{
  const audio=voice.current;
  return()=>{
   voiceDesired.current.play=false;voicePhase.current=null;
   stopMediaPlayback(audio);
   if(audio?.hasAttribute('src')){audio.removeAttribute('src');audio.load()}
  };
 },[]);
 const warning=screen==='player'&&running&&remaining>0&&remaining<=5;
 const start=()=>{if(!user){setError('Entre ou continue como convidado para começar.');return}owner.current=user;id.current=crypto.randomUUID();recoveredProfile.current=null;voicePhase.current=null;voiceDesired.current={play:sound,seconds:0};if(sound){const audio=voice.current;if(audio){voicePhase.current=plan[0].id;stopMediaPlayback(audio);audio.src=garminVoiceTrack(plan[0]);alignVoice(audio,0,true);playVoice(audio,true)}}setError('');setEffort(null);setState({clock:resumeHybridClock(initialHybridClock(plan),plan,performance.now()),energy:zeroHiitEnergy()});setScreen('player')};
 const recovery=useGuidedResume({
  user,mode:'garmin15',
  snapshot:user===owner.current&&id.current&&(screen==='player'||screen==='summary')?{mode:'garmin15',id:id.current,screen,clock,energy,level,weight,height,age:garminEnergy.age,sex:garminEnergy.sex,sound,theme:dark?'dark':'light',effort,endedEarly:screen==='summary'&&clock.index<plan.length}:null,
  alreadySaved:sessionId=>!!user&&readGarminHistory(localStorage,user).some(row=>row.id===sessionId),
  restore:s=>{
   if(s.mode!=='garmin15')return;
   owner.current=user;id.current=s.id;recoveredProfile.current={age:s.age,sex:s.sex};voiceDesired.current={play:false,seconds:0};voicePhase.current=null;stopMediaPlayback(voice.current);
   setState({clock:s.clock,energy:s.energy});setLevel(s.level);setDark(s.theme==='dark');setSound(s.sound);setEffort(s.effort);
   weightTouched.current=true;heightTouched.current=true;setWeightState(s.weight);setHeightState(s.height);setWeightSource('Peso da sessão recuperada.');setHeightSource('Altura da sessão recuperada.');
   setConfirmEnd(false);setGuideOpen(false);setScreen(s.screen);setError('');
  }
 });
 const back=()=>{if(!recovery.clear(id.current,true)){setError('Não foi possível descartar a sessão neste aparelho. Tente novamente.');return}owner.current=undefined;id.current='';recoveredProfile.current=null;setScreen('setup');setConfirmEnd(false);setError('')};
 const save=()=>{if(!user||user!==owner.current){setError('Sessão indisponível.');return}try{saveGarminSession(localStorage,user,{...timedExecutionTotals(clock),id:id.current,date:new Date().toISOString(),elapsedSeconds:elapsed,completedStations:clock.completedWork.length,status:clock.completedWork.length===GARMIN_STATIONS&&clock.index===plan.length?'complete':'partial',effort,calories:calories??null});recovery.clear(id.current);setScreen('saved')}catch{setError('Não foi possível salvar o histórico neste aparelho.')}};
 const surface=dark?'bg-slate-950 text-slate-100':'bg-[#F5F7FA] text-slate-900';
 const panel=dark?'bg-slate-900 border-slate-700':'bg-white border-slate-200';
 const playerText=dark?'text-[#F4F8FE]':'text-[#111E33]',playerMuted=dark?'text-[#9BAEC9]':'text-[#53637A]',playerLine=dark?'border-[#243248]':'border-[#E1E7F0]',playerRecovery=dark?'text-[#75DEBB]':'text-[#087F78]',playerAccent=dark?'text-[#79B8FF]':'text-[#0066E5]';
 const countdownColor=dark?'text-[#FFD37C]':'text-[#A66108]';
 const metricCard='hiit-player-stat min-w-0 rounded-[1.15rem] border '+(dark?'border-[#253953] bg-[#152133]':'border-[#D8E2EF] bg-white');
 const glassControl='hiit-glass-control '+playerText;
 const position=hybridProgress(clock,plan),nextPhase=plan[clock.index+1];
 const upcoming=upcomingExercise(plan,clock.index,clock.remainingMs);
 const player=screen==='player',hidden=guideOpen||confirmEnd;
 const isRecovery=phase?.kind==='rest';
 return <main data-testid="garmin-main" data-hiit-player={player||undefined} data-player-theme={player?(dark?'dark':'light'):undefined} className={player?'mx-auto min-w-0 max-w-5xl flex h-[100dvh] max-h-[100dvh] min-h-0 flex-col overflow-hidden '+(dark?'bg-[#09111E]':'bg-[#F7F8FA]'):surface+' mx-auto flex min-h-[100dvh] max-w-2xl flex-col gap-3 px-4 py-3 sm:px-6'}>
 <audio ref={voice} preload="auto" onLoadedMetadata={syncVoiceMetadata} aria-hidden="true" hidden/>
 <GuidedResumeNotice recovered={recovery.recovered&&(screen==='summary'||(screen==='player'&&!running))} unavailable={recovery.unavailable} summary={screen==='summary'} dark={dark}/>
 {player?<header inert={hidden} aria-hidden={hidden||undefined} className="guided-player-header flex shrink-0 items-center justify-between gap-1.5 px-4 py-2 sm:px-6 sm:py-3">
 <div className="min-w-0 flex-1"><p className={'hiit-player-kicker text-[10px] font-bold uppercase tracking-wide '+playerMuted}>Kyron / Garmin</p><h1 className={'hiit-player-title font-bold tracking-tight '+playerText}>Circuito Garmin</h1></div>
 <button type="button" aria-label={sound?'Desativar voz':'Ativar orientação por voz'} aria-pressed={sound} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glassControl} onClick={()=>{if(sound){voiceDesired.current.play=false;stopMediaPlayback(voice.current)}setSound(!sound)}}>{sound?<Volume2 aria-hidden="true" className="size-5"/>:<VolumeX aria-hidden="true" className="size-5"/>}</button>
 <button type="button" aria-label={dark?'Tema claro':'Tema escuro'} aria-pressed={dark} className={'grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-blue-500 '+glassControl} onClick={()=>setDark(!dark)}>{dark?<Sun aria-hidden="true" className="size-5"/>:<Moon aria-hidden="true" className="size-5"/>}</button>
 <button type="button" aria-label="Encerrar treino" className={'hiit-glass-end min-h-11 shrink-0 rounded-full px-3 text-xs font-bold focus-visible:outline-2 focus-visible:outline-red-600 '+(dark?'text-[#FF9A9D]':'text-[#A82D36]')} onClick={()=>{update((c,n)=>pauseHybridClock(c,plan,n));setConfirmEnd(true)}}>Encerrar</button>
 </header>:<header className="flex shrink-0 items-center justify-between gap-2"><button className={button} aria-label="Voltar" onClick={()=>screen==='summary'?setConfirmEnd(true):navigate('dashboard')}><ArrowLeft/></button><span className="min-w-0 flex-1 text-sm font-bold tracking-wide">KYRON / GARMIN</span><button className={button+' px-3'} aria-label={dark?'Tema claro':'Tema escuro'} onClick={()=>setDark(!dark)}>{dark?<Sun/>:<Moon/>}</button></header>}
 {screen==='setup'?<><section className={'rounded-3xl border p-5 '+panel}><p className="text-xs font-bold uppercase tracking-widest text-blue-600">Ficha baseada no Garmin</p><h1 className="text-3xl font-bold">Garmin</h1><div className="mt-3 grid grid-cols-3 gap-2 text-center"><b>15 min</b><b>2 voltas</b><b>7 exercícios</b></div><p className="mt-3 text-sm">Cada exercício dura 1 minuto. Descanso de 30 segundos ao final de cada volta, inclusive a última.</p></section>
 <section className={'rounded-3xl border p-4 '+panel}><h2 className="font-bold">Execução · repita 2 vezes</h2><ol className="mt-2 divide-y divide-slate-400/20">{GARMIN_MOVES.map((m,i)=><li key={m.name}><button className="flex w-full items-center gap-3 py-3 text-left" onClick={e=>{focusBeforePreview.current=e.currentTarget;setPreview(m)}} aria-label={'Ver técnica de '+m.name}><span className="grid h-12 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-200 text-slate-600">{m.media?<img src={m.media.poster} alt="" className="h-full w-full object-cover"/>:<ImageOff/>}</span><span className="flex-1"><strong>{i+1}. {m.name}</strong><small className="block opacity-70">1:00 {m.media?.approximate?'· vídeo aproximado':m.confirm?'· confirme no Garmin':''}</small></span><ChevronRight/></button></li>)}</ol><div className="pt-3 font-semibold">Recuperação · 0:30</div></section>
 <EnergySetup level={level} setLevel={setLevel} weight={weight} setWeight={setWeight} height={height} setHeight={setHeight} dark={dark} weightSource={weightSource} heightSource={heightSource} relative={relative} personalized={personalized} plannedCalories={plannedCalories}/><details className={'garmin-safety-disclosure rounded-2xl border px-3 '+panel} data-energy-theme={dark?'dark':'light'} data-testid="garmin-safety-details"><summary className="garmin-energy-summary"><span className="flex items-center gap-2"><Info aria-hidden="true" className="size-5 shrink-0 text-blue-600"/>Orientações de segurança</span><ChevronRight aria-hidden="true" className="size-5"/></summary><p className="pb-3 text-sm leading-relaxed">{safety}</p></details><p className={"text-xs leading-tight "+(dark?"text-amber-200":"text-amber-800")}>Dor no peito, tontura ou mal-estar? Pare e procure avaliação.</p><button onClick={start} className={button+' sticky bottom-3 bg-blue-600 text-white shadow-lg'}>Iniciar treino</button></>:null}
 {player&&phase?<><section data-testid="garmin-timer-panel" aria-label="Fase atual do treino" inert={hidden} aria-hidden={hidden||undefined} className="hiit-player-timer shrink-0">
  <div className="hiit-player-phase-line guided-player-phase-line"><h2 aria-live="polite" aria-atomic="true" className={'hiit-player-phase-name font-bold tracking-tight '+playerText}>{phase.name}</h2><div className={'hiit-player-phase-meta guided-player-phase-meta text-right font-bold uppercase leading-tight '+playerMuted}><p>Volta {phase.round}/2{phase.kind==='work'?' · Estação '+phase.station+'/7':''}</p><p className={'inline-flex items-center gap-1 '+(isRecovery?playerRecovery:playerAccent)}><span aria-hidden="true" className="size-2 rounded-full bg-current"/>{isRecovery?'Recuperação':'Atividade'}</p></div></div>
  <div className="hiit-player-clock-line guided-player-clock-line"><p role="timer" aria-live="off" aria-label="Tempo restante" className={'hiit-player-clock font-bold tracking-[-0.055em] tabular-nums '+(warning?countdownColor:playerText)} data-countdown-warning={warning||undefined}>{format(remaining)}</p><button type="button" aria-label="Reiniciar fase atual" title="Reiniciar fase atual" disabled={hidden} className="guided-phase-reset" onClick={restartCurrentPhase}><RotateCcw aria-hidden="true" className="size-5"/></button><div className="min-w-0 text-right"><p className={'text-[11px] font-bold uppercase leading-tight '+playerText}>{running?(warning?<span role="status" className={countdownColor}>Últimos 5 segundos</span>:'Tempo restante'):<span role="status">Pausado</span>}</p><p className={'mt-1 text-[11px] '+playerMuted}>Fase de {phase.seconds} s</p><div role="progressbar" aria-label="Tempo restante da fase" aria-valuemin={0} aria-valuemax={phase.seconds} aria-valuenow={remaining} aria-valuetext={remaining+' de '+phase.seconds+' segundos restantes'} className={'mt-1.5 h-1.5 overflow-hidden rounded-full '+(dark?'bg-[#243248]':'bg-[#DCE5EF]')}><div className={'h-full rounded-full '+(warning?(dark?'bg-[#FFD37C]':'bg-[#B86D09]'):isRecovery?(dark?'bg-[#75DEBB]':'bg-[#087F78]'):(dark?'bg-[#79B8FF]':'bg-[#0066E5]'))} style={{width:Math.max(0,Math.min(100,remaining/phase.seconds*100))+'%'}}/></div></div></div>
 </section>
 <div data-testid="garmin-scroll-content" className="hiit-player-content" inert={hidden} aria-hidden={hidden||undefined}>
 <section aria-label="Demonstração e execução" className="hiit-player-demonstration"><GuidedMediaStage data-testid="garmin-demonstration-stage" className="hiit-player-stage" data-phase-kind={phase.kind} key={phase.id+':'+restartRevision}>
 {phase.movement?<Media move={phase.movement} running={running} compact dark={dark}/>:<div className={'relative grid h-full min-h-0 place-items-center overflow-hidden rounded-[1.45rem] border '+(dark?'border-[#243248] bg-[#0E1A2C]':'border-[#E1E7F0] bg-[#EDF2F8]')}>{nextPhase?.movement?.media?.poster?<><img className="h-full w-full object-contain" src={nextPhase.movement.media.poster} alt="Próximo exercício"/><span className="pointer-events-none absolute bottom-3 rounded-full bg-slate-950/90 px-4 py-2 text-sm font-bold text-white">Recupere o fôlego</span></>:<h2 className={'text-xl font-bold '+playerText}>Recupere o fôlego</h2>}</div>}
 <button type="button" aria-label="Orientações de segurança" title="Orientações de segurança, técnica e créditos" className="absolute right-2 top-2 z-10 grid size-11 shrink-0 place-items-center rounded-full border border-white/80 bg-slate-950/85 text-white shadow-lg focus-visible:outline-2 focus-visible:outline-blue-500" aria-expanded={guideOpen} aria-haspopup="dialog" onClick={e=>openGuide(e.currentTarget)}><Info aria-hidden="true" className="size-5"/></button>
 {upcoming&&<GuidedUpcomingExercise name={upcoming.phase.name} poster={upcoming.phase.movement?.media?.poster} afterRest={upcoming.afterRest}/>}</GuidedMediaStage></section>
 {phase.movement?.media?.approximate&&<p role="note" data-testid="garmin-approximate-disclosure" className={'shrink-0 rounded-xl px-2 py-1 text-xs font-semibold leading-tight '+(dark?'text-amber-200 bg-amber-950/50':'text-amber-900 bg-amber-50')}>{phase.movement.media.approximate}</p>}
 <section aria-label="Indicadores do treino" data-testid="garmin-metrics" className="hiit-player-metrics grid min-w-0 grid-cols-3 gap-1.5 sm:gap-2">
  <div className={metricCard} role="progressbar" aria-label="Progresso do treino" aria-valuemin={0} aria-valuemax={900} aria-valuenow={position} aria-valuetext={format(position)+' de 15 minutos programados'}><p className={'text-[10px] font-bold leading-tight '+playerMuted}>Posição no treino</p><div className="flex min-w-0 items-center justify-between gap-1"><p className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums '+playerText}>{format(position)}</p><MetricRing dark={dark} fraction={position/900}/></div><p className={'text-[10px] leading-tight '+playerMuted}>de 15 min</p></div>
  <div className={metricCard}><p className={'text-[10px] font-bold leading-tight '+playerMuted}>Kcal ativas (est.)</p><p className={'mt-0.5 text-[clamp(.9rem,4vw,1.15rem)] font-bold tabular-nums '+playerText}>{calories?'≈ '+calories.join('–'):'—'}</p><p className={'text-[10px] leading-tight '+playerMuted}>{calories?'aproximação':'informe o peso'}</p></div>
  <div className={metricCard}><p className={'text-[10px] font-bold leading-tight '+playerMuted}>Estações</p><div className="flex min-w-0 items-center justify-between gap-1"><p className={'text-[clamp(1rem,4.6vw,1.35rem)] font-bold tabular-nums '+playerText}>{clock.completedWork.length}/{GARMIN_STATIONS}</p><MetricRing dark={dark} recovery fraction={clock.completedWork.length/GARMIN_STATIONS}/></div><p className={'text-[10px] leading-tight '+playerMuted}>concluídas</p></div>
 </section>
 <section aria-label="Próxima fase" className={'hiit-player-next '+playerLine}><span className={'hiit-next-label font-bold uppercase tracking-wide '+playerRecovery}>A seguir</span><p className={'hiit-next-name font-semibold leading-tight '+playerText}>{nextPhase?.name||'Registro da sessão'}</p>{nextPhase&&<span className={'hiit-next-time shrink-0 font-bold tabular-nums '+(nextPhase.kind==='rest'?playerRecovery:playerText)}>{format(nextPhase.seconds)}</span>}</section>
 </div>
 <footer data-testid="garmin-action-dock" role="group" aria-label="Controles do treino" inert={hidden} aria-hidden={hidden||undefined} className={'hiit-player-dock shrink-0 border-t '+playerLine+' hiit-glass-dock'}>
 <div className="guided-player-capsule">
 <button type="button" title="Voltar fase" disabled={clock.index===0} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-40 '+playerMuted} aria-label="Voltar fase" onClick={()=>update((c,n)=>moveHybridClock(c,plan,-1,n,phase?.id??''))}><span className="guided-control-secondary"><SkipBack aria-hidden="true" className="size-6"/></span></button>
 <button type="button" aria-label={running?'Pausar':'Continuar'} title={running?'Pausar':'Continuar'} className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-xs font-bold focus-visible:outline-2 focus-visible:outline-blue-500 '+playerText} onClick={()=>update((c,n)=>running?pauseHybridClock(c,plan,n):resumeHybridClock(c,plan,n))}><span className="guided-control-primary">{running?<Pause aria-hidden="true" className="size-8"/>:<Play aria-hidden="true" className="size-8"/>}</span></button>
 <button type="button" title="Pular fase" className={'flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-2xl text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-blue-500 '+playerMuted} aria-label="Pular fase" onClick={()=>update((c,n)=>moveHybridClock(c,plan,1,n,phase?.id??''))}><span className="guided-control-secondary"><SkipForward aria-hidden="true" className="size-6"/></span></button></div></footer>
 {guideOpen&&<div className="hiit-setup-sheet-backdrop" onKeyDown={e=>{if(e.key==='Escape')closeGuide()}}><section ref={guideDialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Guia do exercício" className="hiit-setup-sheet hiit-player-guide"><div className="hiit-sheet-handle" aria-hidden="true"><span/></div><header className="hiit-sheet-header"><div><h2>Guia do exercício</h2><p>{phase.name}</p></div><button type="button" aria-label="Fechar guia" className="hiit-sheet-close" onClick={closeGuide} data-modal-initial-focus><X className="size-5"/></button></header><div className="hiit-sheet-content hiit-player-guide-content"><section><h3>Técnica</h3><p>{phase.instruction}</p></section><section className="hiit-player-guide-safety"><h3>Orientações de segurança</h3><p>{safety}</p></section><section><h3>Créditos</h3>{phase.movement?.media&&<p>{phase.movement.media.credit}</p>}{phase.movement?.media?.approximate&&<p>{phase.movement.media.approximate}</p>}{phase.movement?.media?.fallback&&<p>Reserva: {phase.movement.media.fallback.credit}</p>}<p>Orientação gravada Elyvox · Fenrir, português brasileiro.</p></section><p className="hiit-guide-reminder">O treino está pausado. Retome quando estiver pronto.</p></div><footer className="hiit-sheet-footer p-4"><button type="button" className="hiit-glass-primary hiit-setup-start" onClick={closeGuide}>Concluir</button></footer></section></div>}
 </>:null}
 {screen==='summary'?<section className={'rounded-3xl border p-5 '+panel}><Check className="mx-auto size-14 rounded-full bg-green-100 p-3 text-green-700"/><h1 className="mt-3 text-center text-3xl font-bold">Treino finalizado</h1><div className="my-5 grid grid-cols-3 text-center"><div><b>{format(elapsed)}</b><p>Tempo realizado</p></div><div><b>{clock.completedWork.length}/14</b><p>Estações</p></div><div><b>{calories?calories.join('–'):'—'}</b><p>kcal est.</p></div></div><label className="block font-semibold">Esforço percebido: {effort??'não informado'}<input aria-label="Esforço percebido" className="mt-3 block min-h-11 w-full accent-blue-600" type="range" min="1" max="10" value={effort??5} onChange={e=>setEffort(Number(e.target.value))}/></label><div className="flex justify-between text-xs opacity-70"><span>1 · leve</span><span>10 · máximo</span></div><button className={button+' mt-6 w-full bg-blue-600 text-white'} onClick={save}>Salvar sessão</button><button className={button+' mt-2 w-full'} onClick={()=>setConfirmEnd(true)}>Voltar sem salvar</button></section>:null}
 {screen==='saved'?<section className={'rounded-3xl border p-5 '+panel}><SavedTimedSummary metrics={{...timedExecutionTotals(clock),completed:clock.completedWork.length,planned:GARMIN_STATIONS,effort,calories,partial:clock.completedWork.length!==GARMIN_STATIONS||clock.index!==plan.length}} dark={dark} title="Sessão salva neste aparelho"/><p>Histórico: {user?readGarminHistory(localStorage,user).length:0} sessão(ões)</p><button className={button} onClick={back}>Voltar à ficha</button></section>:null}
 {preview&&<div ref={previewDialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={'Técnica: '+preview.name} className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"><section className={'max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 '+panel}><h2 className="font-bold">{preview.name}</h2><Media move={preview} running={false} preview/><p className="mt-3">{preview.instruction}</p>{preview.media&&<p className="mt-2 text-xs">{preview.media.credit}</p>}{preview.media?.approximate&&<><p role="note" className="mt-2 rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900">{preview.media.approximate}</p>{preview.media.fallback&&<figure className="mt-3"><img className="w-full max-h-40 object-contain" src={preview.media.fallback.poster} alt="Referência da posição cruzada correta"/><figcaption className="text-xs">{preview.media.fallback.credit}</figcaption></figure>}</>}<button className={button+' mt-4 w-full bg-blue-600 text-white'} onClick={closePreview} data-modal-initial-focus>Fechar</button></section></div>}
 {confirmEnd&&<div ref={exitDialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Confirmar saída" className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4"><section className={'rounded-3xl border p-5 '+panel}><h2 className="font-bold">{screen==='summary'?'Descartar sessão?':'Encerrar treino?'}</h2><button className={button+' mt-3 bg-blue-600 text-white'} onClick={()=>{setConfirmEnd(false);screen==='summary'?back():setScreen('summary')}}>Confirmar</button><button className={button} data-modal-initial-focus onClick={()=>setConfirmEnd(false)}>Cancelar</button></section></div>}
 {error&&<p role="alert" className="text-red-600">{error}</p>}</main>
}
