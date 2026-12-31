import React,{useEffect,useRef,useState} from 'react';
import {Play} from 'lucide-react';
import {TimedMediaCaption} from './TimedWorkoutLayout';
import type {FuncionalExercise,FuncionalPhase} from '../../domain/workout/funcional15';
import {GYMPLAN_CHOICES,GYMPLAN_MOBILITY,GYMPLAN_SOURCE} from '../../domain/workout/gymplan15';

const gymplanMovement=(id?:string)=>[...GYMPLAN_CHOICES,...GYMPLAN_MOBILITY].find(e=>e.id===id);
function GymPlanCredit({still=false}:{still?:boolean}){
  return <>{still?'Imagem de referência':'Vídeo demonstrativo gerado por IA'} · <a href={GYMPLAN_SOURCE} target="_blank" rel="noreferrer" className="underline">GymPlan / namnq</a> · <a href="/gymplan15-media/LICENSE-GymPlan-CC0.txt" target="_blank" rel="noreferrer" className="underline">CC0</a></>;
}

/** Recovery is a genuine pause. The upcoming movement is previewed with its still poster only. */
function GymPlanRecovery({nextPhase,dark}:{nextPhase?:FuncionalPhase;dark:boolean}){
  const next=gymplanMovement(nextPhase?.movement?.id);
  const [failedPoster,setFailedPoster]=useState<string>();
  const tone=dark?'bg-[#152133] text-[#9BAEC9] border-[#243248]':'bg-white text-slate-600 border-[#E1E7F0]';
  const headingTone=dark?'text-[#F4F8FE]':'text-[#111E33]';
  const hasPoster=Boolean(next?.image_url&&failedPoster!==next.image_url);
  return <section data-testid="gymplan-recovery-preview" data-has-next={Boolean(next)} aria-label="Recuperação e próxima fase" className={'gymplan-recovery rounded-[1.65rem] border '+tone}>
    {next&&<figure className="gymplan-recovery-next">
      <div className="gymplan-recovery-visual" data-has-poster={hasPoster}>
        {hasPoster&&<img src={next.image_url} alt={'Prévia estática: '+next.name} onError={()=>setFailedPoster(next.image_url)} decoding="async" className="gymplan-recovery-poster"/>}
        <div className="gymplan-recovery-meta"><p className="gymplan-recovery-label">A seguir</p>{nextPhase&&<span aria-label={'Duração: '+nextPhase.seconds+' segundos'} className="gymplan-recovery-duration">{Math.floor(nextPhase.seconds/60)}:{String(nextPhase.seconds%60).padStart(2,'0')}</span>}</div>
      </div>
      <figcaption><p className={'gymplan-recovery-name '+headingTone}>{next.name}</p></figcaption>
    </figure>}
    <div className="gymplan-recovery-copy">
      <p className={'gymplan-recovery-title '+headingTone}>Recupere o fôlego</p>
      <p className="mt-1 text-xs sm:text-sm">Respire com calma. Prepare-se sem iniciar o próximo exercício. Pause se precisar.</p>
    </div>
  </section>;
}

/** Before the timer starts, show the original reviewed video and movement guidance. */
export function GymPlan15Preview({exercise}:{exercise:FuncionalExercise}){
  const movement=gymplanMovement(exercise.id);
  const [failed,setFailed]=useState(false);
  if(!movement)return <p role="alert" className="text-sm text-slate-700">Demonstração indisponível.</p>;
  return <section data-testid="gymplan-exercise-preview" className="gymplan-exercise-preview">
    <figure className="gymplan-preview-figure">
      <div className="gymplan-preview-stage">
        {failed?<img alt={'Referência: '+movement.name} src={movement.image_url} className="h-full w-full object-contain"/>:
        <video aria-label={'Vídeo: '+movement.name} src={movement.video_url} poster={movement.image_url} controls muted loop playsInline tabIndex={0} preload="metadata" className="h-full w-full object-contain" onError={()=>setFailed(true)}/>}
      </div>
      <figcaption className="gymplan-preview-credit"><GymPlanCredit still={failed}/></figcaption>
    </figure>
    {failed&&<p role="status" className="text-xs text-slate-600">Vídeo indisponível; consulte a imagem de referência e a técnica abaixo.</p>}
    <dl className="gymplan-preview-facts">
      <div><dt>Equipamento</dt><dd>{movement.equipment||'Peso corporal'}</dd></div>
      <div><dt>Impacto</dt><dd>{movement.impact||'Não informado'}</dd></div>
    </dl>
    <section className="gymplan-preview-instructions"><h3>Como executar</h3><p>{movement.instructions}</p><h3>Técnica e adaptações</h3><p>{movement.technical_tips}</p></section>
  </section>;
}

/** Only the reviewed GymPlan files may ever appear in this player. */
export function GymPlan15Media({phase,running,dark=false,nextPhase,compact=false,detailsHost}:{phase:FuncionalPhase;running:boolean;dark?:boolean;nextPhase?:FuncionalPhase;compact?:boolean;detailsHost?:HTMLElement|null}){
  const movement=gymplanMovement(phase.movement?.id);
  const ref=useRef<HTMLVideoElement>(null);
  const [failed,setFailed]=useState(false);
  const [blocked,setBlocked]=useState(false);
  const [reduced,setReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true);
  const [requested,setRequested]=useState(false);
  const playback=!reduced||requested;
  useEffect(()=>{
    const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if(!media)return;
    const listener=()=>setReduced(media.matches);
    media.addEventListener?.('change',listener);
    return()=>media.removeEventListener?.('change',listener);
  },[]);
  useEffect(()=>{
    const video=ref.current;
    if(!video||failed)return;
    if(!running||!playback){video.pause();return;}
    let active=true;
    video.play()?.catch(()=>{if(active)setBlocked(true);});
    return()=>{active=false;};
  },[running,playback,failed]);
  const play=()=>{setRequested(true);setBlocked(false);ref.current?.play()?.catch(()=>setBlocked(true));};
  const tone=dark?'bg-[#152133] text-[#9BAEC9] border-[#243248]':'bg-white text-slate-600 border-[#E1E7F0]';
  if(!movement)return <GymPlanRecovery nextPhase={nextPhase} dark={dark}/>;
  return <figure className={'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[1.65rem] border '+tone}>
    <div className={compact?"relative min-h-0 flex-1 w-full overflow-hidden":"relative aspect-[4/3] w-full shrink-0 overflow-hidden"} style={{background:'#161b23'}}>
      {failed?<img alt={'Referência: '+phase.name} src={movement.image_url} className="h-full w-full object-contain"/>:
        <video ref={ref} aria-label={'Demonstração: '+phase.name} src={movement.video_url} poster={movement.image_url} muted loop playsInline preload={playback?'auto':'metadata'} className="h-full w-full object-contain" onError={()=>setFailed(true)} onPlaying={()=>setBlocked(false)}/>}
      {!failed&&running&&(!playback||blocked)&&<button type="button" className="absolute inset-0 m-auto flex h-11 w-fit items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm" onClick={play}><Play aria-hidden="true" className="size-4"/>Reproduzir demonstração</button>}
      {!failed&&(compact||running&&playback&&!blocked)&&<span aria-hidden={compact?undefined:true} className={compact?"guided-media-source-label sr-only":"absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#09111E]/90 px-2 py-1 text-[10px] font-bold text-white"}><span className="size-1.5 rounded-full bg-emerald-300"/>{compact?(running&&playback&&!blocked?'EM LOOP · IA':'DEMONSTRAÇÃO · IA'):'EM LOOP'}</span>}
      {compact&&failed&&<span className="timed-media-type-badge guided-media-source-label sr-only">IMAGEM DE REFERÊNCIA · IA</span>}
    </div>
    <TimedMediaCaption compact={compact} host={detailsHost} className="min-h-9 shrink-0 px-3 py-2 text-center text-[11px] leading-tight">
      <GymPlanCredit still={failed}/>
    </TimedMediaCaption>
  </figure>;
}
