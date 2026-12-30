import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const folder = resolve(process.cwd(), 'public/ia-preview-20261229');
const html = readFileSync(resolve(folder, 'index.html'), 'utf8');
const types = ['lateral', 'lateral2', 'pike-push-up', 'hip-hinge', 'cross-crunch'];

describe('Prévia de movimentos experimentais gerados por IA', () => {
  it('é isolada, não indexável e não oferece orientação técnica', () => {
    expect(html).toContain('noindex, nofollow, noarchive');
    expect(html).toContain('não use como orientação técnica');
    expect(html).toContain('demonstrações anteriores continuam inalterados');
    expect(html).toContain('Google Flow · Veo 3.1 Lite');
    expect(html).not.toContain('autoplay');
    expect(html.match(/<video controls muted playsinline preload="none"/g)).toHaveLength(5);
    expect(html.match(/<strong>Diferença:<\/strong>/g)).toHaveLength(5);
  });

  it('inclui os cinco MP4 e pôsteres correspondentes, com carregamento sob demanda', () => {
    for (const id of types) {
      expect(html).toContain('src="./' + id + '.mp4"');
      expect(html).toContain('poster="./' + id + '.webp"');
      const bytes = readFileSync(resolve(folder, id + '.mp4'));
      expect(bytes.toString('ascii', 4, 8)).toBe('ftyp');
      expect(bytes.length).toBeLessThan(1_500_000);
      const poster = readFileSync(resolve(folder, id + '.webp'));
      expect(poster.toString('ascii', 8, 12)).toBe('WEBP');
    }
  });
});
