import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {describe,it,expect} from 'vitest';
const root=resolve(process.cwd(),'public/hiit15-real');
type Clip={id:string;file:string;poster:string;creator:string;url:string;licenseUrl:string;videoBytes:number;posterBytes:number;videoSha256:string;posterSha256:string;width:number;height:number;};
const m=JSON.parse(readFileSync(resolve(root,'manifest-v2.json'),'utf8')) as {clips:Clip[];approvedPosters:{file:string;bytes:number;sha256:string}[]};
const hash=(x:Buffer)=>createHash('sha256').update(x).digest('hex');
describe('HIIT15 filmagens revisadas e pôsteres',()=>{it('preserva versões antigas, inclui 9 clipes v2 e 4 pôsteres corretos',()=>{
 expect(m.clips.map(x=>x.id).sort()).toEqual(['breathing','burpees','gentle-march','high-knees','lateral-jumps','march','mobility','squat','squat-jumps'].sort());
 for(const clip of m.clips){const v=readFileSync(resolve(root,clip.file)),w=readFileSync(resolve(root,clip.poster));expect(v.length).toBe(clip.videoBytes);expect(w.length).toBe(clip.posterBytes);expect(hash(v)).toBe(clip.videoSha256);expect(hash(w)).toBe(clip.posterSha256);expect(v.toString('ascii',4,8)).toBe('ftyp');expect(w.toString('ascii',8,12)).toBe('WEBP');expect(clip.width/clip.height).toBeGreaterThan(1.25);}
 expect(m.approvedPosters.length).toBe(4);for(const x of m.approvedPosters){const b=readFileSync(resolve(root,x.file));expect(b.length).toBe(x.bytes);expect(hash(b)).toBe(x.sha256);expect(b.toString('ascii',8,12)).toBe('WEBP');}
 expect(readFileSync(resolve(root,'mountain-climbers-v1.mp4')).length).toBeGreaterThan(0);
});});
