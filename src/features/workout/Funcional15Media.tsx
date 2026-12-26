import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../../types';
import { enrichFuncionalExercise, type FuncionalPhase } from '../../domain/workout/funcional15';
import { Hiit15Media } from './Hiit15Media';

export const FUNCIONAL_IMAGE_FILES = ['high-knees', 'push-up', 'hip-hinge', 'cross-crunch', 'pike-push-up', 'childs-pose'] as const;
type Demo = { url: string; kind: 'image' | 'video'; source: 'local' | 'catalog' | 'existing'; poster?: string };
const version = '?v=realistic-20261226';
const imagePath = (id: string) => '/funcional15-media/' + id + '.webp' + version;
const allowedUrl = (url: unknown): url is string => typeof url === 'string' && /^(?:https?:\/\/[^\s/]+|\/(?!\/))/.test(url) && !/\s/.test(url);
const nativeVideo = (url: unknown): url is string => allowedUrl(url) && /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url);

/** Prefer the six dedicated original stills and never map approximate movement names to them. */
export function funcionalMediaCandidates(phase: FuncionalPhase, catalog: readonly Exercise[]): Demo[] {
  if (!phase.movement) return [];
  const movement = enrichFuncionalExercise(phase.movement, catalog);
  const id = FUNCIONAL_IMAGE_FILES.find(file => movement.id === 'funcional15:' + file);
  const local = id ? imagePath(id) : undefined;
  const images = [movement.image_url, movement.thumbnail_url].filter(allowedUrl);
  const result: Demo[] = [];
  if (local) result.push({ url: local, kind: 'image', source: 'local' });
  for (const url of images) result.push({ url, kind: 'image', source: 'catalog' });
  if (nativeVideo(movement.video_url)) result.push({ url: movement.video_url, kind: 'video', source: 'catalog', poster: local || images[0] });
  if (id === 'high-knees') result.push({ url: '/hiit15-media/high-knees.mp4?v=3d-20261226', kind: 'video', source: 'existing', poster: local });
  return result.filter((item, index) => result.findIndex(other => other.url === item.url) === index);
}

function MovementMedia({ phase, running, catalog }: { phase: FuncionalPhase; running: boolean; catalog: readonly Exercise[] }) {
  const candidates = useMemo(() => funcionalMediaCandidates(phase, catalog), [phase, catalog]);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const [videoRequested, setVideoRequested] = useState(false);
  const [playBlocked, setPlayBlocked] = useState(false);
  const playable = candidates.find(c => c.kind === 'video' && !failed.has(c.url));
  const still = candidates.find(c => c.kind === 'image' && !failed.has(c.url));
  // Motion is opt-in and never needed to keep the timer working.
  const media = videoRequested && playable ? playable : still;
  const videoRef = useRef<HTMLVideoElement>(null);
  const isVideo = media?.kind === 'video';
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isVideo) return;
    if (!running) { video.pause(); return; }
    let active = true;
    void video.play()?.catch(() => { if (active) setPlayBlocked(true); });
    return () => { active = false; };
  }, [isVideo, media?.url, running, videoRequested]);
  const fail = (url: string) => setFailed(current => new Set([...current, url]));
  return <figure className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50">
    <div className="relative min-h-0 flex-1 overflow-hidden">
      {media?.kind === 'image' ? <img key={media.url} src={media.url} alt={'Demonstração: ' + phase.name} className="h-full w-full object-contain" referrerPolicy="no-referrer" onError={() => fail(media.url)} /> :
       media?.kind === 'video' ? <video key={media.url} ref={videoRef} muted loop playsInline src={media.url} poster={media.poster} className="h-full w-full object-contain" aria-label={'Demonstração: ' + phase.name} onError={() => fail(media.url)} onPlaying={() => setPlayBlocked(false)} /> :
       <div className="grid h-full place-items-center px-4 text-center text-sm text-slate-600">{playable ? 'Vídeo disponível. Toque em Vídeo para ver a execução.' : 'Imagem indisponível. Siga a descrição e a técnica do exercício.'}</div>}
      {playBlocked && isVideo && running && <button type="button" className="absolute inset-0 m-auto h-11 w-fit rounded-full bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm" onClick={() => { void videoRef.current?.play()?.catch(() => setPlayBlocked(true)); }}>Reproduzir vídeo</button>}
    </div>
    <figcaption className="flex min-h-9 shrink-0 flex-wrap items-center justify-center gap-2 px-2 py-1 text-center text-[11px] font-medium text-slate-600">
      <span>{media?.source === 'local' ? 'Ilustração realista · posições de referência' : isVideo ? 'Vídeo demonstrativo · siga seu ritmo' : media ? 'Imagem da biblioteca' : 'Orientações de execução'}</span>
      {playable && <button type="button" className="min-h-11 rounded-xl px-3 text-xs font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50" disabled={!running && !videoRequested} onClick={() => { setPlayBlocked(false); setVideoRequested(v => !v); }}>{videoRequested ? 'Imagem' : 'Vídeo'}</button>}
    </figcaption>
  </figure>;
}
export function Funcional15Media({ phase, running, catalog }: { phase: FuncionalPhase; running: boolean; catalog: readonly Exercise[] }) {
  // The pre-existing march and warm-up clips are exactly those movements.
  if (!phase.movement) return <Hiit15Media phase={phase} running={running} catalog={catalog} />;
  return <MovementMedia key={phase.id} phase={phase} running={running} catalog={catalog} />;
}
