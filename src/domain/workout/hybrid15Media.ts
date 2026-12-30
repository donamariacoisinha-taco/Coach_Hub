import { type HybridClock, type HybridPhase, addRecordedPhaseTime, tickHybridClock, moveHybridClock } from './hybrid15';

const videoNames: Record<string,string> = {
  'warm-1':'marcha-no-lugar', 'warm-2':'mobilidade', 'warm-3':'passo-lateral',
  'station-1':'agachamento-cadeira', 'station-2':'flexao-inclinada',
  'station-3':'remada-mochila', 'station-4':'marcha-rapida', 'station-5':'dead-bug',
  'cool-1':'panturrilha', 'cool-2':'quadriceps', 'cool-3':'peito', 'cool-4':'posterior',
};
export function originalHybridVideoForPhase(phase?: HybridPhase): string | undefined {
  if (!phase || phase.gymPlanOption || (phase.kind !== 'warmup' && phase.kind !== 'work' && phase.kind !== 'cooldown')) return undefined;
  const key = phase.kind === 'work' ? 'station-' + phase.station : phase.id;
  const name = videoNames[key];
  return name ? '/hybrid15-media/' + name + '-' + phase.seconds + 's.mp4' : undefined;
}
export function backpackReferenceForPhase(phase?: HybridPhase): string | undefined {
  return !phase?.gymPlanOption&&phase?.kind==='work'&&phase.station===3&&[25,30,35,40].includes(phase.seconds)
    ? '/hybrid15-media/remada-mochila-reference-v1-'+phase.seconds+'s.mp4' : undefined;
}
export function videoForPhase(phase?: HybridPhase): string | undefined {
  if (phase?.gymPlanOption) return undefined; // Silent alternative is driven by the ordinary timer.
  const backpackReference=backpackReferenceForPhase(phase);
  if(backpackReference)return '/hybrid15-media/remada-mochila-rocketbox-v1-'+phase!.seconds+'s.mp4';
  if (phase?.kind === 'work' && phase.station === 2 && [25,30,35,40].includes(phase.seconds)) {
    return '/hybrid15-media/flexao-inclinada-pexels-v1-' + phase.seconds + 's.mp4';
  }
  if (phase?.kind === 'work' && phase.station === 5 && [25,30,35,40].includes(phase.seconds)) {
    return '/hybrid15-media/dead-bug-owngym-v1-' + phase.seconds + 's.mp4';
  }
  if (phase?.kind === 'work' && phase.station === 4 && [25,30,35,40].includes(phase.seconds)) {
    return '/hybrid15-media/marcha-rapida-shared-v4-' + phase.seconds + 's.mp4';
  }
  if (phase?.kind === 'warmup' && phase.id==='warm-2' && phase.seconds===40) return '/hybrid15-media/mobilidade-shared-v4-40s.mp4';
  if (phase?.kind === 'cooldown' && phase.id==='cool-1' && phase.seconds===30) return '/hybrid15-media/panturrilha-owngym-v1-30s.mp4';
  if (phase?.kind === 'cooldown' && phase.id==='cool-4' && phase.seconds===30) return '/hybrid15-media/posterior-wide-v2-30s.mp4';
  return originalHybridVideoForPhase(phase);
}
// The narrated phases use the media position, not elapsed wall time.
// The ordinary timer drives rests and explicitly selected silent GymPlan phases.
export function tickHybridPlayer(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  if (clock.endAt === null || videoForPhase(phases[clock.index])) return clock;
  const next = tickHybridClock(clock, phases, Math.min(now, clock.endAt));
  return next.index !== clock.index && next.endAt !== null
    ? {...next, endAt: now + next.remainingMs} : next;
}
export function pauseHybridPlayer(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  return {...tickHybridPlayer(clock, phases, now), endAt:null};
}
export function moveHybridPlayer(clock: HybridClock, phases: HybridPhase[], delta: -1|1, now: number): HybridClock {
  const current = clock.endAt !== null
    ? {...clock, endAt: now + Math.max(1, clock.remainingMs)} : clock;
  return moveHybridClock(current, phases, delta, now);
}
export function syncHybridVideo(clock: HybridClock, phases: HybridPhase[], phaseId: string, elapsed: number, ended: boolean, now: number): HybridClock {
  const phase = phases[clock.index];
  if (!phase || phase.id !== phaseId || !videoForPhase(phase) || !Number.isFinite(elapsed)) return clock;
  if (ended && clock.endAt !== null) {
    return tickHybridClock({...addRecordedPhaseTime(clock,phase,clock.remainingMs), endAt:now, remainingMs:0}, phases, now);
  }
  const remainingMs = Math.max(0, Math.min(phase.seconds*1000, (phase.seconds-elapsed)*1000));
  return remainingMs === clock.remainingMs ? clock : {...addRecordedPhaseTime(clock,phase,clock.endAt===null?0:Math.max(0,clock.remainingMs-remainingMs)),remainingMs};
}
