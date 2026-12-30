import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { hybridPlan } from '../../domain/workout/hybrid15';
import { videoForPhase, originalHybridVideoForPhase, backpackReferenceForPhase, tickHybridPlayer, pauseHybridPlayer, moveHybridPlayer, syncHybridVideo } from '../../domain/workout/hybrid15Media';
import { initialHybridClock, resumeHybridClock } from '../../domain/workout/hybrid15';

const manifest = JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest.json'),'utf8')) as {videos: {file:string;size:number;sha256:string;seconds:number;duration:number}[]};
describe('Arquivos originais aprovados do Híbrido 15', () => {
  it('cobre exatamente as 27 mídias utilizadas nas quatro semanas', () => {
    const expected=new Set<string>();
    for (const [week,alternative] of [[1,false],[2,false],[3,false],[4,false],[4,true]] as const) for (const p of hybridPlan(week,alternative)) {
      const src=originalHybridVideoForPhase(p); if(src) expected.add(src.split('/').pop()!);
    }
    expect(expected.size).toBe(27);
    expect(manifest.videos.map(v=>v.file).sort()).toEqual([...expected].sort());
  });
  it('possui pôster correspondente a cada vídeo, sem mudar o MP4 original', () => {
    const posters = new Set(manifest.videos.map(v=>v.file.replace(/-\d+s\.mp4$/, '-poster.webp')));
    expect(posters.size).toBe(12);
    for (const poster of posters) {
      const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',poster));
      expect(bytes.toString('ascii',0,4)).toBe('RIFF');
      expect(bytes.toString('ascii',8,12)).toBe('WEBP');
      expect(bytes.byteLength).toBeLessThan(50_000);
    }
  });
  for (const file of manifest.videos) {
    it(file.file+' corresponde ao MP4 aprovado', () => {
      const path=resolve(process.cwd(),'public/hybrid15-media',file.file);
      expect(existsSync(path),'Falta o MP4 original: '+file.file).toBe(true);
      const bytes=readFileSync(path);
      expect(bytes.byteLength).toBe(file.size);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256);
      expect(Math.abs(file.duration-file.seconds)).toBeLessThan(0.05);
    });
  }
  it('preserva SHA-256, duração e posição da narração nos quatro novos arquivos da flexão inclinada',()=>{
    const extra=JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest-incline-pexels-v1.json'),'utf8'));
    expect(extra.videos.map(v=>v.seconds)).toEqual([25,30,35,40]);
    for(const v of extra.videos){
      for(const media of [v.original,v.updated]){
        const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',media.file));
        expect(bytes.length).toBe(media.bytes);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(media.sha256);
      }
      for(const field of ['audioSha256','audioStart','audioDuration','videoDuration','formatDuration'])expect(v.updated[field]).toBe(v.original[field]);
      const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===2)!;
      expect(videoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.updated.file);
      expect(originalHybridVideoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.original.file);
    }
    const poster=readFileSync(resolve(process.cwd(),'public/hybrid15-media',extra.poster.file));
    expect(createHash('sha256').update(poster).digest('hex')).toBe(extra.poster.sha256);
  });
  it('verifica quatro vídeos de dead bug alternado, áudio narrado e duração idênticos e atribuição CC BY 4.0',()=>{
    const extra=JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest-deadbug-owngym-v1.json'),'utf8'));
    expect(extra).toMatchObject({creator:'OwnGym exercise library',license:'CC BY 4.0'});
    expect(extra.videos.map(v=>v.seconds)).toEqual([25,30,35,40]);
    for(const v of extra.videos){
      for(const media of [v.original,v.updated]){
        const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',media.file));
        expect(bytes.length).toBe(media.bytes);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(media.sha256);
      }
      for(const field of ['audioSha256','audioStart','audioDuration','videoDuration','formatDuration'])expect(v.updated[field]).toBe(v.original[field]);
      const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===5)!;
      expect(videoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.updated.file);
      expect(originalHybridVideoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.original.file);
    }
    const poster=readFileSync(resolve(process.cwd(),'public/hybrid15-media',extra.poster.file));
    expect(createHash('sha256').update(poster).digest('hex')).toBe(extra.poster.sha256);
  });
  it('valida seis melhorias de marcha, mobilidade e panturrilha com narração e duração originais',()=>{
    const entries=JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest-march-mobility-calf-v1.json'),'utf8'));
    expect(entries.map(e=>e.id)).toEqual(['marcha-rapida','mobilidade','panturrilha']);
    expect(entries.reduce((n,e)=>n+e.videos.length,0)).toBe(6);
    for(const e of entries){
      for(const v of e.videos){
        for(const media of [v.original,v.updated]){
          const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',media.file));
          expect(bytes.length).toBe(media.bytes);
          expect(createHash('sha256').update(bytes).digest('hex')).toBe(media.sha256);
        }
        for(const field of ['audioSha256','audioStart','audioDuration','videoDuration','formatDuration'])expect(v.updated[field]).toBe(v.original[field]);
        const phase=hybridPlan(1).find(p=>e.id==='marcha-rapida'?p.kind==='work'&&p.station===4:e.id==='mobilidade'?p.id==='warm-2':p.id==='cool-1')!;
        expect(videoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.updated.file);
        expect(originalHybridVideoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.original.file);
      }
      const poster=readFileSync(resolve(process.cwd(),'public/hybrid15-media',e.poster.file));
      expect(createHash('sha256').update(poster).digest('hex')).toBe(e.poster.sha256);
    }
  });
  it('verifica as quatro referências estáticas narradas da remada, incluindo áudio byte a byte e duração originais',()=>{
    const extra=JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest-backpack-reference-v1.json'),'utf8'));
    expect(extra.videos.map(v=>v.seconds)).toEqual([25,30,35,40]);
    expect(extra.description).toContain('Não é demonstração em movimento');
    for(const v of extra.videos){
      for(const media of [v.original,v.updated]){
        const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',media.file));
        expect(bytes.length).toBe(media.bytes);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(media.sha256);
      }
      for(const field of ['audioSha256','audioStart','audioDuration','videoDuration','formatDuration'])expect(v.updated[field]).toBe(v.original[field]);
      const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===3)!;
      expect(backpackReferenceForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.updated.file);
      expect(originalHybridVideoForPhase({...phase,seconds:v.seconds})).toBe('/hybrid15-media/'+v.original.file);
    }
    const poster=readFileSync(resolve(process.cwd(),'public/hybrid15-media',extra.poster.file));
    expect(createHash('sha256').update(poster).digest('hex')).toBe(extra.poster.sha256);
  });
  it('valida os quatro vídeos 3D originais da remada e preserva AAC, relógio e fallback',()=>{
    const extra=JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest-backpack-rocketbox-v1.json'),'utf8'));
    expect(extra).toMatchObject({license:'MIT',model:'Microsoft Rocketbox Sports Male 04',format:{width:960,height:540,fps:24,audio:'Original AAC copied'}});
    expect(readFileSync(resolve(process.cwd(),'public/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt'),'utf8')).toContain('Copyright (c) 2020 Microsoft');
    expect(extra.videos.map(v=>v.seconds)).toEqual([25,30,35,40]);
    expect(extra.videos.map(v=>v.cycles)).toEqual([6,7,8,10]);
    for(const v of extra.videos){
      for(const media of [v.original,v.updated]){
        const bytes=readFileSync(resolve(process.cwd(),'public/hybrid15-media',media.file));
        expect(bytes.length).toBe(media.bytes);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(media.sha256);
      }
      for(const field of ['audioSha256','audioStart','audioDuration','videoDuration','formatDuration'])expect(v.updated[field]).toBe(v.original[field]);
      const phase={...hybridPlan(1).find(p=>p.kind==='work'&&p.station===3)!,seconds:v.seconds};
      expect(videoForPhase(phase)).toBe('/hybrid15-media/'+v.updated.file);
      expect(backpackReferenceForPhase(phase)).toBe('/hybrid15-media/remada-mochila-reference-v1-'+v.seconds+'s.mp4');
      expect(originalHybridVideoForPhase(phase)).toBe('/hybrid15-media/'+v.original.file);
    }
    const poster=readFileSync(resolve(process.cwd(),'public/hybrid15-media',extra.poster.file));
    expect(createHash('sha256').update(poster).digest('hex')).toBe(extra.poster.sha256);
  });
  it('não desconta tempo de carregamento nem pausa em vídeo; avanço ocorre somente no fim', () => {
    const phases=hybridPlan(1);
    let clock=resumeHybridClock(initialHybridClock(phases),phases,0);
    expect(tickHybridPlayer(clock,phases,100000)).toEqual(clock);
    clock=syncHybridVideo(clock,phases,'warm-1',12,false,100000);
    expect(clock.remainingMs).toBe(28000);
    clock=pauseHybridPlayer(clock,phases,200000);
    expect(clock.remainingMs).toBe(28000);
    expect(clock.endAt).toBeNull();
    clock=resumeHybridClock(clock,phases,201000);
    clock=syncHybridVideo(clock,phases,'warm-1',40,true,229000);
    expect(clock.index).toBe(1);
    expect(clock.remainingMs).toBe(40000);
    expect(syncHybridVideo(clock,phases,'warm-1',40,true,229001)).toEqual(clock);
    clock=moveHybridPlayer(clock,phases,1,999999);
    expect(clock.index).toBe(2);
    expect(clock.remainingMs).toBe(40000);
  });
});
