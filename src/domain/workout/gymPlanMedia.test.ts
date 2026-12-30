import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {describe,it,expect} from 'vitest';
import {GYMPLAN_VIDEO_BASE,isApprovedGymPlanVideo,approvedGymPlanLocalMedia} from '../../lib/exercises/gymPlanMedia';
import {HYBRID_GYMPLAN_OPTIONS,hybridPlan,hybridDuration,initialHybridClock,resumeHybridClock} from './hybrid15';
import {originalHybridVideoForPhase,videoForPhase,tickHybridPlayer,pauseHybridPlayer,syncHybridVideo,moveHybridPlayer} from './hybrid15Media';

describe('Vídeos GymPlan revisados e alternativas silenciosas',()=>{
  it('aceita apenas os arquivos publicados da versão fixa, rejeitando variantes não revisadas',()=>{
    expect(isApprovedGymPlanVideo(GYMPLAN_VIDEO_BASE+'push-up.mp4')).toBe(true);
    expect(isApprovedGymPlanVideo(GYMPLAN_VIDEO_BASE+'dead-bug.mp4')).toBe(false);
    expect(isApprovedGymPlanVideo(GYMPLAN_VIDEO_BASE+'push-up.mp4?x=1')).toBe(false);
    expect(isApprovedGymPlanVideo('https://example.org/push-up.mp4')).toBe(false);
    expect(isApprovedGymPlanVideo(GYMPLAN_VIDEO_BASE.replace('v2.2.0','main')+'push-up.mp4')).toBe(false);
    expect(approvedGymPlanLocalMedia(GYMPLAN_VIDEO_BASE+'push-up.mp4')).toEqual({video:'/gymplan15-media/push-up.mp4',poster:'/gymplan15-media/push-up.webp'});
    expect(approvedGymPlanLocalMedia(GYMPLAN_VIDEO_BASE+'dead-bug.mp4')).toBeUndefined();
    expect(approvedGymPlanLocalMedia(GYMPLAN_VIDEO_BASE+'concept-2-rowing-machine.mp4')).toBeUndefined();
  });
  it('mantém 900 segundos nas quatro semanas, não seleciona outra estação e não aponta para narração errada',()=>{
    for(const week of [1,2,3,4] as const){
      for(const [i,options] of HYBRID_GYMPLAN_OPTIONS.entries()){
        for(const option of options){
          const plan=hybridPlan(week,false,{[i]:option.id});
          expect(hybridDuration(plan)).toBe(900);
          const chosen=plan.filter(p=>p.gymPlanOption);
          expect(chosen).toHaveLength(2);
          expect(chosen.every(p=>p.station===i+1&&p.name===option.name&&isApprovedGymPlanVideo(p.gymPlanOption?.video)&&!videoForPhase(p)&&!originalHybridVideoForPhase(p))).toBe(true);
          expect(plan.filter(p=>videoForPhase(p))).toHaveLength(15);
        }
      }
    }
    expect(hybridPlan(1,false,{0:'push-up'})).toEqual(hybridPlan(1));
  });
  it('mede tempo de execução da alternativa pelo relógio, ignora eventos do vídeo, pausa e não conta fase pulada',()=>{
    const plan=hybridPlan(1,false,{0:HYBRID_GYMPLAN_OPTIONS[0][0].id});
    const index=plan.findIndex(p=>p.gymPlanOption);
    const initial={...initialHybridClock(plan),index,remainingMs:25000};
    const atZero=resumeHybridClock(initial,plan,1000);
    const partial=tickHybridPlayer(atZero,plan,6000);
    expect(partial.remainingMs).toBe(20000);
    expect(syncHybridVideo(partial,plan,plan[index].id,1,true,6000)).toEqual(partial);
    const paused=pauseHybridPlayer(partial,plan,6000);
    expect(paused.endAt).toBeNull();
    expect(tickHybridPlayer(paused,plan,30000)).toEqual(paused);
    const resumed=resumeHybridClock(paused,plan,30000);
    expect(moveHybridPlayer(resumed,plan,1,30010).completedWork).toEqual([]);
    const finished=tickHybridPlayer(resumed,plan,50000);
    expect(finished.index).toBe(index+1);
    expect(finished.completedWork).toContain(plan[index].id);
  });
  it('confere marcha HD a partir da fonte nativa original, sem perder as 81 imagens ou o áudio original',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const m=JSON.parse(readFileSync(resolve(root,'manifest-gentle-march-hd-v3.json'),'utf8'));
    const video=readFileSync(resolve(root,m.file)),poster=readFileSync(resolve(root,m.poster));
    expect(createHash('sha256').update(video).digest('hex')).toBe(m.videoSha256);
    expect(createHash('sha256').update(poster).digest('hex')).toBe(m.posterSha256);
    expect(createHash('sha256').update(readFileSync(resolve(process.cwd(),m.original))).digest('hex')).toBe(m.originalSha256);
    expect(m.sourceResolution).toEqual([720,1280]);expect(m.width).toBe(1232);expect(m.height).toBe(840);
    expect(m.frames).toBe(81);expect(m.duration).toBe(3.375);expect(m.tracks).toBe(1);
    expect(video.toString('ascii',4,8)).toBe('ftyp');expect(poster.toString('ascii',8,12)).toBe('WEBP');
  });
  it('confere arquivo, imagem e sequência de mobilidade da mesma série Pexels',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const m=JSON.parse(readFileSync(resolve(root,'manifest-v7-mobility.json'),'utf8'));
    const video=readFileSync(resolve(root,m.file)),poster=readFileSync(resolve(root,m.poster));
    expect(createHash('sha256').update(video).digest('hex')).toBe(m.videoSha256);
    expect(createHash('sha256').update(poster).digest('hex')).toBe(m.posterSha256);
    expect(m.source).toBe('real');expect(m.tracks).toBe(1);expect(m.width).toBe(1000);expect(m.height).toBe(814);
    expect(m.sources).toHaveLength(2);expect(m.sequence.map((x:any)=>x.repeatCycles)).toEqual([4,2]);
    expect(m.sequence[0].end).toBe(m.sequence[1].start);expect(m.sequence[1].end).toBe(m.duration);
    expect(video.toString('ascii',4,8)).toBe('ftyp');expect(poster.toString('ascii',8,12)).toBe('WEBP');
  });
  it('reproduz a sequência de mobilidade em quadro largo mantendo o clipe anterior',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const m=JSON.parse(readFileSync(resolve(root,'manifest-v8-mobility-wide.json'),'utf8'));
    const v7=JSON.parse(readFileSync(resolve(root,'manifest-v7-mobility.json'),'utf8'));
    expect(createHash('sha256').update(readFileSync(resolve(root,m.file))).digest('hex')).toBe(m.videoSha256);
    expect(createHash('sha256').update(readFileSync(resolve(root,m.poster))).digest('hex')).toBe(m.posterSha256);
    expect(m.parentSha256).toBe(v7.videoSha256);
    expect([m.width,m.height,m.tracks]).toEqual([1466,814,1]);
    expect(m.sequence[0].movement).toContain('braços à frente do peito');
    expect(m.sequence[1].repeatCycles).toBe(v7.sequence[1].repeatCycles);
    expect(m.sequence[0].end).toBe(m.sequence[1].start);
    expect(m.sequence[1].end).toBe(m.duration);
    expect(m.frames).toBe(m.sequence[0].frames+m.sequence[1].frames);
  });
  it('confere as duas novas demos de marcha e corrida leve, suas fontes e bytes',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const m=JSON.parse(readFileSync(resolve(root,'manifest-v9-march-jog.json'),'utf8'));
    expect(m.clips.map((c:any)=>c.id)).toEqual(['gentle-march','light-jog']);
    for(const c of m.clips){
      expect(c.source).toBe('real');expect([c.width,c.height,c.tracks]).toEqual([1232,814,1]);
      expect([c.sar,c.dar]).toEqual(['1:1','56:37']);
      const encoded=readFileSync(resolve(root,c.file));
      const pasp=encoded.indexOf('pasp');expect(pasp).toBeGreaterThan(0);
      expect(encoded.readUInt32BE(pasp+4)).toBe(1);expect(encoded.readUInt32BE(pasp+8)).toBe(1);
      expect(createHash('sha256').update(readFileSync(resolve(root,c.file))).digest('hex')).toBe(c.videoSha256);
      expect(createHash('sha256').update(readFileSync(resolve(root,c.poster))).digest('hex')).toBe(c.posterSha256);
      expect(c.licenseUrl).toBe('https://www.pexels.com/license/');
    }
  });
  it('confere quadros ilustrativos de salto lateral, proporção quadrada e os arquivos intactos',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const m=JSON.parse(readFileSync(resolve(root,'manifest-v10-lateral-frames.json'),'utf8'));
    const v=readFileSync(resolve(root,m.file)),p=readFileSync(resolve(root,m.poster));
    expect(createHash('sha256').update(v).digest('hex')).toBe(m.videoSha256);
    expect(createHash('sha256').update(p).digest('hex')).toBe(m.posterSha256);
    expect([m.source,m.width,m.height,m.frames,m.duration,m.tracks]).toEqual(['illustratedFrames',764,520,28,1.12,1]);
    expect(m.sequence).toHaveLength(4);expect(m.sar).toBe('1:1');
    const pasp=v.indexOf('pasp');expect(pasp).toBeGreaterThan(0);expect(v.readUInt32BE(pasp+4)).toBe(1);expect(v.readUInt32BE(pasp+8)).toBe(1);
    expect(v.toString('ascii',4,8)).toBe('ftyp');expect(p.toString('ascii',8,12)).toBe('WEBP');
  });
  it('confere hashes e pôsteres dos três novos vídeos revisados',()=>{
    const root=resolve(process.cwd(),'public/hiit15-real');
    const manifest=JSON.parse(readFileSync(resolve(root,'manifest-v6-priority.json'),'utf8'));
    expect(manifest.clips.map((c:any)=>c.id).sort()).toEqual(['breathing','high-knees','lateral-jumps']);
    for(const c of manifest.clips){
      const v=readFileSync(resolve(root,c.file)),p=readFileSync(resolve(root,c.poster));
      expect(createHash('sha256').update(v).digest('hex')).toBe(c.videoSha256);
      expect(createHash('sha256').update(p).digest('hex')).toBe(c.posterSha256);
      expect(c.tracks).toBe(1);
      if(c.id==='lateral-jumps'){
        expect(c.width).toBe(720);expect(c.height).toBe(600);expect(c.duration).toBe(2.5);expect(c.geometry.frames).toBe(60);expect(c.geometry.minMeshHeightM).toBeGreaterThan(0);expect(c.geometry.lateralDistanceM).toBeCloseTo(.68);
      }else{expect(c.width).toBe(1000);expect(c.height).toBe(814);}
      expect(v.toString('ascii',4,8)).toBe('ftyp');expect(p.toString('ascii',8,12)).toBe('WEBP');
    }
  });
});
