import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {GARMIN_MOVES,garminPlan} from './garmin15';
const src='public/garmin15-audio/natural-v2/';
const original=JSON.parse(readFileSync(src+'manifest.json','utf8'));
const revisedDir='public/garmin15-audio/legraise-v1/';
const revised=JSON.parse(readFileSync(revisedDir+'manifest.json','utf8'));
describe('Garmin substituição pontual por elevação de pernas',()=>{
 it('preserva 16 fases, 900s, duas voltas e a posição original da estação 2',()=>{
  const plan=garminPlan();
  expect(plan).toHaveLength(16);
  expect(plan.reduce((n,p)=>n+p.seconds,0)).toBe(900);
  const selected=plan.filter(p=>p.station===2&&p.kind==='work');
  expect(selected.map(p=>[p.round,p.seconds,p.name])).toEqual([[1,60,'Elevação de pernas deitado'],[2,60,'Elevação de pernas deitado']]);
  expect(GARMIN_MOVES.map(m=>m.name)).toEqual(['Agachamento','Elevação de pernas deitado','Alternância de pernas cruzada','Agachamento do prisioneiro','Agachamento e chute lateral','Agachamento com saltos e inclinação lateral','Burpee']);
  expect(GARMIN_MOVES[1].media?.video).toBe('/gymplan15-media/lying-floor-leg-raise.mp4');
  expect(existsSync('public'+GARMIN_MOVES[1].media?.video)).toBe(true);
  expect(existsSync('public'+GARMIN_MOVES[1].media?.poster)).toBe(true);
  expect(GARMIN_MOVES[1].instruction).toContain('lombar estável');
 });
 it('usa exclusivamente recortes neutros da voz anterior, com avisos 30/15/5s e preservação da antiga voz',()=>{
  expect(revised.voice).toBe('Fenrir');expect(revised.target_seconds).toBe(60);expect(revised.duration).toBeCloseTo(60,1);
  expect(revised.segments.map((s:any)=>s.at)).toEqual([0,9,18,25,30,37,45,50,55]);
  const allowed=['Ajuste de ritmo','Proteção lombar','Cada treino conta','Excelente','Metade','Finalizar com qualidade','15 segundos','Boa','5 segundos'];
  expect(revised.segments.map((s:any)=>s.cue)).toEqual(allowed);
  for(const entry of revised.segments){
   const source=original.files.find((x:any)=>x.file===entry.source);
   expect(source.sha256).toBe(entry.source_sha256);
   expect(source.speech_segments).toContainEqual({start:entry.start,end:entry.end,cue:entry.cue});
   expect(createHash('sha256').update(readFileSync(src+entry.source)).digest('hex')).toBe(source.sha256);
  }
  expect(createHash('sha256').update(readFileSync(revisedDir+revised.file)).digest('hex')).toBe(revised.sha256);
  expect(existsSync(src+'s2.mp3')).toBe(true);
 });
});
