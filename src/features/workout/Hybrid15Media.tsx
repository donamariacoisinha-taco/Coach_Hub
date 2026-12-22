import React, { useEffect, useRef, useState } from 'react';
import type { HybridPhase } from '../../domain/workout/hybrid15';
import Hybrid15Demonstration from './Hybrid15Demonstration';

import { videoForPhase } from '../../domain/workout/hybrid15Media';
export { videoForPhase } from '../../domain/workout/hybrid15Media';
interface MediaProps {
  phase: HybridPhase;
  running: boolean;
  narration: boolean;
  onNarrationChange: (enabled: boolean) => void;
  onVideoProgress: (id: string, elapsed: number, ended: boolean) => void;
}

function NarratedVideo({ phase, running, narration, onNarrationChange, onVideoProgress, src }: MediaProps & {src:string}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [buffering, setBuffering] = useState(true);

  useEffect(() => {
    const video = ref.current;
    if (!video || failed) return;
    let active = true;
    video.muted = !narration;
    if (!running) { video.pause(); return; }
    if (video.ended) { onVideoProgress(phase.id,video.currentTime,true); return; }
    const play = async () => {
      try {
        await video.play();
        if (active) setBlocked(false);
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        if (narration) {
          // Mobile browsers may deny autoplay with audio; continue silently until a tap.
          video.muted = true;
          onNarrationChange(false);
          try {
            await video.play();
            if (active) setBlocked(false);
          } catch { if (active) setBlocked(true); }
        } else setBlocked(true);
      }
    };
    void play();
    return () => { active = false; };
  }, [running, narration, failed, onNarrationChange, onVideoProgress, phase.id]);

  const toggleNarration = () => {
    const video = ref.current;
    if (!video) return;
    const enabled = !narration;
    video.muted = !enabled;
    onNarrationChange(enabled);
    if (running) {
      void video.play().then(() => setBlocked(false)).catch(() => {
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
    void video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  };

  return <figure aria-label={'Demonstração visual: ' + phase.name} className="m-0 rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
    <figcaption className="mb-2 text-xs font-semibold text-slate-700">Demonstração em vídeo · {phase.name}</figcaption>
    <video ref={ref} aria-label={'Vídeo: ' + phase.name} src={src} muted={!narration} playsInline preload="auto"
      className={'mx-auto block w-full max-h-[min(42dvh,300px)] rounded-xl bg-white object-contain ' + (failed ? 'hidden' : '')}
      onError={() => { setFailed(true); setBlocked(false); setBuffering(false); }}
      onWaiting={() => setBuffering(true)}
      onPlaying={() => { setBlocked(false); setBuffering(false); }}
      onTimeUpdate={e => onVideoProgress(phase.id, e.currentTarget.currentTime, false)}
      onPause={e => onVideoProgress(phase.id, e.currentTarget.currentTime, false)}
      onEnded={e => onVideoProgress(phase.id, e.currentTarget.currentTime, true)}
    />
    {failed && <p role="alert" className="my-2 text-sm text-slate-700">Não foi possível carregar o vídeo. O cronômetro está aguardando a reprodução. Tente carregar novamente ou pule a fase.</p>}
    {running && buffering && !failed && !blocked && <p role="status" className="my-2 text-xs text-slate-600">Carregando vídeo… O cronômetro aguarda a reprodução.</p>}
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
      {!failed && <button type="button" aria-pressed={narration} onClick={toggleNarration} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">{narration ? 'Silenciar narração' : 'Ativar narração'}</button>}
      {(blocked || failed) && <button type="button" disabled={!running} onClick={retry} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 disabled:opacity-50">{failed ? 'Tentar carregar vídeo' : 'Reproduzir vídeo'}</button>}
    </div>
  </figure>;
}

export default function Hybrid15Media(props: MediaProps) {
  const src = videoForPhase(props.phase);
  if (!src) return <Hybrid15Demonstration phase={props.phase} />;
  return <div key={props.phase.id}><NarratedVideo {...props} src={src} /></div>;
}
