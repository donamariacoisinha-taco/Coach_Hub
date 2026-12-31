import { guidedNarrationRevision } from './guidedNarrationRevision';
import type { HiitPhase } from './hiit15';

const stationIds=new Set(['high-knees','burpees','lateral-jumps','mountain-climbers','squat-jumps','march','step-burpee','lateral-step','standing-climber','squat']);
const fixedIds=new Set(['warm-1','warm-2','warm-3','cool-1','cool-2']);
/** Match exact exercise IDs for technical guidance; otherwise use neutral coaching for catalog substitutions. */
function originalHiitNarrationTrack(phase:HiitPhase|undefined):string|undefined{
 if(!phase)return;
 const base='/hiit15-audio/kokoro-v1/';
 if(phase.kind==='rest'&&[15,20,30].includes(phase.seconds))return base+'rest-'+phase.seconds+'s.mp3';
 if((phase.kind==='warmup'||phase.kind==='cooldown')&&fixedIds.has(phase.id)&&phase.seconds===60)return base+phase.id+'-60s.mp3';
 if(phase.kind==='work'&&[30,40,45].includes(phase.seconds)&&phase.movement?.id.startsWith('hiit15:')){
  const id=phase.movement.id.slice('hiit15:'.length);
  if(stationIds.has(id))return base+id+'-'+phase.seconds+'s.mp3';
 }
 if(phase.kind==='work'&&phase.movement&&[30,40,45].includes(phase.seconds))return '/guided-audio/kokoro-v1/catalog-work-'+phase.seconds+'s.mp3';
}

export function hiitNarrationTrack(phase:HiitPhase|undefined):string|undefined {return guidedNarrationRevision(originalHiitNarrationTrack(phase));}
