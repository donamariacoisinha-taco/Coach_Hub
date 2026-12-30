import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ownGymCatalogCredits, ownGymVideoCredit } from './ownGymCatalogMedia';

const base = 'https://kyron.uno/exercise-videos/owngym-v1/';
const manifest = JSON.parse(readFileSync(new URL('../../public/exercise-videos/owngym-v1/manifest.json', import.meta.url), 'utf8'));
describe('OwnGym 3D catalogue media', () => {
  it('includes 15 individually attributed silent video assets of the reviewed bytes', () => {
    expect(manifest.assets).toHaveLength(15);
    expect(Object.keys(ownGymCatalogCredits)).toHaveLength(15);
    for (const asset of manifest.assets) {
      const bytes = readFileSync(new URL('../../public/exercise-videos/owngym-v1/' + asset.file, import.meta.url));
      expect(bytes.subarray(4, 8).toString()).toBe('ftyp');
      expect(bytes.length).toBe(asset.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
      expect(asset.format).toEqual({width:540, height:540, audio:false, codec:'h264'});
      expect(asset.license).toBe('CC BY 4.0');
      const credit = ownGymVideoCredit(base + asset.file);
      expect(credit).toMatchObject({creator:'OwnGym exercise library',sourceExercise:asset.sourceExercise,sourceUrl:asset.sourceUrl,licenseUrl:asset.licenseUrl,changes:asset.changes});
    }
  });
  it('recognizes only the exact reviewed files on the official HTTPS host', () => {
    const file = manifest.assets[0].file;
    expect(ownGymVideoCredit(base + file + '?v=1')).not.toBeNull();
    for (const url of [base+'unreviewed.mp4',base+'subdir/'+file,base+'__proto__',base.replace('https:','http:')+file,base.replace('kyron.uno','kyron.uno.evil.invalid')+file,base.replace('kyron.uno','user:pass@kyron.uno')+file]) {
      expect(ownGymVideoCredit(url)).toBeNull();
    }
  });
});
