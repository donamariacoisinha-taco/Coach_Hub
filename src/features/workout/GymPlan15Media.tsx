import React,{useEffect,useRef,useState} from 'react';
import {Play} from 'lucide-react';
import type {FuncionalPhase} from '../../domain/workout/funcional15';
import {GYMPLAN_CHOICES,GYMPLAN_MOBILITY,GYMPLAN_SOURCE} from '../../domain/workout/gymplan15';

/** Only the reviewed GymPlan files may ever appear in this player. Rest has no exercise demo. */
export function GymPlan15Media({phase,running,dark=false}:{phase:FuncionalPhase;running:boolean;dark?:boolean}){
  const movement=[...GYMPLAN_CHOICES,...GYMPLAN_MOBILITY].find(e=>e.id===phase.movement?.id);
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
  if(!movement)return <section className={'grid h-full place-items-center rounded-[1.65rem] border p-5 text-center '+tone}><div><p className="text-2xl font-bold">Recupere o fôlego</p><p className="mt-2 text-sm">Respire e prepare a próxima estação.</p></div></section>;
  return <figure className={'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[1.65rem] border '+tone}>
    <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden" style={{background:'#161b23'}}>
      {failed?<img alt={'Referência: '+phase.name} src={movement.image_url} className="h-full w-full object-contain"/>:
        <video ref={ref} aria-label={'Demonstração: '+phase.name} src={movement.video_url} poster={movement.image_url} muted loop playsInline preload={playback?'auto':'metadata'} className="h-full w-full object-contain" onError={()=>setFailed(true)} onPlaying={()=>setBlocked(false)}/>}
      {!failed&&running&&(!playback||blocked)&&<button type="button" className="absolute inset-0 m-auto flex h-11 w-fit items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-slate-900 shadow-sm" onClick={play}><Play aria-hidden="true" className="size-4"/>Reproduzir demonstração</button>}
      {!failed&&running&&playback&&!blocked&&<span aria-hidden="true" className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#09111E]/90 px-2 py-1 text-[10px] font-bold text-white"><span className="size-1.5 rounded-full bg-emerald-300"/>EM LOOP</span>}
    </div>
    <figcaption className="min-h-9 shrink-0 px-3 py-2 text-center text-[11px] leading-tight">
      {failed?'Imagem de referência':'Vídeo demonstrativo gerado por IA'} · <a href={GYMPLAN_SOURCE} target="_blank" rel="noreferrer" className="underline">GymPlan / namnq</a> · <a href="/gymplan15-media/LICENSE-GymPlan-CC0.txt" target="_blank" rel="noreferrer" className="underline">CC0</a>
    </figcaption>
  </figure>;
}
