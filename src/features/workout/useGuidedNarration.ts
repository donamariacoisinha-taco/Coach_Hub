import { useEffect, useRef, useState } from 'react';
import { requestMediaPlayback, stopMediaPlayback } from './guardedMediaPlayback';

export type GuidedNarrationTarget={key:string;src:string;elapsed:number;running:boolean};
/** A single detached-safe media node, always synchronized to the workout clock.
 * A new phase/restart invalidates any pending play request; no arbitrary catalog
 * substitution may inherit another exercise's narration. */
export function useGuidedNarration(target:GuidedNarrationTarget|undefined) {
 const [soundEnabled,setSoundEnabled]=useState(true);
 const [playbackBlocked,setPlaybackBlocked]=useState(false);
 const blocked=useRef(false);
 const audioRef=useRef<HTMLAudioElement>(null);
 const desired=useRef<GuidedNarrationTarget|undefined>();
 const key=useRef<string|undefined>();
 const active=useRef(false);
 const align=(node:HTMLAudioElement,elapsed:number,force=false)=>{
  if(!force&&(node.readyState<1||node.seeking))return;
  const time=Math.max(0,Number.isFinite(node.duration)?Math.min(elapsed,node.duration):elapsed);
  if(force||Math.abs(node.currentTime-time)>.65){try{node.currentTime=time}catch{/* wait for metadata */}}
 };
 const play=(node:HTMLAudioElement,gesture=false)=>{
  if(blocked.current&&!gesture)return;
  if(gesture){blocked.current=false;setPlaybackBlocked(false)}
  void requestMediaPlayback(node,gesture).then(ok=>{if(ok&&active.current){blocked.current=false;setPlaybackBlocked(false)}}).catch(error=>{
   if(active.current&&error?.name==='NotAllowedError'){blocked.current=true;setPlaybackBlocked(true)}
  });
 };
 const sync=(next:GuidedNarrationTarget|undefined, enabled:boolean,gesture=false)=>{
  const node=audioRef.current;
  desired.current=next;
  if(!node)return;
  active.current=Boolean(next&&next.running&&enabled);
  if(!next){stopMediaPlayback(node);key.current=undefined;if(node.hasAttribute('src')){node.removeAttribute('src');node.load()}return}
  if(key.current!==next.key||node.getAttribute('src')!==next.src){
   stopMediaPlayback(node);key.current=next.key;
   if(node.getAttribute('src')!==next.src)node.src=next.src;
   align(node,next.elapsed,true);
  }else align(node,next.elapsed,gesture);
  if(active.current){if(node.paused||gesture)play(node,gesture)}else stopMediaPlayback(node);
 };
 const start=(next:GuidedNarrationTarget)=>sync(next,soundEnabled,true);
 const retryPlayback=()=>sync(target,soundEnabled,true);
 const toggleSound=()=>{
  const enabled=!soundEnabled;setSoundEnabled(enabled);sync(target,enabled,true);
 };
 const loadedMetadata=()=>{
  const node=audioRef.current,current=desired.current;
  if(!node||!current||node.getAttribute('src')!==current.src)return;
  align(node,current.elapsed,true);if(active.current&&node.paused)play(node);
 };
 useEffect(()=>{sync(target,soundEnabled)},[target?.key,target?.src,target?.elapsed,target?.running,soundEnabled]);
 useEffect(()=>{const node=audioRef.current;return()=>{active.current=false;desired.current=undefined;key.current=undefined;stopMediaPlayback(node);if(node?.hasAttribute('src')){node.removeAttribute('src');node.load()}}},[]);
 return {audioRef,soundEnabled,toggleSound,start,loadedMetadata,playbackBlocked,retryPlayback};
}
