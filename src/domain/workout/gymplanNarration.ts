import { guidedNarrationRevision } from './guidedNarrationRevision';
import type { FuncionalPhase } from './funcional15';
import { GYMPLAN_CHOICES } from './gymplan15';
const stationIds=new Set(GYMPLAN_CHOICES.map(x=>x.id));
const base='/gymplan15-audio/kokoro-v1/';
const fixedIds=new Set(['warm-1','warm-2','warm-3','cool-1','cool-2']);
function originalGymplanNarrationTrack(phase:FuncionalPhase|undefined):string|undefined {
 if(!phase)return;
 if(phase.kind==='rest'&&[25,30,35].includes(phase.seconds))return base+'rest-'+phase.seconds+'s.mp3';
 if((phase.kind==='warmup'||phase.kind==='cooldown')&&fixedIds.has(phase.id)&&phase.seconds===60)return base+phase.id+'-60s.mp3';
 if(phase.kind==='work'&&phase.movement&&stationIds.has(phase.movement.id)&&[25,30,35].includes(phase.seconds))return base+phase.movement.id.slice('gymplan15:'.length)+'-'+phase.seconds+'s.mp3';
}

export function gymplanNarrationTrack(phase:FuncionalPhase|undefined):string|undefined {return guidedNarrationRevision(originalGymplanNarrationTrack(phase));}
