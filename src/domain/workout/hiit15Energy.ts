import type { HybridClock } from './hybrid15';
import type { HiitLevel, HiitPhase } from './hiit15';

export type EnergyProfile = { weightKg: number; age?: number; heightCm?: number; sex?: 'male' | 'female' };
export type HiitEnergy = { seconds: number; lowMetSeconds: number; highMetSeconds: number };
export const zeroHiitEnergy = (): HiitEnergy => ({ seconds: 0, lowMetSeconds: 0, highMetSeconds: 0 });

// Illustrative MET bands derived from the 2024 Adult Compendium; not measured for Kyron or the individual.
// https://pacompendium.com/conditioning-exercise/
function metRange(phase: HiitPhase, level: HiitLevel): [number, number] {
  if (phase.kind === 'work') return level === 'moderate' ? [4, 6] : level === 'high' ? [6, 8] : [7.5, 10];
  if (phase.kind === 'warmup') return [2.5, 4];
  if (phase.kind === 'rest' || phase.kind === 'round-break') return [1.5, 3];
  return [1.5, 2.5];
}
function addSeconds(total: HiitEnergy, phase: HiitPhase, seconds: number, level: HiitLevel): HiitEnergy {
  const [lo, hi] = metRange(phase, level);
  return { seconds: total.seconds + seconds, lowMetSeconds: total.lowMetSeconds + lo * seconds, highMetSeconds: total.highMetSeconds + hi * seconds };
}
/** Only elapsed running time is accrued, including partial phases. Skips, pauses and planned
 * position jumps are never counted as exercise; revisited work counts only if actually timed. */
export function accrueHiitEnergy(total: HiitEnergy, clock: HybridClock, phases: readonly HiitPhase[], now: number, level: HiitLevel): HiitEnergy {
  if (clock.endAt === null || clock.index >= phases.length || !Number.isFinite(now)) return total;
  let ms = Math.max(0, now - (clock.endAt - clock.remainingMs));
  let result = total;
  for (let index = clock.index; index < phases.length && ms > 0; index++) {
    const available = index === clock.index ? clock.remainingMs : phases[index].seconds * 1000;
    const used = Math.min(ms, Math.max(0, available));
    if (used > 0) result = addSeconds(result, phases[index], used / 1000, level);
    ms -= used;
  }
  return result;
}
/** Restart discards ONLY the current attempt, not any preceding phase.
 * This keeps the session totals aligned with the reset timer and prevents
 * the discarded attempt from being counted again on completion. The total
 * passed here already corresponds to the last clock update. */
export function discardCurrentHiitEnergy(total:HiitEnergy,clock:HybridClock,phases:readonly HiitPhase[],level:HiitLevel):HiitEnergy{
 const phase=phases[clock.index];if(!phase)return total;
 const seconds=Math.max(0,Math.min(phase.seconds,phase.seconds-clock.remainingMs/1000));
 const [lo,hi]=metRange(phase,level);
 return {seconds:Math.max(0,total.seconds-seconds),lowMetSeconds:Math.max(0,total.lowMetSeconds-lo*seconds),highMetSeconds:Math.max(0,total.highMetSeconds-hi*seconds)};
}
export function plannedHiitEnergy(phases: readonly HiitPhase[], level: HiitLevel): HiitEnergy {
  return phases.reduce((total, phase) => addSeconds(total, phase, phase.seconds, level), zeroHiitEnergy());
}
const validWeight = (n: number) => Number.isFinite(n) && n >= 30 && n <= 300;
export function hasPersonalRestingEstimate(p: EnergyProfile): boolean {
  return validWeight(p.weightKg) && typeof p.age === 'number' && Number.isFinite(p.age) && p.age >= 19 && p.age <= 78 &&
    typeof p.heightCm === 'number' && Number.isFinite(p.heightCm) && p.heightCm >= 120 && p.heightCm <= 230 &&
    (p.sex === 'male' || p.sex === 'female');
}
/** Gross MET kcal minus estimated resting energy = active kcal (above rest).
 * With complete adult data, resting expenditure uses Mifflin–St Jeor (1990),
 * https://doi.org/10.1093/ajcn/51.2.241. Otherwise subtract the standard 1 MET.
 * Sex affects resting baseline, not an invented multiplier on exercise MET.
 */
export function estimateActiveHiitCalories(total: HiitEnergy, p: EnergyProfile): [number, number] | undefined {
  if (!validWeight(p.weightKg)) return undefined;
  const kcalPerMetSecond = 3.5 * p.weightKg / 200 / 60;
  const personalized = hasPersonalRestingEstimate(p);
  const restingPerSecond = personalized
    ? (10 * p.weightKg + 6.25 * p.heightCm! - 5 * p.age! + (p.sex === 'male' ? 5 : -161)) / 86400
    : kcalPerMetSecond;
  return [total.lowMetSeconds, total.highMetSeconds].map(metSec =>
    Math.max(0, Math.round(metSec * kcalPerMetSecond - restingPerSecond * total.seconds))) as [number, number];
}
