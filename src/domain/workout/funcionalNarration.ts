import { guidedNarrationRevision } from './guidedNarrationRevision';
import type { FuncionalPhase } from './funcional15';
const localIds=new Set(['push-up','hip-hinge','cross-crunch','pike-push-up','knee-push-up','short-hinge','gentle-cross-crunch','wall-pike']);
const sharedIds=new Set(['high-knees','march','mountain-climbers']);
const fixedDurations:Record<string,number>={'warm-1':120,'warm-2':120,'warm-3':60,'cool-1':240,'cool-child':30,'cool-2':30};
const base='/funcional15-audio/kokoro-v1/';
const shared='/hiit15-audio/kokoro-v1/';
/** Exact IDs receive exercise-specific instructions; other catalog substitutions receive neutral coaching. GymPlan has a separate map. */
function originalFuncionalNarrationTrack(phase:FuncionalPhase|undefined):string|undefined {
 if(!phase)return;
 if(phase.kind==='rest'&&[15,20,30].includes(phase.seconds))return shared+'rest-'+phase.seconds+'s.mp3';
 if((phase.kind==='warmup'||phase.kind==='cooldown')&&fixedDurations[phase.id]===phase.seconds)return base+phase.id+'-'+phase.seconds+'s.mp3';
 if(phase.kind==='work'&&[30,40,45].includes(phase.seconds)&&phase.movement?.id.startsWith('funcional15:')){
  const id=phase.movement.id.slice('funcional15:'.length);
  if(localIds.has(id))return base+id+'-'+phase.seconds+'s.mp3';
  if(sharedIds.has(id))return shared+id+'-'+phase.seconds+'s.mp3';
 }
 if(phase.kind==='work'&&phase.movement&&[30,40,45].includes(phase.seconds))return '/guided-audio/kokoro-v1/catalog-work-'+phase.seconds+'s.mp3';
}

export function funcionalNarrationTrack(phase:FuncionalPhase|undefined):string|undefined {return guidedNarrationRevision(originalFuncionalNarrationTrack(phase));}
