import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { approvedGymPlanLocalMedia, isApprovedGymPlanVideo } from '../../lib/exercises/gymPlanMedia';

/** A video-only exercise is still usable. Never fabricate a thumbnail or autoplay
 * several hidden videos in the exercise list; the user explicitly requests playback. */
export function GymPlanSetupVideo({name,video}:{key?:string;name:string;video:string}){
  const [requested,setRequested]=useState(false);
  const [localFailed,setLocalFailed]=useState(false);
  const [failed,setFailed]=useState(false);
  if(!isApprovedGymPlanVideo(video))return null;
  const local=approvedGymPlanLocalMedia(video);
  return <div className="my-2 space-y-2">
    {!requested?<button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800" onClick={()=>setRequested(true)}><Play aria-hidden="true" className="size-4"/>Ver demonstração: {name}</button>:
      failed?<p role="status">Vídeo indisponível. Consulte a técnica acima.</p>:
      <video aria-label={'Demonstração: '+name} src={local&&!localFailed?local.video:video} poster={local?.poster} muted loop playsInline controls autoPlay preload="metadata" className="max-h-[45vh] w-full rounded-xl object-contain" onError={()=>{if(local&&!localFailed)setLocalFailed(true);else setFailed(true);}}/>}
    <p className="text-xs text-slate-600">Demonstração por IA · <a className="underline" href="https://github.com/namnq/workout-free-videos/tree/v2.2.0" target="_blank" rel="noreferrer">GymPlan</a> (<a className="underline" href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0</a>)</p>
  </div>;
}
