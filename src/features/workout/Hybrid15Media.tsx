import React, { useEffect, useRef, useState } from 'react';
import type { HybridPhase } from '../../domain/workout/hybrid15';
import Hybrid15Demonstration from './Hybrid15Demonstration';

export const HYBRID_VIDEO_FILES: Readonly<Record<string, string>> = {
  "warm-1": "flow-marcha-no-lugar-narrado.mp4",
  "warm-3": "flow-passo-lateral-narrado.mp4",
  "station-1": "flow-agachamento-cadeira-narrado.mp4",
  "station-2": "flow-flexao-inclinada-narrado.mp4",
  "station-3": "flow-remada-mochila-narrado.mp4",
  "station-4": "flow-marcha-rapida-narrado.mp4",
  "cool-1": "flow-panturrilha-narrado.mp4"
};
export function videoForPhase(phase: HybridPhase): string | undefined {
  const key = phase.kind === 'work' ? 'station-' + phase.station : phase.id;
  const file = HYBRID_VIDEO_FILES[key];
  return file ? '/hybrid15-media/' + file : undefined;
}
interface MediaProps {
  phase: HybridPhase;
  running: boolean;
  narration: boolean;
  onNarrationChange: (enabled: boolean) => void;
}

function NarratedVideo({ phase, running, narration, onNarrationChange, src }: MediaProps & {src:string}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || failed) return;
    let active = true;
    video.muted = !narration;
    if (!running) { video.pause(); return; }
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
  }, [running, narration, failed, onNarrationChange]);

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
      video.load();
      setFailed(false);
    }
    void video.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
  };

  return <figure aria-label={'Demonstração visual: ' + phase.name} className="m-0 rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
    <figcaption className="mb-2 text-xs font-semibold text-slate-700">Demonstração em vídeo · {phase.name}</figcaption>
    <video ref={ref} aria-label={'Vídeo: ' + phase.name} src={src} muted={!narration} loop playsInline preload="auto"
      className={'mx-auto block w-full max-h-[min(42dvh,300px)] rounded-xl bg-white object-contain ' + (failed ? 'hidden' : '')}
      onError={() => { setFailed(true); setBlocked(false); }}
      onPlaying={() => { setBlocked(false); }}
    />
    {failed && <p role="alert" className="my-2 text-sm text-slate-700">Não foi possível carregar a demonstração. Siga as instruções abaixo.</p>}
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
