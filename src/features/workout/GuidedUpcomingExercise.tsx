import {useState} from 'react';
import type {HybridPhase} from '../../domain/workout/hybrid15';
const isRest=(phase:HybridPhase)=>phase.kind==='rest'||phase.kind==='round-break';
/** Use only the currently resolved run plan (including substitutions and rounds). */
export function upcomingExercise<T extends HybridPhase>(plan:readonly T[],index:number,remainingMs:number):{phase:T;afterRest:boolean}|undefined{
 if(!Number.isFinite(remainingMs)||remainingMs<=0||remainingMs>10000||!plan[index])return;
 const upcoming=plan.slice(index+1),offset=upcoming.findIndex(p=>!isRest(p));
 if(offset<0)return;
 return {phase:upcoming[offset],afterRest:!isRest(plan[index])&&upcoming.slice(0,offset).some(isRest)};
}
export function GuidedUpcomingExercise({name,poster,afterRest}:{name:string;poster?:string;afterRest:boolean}){
 const [failed,setFailed]=useState<string>();
 return <aside data-guided-next-preview="true" className="guided-upcoming" aria-label={(afterRest?'Após o descanso: ':'A seguir: ')+name} role="status">
 {poster&&failed!==poster&&<img src={poster} alt="" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(poster)}/>}
 <div><span>{afterRest?'Após o descanso':'A seguir'}</span><strong title={name}>{name}</strong></div>
 </aside>;
}
