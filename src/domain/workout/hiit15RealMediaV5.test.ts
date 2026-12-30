import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root=resolve(process.cwd(),'public/hiit15-real');
const manifest=JSON.parse(readFileSync(resolve(root,'manifest-v5.json'),'utf8'));
const hash=(b:Buffer)=>createHash('sha256').update(b).digest('hex');

describe('HIIT15 salto lateral v5 — referência IA revisada',()=>{
  it('documenta a fonte sintética, preserva a resolução HD e verifica integridade do vídeo e pôster',()=>{
    expect(manifest.version).toBe(5);
    expect(manifest.clips).toHaveLength(1);
    const c=manifest.clips[0];
    expect(c).toMatchObject({id:'lateral-jumps',source:'synthetic',creator:'Google Flow',model:'Omni Flash 1.2',width:1280,height:720,duration:4.25,tracks:1});
    expect(c.termsUrl).toBe('https://policies.google.com/terms');
    const v=readFileSync(resolve(root,c.file)), p=readFileSync(resolve(root,c.poster));
    expect(v.toString('ascii',4,8)).toBe('ftyp');
    expect(p.toString('ascii',8,12)).toBe('WEBP');
    expect(v.length).toBe(c.videoBytes);
    expect(p.length).toBe(c.posterBytes);
    expect(hash(v)).toBe(c.videoSha256);
    expect(hash(p)).toBe(c.posterSha256);
  });
  it('preserva os arquivos anteriores de saltos laterais e o pôster de cada versão',()=>{
    for(const version of ['v1','v2','v3']){
      for(const ext of ['mp4','webp']){
        expect(existsSync(resolve(root,'lateral-jumps-'+version+'.'+ext))).toBe(true);
      }
    }
  });
});
