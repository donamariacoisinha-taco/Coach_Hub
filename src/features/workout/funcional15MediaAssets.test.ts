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
});
