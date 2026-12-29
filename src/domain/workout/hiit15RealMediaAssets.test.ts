import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {describe,it,expect} from 'vitest';
const root=resolve(process.cwd(),'public/hiit15-real');
type Clip={id:string;file:string;poster:string;creator:string;url:string;licenseUrl:string;videoBytes:number;posterBytes:number;videoSha256:string;posterSha256:string};
const manifest=JSON.parse(readFileSync(resolve(root,'manifest.json'),'utf8')) as {clips:Clip[]};
describe('HIIT 15 – filmagens reais',()=>{
 it('contém os cinco movimentos da ficha e a variante sem salto, com arquivos íntegros e fonte',()=>{
  expect(manifest.clips.map(c=>c.id).sort()).toEqual(['burpees','high-knees','lateral-jumps','mountain-climbers','squat','squat-jumps'].sort());
  for(const clip of manifest.clips){
   const video=readFileSync(resolve(root,clip.file));const poster=readFileSync(resolve(root,clip.poster));
   expect(video.toString('ascii',4,8)).toBe('ftyp');expect(poster.toString('ascii',8,12)).toBe('WEBP');
   expect(video.length).toBe(clip.videoBytes);expect(poster.length).toBe(clip.posterBytes);
   expect(createHash('sha256').update(video).digest('hex')).toBe(clip.videoSha256);
   expect(createHash('sha256').update(poster).digest('hex')).toBe(clip.posterSha256);
   expect(clip.url).toMatch(/^https:\/\//);expect(clip.licenseUrl).toMatch(/^https:\/\//);
   expect(clip.creator.length).toBeGreaterThan(0);
  }
  expect(manifest.clips.reduce((n,c)=>n+c.videoBytes+c.posterBytes,0)).toBeLessThan(1_000_000);
 });
});