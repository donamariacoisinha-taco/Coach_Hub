import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
const root='public/hybrid15-audio/natural-v1/';
describe('hybrid natural recordings',()=>{
 it('preserves 27 original phase voices and verifies exact phrase timing and asset integrity',()=>{
  const m=JSON.parse(readFileSync(root+'manifest.json','utf8')) as {files:{file:string;source:string;duration:number;speech:[number,number][];sha256:string;bytes:number}[]};
  expect(m.files).toHaveLength(27);
  for(const f of m.files){
   expect(f.speech[0][0]).toBe(0);expect(f.speech.at(-1)?.[0]).toBe(f.duration-5);
   expect(f.speech.at(-1)?.[1]).toBeLessThan(f.duration);
   for(let i=1;i<f.speech.length;i++)expect(f.speech[i][0]).toBeGreaterThan(f.speech[i-1][1]);
   expect(existsSync('public/hybrid15-media/'+f.source)).toBe(true);
   const bytes=readFileSync(root+f.file);expect(bytes.length).toBe(f.bytes);expect(createHash('sha256').update(bytes).digest('hex')).toBe(f.sha256);
  }
 })
})
