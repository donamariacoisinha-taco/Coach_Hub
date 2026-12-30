/** Only the 80 exercise videos already individually reviewed and published, pinned to v2.2.0.
 * Deliberately exclude source files with an unclear movement, equipment, or mismatch. */
const approvedSlugs = new Set([
  '45-degree-leg-press-calf-raise',
  'abdominal-barbell-rollouts',
  'barbell-back-squat',
  'barbell-bench-press',
  'barbell-thruster',
  'bench-supported-dumbbell-external-rotation',
  'bench-t-spine-mobilization',
  'bent-over-dumbbell-reverse-fly',
  'bent-over-dumbbell-row',
  'bent-over-low-pulley-rear-delt-fly',
  'bodyweight-glute-bridge',
  'bodyweight-jump-squat',
  'bulgarian-split-squat',
  'cable-crunch',
  'cable-curl',
  'cable-external-rotation',
  'cable-glute-kickback',
  'cable-hip-abduction',
  'cable-hip-adduction',
  'cable-tricep-extension-with-v-bar',
  'chest-dip',
  'chest-supported-dumbbell-row',
  'chin-up',
  'close-grip-bench-press',
  'concept-2-rowing-machine',
  'curtsy-lunge',
  'deadlifts',
  'dumbbell-bench-press',
  'dumbbell-front-raise',
  'dumbbell-goblet-squat',
  'dumbbell-reverse-fly-on-incline-bench',
  'dumbbell-romanian-deadlift',
  'dumbbell-side-bends',
  'dumbbell-stiff-leg-deadlift',
  'dumbbell-walking-lunge',
  'dumbbell-wrist-curl',
  'exercise-ball-dumbbell-bench-press',
  'exercise-ball-leg-curl',
  'ez-bar-preacher-curl',
  'ez-bar-skullcrusher',
  'farmers-walk',
  'foam-rolling-thoracic-spine',
  'front-squat',
  'glute-kick-back',
  'high-inverted-row',
  'hip-abduction-machine',
  'hip-adduction-machine',
  'incline-bench-press',
  'incline-dumbbell-bench-press',
  'incline-dumbbell-curl',
  'lat-pull-down',
  'leg-curl',
  'lying-cable-pullover',
  'lying-floor-leg-raise',
  'machine-reverse-fly',
  'machine-row',
  'machine-t-bar-row',
  'one-arm-cable-extension',
  'push-up',
  'quadruped-extension-rotation',
  'reverse-grip-barbell-curl',
  'reverse-grip-lat-pull-down',
  'rocking-frog-stretch',
  'seated-arnold-press',
  'seated-cable-row',
  'seated-dumbbell-press',
  'seated-high-cable-row',
  'seated-leg-curl',
  'sit-up',
  'standing-barbell-curl',
  'standing-hammer-curl',
  'stiff-leg-deadlift',
  'straight-arm-lat-pull-down',
  'tall-kneeling-cable-lift',
  'tricep-bench-dip',
  'tricep-kickback',
  'two-arm-cable-lateral-raise',
  'two-arm-dumbbell-extension',
  'v-bar-pull-down',
  'wide-grip-pull-up'
]);
export const GYMPLAN_VIDEO_BASE = 'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';
export const GYMPLAN_CREDIT = {
  creator: 'GymPlan / namnq', provider: 'CC0',
  url: 'https://github.com/namnq/workout-free-videos/tree/v2.2.0',
} as const;
export function isApprovedGymPlanVideo(url: unknown): url is string {
  if (typeof url !== 'string' || !url.startsWith(GYMPLAN_VIDEO_BASE) || !url.endsWith('.mp4')) return false;
  return approvedSlugs.has(url.slice(GYMPLAN_VIDEO_BASE.length, -4));
}

/** Exact, locally hosted copies delivered with GymPlan 15 (#216), no extra assets or network dependency.
 * The pinned original remains the fallback when a local copy cannot load. */
const localSlugs = new Set([
  'bent-over-dumbbell-row','bodyweight-glute-bridge','bodyweight-jump-squat',
  'dumbbell-bench-press','dumbbell-goblet-squat','dumbbell-romanian-deadlift',
  'dumbbell-walking-lunge','glute-kick-back','high-inverted-row','lying-floor-leg-raise',
  'push-up','quadruped-extension-rotation','rocking-frog-stretch','sit-up',
]);
export function approvedGymPlanLocalMedia(url: unknown): {video:string;poster:string}|undefined {
  if (!isApprovedGymPlanVideo(url)) return undefined;
  const slug = url.slice(GYMPLAN_VIDEO_BASE.length, -4);
  if (!localSlugs.has(slug)) return undefined;
  return {video:'/gymplan15-media/'+slug+'.mp4',poster:'/gymplan15-media/'+slug+'.webp'};
}
