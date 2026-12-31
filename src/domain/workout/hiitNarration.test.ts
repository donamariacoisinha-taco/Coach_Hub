import {describe,it,expect} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {hiitPlan,HIIT_LEVELS,HIIT_ALTERNATIVES,HIIT_STANDARD} from './hiit15';
import {hiitNarrationTrack} from './hiitNarration';
type ManifestFile={file:string;seconds:number;sha256:string;cues:{at:number;duration:number;text:string}[]};
const dir='public/hiit15-audio/kokoro-v1/';
const manifest=JSON.parse(readFileSync(dir+'manifest.json','utf8')) as {voice:string;files:ManifestFile[]};
describe('Narração HIIT Kokoro local',()=>{
 it('cobre as 25 fases nos três níveis e as alternativas exatas, sem narrar outro movimento',()=>{
  expect(manifest.voice).toBe('pm_alex');expect(manifest.files).toHaveLength(38);
  for(const level of HIIT_LEVELS){
   const phases=hiitPlan(level.id);expect(phases).toHaveLength(25);
   for(const p of [...phases,...hiitPlan(level.id,HIIT_ALTERNATIVES)]){const track=hiitNarrationTrack(p);expect(track).toBeTruthy();expect(existsSync('public'+track)).toBe(true);expect(manifest.files.find(x=>x.file===track?.split('/').at(-1))?.seconds).toBe(p.seconds)}
   const phase=phases.find(x=>x.kind==='work')!;
   expect(hiitNarrationTrack({...phase,movement:{...HIIT_STANDARD[0],id:'custom:library'}})).toBe('/guided-audio/kokoro-v'+(phase.seconds===45?'2':'1')+'/catalog-work-'+phase.seconds+'s.mp3');
  }
 });
 it('valida hashes, janela de falas e alerta cinco segundos sem sobrepor o beep',()=>{
  for(const f of manifest.files){const data=readFileSync(dir+f.file);expect(createHash('sha256').update(data).digest('hex')).toBe(f.sha256);
   for(let i=0;i<f.cues.length;i++){const c=f.cues[i];expect(c.at+c.duration).toBeLessThanOrEqual(f.cues[i+1]?.at??f.seconds);}
   const last=f.cues.at(-1)!;expect(last.at).toBeCloseTo(f.seconds-4.7,2);expect(last.text).toBe('Cinco segundos.');
   if(f.seconds>=30)expect(f.cues.some(c=>c.at===f.seconds-15&&c.text==='Quinze segundos.')).toBe(true);
  }
 });
});
