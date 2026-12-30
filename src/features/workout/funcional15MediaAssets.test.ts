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
  it('preserva imagem anterior mas valida nova ilustração de posições contralaterais',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-cross-crunch-positions-v2.json',import.meta.url),'utf8'));
    const bytes=readFileSync(new URL('../../../public/funcional15-media/'+m.file,import.meta.url));
    expect(m.file).toBe('cross-crunch-positions-v2.webp');
    expect(bytes.length).toBe(m.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(m.sha256);
    expect(readFileSync(new URL('../../../public/funcional15-media/cross-crunch.webp',import.meta.url)).length).toBeGreaterThan(1000);
  });
  it('preserva referência antiga e confere os dois conjuntos estáticos de hinge',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-hinge-reference-positions-v2.json',import.meta.url),'utf8'));
    expect(m.media.map((entry:{file:string})=>entry.file)).toEqual(['hip-hinge-positions-v2.webp','short-hinge-cc0-positions-v1.webp']);
    expect(m.media[0].description).toContain('espelhamento horizontal');
    expect(m.media[1].licenseOrTermsUrl).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
    for(const entry of m.media){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+entry.file,import.meta.url));
      expect(bytes.subarray(8,12).toString()).toBe('WEBP');
      expect(bytes.length).toBe(entry.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
    }
    expect(readFileSync(new URL('../../../public/funcional15-media/hip-hinge.webp',import.meta.url)).length).toBeGreaterThan(1000);
  });

  it('valida referências estáticas adicionais e conserva a pose inicial isolada de wall-pike',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-gentle-cross-wall-pike-reference-v1.json',import.meta.url),'utf8'));
    expect(m.media.map((entry:{file:string})=>entry.file)).toEqual(['gentle-cross-crunch-positions-v1.webp','wall-pike-positions-v2.webp']);
    expect(m.media[1].description).toContain('flexão curta dos cotovelos');
    expect(m.retainedInitialReference.file).toBe('wall-pike-start-v1.webp');
    for(const entry of [...m.media,m.retainedInitialReference]){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+entry.file,import.meta.url));
      expect(bytes.subarray(8,12).toString()).toBe('WEBP');
      expect(bytes.length).toBe(entry.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(entry.sha256);
    }
  });

  it('distribui animação original 3D contralateral e atribuição MIT com fallback preservado',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-cross-crunch-rocketbox-v1.json',import.meta.url),'utf8'));
    expect(m).toMatchObject({movementId:'funcional15:cross-crunch',license:'MIT',fallback:'cross-crunch-positions-v2.webp',format:{width:960,height:720,fps:24,durationSeconds:4,frames:96,audio:false}});
    expect(readFileSync(new URL('../../../public/funcional15-media/'+m.licenseFile,import.meta.url),'utf8')).toContain('Copyright (c) 2020 Microsoft');
    for(const item of m.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+item.file,import.meta.url));
      expect(bytes.length).toBe(item.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
    }
  });

  it('distribui inclinação alternada 3D exata com crédito MIT e fallback de poses',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-hip-hinge-rocketbox-v1.json',import.meta.url),'utf8'));
    expect(m).toMatchObject({movementId:'funcional15:hip-hinge',license:'MIT',fallback:'hip-hinge-positions-v2.webp',format:{width:960,height:720,fps:24,durationSeconds:6,frames:144,audio:false}});
    expect(readFileSync(new URL('../../../public/funcional15-media/'+m.licenseFile,import.meta.url),'utf8')).toContain('Copyright (c) 2020 Microsoft');
    for(const item of m.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+item.file,import.meta.url));
      expect(bytes.length).toBe(item.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
    }
  });

  it('valida mídia separada da variante curta de abdominal, sem misturar a versão padrão',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-gentle-cross-crunch-rocketbox-v1.json',import.meta.url),'utf8'));
    expect(m).toMatchObject({movementId:'funcional15:gentle-cross-crunch',license:'MIT',fallback:'gentle-cross-crunch-positions-v1.webp',format:{width:960,height:720,fps:24,durationSeconds:5,frames:120,audio:false}});
    expect(m.qualityCheck.peakRaisedKneeHeightM).toBeLessThan(1);
    for(const item of m.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+item.file,import.meta.url));
      expect(bytes.length).toBe(item.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
    }
  });

  it('valida mídia separada da dobradiça curta bilateral com referência CC0 preservada',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-short-hinge-rocketbox-v1.json',import.meta.url),'utf8'));
    expect(m).toMatchObject({movementId:'funcional15:short-hinge',license:'MIT',fallback:'short-hinge-cc0-positions-v1.webp',format:{width:960,height:720,fps:24,durationSeconds:4,frames:96,audio:false}});
    expect(m.qualityCheck.uniqueFootPositionsEach).toBe(1);
    for(const item of m.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+item.file,import.meta.url));
      expect(bytes.length).toBe(item.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
    }
  });

  it('valida mídia própria da flexão curta em V na parede, contato e fallback estático',()=>{
    const m=JSON.parse(readFileSync(new URL('../../../public/funcional15-media/manifest-wall-pike-rocketbox-v1.json',import.meta.url),'utf8'));
    expect(m).toMatchObject({movementId:'funcional15:wall-pike',license:'MIT',fallback:'wall-pike-positions-v2.webp',format:{width:960,height:720,fps:24,durationSeconds:4,frames:96,audio:false}});
    expect(m.qualityCheck.uniqueWristPositionsEach).toBe(1);
    expect(m.qualityCheck.uniqueFootPositionsEach).toBe(1);
    expect(m.qualityCheck.maxPalmGapM).toBeLessThan(.005);
    for(const item of m.assets){
      const bytes=readFileSync(new URL('../../../public/funcional15-media/'+item.file,import.meta.url));
      expect(bytes.length).toBe(item.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(item.sha256);
    }
  });

});
