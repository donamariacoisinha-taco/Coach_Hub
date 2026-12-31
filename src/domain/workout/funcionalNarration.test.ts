import {describe,it,expect} from 'vitest';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {funcionalPlan,FUNCIONAL_LEVELS,FUNCIONAL_ALTERNATIVES,FUNCIONAL_STANDARD} from './funcional15';
import {funcionalNarrationTrack} from './funcionalNarration';
type File={file:string;seconds:number;sha256:string;cues:{at:number;duration:number;text:string}[]};
const base='public/funcional15-audio/kokoro-v1/';
const manifest=JSON.parse(readFileSync(base+'manifest.json','utf8')) as {voice:string;files:File[]};
const hiit=JSON.parse(readFileSync('public/hiit15-audio/kokoro-v1/manifest.json','utf8')) as {voice:string;files:File[]};
describe('Narração Funcional Kokoro local',()=>{
 it('cobre 36 fases em todas as intensidades e as seis opções, mantendo identidade exata',()=>{
  expect(manifest.voice).toBe(hiit.voice);expect(manifest.files).toHaveLength(30);
  for(const level of FUNCIONAL_LEVELS){
   const phases=funcionalPlan(level.id);expect(phases).toHaveLength(36);
   for(const p of [...phases,...FUNCIONAL_ALTERNATIVES.flatMap(alt=>funcionalPlan(level.id,[alt,...FUNCIONAL_STANDARD.slice(1)]))]){
    const track=funcionalNarrationTrack(p);expect(track).toBeTruthy();expect(existsSync('public'+track)).toBe(true);
    expect([...manifest.files,...hiit.files].find(x=>x.file===track?.split('/').at(-1))?.seconds).toBe(p.seconds);
   }
   const phase=phases.find(x=>x.kind==='work')!;
   expect(funcionalNarrationTrack({...phase,movement:{...FUNCIONAL_STANDARD[0],id:'custom:library'}})).toBe('/guided-audio/kokoro-v'+(phase.seconds===45?'2':'1')+'/catalog-work-'+phase.seconds+'s.mp3');
  }
 });
 it('valida hash, duração e alertas; não sobrepõe falas',()=>{
  for(const f of manifest.files){expect(createHash('sha256').update(readFileSync(base+f.file)).digest('hex')).toBe(f.sha256);
   for(let i=0;i<f.cues.length;i++){const c=f.cues[i];expect(c.at+c.duration).toBeLessThanOrEqual(f.cues[i+1]?.at??f.seconds);}
   expect(f.cues.some(c=>c.at===f.seconds-15&&c.text==='Quinze segundos.')).toBe(true);
   expect(f.cues.at(-1)?.at).toBeCloseTo(f.seconds-4.7,2);
  }
 });
});
