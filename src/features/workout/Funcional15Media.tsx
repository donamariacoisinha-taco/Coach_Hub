import React,{useEffect,useMemo,useRef,useState} from 'react';
import type {Exercise} from '../../types';
import {GYMPLAN_CREDIT,isApprovedGymPlanVideo,approvedGymPlanLocalMedia} from '../../lib/exercises/gymPlanMedia';
import {enrichFuncionalExercise,type FuncionalPhase} from '../../domain/workout/funcional15';
import {Hiit15Media,hiitMediaCandidates,type HiitMediaInfo} from './Hiit15Media';
import {TimedMediaCaption} from './TimedWorkoutLayout';

export const FUNCIONAL_IMAGE_FILES=['high-knees','push-up','hip-hinge','cross-crunch','pike-push-up','childs-pose'] as const;
type Credit={creator:string;url:string;provider:string;licenseUrl?:string;changes?:string};
type Demo={url:string;kind:'image'|'video';source:'local'|'catalog'|'existing'|'real'|'synthetic'|'approved'|'anatomical'|'original3d';poster?:string;credit?:Credit};
const version='?v=realistic-20261226';
const imagePath=(id:string)=>id==='cross-crunch'?'/funcional15-media/cross-crunch-positions-v2.webp':id==='hip-hinge'?'/funcional15-media/hip-hinge-positions-v2.webp':'/funcional15-media/'+id+'.webp'+version;
const allowedUrl=(url:unknown):url is string=>typeof url==='string'&&/^(?:https?:\/\/[^\s/]+|\/(?!\/))/.test(url)&&!/\s/.test(url);
const nativeVideo=(url:unknown):url is string=>allowedUrl(url)&&/\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(url);
const pushUp:Demo={url:'/funcional15-media/push-up-cc0-v1.mp4',kind:'video',source:'synthetic',poster:'/funcional15-media/push-up-cc0-v1.webp',credit:{creator:'GymPlan / namnq',provider:'CC0',url:'https://github.com/namnq/workout-free-videos/tree/v2.2.0'}};
const pikePushUp:Demo={url:'/funcional15-media/pike-push-up-wikimedia-v1.mp4',kind:'video',source:'real',poster:'/funcional15-media/pike-push-up-wikimedia-v1.webp',credit:{creator:'Danielflefil — Pike Push Ups.gif',provider:'CC BY-SA 4.0',url:'https://commons.wikimedia.org/wiki/File:Pike_Push_Ups.gif',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',changes:'GIF convertido em MP4 e pôster WebP'}};
const childPose:Demo={url:'/funcional15-media/childs-pose-pexels-v1.mp4',kind:'video',source:'real',poster:'/funcional15-media/childs-pose-pexels-v1.webp',credit:{creator:'Mikhail Nilov / Pexels',provider:'Pexels License',url:'https://www.pexels.com/video/side-view-of-an-elderly-man-doing-the-child-s-pose-7500544/',licenseUrl:'https://www.pexels.com/license/',changes:'Entrada e saída em loop; mantenha a posição confortável'}};
const crossCrunch:Demo={url:'/funcional15-media/cross-crunch-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/cross-crunch-rocketbox-v1.webp',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04',licenseUrl:'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt',changes:'Animação original; mãos leves, sem puxar o pescoço'}};
const hipHinge:Demo={url:'/funcional15-media/hip-hinge-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/hip-hinge-rocketbox-v1.webp',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04',licenseUrl:'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt',changes:'Animação original; não precisa tocar o pé'}};
const gentleCrossCrunch:Demo={url:'/funcional15-media/gentle-cross-crunch-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/gentle-cross-crunch-rocketbox-v1.webp',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04',licenseUrl:'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt',changes:'Variante de amplitude curta; não force a rotação'}};
const shortHinge:Demo={url:'/funcional15-media/short-hinge-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/short-hinge-rocketbox-v1.webp',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04',licenseUrl:'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt',changes:'Variante curta bilateral; mantenha a coluna neutra'}};
const wallPike:Demo={url:'/funcional15-media/wall-pike-rocketbox-v1.mp4',kind:'video',source:'original3d',poster:'/funcional15-media/wall-pike-rocketbox-v1.webp',credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT',url:'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04',licenseUrl:'/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt',changes:'Variante na parede; flexão curta e pescoço neutro'}};
const kneePushUp:Demo={url:'/funcional15-media/knee-push-up-owngym-v1.mp4',kind:'video',source:'anatomical',poster:'/funcional15-media/knee-push-up-owngym-v1.webp',credit:{creator:'OwnGym exercise library',provider:'CC BY 4.0',url:'https://assets.owngym.app/developers/',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',changes:'GIF convertido, ampliado e desacelerado'}};


/** Only the exact HIIT movement IDs/aliases below are eligible for reuse in Funcional.
 * Never assign a similar-looking clip to another catalog exercise. */
export function funcionalMediaCandidates(phase:FuncionalPhase,catalog:readonly Exercise[]):Demo[]{
  if(!phase.movement)return [];
  const movement=enrichFuncionalExercise(phase.movement,catalog);
  const id=FUNCIONAL_IMAGE_FILES.find(file=>movement.id==='funcional15:'+file);
  const local=id?imagePath(id):undefined;
  const images=[movement.image_url,movement.thumbnail_url].filter(allowedUrl).filter(url=>(id!=='cross-crunch'||!url.includes('/cross-crunch.webp'))&&(id!=='hip-hinge'||!url.includes('/hip-hinge.webp')));
  const result:Demo[]=[];
  if(id==='push-up')result.push(pushUp);
  if(id==='cross-crunch')result.push(crossCrunch);
  if(id==='hip-hinge')result.push(hipHinge);
  if(id==='pike-push-up')result.push(pikePushUp);
  if(id==='childs-pose')result.push(childPose);
  if(movement.id==='funcional15:knee-push-up')result.push(kneePushUp);
  if(movement.id==='funcional15:gentle-cross-crunch')result.push(gentleCrossCrunch);
  if(movement.id==='funcional15:short-hinge')result.push(shortHinge);
  if(movement.id==='funcional15:wall-pike')result.push(wallPike);
  const name=movement.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const conventionalClimber=movement.id==='funcional15:mountain-climbers'||['mountain climber','mountain climbers','escalador'].includes(name);
  const hiitId=conventionalClimber?'mountain-climbers':id==='high-knees'?'high-knees':movement.id==='funcional15:march'?'march':undefined;
  if(hiitId){
    const reviewed=hiitMediaCandidates({...phase,movement:{...movement,id:'hiit15:'+hiitId}},[]);
    for(const demo of reviewed)if(demo.kind==='video'&&(demo.source==='real'||demo.source==='approved'||demo.source==='synthetic')&&demo.url.startsWith('/hiit15-real/'))result.push({url:demo.url,kind:'video',source:demo.source,poster:demo.poster,credit:demo.credit});
  }
  if(nativeVideo(movement.video_url)){
    const gymPlanLocal=approvedGymPlanLocalMedia(movement.video_url);
    if(gymPlanLocal)result.push({url:gymPlanLocal.video,kind:'video',source:'synthetic',poster:gymPlanLocal.poster,credit:GYMPLAN_CREDIT});
    result.push({url:movement.video_url,kind:'video',source:'catalog',poster:local||gymPlanLocal?.poster||images[0],...(isApprovedGymPlanVideo(movement.video_url)?{credit:GYMPLAN_CREDIT}:{})});
  }
  if(local)result.push({url:local,kind:'image',source:'local'});
  if(movement.id==='funcional15:gentle-cross-crunch')result.push({url:'/funcional15-media/gentle-cross-crunch-positions-v1.webp',kind:'image',source:'local'});
  if(movement.id==='funcional15:wall-pike')result.push({url:'/funcional15-media/wall-pike-positions-v2.webp',kind:'image',source:'local'});
  if(movement.id==='funcional15:short-hinge')result.push({url:'/funcional15-media/short-hinge-cc0-positions-v1.webp',kind:'image',source:'synthetic',credit:{creator:'Hitmanrepo · Open Exercise Illustrations',provider:'CC0',url:'https://github.com/hitmanrepo/open-exercise-illustrations',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',changes:'Quadros inicial e final em composição estática'}});
  if(movement.id==='funcional15:knee-push-up')result.push({url:kneePushUp.poster!,kind:'image',source:'anatomical',credit:kneePushUp.credit});
  for(const url of images)result.push({url,kind:'image',source:'catalog'});
  if(id==='high-knees')result.push({url:'/hiit15-media/high-knees.mp4?v=3d-20261226',kind:'video',source:'existing',poster:local});
  return result.filter((item,index)=>result.findIndex(other=>other.url===item.url)===index);
}
function useReducedMotion(){
  const query='(prefers-reduced-motion: reduce)';
  const [reduce,setReduce]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia(query).matches);
  useEffect(()=>{
    if(typeof window.matchMedia!=='function')return;
    const media=window.matchMedia(query);const update=()=>setReduce(media.matches);update();
    if(typeof media.addEventListener==='function'){media.addEventListener('change',update);return()=>media.removeEventListener('change',update);}
    if(typeof media.addListener==='function'){media.addListener(update);return()=>media.removeListener(update);}
  },[]);return reduce;
}
function MovementMedia({phase,running,catalog,dark=false,compact=false,detailsHost}:{phase:FuncionalPhase;running:boolean;catalog:readonly Exercise[];dark?:boolean;compact?:boolean;detailsHost?:HTMLElement|null}){
  const candidates=useMemo(()=>funcionalMediaCandidates(phase,catalog),[phase,catalog]);
  const [failed,setFailed]=useState<ReadonlySet<string>>(new Set());
  const [stillRequested,setStillRequested]=useState(false);
  const [explicitMotion,setExplicitMotion]=useState(false);
  const [playBlocked,setPlayBlocked]=useState(false);
  const reduced=useReducedMotion();
  const motionAllowed=!reduced||explicitMotion;
  const playable=candidates.find(c=>c.kind==='video'&&!failed.has(c.url));
  const still=candidates.find(c=>c.kind==='image'&&!failed.has(c.url));
  const media=(!stillRequested&&playable)||still||playable;
  const videoRef=useRef<HTMLVideoElement>(null);
  const isVideo=media?.kind==='video';
  const fail=(url:string)=>setFailed(current=>new Set([...current,url]));
  useEffect(()=>{setPlayBlocked(false);},[media?.url]);
  useEffect(()=>{
    const video=videoRef.current;
    if(!video||!isVideo)return;
    if(!running||!motionAllowed){video.pause();return;}
    let active=true;const play=video.play();if(play&&typeof play.catch==='function')play.catch(()=>{if(active)setPlayBlocked(true);});
    return()=>{active=false;};
  },[isVideo,media?.url,running,motionAllowed]);
  const caption=media?.source==='real'?'Vídeo real · siga seu ritmo':media?.source==='synthetic'?(isVideo?'Demonstração gerada por IA · siga seu ritmo':'Posições de referência · geradas por IA'):media?.source==='original3d'?'Animação 3D original · siga seu ritmo':media?.source==='anatomical'?'Animação 3D anatômica · siga seu ritmo':media?.source==='approved'?'Demonstração ilustrativa · siga seu ritmo':media?.source==='local'?((phase.movement?.id==='funcional15:cross-crunch'||phase.movement?.id==='funcional15:gentle-cross-crunch')?'Posições de referência · geradas por IA':phase.movement?.id==='funcional15:wall-pike'?'Posições de referência · geradas por IA · flexão curta dos cotovelos':phase.movement?.id==='funcional15:hip-hinge'?'Posições de referência · geradas por IA · lado oposto espelhado':'Ilustração realista · posições de referência'):media?.source==='existing'?'Vídeo 3D · demonstração':isVideo?'Vídeo da biblioteca · siga seu ritmo':media?'Imagem da biblioteca':'Orientações de execução';
  const showPlay=running&&isVideo&&(!motionAllowed||playBlocked);
  const wideFraming=['/hiit15-real/high-knees-v6.mp4','/hiit15-real/mountain-climbers-muse-v2.mp4'].includes(media?.url||'');
  return <figure className={'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[1.65rem] border '+(dark?'border-[#243248] bg-[#0E1A2C]':'border-[#E1E7F0] bg-[#EDF2F8]')}>
    <div className="relative min-h-0 flex-1 overflow-hidden" data-framing={wideFraming?'wide':undefined}>
      {media?.kind==='video'&&!wideFraming&&media.poster&&<div aria-hidden="true" className="pointer-events-none absolute -inset-3 bg-cover bg-center blur-xl opacity-70" style={{backgroundImage:'url("'+media.poster+'")'}}/>}
      {media?.kind==='image'?<img key={media.url} src={media.url} alt={'Demonstração: '+phase.name} className="h-full w-full object-contain" referrerPolicy="no-referrer" onError={()=>fail(media.url)}/>:media?.kind==='video'?<video key={media.url} ref={videoRef} muted loop playsInline preload={motionAllowed?'auto':'metadata'} src={media.url} poster={media.poster} className="relative h-full w-full object-contain" aria-label={'Demonstração: '+phase.name} onError={()=>fail(media.url)} onPlaying={()=>setPlayBlocked(false)}/>:<div className={'grid h-full place-items-center px-4 text-center text-sm '+(dark?'text-[#9BAEC9]':'text-slate-600')}>Imagem indisponível. Siga a descrição e a técnica do exercício.</div>}
      {isVideo&&!showPlay&&<span aria-hidden={compact?undefined:true} className={compact?"guided-media-source-label sr-only":"pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#09111E]/90 px-2 py-1 text-[10px] font-bold text-white"}><span className="size-1.5 rounded-full bg-emerald-300"/>EM LOOP{compact?' · '+(media?.source==='real'?'VÍDEO REAL':media?.source==='synthetic'?'IA':media?.source==='original3d'||media?.source==='anatomical'?'3D':'DEMONSTRAÇÃO'):''}</span>}
      {compact&&!isVideo&&media&&<span className="timed-media-type-badge guided-media-source-label sr-only">{caption.includes('IA')?'POSIÇÕES · IA':'IMAGEM DE REFERÊNCIA'}</span>}
      {showPlay&&<button type="button" className="absolute inset-0 m-auto h-11 w-fit rounded-full bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm" onClick={()=>{setExplicitMotion(true);setPlayBlocked(false);const play=videoRef.current?.play();if(play&&typeof play.catch==='function')play.catch(()=>setPlayBlocked(true));}}>Reproduzir demonstração</button>}
    </div>
    <TimedMediaCaption compact={compact} host={detailsHost} className={'flex min-h-9 shrink-0 items-center justify-between gap-1.5 px-2 py-1 text-[11px] leading-tight '+(dark?'text-[#9BAEC9]':'text-slate-600')}>
      <span className="min-w-0 flex-1">{caption}{media?.credit&&<> · <a href={media.credit.url} target="_blank" rel="noreferrer" className="underline">{media.credit.creator}</a> / {media.credit.licenseUrl?<a href={media.credit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{media.credit.provider}</a>:media.credit.provider}{media.credit.changes?' · '+media.credit.changes:''}</>}</span>
      {playable&&still&&<button type="button" className={'min-h-11 min-w-11 shrink-0 rounded-xl px-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 '+(dark?'text-[#79B8FF]':'text-blue-800')} onClick={()=>{setPlayBlocked(false);setStillRequested(v=>!v);}}>{stillRequested?'Vídeo':'Imagem'}</button>}
    </TimedMediaCaption>
  </figure>;
}
export function Funcional15Media({phase,running,catalog,dark=false,compact=false,detailsHost,onMediaInfo}:{phase:FuncionalPhase;running:boolean;catalog:readonly Exercise[];dark?:boolean;compact?:boolean;detailsHost?:HTMLElement|null;onMediaInfo?:(info:HiitMediaInfo)=>void}){
  // Shared, verified warm-up, recovery and cool-down phases use the HIIT demos by phase ID.
  if(!phase.movement)return <Hiit15Media phase={phase} running={running} catalog={catalog} dark={dark} compact={compact} onMediaInfo={onMediaInfo}/>;
  return <MovementMedia phase={phase} running={running} catalog={catalog} dark={dark} compact={compact} detailsHost={detailsHost}/>;
}
