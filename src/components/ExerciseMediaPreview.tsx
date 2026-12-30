import React, { useState } from 'react';
import { ownGymVideoCredit } from './ownGymCatalogMedia';
import { pexelsVideoCredit } from './pexelsCatalogMedia';

export function exerciseVideoKind(value?: string | null): 'native' | 'youtube' | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (/\.(mp4|webm)$/i.test(url.pathname)) return 'native';
    if (['youtube.com','www.youtube.com','m.youtube.com','youtu.be'].includes(url.hostname)) return 'youtube';
  } catch { /* invalid URL */ }
  return null;
}
export function isGymPlanVideo(value?: string | null): boolean {
  try {
    const url = new URL(value || '');
    return url.protocol === 'https:' && ((url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/gh/namnq/workout-free-videos@v2.2.0/media/video/')) || (url.hostname === 'kyron.uno' && url.pathname.startsWith('/exercise-videos/gymplan-v2.2.0/')));
  } catch { return false; }
}

export default function ExerciseMediaPreview({ name, image, video }: { key?: string; name: string; image?: string; video?: string | null }) {
  const [playingImage, setPlayingImage] = useState(false);
  const [failed, setFailed] = useState(false);
  const kind = exerciseVideoKind(video);
  const native = kind === 'native' && !failed;
  const ownGym = ownGymVideoCredit(video);
  const pexels = pexelsVideoCredit(video);
  return <div className="w-full h-full flex flex-col items-center justify-center gap-2">
    {native && !playingImage ? <video
      aria-label={`Demonstração de ${name}`}
      src={video!} poster={image || undefined} muted loop playsInline controls autoPlay preload="metadata"
      onError={() => setFailed(true)}
      className="max-h-[55vh] min-h-0 w-full object-contain rounded-2xl"
    /> : image ? <img src={image} alt={name} className="min-h-0 max-h-[55vh] w-full object-contain rounded-2xl" referrerPolicy="no-referrer"/> : <p className="text-sm text-white">Demonstração indisponível.</p>}
    {isGymPlanVideo(video) && <p className="text-xs text-inherit text-center opacity-80">Demonstração por IA · Gym Plan (CC0)</p>}
    {ownGym && <div className="text-xs text-inherit text-center opacity-80">
      <p>Animação 3D · <a href={ownGym.catalogUrl} target="_blank" rel="noopener noreferrer" className="underline">{ownGym.creator}</a> · <a href={ownGym.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{ownGym.license}</a></p>
      <p><a href={ownGym.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">Fonte original: {ownGym.sourceExercise}</a>. {ownGym.changes}</p>
    </div>}
    {pexels && <div className="text-xs text-inherit text-center opacity-80">
      <p>Vídeo demonstrativo · <a href={pexels.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{pexels.creator} / Pexels</a> · <a href={pexels.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{pexels.license}</a></p>
      <p>{pexels.changes}</p>
    </div>}
    {native && image && <button className="min-h-11 px-4 rounded-xl bg-slate-500/20 text-xs font-semibold text-inherit" onClick={() => setPlayingImage(!playingImage)}>{playingImage ? 'Ver vídeo' : 'Ver imagem'}</button>}
    {kind === 'youtube' && <a href={video!} target="_blank" rel="noopener noreferrer" className="min-h-11 flex items-center px-4 rounded-xl bg-slate-500/20 text-sm font-semibold">Ver vídeo no YouTube</a>}
    {failed && image && <p className="text-xs opacity-80">Vídeo indisponível; mostrando a imagem.</p>}
  </div>;
}
