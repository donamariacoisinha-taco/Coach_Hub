import React,{useState} from 'react';
import {Play} from 'lucide-react';
import {approvedGymPlanLocalMedia} from '../../lib/exercises/gymPlanMedia';
import './workoutSetupPreview.css';

export type SetupDemo={url:string;kind:'video'|'image';source?:string;poster?:string;credit?:{creator:string;url:string;provider:string;licenseUrl?:string;changes?:string}};
/** The preview and its thumbnail select the very same candidate as the active player.
 * A generic catalog image is not trusted as a matching still of its video. */
export function selectSetupDemo(candidates:readonly SetupDemo[],videoUrl?:string):SetupDemo|undefined{
  const video=candidates.find(c=>c.kind==='video');
  if(!video)return candidates.find(c=>c.kind==='image');
  const exactPoster=approvedGymPlanLocalMedia(videoUrl)?.poster;
  return {...video,poster:video.source==='catalog'?exactPoster:video.poster};
}
export function SetupPreviewThumbnail({name,media,children,onClick}:{key?:string;name:string;media?:SetupDemo;children:React.ReactNode;onClick:(e:React.MouseEvent<HTMLButtonElement>)=>void}){
  return <button type="button" className="workout-preview-thumb" aria-haspopup="dialog" aria-label={'Ver demonstração e técnica de '+name} onClick={onClick}>{children}{media?.kind==='video'&&<span aria-hidden="true" className="workout-preview-play"><Play className="size-2.5" fill="currentColor"/></span>}</button>;
}
export function WorkoutSetupPreview({name,media,instruction,technique,equipment,impact}:{key?:string;name:string;media?:SetupDemo;instruction?:string;technique?:string;equipment?:string;impact?:string}){
  const [failed,setFailed]=useState(false);
  const showVideo=media?.kind==='video'&&!failed;
  const image=media?.kind==='image'&&!failed?media.url:media?.poster;
  const credit=media?.credit;
  return <section className="workout-setup-preview" data-testid="workout-setup-preview">
    {media&&<figure className="workout-setup-preview-figure">
      {showVideo?<video aria-label={'Vídeo: '+name} src={media.url} poster={media.poster} muted controls loop playsInline preload="metadata" tabIndex={0} className="workout-setup-preview-media" onError={()=>setFailed(true)}/>:
      image?<img alt={'Referência: '+name} src={image} className="workout-setup-preview-media" onError={e=>{e.currentTarget.hidden=true;setFailed(true);}}/>:null}
      {credit&&<figcaption className="workout-setup-preview-credit"><a href={credit.url} target="_blank" rel="noreferrer">{credit.creator}</a> · {credit.licenseUrl?<a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.provider}</a>:credit.provider}{credit.changes&&(' · '+credit.changes)}</figcaption>}
    </figure>}
    {(!media||failed)&&<p role="status" className="text-xs text-slate-600">Demonstração indisponível. Consulte a técnica abaixo.</p>}
    {(equipment||impact)&&<dl className="grid grid-cols-2 gap-2 text-xs">{equipment&&<div><dt>Equipamento</dt><dd className="font-semibold">{equipment}</dd></div>}{impact&&<div><dt>Impacto</dt><dd className="font-semibold">{impact}</dd></div>}</dl>}
    {instruction&&<section><h3>Como executar</h3><p>{instruction}</p></section>}
    {technique&&technique!==instruction&&<section><h3>Técnica e adaptações</h3><p>{technique}</p></section>}
  </section>;
}
