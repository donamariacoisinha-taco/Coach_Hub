import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root=resolve(process.cwd(),'public/hiit15-real');
const manifest=JSON.parse(readFileSync(resolve(root,'manifest-v5.json'),'utf8'));
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');

describe('HIIT15 mídias v5 — referências IA revisadas',()=>{
  it('documenta as fontes sintéticas, preserva resolução HD e verifica integridade dos vídeos e pôsteres',()=>{
    expect(manifest.version).toBe(5);
    expect(manifest.clips.map((c:{id:string})=>c.id)).toEqual(['lateral-jumps','standing-climber']);
    for(const {id,duration} of [{id:'lateral-jumps',duration:4.25},{id:'standing-climber',duration:2.166667}]){
      const c=manifest.clips.find((clip:{id:string})=>clip.id===id);
      expect(c).toMatchObject({id,source:'synthetic',creator:'Google Flow',model:'Omni Flash 1.2',width:1280,height:720,duration,tracks:1});
      expect(c.termsUrl).toBe('https://policies.google.com/terms');
      const v=readFileSync(resolve(root,c.file)), p=readFileSync(resolve(root,c.poster));
      expect(v.toString('ascii',4,8)).toBe('ftyp');
      expect(p.toString('ascii',8,12)).toBe('WEBP');
      expect(v.length).toBe(c.videoBytes);
      expect(p.length).toBe(c.posterBytes);
      expect(hash(v)).toBe(c.videoSha256);
      expect(hash(p)).toBe(c.posterSha256);
    }
  });
  it('preserva os arquivos anteriores de saltos laterais e o pôster de cada versão',()=>{
    for(const version of ['v1','v2','v3']){
      for(const ext of ['mp4','webp']){
        expect(existsSync(resolve(root,'lateral-jumps-'+version+'.'+ext))).toBe(true);
      }
    }
  });
  it('preserva o vídeo 3D e a imagem original de mountain climber em pé',()=>{
    for(const ext of ['mp4','webp']){
      expect(existsSync(resolve(root,'../hiit15-media/standing-climber.'+ext))).toBe(true);
    }
  });
});
