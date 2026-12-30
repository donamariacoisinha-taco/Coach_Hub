import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Exercise } from '../../types';
import { GYMPLAN_CREDIT, isApprovedGymPlanVideo, approvedGymPlanLocalMedia } from '../../lib/exercises/gymPlanMedia';
import { enrichHiitExercise, type HiitPhase } from '../../domain/workout/hiit15';

export type HiitMediaInfo = { caption: string; credit?: { creator: string; url: string; provider: string } };
export function HiitMediaAttribution({info,showLicense=false}: {info: HiitMediaInfo; showLicense?: boolean}) {
  const credit=info.credit;
  const license=credit?.provider==='Pexels'?'https://www.pexels.com/license/':credit?.provider==='CC0'?'https://creativecommons.org/publicdomain/zero/1.0/':credit?.provider==='MIT'?'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt':undefined;
  return <><span>{info.caption}</span>{credit&&<><span className="mx-1">·</span><a className="underline underline-offset-2" href={credit.url} target="_blank" rel="noreferrer">{credit.creator} / {credit.provider}</a>{showLicense&&license&&<a href={license} target="_blank" rel="noreferrer" className="block mt-1 underline underline-offset-2">Licença de uso</a>}{credit.provider==='DVIDS'&&<span className="block mt-1 text-[10px]">The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.</span>}</>}</>;
}

type Demo = { url: string; kind: 'video' | 'image'; source: 'catalog' | 'approved' | 'illustrated' | 'poster' | 'real' | 'synthetic' | 'original3d' | 'illustratedFrames'; poster?: string; repeat?: boolean; credit?: { creator: string; url: string; provider: string }; };
const realClips: Record<string, { creator: string; url: string; provider: string; version: 'v1' | 'v2' | 'v3' }> = {
  "high-knees": {
    "creator": "Yaroslav Shuraev",
    "url": "https://www.pexels.com/video/women-stationary-jogging-with-high-knees-8691726/",
    "provider": "Pexels",
    "version": "v2"
  },
  "burpees": {
    "creator": "Pavel Danilyuk",
    "url": "https://www.pexels.com/video/a-man-doing-burpees-8858142/",
    "provider": "Pexels",
    "version": "v2"
  },
  "lateral-jumps": {
    "creator": "Capt. Matthew Holfinger",
    "url": "https://www.dvidshub.net/video/549347/lateral-squat-jump",
    "provider": "DVIDS",
    "version": "v2"
  },
  "mountain-climbers": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/woman-doing-mountain-climbers-exercise-6525469/",
    "provider": "Pexels",
    "version": "v1"
  },
  "squat-jumps": {
    "creator": "Capt. Matthew Holfinger",
    "url": "https://www.dvidshub.net/video/549351/prisoner-squat-jump",
    "provider": "DVIDS",
    "version": "v2"
  },
  "squat": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/women-working-out-6525498/",
    "provider": "Pexels",
    "version": "v2"
  },
  "march": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/women-working-out-together-6525484/",
    "provider": "Pexels",
    "version": "v2"
  },
  "gentle-march": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/women-working-out-together-6525484/",
    "provider": "Pexels",
    "version": "v2"
  },
  "mobility": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/women-working-out-together-6525500/",
    "provider": "Pexels",
    "version": "v2"
  },
  "breathing": {
    "creator": "Roman Odintsov",
    "url": "https://www.pexels.com/video/man-and-woman-standing-while-doing-a-breathing-exercise-6579201/",
    "provider": "Pexels",
    "version": "v2"
  }
};
const previousRealClips: typeof realClips = {
  "high-knees": {
    "creator": "Pavel Danilyuk",
    "url": "https://www.pexels.com/video/man-exercising-high-knees-6326808/",
    "provider": "Pexels",
    "version": "v1"
  },
  "burpees": {
    "creator": "Pavel Danilyuk",
    "url": "https://www.pexels.com/video/a-man-doing-burpees-8858142/",
    "provider": "Pexels",
    "version": "v1"
  },
  "lateral-jumps": {
    "creator": "Capt. Matthew Holfinger",
    "url": "https://www.dvidshub.net/video/549347/lateral-squat-jump",
    "provider": "DVIDS",
    "version": "v1"
  },
  "squat-jumps": {
    "creator": "Capt. Matthew Holfinger",
    "url": "https://www.dvidshub.net/video/549351/prisoner-squat-jump",
    "provider": "DVIDS",
    "version": "v1"
  },
  "squat": {
    "creator": "Polina Tankilevitch",
    "url": "https://www.pexels.com/video/young-woman-exercising-6525519/",
    "provider": "Pexels",
    "version": "v1"
  }
};
// Individually reviewed tighter framing; v2 and v1 remain available if it fails.
const reframedRealClips = Object.fromEntries(["burpees","lateral-jumps","breathing","squat"].map(id => [id, { ...realClips[id], version: 'v3' as const }])) as typeof realClips;
// Reviewed v4 demos. Preserve earlier media on disk, but never show known incorrect march footage as fallback.
const v4Clips: Record<string, { source: Demo['source']; credit?: Demo['credit'] }> = {
  'squat-jumps': { source:'synthetic', credit:{ creator:'GymPlan / namnq', provider:'CC0', url:'https://github.com/namnq/workout-free-videos/tree/v2.2.0' } },
  'breathing': { source:'real', credit:{creator:'kaboompics',provider:'Pexels',url:'https://www.pexels.com/video/a-woman-raising-arms-while-meditating-6639921/'} },
  'mobility': { source:'real', credit:{creator:'Polina Tankilevitch',provider:'Pexels',url:'https://www.pexels.com/video/woman-warming-up-6525515/'} },
  'gentle-march': { source:'approved' },
  'march': { source:'approved' },
};
// Individually reviewed AI-generated movements; earlier media retained.
const v5Clips: typeof v4Clips = {
  'lateral-jumps': { source:'synthetic', credit:{creator:'Google Flow',provider:'Omni Flash 1.2',url:'https://support.google.com/flow/answer/16353333'} },
  'standing-climber': { source:'synthetic', credit:{creator:'Google Flow',provider:'Omni Flash 1.2',url:'https://support.google.com/flow/answer/16353333'} },
};
const v6PriorityClips: typeof v4Clips = {
  'high-knees': {source:'real',credit:{creator:'MART PRODUCTION',provider:'Pexels',url:'https://www.pexels.com/video/a-man-exercising-at-home-8026937/'}},
  'breathing': {source:'real',credit:{creator:'Monstera Production',provider:'Pexels',url:'https://www.pexels.com/video/woman-in-sports-bra-stretching-her-body-and-arms-5378783/'}},
  'lateral-jumps': {source:'original3d',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04'}},
};
const priorityDemo = (id: string): Demo[] => {
  const item = v6PriorityClips[id];
  return item ? [{kind:'video',source:item.source,url:'/hiit15-real/'+id+'-v6.mp4',poster:'/hiit15-real/'+id+'-v6.webp',repeat:true,credit:item.credit}] : [];
};
const realMarch: Demo = {kind:'video',source:'real',url:'/hiit15-real/gentle-march-nilov-v9.mp4',poster:'/hiit15-real/gentle-march-nilov-v9.webp',repeat:true,credit:{creator:'Mikhail Nilov',provider:'Pexels',url:'https://www.pexels.com/video/a-woman-working-out-8456710/'}};
const realLightJog: Demo = {kind:'video',source:'real',url:'/hiit15-real/light-jog-olsen-v9.mp4',poster:'/hiit15-real/light-jog-olsen-v9.webp',repeat:true,credit:{creator:'Barbara Olsen',provider:'Pexels',url:'https://www.pexels.com/video/man-jogging-in-place-7866027/'}};
const real = (id: string): Demo[] => {
  const latest = v5Clips[id];
  const updated = latest || v4Clips[id];
  const version = latest ? 'v5' : 'v4';
  const primary: Demo[] = updated ? [{kind:'video', source:updated.source, url:'/hiit15-real/'+id+'-'+version+'.mp4',poster:'/hiit15-real/'+id+'-'+version+'.webp',repeat:true,credit:updated.credit}] : [];
  const museClimber: Demo[] = id==='mountain-climbers' ? [{kind:'video',source:'synthetic',url:'/hiit15-real/mountain-climbers-muse-v2.mp4',poster:'/hiit15-real/mountain-climbers-muse-v2.webp',repeat:true,credit:{creator:'Kyron',provider:'Muse AI',url:'https://muse.ai/'}}] : [];
  const museLateral: Demo[] = id==='lateral-jumps' ? [{kind:'video',source:'synthetic',url:'/hiit15-real/lateral-jumps-muse-v1.mp4',poster:'/hiit15-real/lateral-jumps-muse-v1.webp',repeat:true,credit:{creator:'Kyron',provider:'Muse AI',url:'https://muse.ai/share/m/kP2cvm8fpgTX'}}] : [];
  const illustratedLateral: Demo[] = id==='lateral-jumps' ? [{kind:'video',source:'illustratedFrames',url:'/hiit15-real/lateral-jumps-frames-v10.mp4',poster:'/hiit15-real/lateral-jumps-frames-v10.webp',repeat:true},{kind:'image',source:'illustratedFrames',url:'/hiit15-real/lateral-jumps-frames-v10.webp'}] : [];
  if(id==='gentle-march')return [{kind:'video',source:'approved',url:'/hiit15-real/gentle-march-hd-v3.mp4',poster:'/hiit15-real/gentle-march-hd-v3.webp',repeat:true},{kind:'video',source:'approved',url:'/hiit15-real/gentle-march-wide-v2.mp4',poster:'/hiit15-real/gentle-march-wide-v2.webp',repeat:true},...primary];
  if(id==='march')return primary;
  const mobility: Demo[] = id==='mobility' ? ['mobility-wide-v8','mobility-v7'].map((name):Demo=>({kind:'video',source:'real',url:'/hiit15-real/'+name+'.mp4',poster:'/hiit15-real/'+name+'.webp',repeat:true,credit:{creator:'Polina Tankilevitch',provider:'Pexels',url:name==='mobility-wide-v8'?'https://www.pexels.com/video/woman-stretching-6525522/':'https://www.pexels.com/video/young-woman-exercising-6525519/'}})) : [];
  return [...museClimber,...museLateral,...illustratedLateral,...mobility,...priorityDemo(id),...primary,...[reframedRealClips[id],realClips[id],previousRealClips[id]].filter(Boolean).map((credit):Demo=>({
    kind:'video',source:'real',url:'/hiit15-real/'+id+'-'+credit.version+'.mp4',
    poster:'/hiit15-real/'+id+'-'+credit.version+'.webp',repeat:true,credit,
  }))];
};
const illustratedRoot = '/hiit15-media/';
const approvedRoot = '/hybrid15-media/';
const mediaVersion = '?v=3d-20261226';
const clipPoster = (id: string) => illustratedRoot + id + '.webp' + mediaVersion;
const approved = (file: string): Demo => ({ kind: 'video', source: 'approved', url: approvedRoot + file, poster: '/hiit15-real/approved-' + file.replace('-40s.mp4','.webp'), repeat: true });
const illustration = (id: string): Demo[] => [
  ...(id==='step-burpee'?[{kind:'video',source:'illustrated',url:'/hiit15-media/step-burpee-crop-v1.mp4',poster:'/hiit15-media/step-burpee-crop-v1.webp',repeat:true} as Demo]:[]),
  { kind: 'video', source: 'illustrated', url: illustratedRoot + id + '.mp4' + mediaVersion, repeat: true },
  ...(id==='step-burpee'?[{kind:'image',source:'poster',url:'/hiit15-media/step-burpee-crop-v1.webp'} as Demo]:[]),
  { kind: 'image', source: 'poster', url: clipPoster(id) },
];
const exactMovements: Record<string, { names: readonly string[]; approved?: string }> = {
  'high-knees': { names: ['Corrida com joelhos elevados', 'Corrida estacionária com joelhos altos', 'High knees'] },
  'burpees': { names: ['Burpee', 'Burpees'] },
  'lateral-jumps': { names: ['Saltos laterais', 'Salto lateral'] },
  'mountain-climbers': { names: ['Mountain climber', 'Mountain climbers', 'Escalador'] },
  'squat-jumps': { names: ['Agachamento com salto', 'Jump squat'] },
  'march': { names: ['Marcha rápida com joelhos elevados'], approved: 'marcha-rapida-40s.mp4' },
  'step-burpee': { names: ['Burpee sem salto'] },
  'lateral-step': { names: ['Passos laterais rápidos'], approved: 'passo-lateral-40s.mp4' },
  'standing-climber': { names: ['Mountain climber em pé'] },
  'squat': { names: ['Agachamento livre sem salto', 'Agachamento com peso corporal'] },
};
const phaseDemos: Record<string, { diagram: string; approved?: string }> = {
  'warm-1': { diagram: 'gentle-march', approved: 'marcha-no-lugar-40s.mp4' },
  'warm-2': { diagram: 'mobility', approved: 'mobilidade-40s.mp4' },
  'warm-3': { diagram: 'march', approved: 'marcha-rapida-40s.mp4' },
  'cool-1': { diagram: 'gentle-march', approved: 'marcha-no-lugar-40s.mp4' },
  'cool-2': { diagram: 'breathing' },
};
const normalized = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const allowedUrl = (url: unknown): url is string => typeof url === 'string' && /^(?:https?:\/\/[^\s/]+|\/(?!\/))/.test(url) && !/\s/.test(url);
const nativeVideo = (url: unknown): url is string => allowedUrl(url) && /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url);

/** Only stable built-in IDs or exact known name aliases receive a local movement demo.
 * Never approximate arbitrary custom replacements with unrelated exercise visuals. */
export function hiitMediaCandidates(phase: HiitPhase, catalog: readonly Exercise[]): Demo[] {
  const result: Demo[] = [];
  if (phase.movement) {
    const movement = enrichHiitExercise(phase.movement, catalog);
    const id = movement.id.startsWith('hiit15:') ? movement.id.slice(7) : Object.keys(exactMovements).find(key => exactMovements[key].names.some(name => normalized(name) === normalized(movement.name)));
    const exact = id ? exactMovements[id] : undefined;
    const images = [movement.image_url, movement.thumbnail_url].filter(allowedUrl);
    const realDemo = exact && id ? real(id) : [];
    // The reviewed clip is authoritative for the prescribed built-in movement; custom catalog videos retain precedence.
    if (movement.id.startsWith('hiit15:')) result.push(...realDemo);
    if (nativeVideo(movement.video_url)) {
      const local = approvedGymPlanLocalMedia(movement.video_url);
      if (local) result.push({url:local.video,kind:'video',source:'synthetic',poster:local.poster,repeat:true,credit:GYMPLAN_CREDIT});
      result.push({ url: movement.video_url, kind: 'video', source: 'catalog', repeat: true, ...(isApprovedGymPlanVideo(movement.video_url) ? {credit:GYMPLAN_CREDIT} : {}) });
    }
    if (!movement.id.startsWith('hiit15:')) result.push(...realDemo);
    const localDemo = exact && id ? illustration(id) : [];
    if (exact?.approved && id) result.push(approved(exact.approved));
    result.push(...localDemo.filter(item => item.kind === 'video'));
    for (const url of images) result.push({ url, kind: 'image', source: 'catalog' });
    result.push(...localDemo.filter(item => item.kind === 'image'));
  } else {
    const phaseDemo = phase.kind === 'rest' || phase.kind === 'round-break'
      ? { diagram: 'gentle-march', approved: 'marcha-no-lugar-40s.mp4' }
      : phaseDemos[phase.id];
    if (phaseDemo) {
      const localDemo = illustration(phaseDemo.diagram);
      // Light jogging is a distinct HIIT warm-up; do not increase the impact of Funcional or recovery phases.
      if(phase.id==='warm-1') result.push(realMarch);
      if(phase.id==='warm-3' && normalized(phase.name).startsWith('corrida leve')) result.push(realLightJog);
      result.push(...real(phaseDemo.diagram));
      if (phaseDemo.approved) result.push(approved(phaseDemo.approved));
      result.push(...localDemo.filter(item => item.kind === 'video'));
      result.push(...localDemo.filter(item => item.kind === 'image'));
    }
  }
  return result.filter((item, index) => result.findIndex(other => other.url === item.url) === index);
}

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const update = () => setReduced(media.matches);
    update();
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    if (typeof media.addListener === 'function') {
      media.addListener(update);
      return () => media.removeListener(update);
    }
  }, []);
  return reduced;
}

export function Hiit15Media({ phase, running, catalog, dark = false, compact = false, onMediaInfo }: { phase: HiitPhase; running: boolean; catalog: readonly Exercise[]; dark?: boolean; compact?: boolean; onMediaInfo?: (info: HiitMediaInfo)=>void }) {
  const candidates = useMemo(() => hiitMediaCandidates(phase, catalog), [phase, catalog]);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  const media = candidates.find(item => !failed.has(item.url));
  const reduced = useReducedMotion();
  const [explicitMotion, setExplicitMotion] = useState(false);
  const [ended, setEnded] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [loadedSource, setLoadedSource] = useState<string>();
  const ref = useRef<HTMLVideoElement>(null);
  const motionAllowed = !reduced || explicitMotion;
  const source = media?.url;
  const isVideo = media?.kind === 'video';
  useEffect(() => {
    setEnded(false); setBlocked(false);
  }, [source]);
  useEffect(() => {
    const video = ref.current;
    if (!video || !isVideo) return;
    if (!running || !motionAllowed) { video.pause(); return; }
    if ((video.ended || ended) && media?.repeat) { video.currentTime = 0; setEnded(false); }
    else if (video.ended || ended) return;
    let active = true;
    // Treat autoplay as optional, never as a clock dependency.
    const play = video.play();
    if (play && typeof play.catch === 'function') play.catch(() => { if (active) setBlocked(true); });
    return () => { active = false; };
  }, [source, isVideo, media?.repeat, running, motionAllowed, ended]);
  const fail = (url: string) => setFailed(current => new Set([...current, url]));
  function playAgain() {
    if (!running) return;
    setExplicitMotion(true); setBlocked(false); setEnded(false);
    const video = ref.current;
    if (!video) return;
    if (video.ended || ended) video.currentTime = 0;
    const play = video.play();
    if (play && typeof play.catch === 'function') play.catch(() => setBlocked(true));
  }
  function finishClip() {
    const video = ref.current;
    if (video && media?.repeat && running && motionAllowed) {
      video.currentTime = 0;
      const play = video.play();
      if (play && typeof play.catch === 'function') play.catch(() => setBlocked(true));
      return;
    }
    setEnded(true);
  }
  const isAwaitingFrame = isVideo && !media?.poster && loadedSource !== source;
  const caption = !media ? 'Demonstração não disponível para este exercício' :
    media.source === 'real' ? (phase.id === 'warm-2' ? (media.url.endsWith('/mobility-wide-v8.mp4')?'Mobilidade de ombros · agachamentos controlados':media.url.endsWith('/mobility-v7.mp4')?'Círculos de ombros · agachamentos controlados':'Vídeo real · exemplos de mobilidade') : phase.id === 'cool-2' && media.url.endsWith('/breathing-v6.mp4') ? 'Mobilidade leve · respire naturalmente' : 'Vídeo real · siga seu ritmo') :
    media.source === 'illustratedFrames' ? 'Demonstração em quadros ilustrativos · siga seu ritmo' :
    media.source === 'original3d' ? 'Animação 3D original · siga seu ritmo' :
    media.source === 'synthetic' ? 'Demonstração realista gerada por IA · siga seu ritmo' :
    media.source === 'approved' ? (media.url.endsWith('/gentle-march-hd-v3.mp4')?'Demonstração ilustrativa · versão HD · siga seu ritmo':'Demonstração ilustrativa · siga seu ritmo') :
    media.source === 'illustrated' ? 'Vídeo 3D · demonstração contínua' :
    media.source === 'poster' ? 'Imagem 3D da execução' :
    media.kind === 'image' ? 'Imagem de referência' :
    'Vídeo de referência · siga seu ritmo';
  const mediaInfo=useMemo<HiitMediaInfo>(()=>({caption,credit:media?.credit}),[caption,media?.credit]);
  useEffect(()=>{onMediaInfo?.(mediaInfo);},[mediaInfo,onMediaInfo]);
  const mediaLabel = !media ? '' : media.source==='real' ? 'VÍDEO REAL' : media.source==='synthetic' ? 'IA' : media.source==='approved' ? 'ILUSTRATIVO' : media.source==='original3d'||media.source==='illustrated'||media.source==='poster' ? '3D' : media.source==='illustratedFrames' ? 'QUADROS' : media.kind==='image' ? 'IMAGEM' : 'REFERÊNCIA';
  const showPlay = running && isVideo && (!motionAllowed || ended || blocked);
  const expandedReal = media?.kind === 'video' && ((media.url.startsWith('/hiit15-real/') && !media.url.includes('/mountain-climbers-')) || media.url.includes('/step-burpee-crop-v1.mp4'));
  const hdFraming = media?.url==='/hiit15-real/gentle-march-hd-v3.mp4';
  const mobilityFraming = media?.url==='/hiit15-real/mobility-wide-v8.mp4';
  const realWideFraming = [realMarch.url,realLightJog.url].includes(media?.url||'');
  const framesFraming = media?.source==='illustratedFrames';
  const museFraming = ['/hiit15-real/lateral-jumps-muse-v1.mp4','/hiit15-real/mountain-climbers-muse-v2.mp4'].includes(media?.url||'');
  const wideFraming = museFraming || hdFraming || mobilityFraming || realWideFraming || framesFraming || ['/hiit15-real/gentle-march-wide-v2.mp4','/hiit15-real/high-knees-v6.mp4','/hiit15-real/breathing-v6.mp4','/hiit15-real/lateral-jumps-v6.mp4','/hiit15-real/mobility-v7.mp4'].includes(media?.url||'');
  return <figure className={'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[1.65rem] border ' + (dark ? 'border-[#243248] bg-[#0E1A2C]' : 'border-[#E1E7F0] bg-[#EDF2F8]')}>
    <div className="relative min-h-0 flex-1 overflow-hidden" data-framing={museFraming ? 'wide-muse' : framesFraming ? 'wide-frames' : realWideFraming ? 'wide-real' : mobilityFraming ? 'wide-mobility' : hdFraming ? 'wide-hd' : wideFraming ? 'wide' : expandedReal ? 'expanded' : undefined}>
      {/* A soft, matching frame fills any remaining aspect-ratio gaps without cropping the athlete. */}
      {expandedReal && !wideFraming && media?.poster && <div aria-hidden="true" className="pointer-events-none absolute -inset-3 bg-cover bg-center blur-xl opacity-70" style={{ backgroundImage: `url("${media.poster}")` }} /> }
      {media?.kind === 'video' && <video key={source} ref={ref} className="relative h-full w-full object-contain object-center" src={source}
        poster={media.poster} muted playsInline preload={motionAllowed ? 'auto' : 'metadata'}
        loop={media.repeat === true} aria-label={'Demonstração: ' + phase.name}
        onLoadedData={() => setLoadedSource(source)} onError={() => fail(media.url)} onEnded={finishClip} onPlaying={() => setBlocked(false)} />}
      {media?.kind === 'image' && <img key={source} src={source} className="h-full w-full object-contain"
        alt={'Demonstração: ' + phase.name} referrerPolicy="no-referrer" onError={() => fail(media.url)} />}
      {!media && <div className={'flex h-full items-center justify-center px-4 text-center text-sm leading-relaxed ' + (dark ? 'text-[#9BAEC9]' : 'text-slate-600')}>
        <div><svg aria-hidden="true" className="mx-auto mb-2 h-8 w-8 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>Siga a descrição do movimento e as orientações de técnica.</div>
      </div>}
      {isAwaitingFrame && <div data-testid="hiit-media-loading" aria-hidden="true" className={'pointer-events-none absolute inset-0 grid place-items-center text-xs font-medium ' + (dark ? 'bg-[#0E1A2C] text-[#9BAEC9]' : 'bg-[#EDF2F8] text-slate-600')}>Carregando demonstração…</div>}
      {media?.kind === 'video' && media.repeat && !showPlay && !isAwaitingFrame && <span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#09111E]/90 px-2 py-1 text-[10px] font-bold text-white"><span className="size-1.5 rounded-full bg-emerald-300"/>EM LOOP{compact&&mediaLabel?' · '+mediaLabel:''}</span>}
      {compact&&mediaLabel&&(!isVideo||!media?.repeat||showPlay)&&!isAwaitingFrame&&<span aria-hidden="true" className="pointer-events-none absolute left-2 top-2 rounded-full bg-[#09111E]/90 px-2 py-1 text-[10px] font-bold text-white">{mediaLabel}</span>}
      {showPlay && <div className="absolute inset-0 grid place-items-center bg-slate-900/10">
        <button type="button" onClick={playAgain} className="min-h-11 min-w-11 rounded-full bg-white/95 px-4 text-sm font-semibold text-slate-800 shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600">
          {ended ? 'Rever demonstração' : 'Reproduzir demonstração'}
        </button>
      </div>}
    </div>
    <figcaption className={compact?'sr-only':'shrink-0 px-3 py-1.5 text-center text-[11px] font-medium leading-tight ' + (dark ? 'bg-[#152133] text-[#B8C8E0]' : 'bg-white text-slate-600')}>{compact?caption:<HiitMediaAttribution info={mediaInfo}/>}</figcaption>
  </figure>;
}
