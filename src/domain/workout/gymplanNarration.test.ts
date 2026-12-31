import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gymplanPlan,GYMPLAN_LEVELS,GYMPLAN_CHOICES} from './gymplan15';
import {gymplanNarrationTrack} from './gymplanNarration';
const dir='public/gymplan15-audio/kokoro-v1/';
const manifest=JSON.parse(readFileSync(dir+'manifest.json','utf8'));
const generic=JSON.parse(readFileSync('public/guided-audio/kokoro-v1/manifest.json','utf8'));
describe('Narração GymPlan Kokoro local e alternativa segura',()=>{
 it('cobre 25 fases por intensidade e todas as 12 opções de estação',()=>{
  expect(manifest.voice).toBe('pm_alex');expect(manifest.files).toHaveLength(44);
  for(const level of GYMPLAN_LEVELS){
   for(const alt of GYMPLAN_CHOICES){
    const phases=gymplanPlan(level.id,[alt,alt,alt,alt,alt]);expect(phases).toHaveLength(25);
    for(const phase of phases){
     const track=gymplanNarrationTrack(phase);expect(track).toBeTruthy();expect(existsSync('public'+track)).toBe(true);
     expect(manifest.files.find((x:any)=>x.file===track?.split('/').at(-1))?.seconds).toBe(phase.seconds);
    }
   }
  }
 });
 it('cada MP3 corresponde ao manifesto, alertas e janelas de voz; substituições externas não recebem instruções de outro movimento',()=>{
  for(const [data,base] of [[manifest,dir],[generic,'public/guided-audio/kokoro-v1/']] as const)for(const f of data.files){
   expect(createHash('sha256').update(readFileSync(base+f.file)).digest('hex')).toBe(f.sha256);
   for(let i=0;i<f.cues.length;i++)expect(f.cues[i].at+f.cues[i].duration).toBeLessThanOrEqual(f.cues[i+1]?.at??f.seconds);
   expect(f.cues.at(-1)?.at).toBeCloseTo(f.seconds-4.7,2);
   if(!f.file.startsWith('glute-kick-back'))expect(f.cues.some((c:any)=>c.at===f.seconds-15)).toBe(true);
  }
  expect(generic.files).toHaveLength(3);
  for(const f of generic.files)expect(f.cues[0].text).toBe('Comece o exercício indicado na tela.');
 });
});
