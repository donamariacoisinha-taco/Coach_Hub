import React, { useEffect, useRef, useState } from 'react';
import type { HybridPhase } from '../../domain/workout/hybrid15';
import { GYMPLAN_CREDIT, isApprovedGymPlanVideo, approvedGymPlanLocalMedia } from '../../lib/exercises/gymPlanMedia';
import Hybrid15Demonstration from './Hybrid15Demonstration';
import {TimedMediaCaption} from './TimedWorkoutLayout';
import {requestMediaPlayback,stopMediaPlayback} from './guardedMediaPlayback';

import { videoForPhase, originalHybridVideoForPhase, backpackReferenceForPhase } from '../../domain/workout/hybrid15Media';
export { videoForPhase } from '../../domain/workout/hybrid15Media';
interface MediaProps {
  phase: HybridPhase;
  running: boolean;
  resumePosition?: number;
  dark?: boolean;
  narration: boolean;
  compact?: boolean;
  detailsHost?: HTMLElement|null;
  onNarrationChange: (enabled: boolean) => void;
  onVideoProgress: (id: string, elapsed: number, ended: boolean) => void;
}

function NarratedVideo({ phase, running, narration, onNarrationChange, onVideoProgress, src, resumePosition, dark = false, compact=false, detailsHost }: MediaProps & {src:string}) {
  const ref = useRef<HTMLVideoElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const voiceBlocked=useRef(false);
  const voiceSrc = originalHybridVideoForPhase(phase)?.replace('/hybrid15-media/','/hybrid15-audio/natural-v1/').replace('.mp4','.mp3');
  const [activeSrc,setActiveSrc] = useState(src);
  const fallbackPosition = useRef<number|null>(resumePosition!==undefined&&resumePosition>0?resumePosition:null);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [buffering, setBuffering] = useState(true);

  const syncVoice=()=>{
    const audio=voice.current,video=ref.current;
    if(!audio||!video)return;
    if(!narration||!running||failed||video.paused||video.seeking||video.readyState<3||video.ended){stopMediaPlayback(audio);return;}
    if(audio.readyState>=1&&Math.abs(audio.currentTime-video.currentTime)>.3)audio.currentTime=video.currentTime;
    if(audio.paused&&!voiceBlocked.current)void requestMediaPlayback(audio).catch(error=>{if(error instanceof DOMException&&error.name==='NotAllowedError'){voiceBlocked.current=true;onNarrationChange(false);}});
  };
  useEffect(()=>{const audio=voice.current,video=ref.current;return()=>{stopMediaPlayback(audio);stopMediaPlayback(video)}},[]);
  useEffect(() => {
    const video = ref.current;
    if (!video || failed) return;
    let active = true;
    video.muted = !!voiceSrc || !narration;
    if (!running) { stopMediaPlayback(voice.current); stopMediaPlayback(video); return; }
    if(!narration){stopMediaPlayback(voice.current);voiceBlocked.current=false;} else syncVoice();
    if (video.ended) { onVideoProgress(phase.id,video.currentTime,true); return; }
    const play = async () => {
      try {
        const played=await requestMediaPlayback(video);
        if (active&&played) {setBlocked(false);syncVoice();}
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        if (narration) {
          // Mobile browsers may deny autoplay with audio; continue silently until a tap.
          video.muted = true;
          onNarrationChange(false);
          try {
            const played=await requestMediaPlayback(video);
            if (active&&played) setBlocked(false);
          } catch { if (active) setBlocked(true); }
        } else setBlocked(true);
      }
    };
    void play();
    return () => { active = false; };
  }, [running, narration, failed, activeSrc, onNarrationChange, onVideoProgress, phase.id]);

  const toggleNarration = () => {
    const video = ref.current;
    if (!video) return;
    const enabled = !narration;
    video.muted = !!voiceSrc || !enabled;
    if(!enabled)stopMediaPlayback(voice.current); else if(running&&voice.current){voice.current.currentTime=video.currentTime;void requestMediaPlayback(voice.current,true).catch(()=>{});}
    onNarrationChange(enabled);
    if (running) {
      void requestMediaPlayback(video,true).then(played=>{if(played)setBlocked(false)}).catch(() => {
        video.muted = true;
        onNarrationChange(false);
        setBlocked(true);
      });
    }
  };
  const retry = () => {
    const video = ref.current;
    if (!video || !running) return;
    if (failed) {
      setBuffering(true);
      video.load();
      setFailed(false);
    }
    void requestMediaPlayback(video,true).then(played=>{if(played)setBlocked(false)}).catch(() => setBlocked(true));
  };

  const backpackReference = backpackReferenceForPhase(phase);
  const staticReference = !!backpackReference && (activeSrc===backpackReference || activeSrc===originalHybridVideoForPhase(phase));
  const poster = staticReference ? '/hybrid15-media/remada-mochila-reference-v1-poster.webp' : activeSrc.replace(/-\d+s\.mp4$/, '-poster.webp');
  const isPexels = activeSrc.includes('flexao-inclinada-pexels-v1-');
  const isOwnGym = activeSrc.includes('dead-bug-owngym-v1-') || activeSrc.includes('panturrilha-owngym-v1-');
  const isMobility = activeSrc.includes('mobilidade-shared-v4-');
  const widePosterior = activeSrc === '/hybrid15-media/posterior-wide-v2-30s.mp4';
  const isBackpack3d = activeSrc.includes('remada-mochila-rocketbox-v1-');
  const handleError = () => {
    stopMediaPlayback(voice.current);stopMediaPlayback(ref.current);
    const original = originalHybridVideoForPhase(phase);
    const fallback = backpackReference && activeSrc!==backpackReference && activeSrc!==original ? backpackReference : original;
    if(fallback && activeSrc !== fallback) {
      const position = ref.current?.currentTime;
      fallbackPosition.current = fallbackPosition.current??(Number.isFinite(position) ? position! : 0);
      setActiveSrc(fallback);
      setBuffering(true); setBlocked(false); setFailed(false);
      return;
    }
    setFailed(true); setBlocked(false); setBuffering(false);
  };
  const tone = dark ? 'text-[#F4F8FE] border-[#243248] bg-[#152133]' : 'text-[#111E33] border-[#E1E7F0] bg-white';
  return <figure aria-label={'Demonstração visual: ' + phase.name} className={'hybrid-video-figure m-0 overflow-hidden rounded-[1.65rem] border ' + tone}>
    <div className="hybrid-video-surface" data-framing={widePosterior ? 'wide' : undefined} style={widePosterior ? undefined : {backgroundImage:`url(${poster})`}}>
      {!widePosterior && <div className="hybrid-video-backdrop" aria-hidden="true" style={{backgroundImage:`url(${poster})`}}/>}
      <audio ref={voice} src={voiceSrc} preload="auto" hidden aria-hidden="true" onLoadedMetadata={syncVoice} onError={()=>onNarrationChange(false)}/>
      <video ref={ref} aria-label={(staticReference?'Narração sincronizada: ':'Vídeo: ') + phase.name} src={activeSrc} poster={poster} muted={!!voiceSrc || !narration} playsInline preload="auto"
        className={'hybrid-video-element ' + (failed ? 'hidden' : staticReference?'opacity-0 pointer-events-none':'')}
        onError={handleError}
        onLoadedMetadata={e=>{if(fallbackPosition.current!==null){e.currentTarget.currentTime=Math.min(fallbackPosition.current,e.currentTarget.duration||phase.seconds);fallbackPosition.current=null;}}}
        onWaiting={() => {stopMediaPlayback(voice.current);setBuffering(true);}}
        onPlaying={() => { setBlocked(false); setBuffering(false); syncVoice(); }}
        onTimeUpdate={e => {if(fallbackPosition.current!==null||e.currentTarget.seeking)return;syncVoice();onVideoProgress(phase.id, e.currentTarget.currentTime, false);}}
        onPause={e => {stopMediaPlayback(voice.current);if(fallbackPosition.current!==null||e.currentTarget.seeking)return;onVideoProgress(phase.id, e.currentTarget.currentTime, false);}}
        onEnded={e => {stopMediaPlayback(voice.current);onVideoProgress(phase.id, e.currentTarget.currentTime, true);}}
      />
      {staticReference && <img src={poster} alt="Posições de referência da remada com mochila: braços estendidos e cotovelos para trás, mantendo o tronco inclinado" className="hybrid-video-element"/>}
      {!failed && <span className={compact?"guided-media-source-label sr-only":"hybrid-video-badge"}><span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-300"/>{staticReference?(compact?'POSIÇÕES NARRADAS · IA':'POSIÇÕES NARRADAS'):isBackpack3d?'ANIMAÇÃO 3D':'VÍDEO GUIADO'}</span>}
      {failed && <p role="alert" className={'hybrid-video-notice ' + tone}>{staticReference?'Não foi possível carregar a narração.':'Não foi possível carregar o vídeo.'} O cronômetro está aguardando a reprodução. Tente carregar novamente ou pule a fase.</p>}
      {running && buffering && !failed && !blocked && <p role="status" className={'hybrid-video-notice ' + tone}>{staticReference?'Carregando narração…':'Carregando vídeo…'} O cronômetro aguarda a reprodução.</p>}
      {compact&&(blocked||failed)&&<button type="button" disabled={!running} onClick={retry} className={'absolute z-[4] left-2 top-14 rounded-xl px-3 min-h-11 border font-semibold '+tone}>{failed?'Tentar carregar vídeo':'Reproduzir vídeo'}</button>}
    </div>
    <TimedMediaCaption compact={compact} host={detailsHost} className="hybrid-video-caption"><span>{staticReference?'Posições de referência · imagem fixa · narração sincronizada · geradas por IA':'Vídeo narrado · tempo sincronizado'}{isPexels&&<> · <a href="https://www.pexels.com/video/a-woman-doing-push-ups-on-the-wooden-bench-8402109/" target="_blank" rel="noreferrer" className="underline">Vídeo: RDNE Stock Project / Pexels</a></>}{isOwnGym&&<> · Animação 3D anatômica: <a href="https://assets.owngym.app/developers/" target="_blank" rel="noreferrer" className="underline">OwnGym exercise library</a> / <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a> · {activeSrc.includes('panturrilha-owngym')?'GIF convertido, ampliado e espelhado para o segundo lado':'GIF convertido, desacelerado e ampliado'}</>}{isBackpack3d&&<> · Animação 3D original: <a href="https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04" target="_blank" rel="noreferrer" className="underline">Kyron / Microsoft Rocketbox</a> / <a href="/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt" target="_blank" rel="noreferrer" className="underline">MIT</a> · Voz original reeditada com pausas</>}{isMobility&&<> · <a href="https://www.pexels.com/video/woman-warming-up-6525515/" target="_blank" rel="noreferrer" className="underline">Vídeo: Polina Tankilevitch / Pexels</a></>}</span>{!compact&&<button type="button" aria-pressed={narration} onClick={toggleNarration} disabled={failed} className={'hiit-glass-control min-h-11 rounded-full px-3 text-xs font-semibold disabled:opacity-50 ' + tone}>{narration ? 'Silenciar narração' : 'Ativar narração'}</button>}{!compact&&(blocked || failed) && <button type="button" disabled={!running} onClick={retry} className={'hiit-glass-control min-h-11 rounded-full px-3 text-xs font-semibold disabled:opacity-50 ' + tone}>{failed ? (staticReference?'Tentar carregar narração':'Tentar carregar vídeo') : (staticReference?'Reproduzir narração':'Reproduzir vídeo')}</button>}</TimedMediaCaption>
  </figure>;
}

function SilentGymPlanVideo({phase,running,dark=false,compact=false,detailsHost}: Pick<MediaProps,'phase'|'running'|'dark'|'compact'|'detailsHost'>) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed,setFailed] = useState(false);
  const [blocked,setBlocked] = useState(false);
  const [remote,setRemote] = useState(false);
  const original = phase.gymPlanOption?.video;
  const local = approvedGymPlanLocalMedia(original);
  const source = !remote && local ? local.video : original;
  useEffect(()=>{
    const video=ref.current;
    if (!video||failed) return;
    if (!running) {stopMediaPlayback(video);return;}
    let active=true;
    void requestMediaPlayback(video).then(played=>{if(active&&played)setBlocked(false);}).catch(()=>{if(active)setBlocked(true);});
    return ()=>{active=false;};
  },[running,source,failed]);
  useEffect(()=>{const video=ref.current;return()=>stopMediaPlayback(video)},[]);
  const tone=dark?'text-[#F4F8FE] border-[#243248] bg-[#152133]':'text-[#111E33] border-[#E1E7F0] bg-white';
  return <figure aria-label={'Demonstração visual: '+phase.name} className={'hybrid-video-figure m-0 overflow-hidden rounded-[1.65rem] border '+tone}>
    <div className="hybrid-video-surface">
      {!failed&&isApprovedGymPlanVideo(original)&&<video ref={ref} aria-label={'Vídeo sem narração: '+phase.name} src={source} poster={local?.poster} muted loop playsInline preload="metadata" className="hybrid-video-element" onError={()=>{stopMediaPlayback(ref.current);if(local&&!remote){setRemote(true);setBlocked(false);}else setFailed(true);}} />}
      {!failed&&<span className={compact?"guided-media-source-label sr-only":"hybrid-video-badge"}>SEM NARRAÇÃO</span>}
      {failed&&<p role="status" className={'hybrid-video-notice '+tone}>Vídeo indisponível. Siga apenas a técnica descrita se já conhece o exercício ou pule a fase.</p>}
      {blocked&&!failed&&running&&<button type="button" className={'hybrid-video-notice '+tone} onClick={()=>{const video=ref.current;if(video)void requestMediaPlayback(video,true).then(played=>{if(played)setBlocked(false)}).catch(()=>setBlocked(true));}}>Reproduzir demonstração</button>}
    </div>
    <TimedMediaCaption compact={compact} host={detailsHost} className="hybrid-video-caption"><span>Vídeo em loop · sem narração · cronômetro independente. <a className="underline" href={GYMPLAN_CREDIT.url} target="_blank" rel="noreferrer">GymPlan / namnq</a> · <a className="underline" href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0</a></span></TimedMediaCaption>
  </figure>;
}
export default function Hybrid15Media(props: MediaProps) {
  if (props.phase.gymPlanOption) return <div key={props.phase.id}><SilentGymPlanVideo phase={props.phase} running={props.running} dark={props.dark} compact={props.compact} detailsHost={props.detailsHost}/></div>;
  const src = videoForPhase(props.phase);
  if (!src) return <Hybrid15Demonstration phase={props.phase} />;
  return <div key={props.phase.id}><NarratedVideo {...props} src={src} /></div>;
}
