import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Funcional 15 — ilustrações distribuídas', () => {
  for (const slug of ['high-knees','push-up','hip-hinge','cross-crunch','pike-push-up','childs-pose']) {
    it('empacota a imagem WebP original: '+slug, () => {
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+slug+'.webp', import.meta.url));
      expect(bytes.length).toBeGreaterThan(1000);
      expect(bytes.subarray(0,4).toString()).toBe('RIFF');
      expect(bytes.subarray(8,12).toString()).toBe('WEBP');
    });
  }
  it('empacota a demonstração IA CC0 e poster sem sobrescrever a imagem original',()=>{
    const mp4=readFileSync(new URL('../../../public/funcional15-media/push-up-cc0-v1.mp4',import.meta.url));
    const webp=readFileSync(new URL('../../../public/funcional15-media/push-up-cc0-v1.webp',import.meta.url));
    expect(mp4.length).toBeGreaterThan(10000);expect(mp4.subarray(4,8).toString()).toBe('ftyp');
    expect(webp.length).toBeGreaterThan(1000);expect(webp.subarray(8,12).toString()).toBe('WEBP');
  });
  it('valida o manifesto da flexão pike e a licença das duas mídias derivadas',()=>{
    const manifest=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-pike-wikimedia-v1.json',import.meta.url),'utf8'));
    expect(manifest).toMatchObject({creator:'Danielflefil',license:'CC BY-SA 4.0',exercise:'pike-push-up'});
    for(const asset of manifest.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+asset.file,import.meta.url));
      expect(bytes.length).toBe(asset.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
    }
  });
  it('confere arquivos, fontes e licenças das duas demonstrações adicionadas',()=>{
    const list=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-child-and-knee-v1.json',import.meta.url),'utf8'));
    expect(list.map(e=>e.license)).toEqual(['Pexels License','CC BY 4.0']);
    for(const entry of list)for(const asset of entry.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+asset.file,import.meta.url));
      expect(bytes.length).toBe(asset.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
    }
  });
});
