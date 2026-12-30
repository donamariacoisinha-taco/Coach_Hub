// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HIIT_STANDARD, HIIT_ALTERNATIVES, hiitPlan } from '../../domain/workout/hiit15';
import { funcionalPlan } from '../../domain/workout/funcional15';
import { Hiit15Media, HiitMediaAttribution, hiitMediaCandidates } from './Hiit15Media';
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
      expect(media[0]).toMatchObject({ kind: 'video', repeat: true });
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
    expect(high[0].url).toBe('/hiit15-real/high-knees-v6.mp4');
    expect(high[1].url).toBe('/hiit15-real/high-knees-v2.mp4');
    const squat = hiitMediaCandidates(phaseFor(HIIT_STANDARD[4]), []);
    expect(squat[0].url).toBe('/hiit15-real/squat-jumps-v4.mp4'); expect(squat[0].source).toBe('synthetic');
    expect(hiitMediaCandidates(phaseFor(HIIT_ALTERNATIVES[4]), [])[0].url).toBe('/hiit15-real/squat-v3.mp4');
  });
  it('prioriza o vídeo real revisado da ficha, preservando vídeo e imagem exatos do catálogo', () => {
    const base = HIIT_STANDARD[1];
    const item = { ...base, id: 'catalog-burpee', video_url: 'https://media.example.com/burpee.mp4', image_url: 'https://media.example.com/burpee.webp' };
    const candidates = hiitMediaCandidates(phaseFor(base), [item]);
    expect(candidates.map(x => x.source)).toEqual(['real','real','real','catalog','illustrated','catalog','poster']);
    expect(candidates[3].url).toBe(item.video_url);
    expect(candidates[0].repeat).toBe(true);
  });
  it('prefere o vídeo real exato à imagem estática, mas preserva a imagem de exercícios personalizados', () => {
    const base = HIIT_STANDARD[1];
    const catalogImage = { ...base, id: 'burpee-image-only', image_url: 'https://media.example.com/burpee.webp' };
    const exact = hiitMediaCandidates(phaseFor(base), [catalogImage]);
    expect(exact.map(x => x.source)).toEqual(['real','real','real','illustrated','catalog','poster']);
    expect(exact[0].url).toBe('/hiit15-real/burpees-v3.mp4');
    const custom = { ...base, id: 'custom-image-only', name: 'Burpee com caixa e salto lateral', image_url: 'https://media.example.com/box-lateral-burpee.webp' };
    expect(hiitMediaCandidates(phaseFor(custom), [])).toEqual([{ url: custom.image_url, kind: 'image', source: 'catalog' }]);
  });
  it('nunca associa arbitrariamente exercício similar por substring e não aceita URL insegura', () => {
    const custom = { ...HIIT_STANDARD[1], id: 'custom', name: 'Burpee com caixa e salto lateral', video_url: 'javascript:fake.mp4', image_url: '//unknown.invalid/fake.png' };
    expect(hiitMediaCandidates(phaseFor(custom), [])).toEqual([]);
    expect(hiitMediaCandidates(phaseFor({...custom, name:'Burpee sem salto'}), [])[0].url).toBe('/hiit15-media/step-burpee-crop-v1.mp4');
  });
  it('reenquadra somente o burpee sem salto, mantém o 3D rotulado e fallback original',()=>{
    const phase=phaseFor(HIIT_ALTERNATIVES[1]);
    const candidates=hiitMediaCandidates(phase,[]);
    expect(candidates[0]).toMatchObject({kind:'video',source:'illustrated',url:'/hiit15-media/step-burpee-crop-v1.mp4',poster:'/hiit15-media/step-burpee-crop-v1.webp',repeat:true});
    expect(candidates[1].url).toBe('/hiit15-media/step-burpee.mp4?v=3d-20261226');
    expect(hiitMediaCandidates(phaseFor(HIIT_STANDARD[1]),[]).some(m=>m.url.includes('step-burpee-crop'))).toBe(false);
    render(<Hiit15Media phase={phase} running catalog={[]}/>);
    let media=screen.getByLabelText('Demonstração: Burpee sem salto') as HTMLVideoElement;
    expect(media.getAttribute('poster')).toBe(candidates[0].poster);
    expect(media.muted).toBe(true);expect(media.loop).toBe(true);
    expect(screen.getByText('Vídeo 3D · demonstração contínua')).toBeTruthy();
    fireEvent.error(media);
    media=screen.getByLabelText('Demonstração: Burpee sem salto') as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe(candidates[1].url);
  });
  it('mostra movimentos completos da mesma série, em ordem, na mobilidade HIIT e Funcional; mantém os fallbacks antigos',()=>{
    const phase=hiitPlan('moderate').find(p=>p.id==='warm-2')!;
    const functional=funcionalPlan('moderate').find(p=>p.id==='warm-2')!;
    expect(phase.seconds).toBe(60);expect(functional.seconds).toBe(120);
    expect(phase.instruction).toContain('alternando os braços à frente do peito');
    expect(functional.instruction).toBe(phase.instruction);
    const media=hiitMediaCandidates(phase,[]);
    expect(media[0]).toMatchObject({source:'real',kind:'video',url:'/hiit15-real/mobility-wide-v8.mp4',poster:'/hiit15-real/mobility-wide-v8.webp',repeat:true,credit:{creator:'Polina Tankilevitch',provider:'Pexels'}});
    expect(media[1].url).toBe('/hiit15-real/mobility-v7.mp4');
    expect(media[2].url).toBe('/hiit15-real/mobility-v4.mp4');
    expect(hiitMediaCandidates(functional,[])[0]).toEqual(media[0]);
    render(<Hiit15Media phase={phase} running catalog={[]}/>);
    let video=screen.getByLabelText('Demonstração: Mobilidade dinâmica') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe(media[0].url);expect(video.loop).toBe(true);expect(video.muted).toBe(true);
    expect(video.parentElement?.getAttribute('data-framing')).toBe('wide-mobility');
    expect(video.parentElement?.querySelector('.blur-xl')).toBeNull();
    expect(screen.getByText('Mobilidade de ombros · agachamentos controlados',{exact:false})).toBeTruthy();
    fireEvent.error(video);
    video=screen.getByLabelText('Demonstração: Mobilidade dinâmica') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe(media[1].url);
  });
  it('as 25 fases padrão começam com demonstração revisada e pôster correspondente',()=>{
    for(const phase of hiitPlan('moderate')){
      const media=hiitMediaCandidates(phase,[])[0];
      expect(['real','approved','synthetic','original3d','illustratedFrames']).toContain(media.source); expect(media.poster).toMatch(/^\/hiit15-real\//);
      expect(media.poster?.replace(/\.webp$/,'.mp4')).toBe(media.url);
    }
  });
  it('cobre as cinco estações padrão com vídeo real, pôster, fonte e fallback ilustrado', () => {
    for (const movement of HIIT_STANDARD) {
      const media = hiitMediaCandidates(phaseFor(movement), []);
      expect(media[0]).toMatchObject({kind:'video', repeat:true});
      expect(media[0].poster).toMatch(/-v(?:[123456]|10)\.webp$/);
      if(media[0].source!=='illustratedFrames') expect(media[0].credit?.url).toMatch(/^https:\/\//);
      expect(media.some(x=>x.source==='illustrated')).toBe(true);
    }
  });
  it('prioriza vídeo Muse aprovado exclusivamente para saltos laterais e preserva todas as demos anteriores', () => {
    const phase=phaseFor(HIIT_STANDARD[2]);
    const candidates=hiitMediaCandidates(phase,[]);
    expect(candidates[0]).toMatchObject({kind:'video',source:'synthetic',url:'/hiit15-real/lateral-jumps-muse-v1.mp4',poster:'/hiit15-real/lateral-jumps-muse-v1.webp',repeat:true,credit:{creator:'Kyron',provider:'Muse AI'}});
    expect(candidates[1]).toMatchObject({kind:'video',source:'illustratedFrames',url:'/hiit15-real/lateral-jumps-frames-v10.mp4',poster:'/hiit15-real/lateral-jumps-frames-v10.webp',repeat:true});
    expect(candidates[2]).toMatchObject({kind:'image',source:'illustratedFrames',url:'/hiit15-real/lateral-jumps-frames-v10.webp'});
    expect(candidates[3]).toMatchObject({kind:'video',source:'original3d',url:'/hiit15-real/lateral-jumps-v6.mp4',poster:'/hiit15-real/lateral-jumps-v6.webp',repeat:true,credit:{creator:'Kyron / Microsoft Rocketbox',provider:'MIT'}});
    expect(candidates[4]).toMatchObject({kind:'video',source:'synthetic',url:'/hiit15-real/lateral-jumps-v5.mp4',poster:'/hiit15-real/lateral-jumps-v5.webp'});
    expect(candidates.slice(5,8).map(x=>x.url)).toEqual(['/hiit15-real/lateral-jumps-v3.mp4','/hiit15-real/lateral-jumps-v2.mp4','/hiit15-real/lateral-jumps-v1.mp4']);
    render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    let media=screen.getByLabelText('Demonstração: Saltos laterais') as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe(candidates[0].url);expect(media.getAttribute('poster')).toBe(candidates[0].poster);
    expect(media.muted).toBe(true);expect(media.loop).toBe(true);
    expect(media.parentElement?.getAttribute('data-framing')).toBe('wide-muse');
    expect(media.parentElement?.querySelector('.blur-xl')).toBeNull();
    expect(screen.getByText(/realista gerada por IA/)).toBeTruthy();
    fireEvent.error(media);
    media=screen.getByLabelText('Demonstração: Saltos laterais') as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe(candidates[1].url);
    expect(screen.getByText('Demonstração em quadros ilustrativos · siga seu ritmo')).toBeTruthy();
    fireEvent.error(media);
    const still=screen.getByRole('img',{name:'Demonstração: Saltos laterais'});
    expect(still.getAttribute('src')).toBe(candidates[2].url);
    fireEvent.error(still);
    media=screen.getByLabelText('Demonstração: Saltos laterais') as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe(candidates[3].url);
    expect(screen.getByText(/Animação 3D original/)).toBeTruthy();
    for(const prior of candidates.slice(4,8)){
      fireEvent.error(media);media=screen.getByLabelText('Demonstração: Saltos laterais') as HTMLVideoElement;
      expect(media.getAttribute('src')).toBe(prior.url);expect(media.getAttribute('poster')).toBe(prior.poster);
    }
    expect(hiitMediaCandidates(phaseFor(HIIT_ALTERNATIVES[2]),[]).some(x=>x.url.includes('lateral-jumps-muse-v1'))).toBe(false);
    expect(hiitMediaCandidates(phaseFor({...HIIT_STANDARD[2],id:'custom-salto-lateral',name:'Salto lateral'}),[])[0].url).toBe(candidates[0].url);
  });
  it('prioriza IA revisada exclusivamente para mountain climber em pé, mantendo o fallback original', () => {
    const phase=phaseFor(HIIT_ALTERNATIVES[3]);
    const candidates=hiitMediaCandidates(phase,[]);
    expect(candidates[0]).toMatchObject({kind:'video',source:'synthetic',url:'/hiit15-real/standing-climber-v5.mp4',poster:'/hiit15-real/standing-climber-v5.webp',repeat:true,credit:{creator:'Google Flow',provider:'Omni Flash 1.2'}});
    expect(hiitMediaCandidates(phaseFor(HIIT_STANDARD[3]),[])[0].url).toBe('/hiit15-real/mountain-climbers-muse-v2.mp4');
    expect(hiitMediaCandidates(phaseFor(HIIT_ALTERNATIVES[0]),[]).some(x=>x.url.includes('standing-climber-v5'))).toBe(false);
    render(<Hiit15Media phase={phase} running={false} catalog={[]} />);
    const media=screen.getByLabelText('Demonstração: Mountain climber em pé') as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe(candidates[0].url);
    expect(media.getAttribute('poster')).toBe(candidates[0].poster);
    expect(media.muted).toBe(true);
    expect(media.loop).toBe(true);
    expect(screen.getByText(/realista gerada por IA/)).toBeTruthy();
    fireEvent.error(media);
    const fallback=screen.getByLabelText('Demonstração: Mountain climber em pé');
    expect(fallback.getAttribute('src')).toContain('/hiit15-media/standing-climber.mp4');
    fireEvent.error(fallback);
    expect(screen.getByRole('img',{name:'Demonstração: Mountain climber em pé'}).getAttribute('src')).toContain('/hiit15-media/standing-climber.webp');
  });
  it('usa Muse somente para mountain climber convencional e preserva o vídeo real anterior',()=>{
    const phase=phaseFor(HIIT_STANDARD[3]);
    const candidates=hiitMediaCandidates(phase,[]);
    expect(candidates[0]).toMatchObject({source:'synthetic',url:'/hiit15-real/mountain-climbers-muse-v2.mp4',poster:'/hiit15-real/mountain-climbers-muse-v2.webp',repeat:true});
    expect(candidates[1].url).toBe('/hiit15-real/mountain-climbers-v1.mp4');
    const crossed=phaseFor({...HIIT_STANDARD[3],id:'custom-cross',name:'Mountain climber cruzado'});
    expect(hiitMediaCandidates(crossed,[]).some(c=>c.url.includes('mountain-climbers-muse'))).toBe(false);
    expect(hiitMediaCandidates(phaseFor(HIIT_ALTERNATIVES[3]),[]).some(c=>c.url.includes('mountain-climbers-muse'))).toBe(false);
    render(<Hiit15Media phase={phase} running catalog={[]}/>);
    let video=screen.getByLabelText('Demonstração: Mountain climber') as HTMLVideoElement;
    expect(video.muted&&video.loop).toBe(true);
    expect(video.parentElement?.getAttribute('data-framing')).toBe('wide-muse');
    fireEvent.error(video);video=screen.getByLabelText('Demonstração: Mountain climber') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/hiit15-real/mountain-climbers-v1.mp4');
  });
  it('mantém vídeo mudo em loop e troca para a referência original quando o arquivo falha', () => {
    const phase=phaseFor(HIIT_STANDARD[1]);
    render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    const video=screen.getByLabelText('Demonstração: Burpee') as HTMLVideoElement;
    expect(video.muted).toBe(true);
    expect(video.loop).toBe(true);
    expect(screen.getByText(/Vídeo real/)).toBeTruthy();
    fireEvent.error(video);
    const prior=screen.getByLabelText('Demonstração: Burpee');
    expect(prior.getAttribute('src')).toBe('/hiit15-real/burpees-v2.mp4');
    fireEvent.error(prior);
    const original=screen.getByLabelText('Demonstração: Burpee');
    expect(original.getAttribute('src')).toBe('/hiit15-real/burpees-v1.mp4');
    fireEvent.error(original);
    expect(screen.getByLabelText('Demonstração: Burpee').getAttribute('src')).toContain('/hiit15-media/burpees.mp4');
  });
  it('expande somente filmagens revisadas, preservando mountain climber e pôster de cada versão', () => {
    const burpee = hiitMediaCandidates(phaseFor(HIIT_STANDARD[1]), []);
    expect(burpee.slice(0,3).map(x=>x.url)).toEqual(['/hiit15-real/burpees-v3.mp4','/hiit15-real/burpees-v2.mp4','/hiit15-real/burpees-v1.mp4']);
    expect(burpee[0].poster).toBe('/hiit15-real/burpees-v3.webp');
    const {container,rerender} = render(<Hiit15Media phase={phaseFor(HIIT_STANDARD[1])} running={false} catalog={[]} />);
    expect(container.querySelector('[data-framing="expanded"]')).toBeTruthy();
    rerender(<Hiit15Media phase={phaseFor(HIIT_STANDARD[3])} running={false} catalog={[]} />);
    expect(container.querySelector('[data-framing="expanded"]')).toBeNull();
    expect(hiitMediaCandidates(phaseFor(HIIT_STANDARD[3]),[])[0].url).toBe('/hiit15-real/mountain-climbers-muse-v2.mp4');
  });
  it('rotula agachamento sintético honestamente, remove marcha incorreta da seleção e preserva os backups corretos',()=>{
    const squat=hiitMediaCandidates(phaseFor(HIIT_STANDARD[4]),[]);
    expect(squat[0]).toMatchObject({source:'synthetic',url:'/hiit15-real/squat-jumps-v4.mp4'});
    expect(squat.some(x=>x.url.endsWith('squat-jumps-v2.mp4'))).toBe(true);
    render(<Hiit15Media phase={phaseFor(HIIT_STANDARD[4])} running={false} catalog={[]} />);
    expect(screen.getByText(/realista gerada por IA/)).toBeTruthy();
    for (const phase of [hiitPlan('moderate')[0],hiitPlan('moderate')[2]]) {
      const candidates=hiitMediaCandidates(phase,[]);
      expect(candidates[0].source).toBe('real');
      expect(candidates.some(x=>/\/hiit15-real\/(gentle-)?march-v2/.test(x.url))).toBe(false);
    }
  });
  it('usa uma corrida leve real distinta da marcha, sem alterar recuperação ou Funcional',()=>{
    const hiit=hiitPlan('moderate'),funcional=funcionalPlan('moderate');
    expect(hiitMediaCandidates(hiit[0],[])[0]).toMatchObject({source:'real',url:'/hiit15-real/gentle-march-nilov-v9.mp4'});
    expect(hiitMediaCandidates(hiit[2],[])[0]).toMatchObject({source:'real',url:'/hiit15-real/light-jog-olsen-v9.mp4'});
    expect(hiitMediaCandidates(funcional[2],[])[0].url).toBe('/hiit15-real/march-v4.mp4');
    expect(hiitMediaCandidates(funcional[0],[])[0].url).toBe('/hiit15-real/gentle-march-nilov-v9.mp4');
    expect(hiitMediaCandidates(hiit.find(p=>p.kind==='rest')!,[])[0].url).toBe('/hiit15-real/gentle-march-hd-v3.mp4');
    expect(hiit[0].seconds).toBe(60);expect(hiit[2].seconds).toBe(60);
    render(<Hiit15Media phase={hiit[2]} running catalog={[]}/>);
    expect(screen.getByLabelText('Demonstração: Corrida leve ou marcha rápida').parentElement?.getAttribute('data-framing')).toBe('wide-real');
  });
  it('respeita redução de movimento e só reproduz mediante ação explícita durante o treino', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const phase = hiitPlan('moderate')[0];
    render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reproduzir demonstração' }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });
  it('repete a demonstração revisada no aquecimento e preserva o fallback, pausa/retoma junto ao treino e preserva as alternativas', () => {
    const phase = hiitPlan('moderate')[0];
    const { rerender } = render(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    const media = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(media.getAttribute('src')).toBe('/hiit15-real/gentle-march-nilov-v9.mp4');
    expect(media.getAttribute('poster')).toBe('/hiit15-real/gentle-march-nilov-v9.webp');
    expect(media.parentElement?.getAttribute('data-framing')).toBe('wide-real');
    expect(media.parentElement?.querySelector('.blur-xl')).toBeNull();
    expect((media as HTMLVideoElement).loop).toBe(true);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    rerender(<Hiit15Media phase={phase} running={false} catalog={[]} />);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    const previousPlays = vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length;
    rerender(<Hiit15Media phase={phase} running={true} catalog={[]} />);
    expect(vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length).toBeGreaterThan(previousPlays);
    expect(screen.getByText(/Vídeo real · siga seu ritmo/)).toBeTruthy();
    fireEvent.ended(media);
    expect((media as HTMLVideoElement).currentTime).toBe(0);
    fireEvent.error(media);
    const hd=screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(hd.getAttribute('src')).toBe('/hiit15-real/gentle-march-hd-v3.mp4');
    expect(hd.getAttribute('poster')).toBe('/hiit15-real/gentle-march-hd-v3.webp');
    fireEvent.error(hd);
    const wide = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(wide.getAttribute('src')).toBe('/hiit15-real/gentle-march-wide-v2.mp4');
    expect(wide.getAttribute('poster')).toBe('/hiit15-real/gentle-march-wide-v2.webp');
    expect(wide.parentElement?.getAttribute('data-framing')).toBe('wide');
    fireEvent.error(wide);
    const v4 = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(v4.getAttribute('src')).toBe('/hiit15-real/gentle-march-v4.mp4');
    expect(v4.getAttribute('poster')).toBe('/hiit15-real/gentle-march-v4.webp');
    expect(v4.parentElement?.getAttribute('data-framing')).toBe('expanded');
    fireEvent.error(v4);
    const fallback = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(fallback.getAttribute('src')).toContain('/hybrid15-media/marcha-no-lugar-40s.mp4');
    expect(fallback.getAttribute('poster')).toBe('/hiit15-real/approved-marcha-no-lugar.webp');
    expect((fallback as HTMLVideoElement).loop).toBe(true);
    fireEvent.error(fallback);
    const illustrated = screen.getByLabelText('Demonstração: Marcha progressiva');
    expect(illustrated.getAttribute('src')).toContain('/hiit15-media/gentle-march.mp4');
    expect(illustrated.getAttribute('poster')).toBeNull();
    expect(screen.getByTestId('hiit-media-loading')).toBeTruthy();
    fireEvent.loadedData(illustrated);
    expect(screen.queryByTestId('hiit-media-loading')).toBeNull();
    fireEvent.error(illustrated);
    expect(screen.getByRole('img', { name: 'Demonstração: Marcha progressiva' }).getAttribute('src')).toContain('gentle-march.webp');
  });
  it('modo compacto elimina faixa de fonte, mantém rotulagem e reporta a mídia realmente exibida inclusive fallback',()=>{
    const phase=phaseFor(HIIT_STANDARD[0]);
    const onMediaInfo=vi.fn();
    render(<Hiit15Media phase={phase} running catalog={[]} compact onMediaInfo={onMediaInfo}/>);
    const media=screen.getByLabelText('Demonstração: '+phase.name) as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe('/hiit15-real/high-knees-v6.mp4');
    expect(screen.getByText('EM LOOP · VÍDEO REAL')).toBeTruthy();
    expect(media.closest('figure')?.querySelector('figcaption')?.classList.contains('sr-only')).toBe(true);
    expect(screen.queryByRole('link')).toBeNull();
    expect(onMediaInfo).toHaveBeenLastCalledWith(expect.objectContaining({credit:expect.objectContaining({creator:'MART PRODUCTION',provider:'Pexels'})}));
    fireEvent.error(media);
    expect(onMediaInfo).toHaveBeenLastCalledWith(expect.objectContaining({credit:expect.objectContaining({creator:'Yaroslav Shuraev',provider:'Pexels'})}));
    const info=onMediaInfo.mock.calls.at(-1)?.[0];
    cleanup();render(<HiitMediaAttribution info={info} showLicense/>);
    expect(screen.getByRole('link',{name:'Yaroslav Shuraev / Pexels'}).getAttribute('href')).toContain('pexels.com/video/');
    expect(screen.getByRole('link',{name:'Licença de uso'}).getAttribute('href')).toBe('https://www.pexels.com/license/');
  });
  it('mantém origem de IA / Creative Commons e nota legal DVIDS quando exibidas no guia',()=>{
    const media=hiitMediaCandidates(phaseFor(HIIT_STANDARD[4]),[])[0];
    render(<HiitMediaAttribution info={{caption:'Demonstração realista gerada por IA',credit:media.credit}} showLicense/>);
    expect(screen.getByText('Demonstração realista gerada por IA')).toBeTruthy();
    expect(screen.getByRole('link',{name:'GymPlan / namnq / CC0'}).getAttribute('href')).toContain('workout-free-videos');
    expect(screen.getByRole('link',{name:'Licença de uso'}).getAttribute('href')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
    cleanup();render(<HiitMediaAttribution info={{caption:'Vídeo real',credit:{creator:'Capt. Matthew Holfinger',provider:'DVIDS',url:'https://www.dvidshub.net/video/549347/lateral-squat-jump'}}} showLicense/>);
    expect(screen.getByText(/does not imply or constitute DoW endorsement/)).toBeTruthy();
    expect(screen.getByRole('link',{name:'Capt. Matthew Holfinger / DVIDS'})).toBeTruthy();
  });

});
