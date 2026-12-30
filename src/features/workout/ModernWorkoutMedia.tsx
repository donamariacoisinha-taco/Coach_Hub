import React,{useEffect,useState} from 'react';
import {ImageOff,Info} from 'lucide-react';

export function ModernWorkoutMedia({name,video,image,onPreview,running=true}:{name:string;video?:string|null;image?:string|null;onPreview:()=>void;running?:boolean}){
 const [failedVideo,setFailedVideo]=useState<string|null>(null),[failedImage,setFailedImage]=useState<string|null>(null);
 const ref=React.useRef<HTMLVideoElement|null>(null);
 useEffect(()=>{setFailedVideo(null);setFailedImage(null)},[name,video,image]);
 useEffect(()=>{const media=ref.current;if(media){if(running)void media.play().catch(()=>{});else media.pause()}},[running,video,name]);
 const showVideo=!!video&&failedVideo!==video;
 const showImage=!!image&&failedImage!==image;
 return <figure className="modern-workout-media" data-testid="modern-workout-media">
  {showVideo?<video ref={ref} key={video!} src={video!} poster={showImage?image!:undefined} aria-label={`Demonstração: ${name}`} muted loop playsInline autoPlay={running} preload="metadata" onError={()=>setFailedVideo(video!)}/>:showImage?<img key={image!} src={image!} alt={`Demonstração: ${name}`} referrerPolicy="no-referrer" onError={()=>setFailedImage(image!)}/>:<div className="modern-media-empty"><ImageOff aria-hidden="true" size={30}/><p>Demonstração ainda indisponível</p></div>}
  {(showVideo||showImage)&&<button type="button" className="modern-media-info" aria-label={`Ver técnica de ${name}`} onClick={onPreview}><Info size={20} aria-hidden="true"/></button>}
 </figure>
}
