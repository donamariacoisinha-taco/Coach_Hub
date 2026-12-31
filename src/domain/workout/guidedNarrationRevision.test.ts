import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {guidedNarrationRevision} from './guidedNarrationRevision';
const programs=['hiit15','funcional15','gymplan15','guided'];
const gaps=(f:any)=>Math.max(0,...f.cues.slice(1).map((b:any,i:number)=>b.at-f.cues[i].at-f.cues[i].duration));
describe('Revisão de pausas naturais da narração',()=>{
 it('encurta todas as lacunas anteriormente maiores que 15s, preservando identidade e conteúdo',()=>{
  let total=0;
  for(const program of programs){
   const base='/'+program+'-audio/';
   const from=JSON.parse(readFileSync('public'+base+'kokoro-v1/manifest.json','utf8'));
   const to=JSON.parse(readFileSync('public'+base+'kokoro-v2/manifest.json','utf8'));
   expect(from.voice).toBe(to.voice);
   for(const f of from.files){
    const prior=base+'kokoro-v1/'+f.file;
    const revised=guidedNarrationRevision(prior);
    const changed=to.files.find((x:any)=>x.file===f.file);
    if(gaps(f)<=15){expect(revised).toBe(prior);expect(changed).toBeUndefined();continue}
    total++;expect(revised).toBe(base+'kokoro-v2/'+f.file);expect(changed.seconds).toBe(f.seconds);
    expect(gaps(changed)).toBeLessThanOrEqual(15);
    expect(createHash('sha256').update(readFileSync('public'+revised)).digest('hex')).toBe(changed.sha256);
    expect(createHash('sha256').update(readFileSync('public'+prior)).digest('hex')).toBe(f.sha256);
    expect(new Set(changed.cues.map((c:any)=>c.text)).size).toBe(changed.cues.length);
    for(const c of f.cues)expect(changed.cues.some((n:any)=>n.text===c.text&&n.at===c.at)).toBe(true);
    for(let i=0;i<changed.cues.length;i++)expect(changed.cues[i].at+changed.cues[i].duration).toBeLessThanOrEqual(changed.cues[i+1]?.at??changed.seconds);
   }
  }
  expect(total).toBe(21);
 });
});
