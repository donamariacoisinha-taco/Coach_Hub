import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

type Clip = { file: string; poster: string; frames: number; durationSeconds: number; videoBytes: number; posterBytes: number; videoSha256: string; posterSha256: string };
const root = resolve(process.cwd(), 'public/hiit15-media');
const manifest = JSON.parse(readFileSync(resolve(root, 'manifest.json'), 'utf8')) as { source: string; fps: number; width: number; height: number; clips: Clip[] };
const names = ['high-knees','burpees','lateral-jumps','mountain-climbers','squat-jumps','march','step-burpee','lateral-step','standing-climber','squat','gentle-march','mobility','breathing'];
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

describe('Vídeos 3D originais HIIT 15', () => {
  it('inclui os 13 movimentos distintos com MP4 e WebP de referência sem alterar os recursos do Híbrido 15', () => {
    expect(manifest.clips.map(clip => clip.file)).toEqual(names.map(name => name + '.mp4'));
    expect(manifest.source).toContain('3D');
    expect(manifest.source).toContain('no audio');
    expect(manifest.fps).toBe(24);
    expect(manifest.width).toBe(640);
    expect(manifest.height).toBe(360);
    for (const clip of manifest.clips) {
      const movie = readFileSync(resolve(root, clip.file));
      const poster = readFileSync(resolve(root, clip.poster));
      expect(movie.length).toBe(clip.videoBytes);
      expect(poster.length).toBe(clip.posterBytes);
      expect(hash(movie)).toBe(clip.videoSha256);
      expect(hash(poster)).toBe(clip.posterSha256);
      expect(movie.toString('ascii', 4, 8)).toBe('ftyp');
      expect(poster.toString('ascii', 8, 12)).toBe('WEBP');
      expect(clip.frames / manifest.fps).toBeCloseTo(clip.durationSeconds, 2);
    }
    expect(manifest.clips.reduce((sum, clip) => sum + clip.videoBytes + clip.posterBytes, 0)).toBeLessThan(1_500_000);
  });
  it('preserva o burpee 3D original e valida o reenquadramento sem mudança no tempo do movimento',()=>{
    const m=JSON.parse(readFileSync(resolve(root,'manifest-step-burpee-crop-v1.json'),'utf8'));
    expect(m).toMatchObject({fps:24,frames:132,durationSeconds:5.5,width:784,height:688});
    expect(hash(readFileSync(resolve(root,m.original.file)))).toBe(m.original.sha256);
    for(const asset of m.assets){const data=readFileSync(resolve(root,asset.file));expect(data.length).toBe(asset.bytes);expect(hash(data)).toBe(asset.sha256);}
  });

});
