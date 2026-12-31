import {forwardRef,useImperativeHandle,useLayoutEffect,useRef,type HTMLAttributes} from 'react';
import './guidedMediaStage.css';

/** The media, not a guessed viewport box, determines the stage aspect ratio.
 * It does not start, pause, seek or replace any workout media. */
export const GuidedMediaStage=forwardRef<HTMLDivElement,HTMLAttributes<HTMLDivElement>>(function GuidedMediaStage({className='',...props},forwardedRef){
 const ref=useRef<HTMLDivElement>(null);
 useImperativeHandle(forwardedRef,()=>ref.current!,[]);
 useLayoutEffect(()=>{
  const stage=ref.current;if(!stage)return;
  let disposed=false,poster:HTMLImageElement|undefined,posterUrl='';
  const selected=()=>Array.from(stage.querySelectorAll('video,img') as NodeListOf<HTMLVideoElement|HTMLImageElement>).find(media=>!media.closest('[data-guided-next-preview]')&&!media.hidden&&!media.classList.contains('hidden')&&!media.classList.contains('opacity-0'));
  const setRatio=(width:number,height:number)=>{
   if(disposed||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
   const ratio=width/height;if(ratio<.15||ratio>8)return;
   stage.style.setProperty('--guided-media-ratio',String(ratio));stage.dataset.guidedIntrinsicMedia='true';if(ratio<.85)stage.dataset.guidedTallMedia='true';else delete stage.dataset.guidedTallMedia;
  };
  const clear=()=>{delete stage.dataset.guidedIntrinsicMedia;delete stage.dataset.guidedTallMedia;stage.style.removeProperty('--guided-media-ratio');};
  const update=()=>{
   if(disposed)return;
   // Recovery cards have their own textual content; only their poster becomes natural-height.
   if(stage.querySelector('.gymplan-recovery')){clear();stage.dataset.guidedRecoveryCard='true';return;}
   delete stage.dataset.guidedRecoveryCard;
   const media=selected();if(!media){clear();posterUrl='';poster=undefined;return;}
   if(media instanceof HTMLImageElement){if(media.naturalWidth&&media.naturalHeight)setRatio(media.naturalWidth,media.naturalHeight);else clear();return;}
   if(media.videoWidth&&media.videoHeight){setRatio(media.videoWidth,media.videoHeight);return;}
   const url=media.poster;
   if(!url){clear();posterUrl='';poster=undefined;return;}
   if(posterUrl===url&&poster){if(poster.naturalWidth&&poster.naturalHeight)setRatio(poster.naturalWidth,poster.naturalHeight);return;}
   clear();posterUrl=url;const image=new Image();poster=image;
   image.onload=()=>{if(!disposed&&poster===image&&selected()===media&&!media.videoWidth)setRatio(image.naturalWidth,image.naturalHeight);};
   image.src=url;
  };
  const observer=new MutationObserver(update);
  observer.observe(stage,{subtree:true,childList:true,attributes:true,attributeFilter:['src','poster','class','hidden']});
  const events=['load','loadedmetadata','resize','error'];for(const event of events)stage.addEventListener(event,update,true);
  update();return()=>{disposed=true;observer.disconnect();for(const event of events)stage.removeEventListener(event,update,true);if(poster)poster.onload=null;};
 },[]);
 return <div {...props} ref={ref} className={className+' guided-media-stage'}/>;
});
