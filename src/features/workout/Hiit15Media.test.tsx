// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HIIT_STANDARD, HIIT_ALTERNATIVES, hiitPlan } from '../../domain/workout/hiit15';
import { Hiit15Media, hiitMediaCandidates } from './Hiit15Media';
const phaseFor = (movement: (typeof HIIT_STANDARD)[number]) => ({ ...hiitPlan('moderate')[3], movement, name: movement.name });
describe('Demonstrações do HIIT 15', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it('possui vídeo original ou aprovado e imagem de segurança para todas as 25 fases e alternativas', () => {
    for (const phase of hiitPlan('high')) {
      const media = hiitMediaCandidates(phase, []);
      expect(media[0]).toMatchObject({ kind: 'video', source: 'illustrated', repeat: true });
      expect(media.filter(item => item.kind === 'video').every(item => item.repeat)).toBe(true);
      expect(media.some(item => item.source === 'poster')).toBe(true);
    }
    for (const move of [...HIIT_STANDARD,...HIIT_ALTERNATIVES]) {
      const media = hiitMediaCandidates(phaseFor(move), []);
      expect(media.some(item => item.source === 'illustrated')).toBe(true);
      expect(media.some(item => item.source === 'poster')).toBe(true);
    }
  });
  it('não confunde marcha rápida com corrida de joelhos altos nem agachamento livre com salto', () => {
    const high = hiitMediaCandidates(phaseFor(HIIT_STANDARD[0]), []);
    expect(high[0].url).toBe('/hiit15-media/high-knees.mp4?v=3d-20261226');
    const squat = hiitMediaCandidates(phaseFor(HIIT_STANDARD[4]), []);
    expect(squat[0].url).toBe('/hiit15-media/squat-jumps.mp4?v=3d-20261226');
    expect(hiitMediaCandidates(phaseFor(HIIT_ALTERNATIVES[4]), [])[0].url).toBe('/hiit15-media/squat.mp4?v=3d-20261226');
  });
  it('prioriza vídeo exato do catálogo, depois vídeo ilustrado e imagens', () => {
    const base = HIIT_STANDARD[1];
    const item = { ...base, id: 'catalog-burpee', video_url: 'https://media.example.com/burpee.mp4', image_url: 'https://media.example.com/burpee.webp' };
    const candidates = hiitMediaCandidates(phaseFor(base), [item]);
    expect(candidates.map(x => x.source)).toEqual(['catalog','illustrated','catalog','poster']);
    expect(candidates[0].url).toBe(item.video_url);
    expect(candidates[0].repeat).toBe(true);
  });
  it('prefere o vídeo ilustrado exato à imagem estática, mas preserva a imagem de exercícios personalizados', () => {
    const base = HIIT_STANDARD[1];
    const catalogImage = { ...base, id: 'burpee-image-only', image_url: 'https://media.example.com/burpee.webp' };
    const exact = hiitMediaCandidates(phaseFor(base), [catalogImage]);
    expect(exact.map(x => x.source)).toEqual(['illustrated','catalog','poster']);
    expect(exact[0].url).toBe('/hiit15-media/burpees.mp4?v=3d-20261226');
    const custom = { ...base, id: 'custom-image-only', name: 'Burpee com caixa e salto lateral', image_url: 'https://media.example.com/box-lateral-burpee.webp' };
    expect(hiitMediaCandidates(phaseFor(custom), [])).toEqual([{ url: custom.image_url, kind: 'image', source: 'catalog' }]);
  });
  it('nunca associa arbitrariamente exercício similar por substring e não aceita URL insegura', () => {
    const custom = { ...HIIT_STANDARD[1], id: 'custom', name: 'Burpee com caixa e salto lateral', video_url: 'javascript:fake.mp4', image_url: '//unknown.invalid/fake.png' };
    expect(hiitMediaCandidates(phaseFor(custom), [])).toEqual([]);
    expect(hiitMediaCandidates(phaseFor({...custom, name:'Burpee sem salto'}), [])[0].url).toBe('/hiit15-media/step-burpee.mp4?v=3d-20261226');
  });
  it('respeita redução de movimento e só reproduz mediante ação explícita durante o treino', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const phase = hiitPlan('moderate')[0];
    render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reproduzir demonstração' }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });
  it('repete vídeo 3D no aquecimento, pausa/retoma junto ao treino e preserva as alternativas', () => {
    const phase = hiitPlan('moderate')[0];
    const { rerender } = render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    const media = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(media.getAttribute('src')).toBe('/hiit15-media/gentle-march.mp4?v=3d-20261226');
    expect((media as HTMLVideoElement).loop).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    rerender(<Hiit15Media phase={phase} running={false} catalog={[]} />);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    const previousPlays = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    rerender(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    expect(vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length).toBeGreaterThan(previousPlays);
    expect(screen.getByText(/Vídeo 3D/)).toBeTruthy();
    fireEvent.ended(media);
    expect((media as HTMLVideoElement).currentTime).toBe(0);
    fireEvent.error(media);
    const fallback = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(fallback.getAttribute('src')).toContain('/hybrid15-media/marcha-no-lugar-40s.mp4');
    expect((fallback as HTMLVideoElement).loop).toBe(true);
    fireEvent.error(fallback);
    expect(screen.getByRole('img', { name: 'Demonstração: Marcha progressiva' }).getAttribute('src')).toContain('gentle-march.webp');
  });
});
