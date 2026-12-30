import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pexelsCatalogCredits, pexelsVideoCredit } from './pexelsCatalogMedia';
const root=resolve(process.cwd(),'public');
const manifest=JSON.parse(readFileSync(resolve(root,'exercise-videos/pexels-v1/manifest.json'),'utf8'));
describe('Audited Pexels catalog media',()=>{
  it('covers exact official asset URLs, public existing IDs and one proposed new exercise',()=>{
    expect(manifest.assets).toHaveLength(10);
    expect(manifest.assets.filter((asset:any)=>asset.exerciseId!==null)).toHaveLength(9);
    expect(manifest.assets.filter((asset:any)=>asset.exerciseId===null)).toHaveLength(1);
    expect(new Set(manifest.assets.map((a:any)=>a.videoUrl)).size).toBe(10);
    expect(Object.keys(pexelsCatalogCredits).sort()).toEqual(manifest.assets.map((a:any)=>a.path).sort());
    expect(manifest.proposedNewExercise.user_id).toBeNull();
  });
  it('preserves exact hashes and reviewed creator credits for all assets',()=>{
    for(const asset of manifest.assets){
      const file=readFileSync(resolve(root,asset.path.slice(1)));
      expect(file.length).toBe(asset.bytes);
      expect(createHash('sha256').update(file).digest('hex')).toBe(asset.sha256);
      expect(pexelsVideoCredit(asset.videoUrl)).toEqual(asset.credit);
      expect(asset.video.codec_name).toBe('h264');
      expect(asset.credit.sourceUrl).toMatch(/^https:\/\/www\.pexels\.com\/video\//);
      expect(asset.credit.licenseUrl).toBe('https://www.pexels.com/license/');
    }
  });
  it('does not claim source attribution for unknown or spoofed URLs',()=>{
    for(const url of [undefined,'http://kyron.uno'+manifest.assets[0].path,'https://kyron.uno.evil.invalid'+manifest.assets[0].path,'https://evil.invalid'+manifest.assets[0].path,'https://a:b@kyron.uno'+manifest.assets[0].path,'https://kyron.uno:3000'+manifest.assets[0].path,'https://kyron.uno/exercise-videos/pexels-v1/unknown.mp4'])expect(pexelsVideoCredit(url)).toBeNull();
  });
});
