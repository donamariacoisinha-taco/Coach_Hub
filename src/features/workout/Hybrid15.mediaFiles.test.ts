import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { hybridPlan } from '../../domain/workout/hybrid15';
import { videoForPhase, tickHybridPlayer, pauseHybridPlayer, moveHybridPlayer, syncHybridVideo } from '../../domain/workout/hybrid15Media';
import { initialHybridClock, resumeHybridClock } from '../../domain/workout/hybrid15';

const manifest = JSON.parse(readFileSync(resolve(process.cwd(),'public/hybrid15-media/manifest.json'),'utf8')) as {videos: {file:string;size:number;sha256:string;seconds:number;duration:number}[]};
describe('Arquivos originais aprovados do Híbrido 15', () => {
  it('cobre exatamente as 27 mídias utilizadas nas quatro semanas', () => {
    const expected=new Set<string>();
    for (const [week,alternative] of [[1,false],[2,false],[3,false],[4,false],[4,true]] as const) for (const p of hybridPlan(week,alternative)) {
      const src=videoForPhase(p); if(src) expected.add(src.split('/').pop()!);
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
