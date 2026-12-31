/** Revised versions of the same exact tracks; all previous files stay available. */
const revisions=new Set([
  '/funcional15-audio/kokoro-v2/cool-1-240s.mp3',
  '/funcional15-audio/kokoro-v2/cross-crunch-45s.mp3',
  '/funcional15-audio/kokoro-v2/gentle-cross-crunch-45s.mp3',
  '/funcional15-audio/kokoro-v2/hip-hinge-45s.mp3',
  '/funcional15-audio/kokoro-v2/knee-push-up-45s.mp3',
  '/funcional15-audio/kokoro-v2/pike-push-up-45s.mp3',
  '/funcional15-audio/kokoro-v2/push-up-45s.mp3',
  '/funcional15-audio/kokoro-v2/short-hinge-45s.mp3',
  '/funcional15-audio/kokoro-v2/wall-pike-45s.mp3',
  '/guided-audio/kokoro-v2/catalog-work-45s.mp3',
  '/gymplan15-audio/kokoro-v2/rest-35s.mp3',
  '/hiit15-audio/kokoro-v2/burpees-45s.mp3',
  '/hiit15-audio/kokoro-v2/high-knees-45s.mp3',
  '/hiit15-audio/kokoro-v2/lateral-jumps-45s.mp3',
  '/hiit15-audio/kokoro-v2/lateral-step-45s.mp3',
  '/hiit15-audio/kokoro-v2/march-45s.mp3',
  '/hiit15-audio/kokoro-v2/mountain-climbers-45s.mp3',
  '/hiit15-audio/kokoro-v2/squat-45s.mp3',
  '/hiit15-audio/kokoro-v2/squat-jumps-45s.mp3',
  '/hiit15-audio/kokoro-v2/standing-climber-45s.mp3',
  '/hiit15-audio/kokoro-v2/step-burpee-45s.mp3',
]);
export function guidedNarrationRevision(track:string|undefined):string|undefined{
 if(!track)return;
 const newer=track.replace('/kokoro-v1/','/kokoro-v2/');
 return revisions.has(newer)?newer:track;
}
