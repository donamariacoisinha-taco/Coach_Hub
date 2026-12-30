import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Mídias ampliadas de Kyron', () => {
  for (const [folder,id,width,height,duration,tracks] of [
    ['hybrid15-media','posterior',1024,810,30,2],
    ['hiit15-real','gentle-march',1088,806,3.375,1],
  ] as const) {
    it('preserva a mídia original e verifica a nova composição: ' + id, () => {
      const root=resolve(process.cwd(),'public',folder);
      const manifest=JSON.parse(readFileSync(resolve(root,'manifest-'+id+'-wide-v2.json'),'utf8'));
      for(const entry of [manifest.original,manifest.updated,manifest.originalPoster,manifest.poster]){
        const bytes=readFileSync(resolve(root,entry.file));
        expect(bytes.length).toBe(entry.bytes);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
        expect(bytes.toString('ascii',entry.file.endsWith('.mp4')?4:8,entry.file.endsWith('.mp4')?8:12)).toBe(entry.file.endsWith('.mp4')?'ftyp':'WEBP');
      }
      expect(manifest.updated).toMatchObject({width,height,duration,tracks});
      for(const key of ['duration','frames','start','fps','audioSha256','audioStart','audioDuration']){
        expect(manifest.updated[key]).toBe(manifest.original[key]);
      }
      if(tracks===2) expect(manifest.updated.audioSha256).toMatch(/^[0-9a-f]{64}$/);
    });
  }
});
