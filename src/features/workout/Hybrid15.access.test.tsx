// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), goBack: vi.fn(), showError: vi.fn(), showSuccess: vi.fn(),
  signIn: vi.fn(async (_email: string, _password: string) => ({ user: { email: 'test@example.invalid' } })),
}));
vi.mock('../../navigation/navigation', () => ({ useNavigation: () => ({ navigate: mocks.navigate, goBack: mocks.goBack }) }));
vi.mock('../../store/authStore', () => ({ useAuthStore: (selector: (state: any) => unknown) => selector({ session: { user: { id: 'test-user' } } }) }));
vi.mock('../../hooks/useErrorHandler', () => ({ useErrorHandler: () => ({ showError: mocks.showError, showSuccess: mocks.showSuccess }) }));
vi.mock('../../lib/api/authApi', () => ({ authApi: { signIn: mocks.signIn } }));
import Auth from '../../components/Auth';
import Hybrid15, { Hybrid15CatalogCard } from './Hybrid15';
import Hybrid15Demonstration, { demoForPhase } from './Hybrid15Demonstration';
import Hybrid15Media, { videoForPhase } from './Hybrid15Media';
import { hybridPlan } from '../../domain/workout/hybrid15';

describe('Acesso ao Híbrido 15', () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined); vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {}); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });
  it('exibe o card real do catálogo e navega para a rota do programa', () => {
    render(<Hybrid15CatalogCard />);
    expect(screen.getByRole('heading', { name: 'Híbrido 15 — Calistenia + HIIT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver programa' }));
    expect(mocks.navigate).toHaveBeenCalledWith('hybrid15');
  });
  it('exibe a seleção de semanas e inicia o player do programa', () => {
    render(<Hybrid15 />);
    expect(screen.getByRole('heading', { name: 'Híbrido 15 — Calistenia + HIIT' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Semana 4/ }));
    expect(screen.getByText(/Manter 35\/25/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Iniciar · 15:00' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar · 15:00' }));
    expect(screen.getByRole('heading', { name: 'Marcha no lugar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();
    expect(screen.getByRole('figure', { name: 'Demonstração visual: Marcha no lugar' })).toBeTruthy();
    expect(screen.getByLabelText('Vídeo: Marcha no lugar').getAttribute('src')).toBe('/hybrid15-media/marcha-no-lugar-40s.mp4');
    for(let i=0;i<3;i++) fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(screen.getByRole('figure',{name:'Demonstração visual: Agachamento para cadeira'})).toBeTruthy();
    expect(screen.getByLabelText('Tempo restante')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(screen.queryByRole('figure')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(screen.getByRole('figure',{name:'Demonstração visual: Flexão inclinada'})).toBeTruthy();
  });
  it('abre o vídeo correto da semana selecionada antes do treino, inicialmente silencioso',()=>{
    render(<Hybrid15/>);fireEvent.click(screen.getByRole('button',{name:/Semana 4/}));
    const row=screen.getByRole('button',{name:/2\. Flexão inclinada/});
    fireEvent.click(row);
    const video=screen.getByLabelText('Vídeo: Flexão inclinada') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/hybrid15-media/flexao-inclinada-pexels-v1-40s.mp4');
    expect(video.getAttribute('poster')).toBe(row.querySelector('img')?.getAttribute('src'));
    expect(video.controls&&video.muted&&!video.autoplay).toBe(true);
    expect(screen.queryByRole('timer')).toBeNull();
    fireEvent.click(row);expect(screen.queryByLabelText('Vídeo: Flexão inclinada')).toBeNull();
    expect(localStorage.length).toBe(0);
  });
  it('permite selecionar e restaurar uma alternativa GymPlan sem narração, com mesma fase cronometrada',()=>{
    render(<Hybrid15/>);
    fireEvent.click(screen.getByRole('button',{name:/1\. Agachamento para cadeira/}));
    const choose=screen.getByRole('button',{name:/Usar Ponte de glúteos no chão/});
    fireEvent.click(choose);
    expect(screen.getByRole('button',{name:/1\. Ponte de glúteos no chão/})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Restaurar Agachamento para cadeira'}));
    fireEvent.click(screen.getByRole('button',{name:/Usar Ponte de glúteos no chão/}));
    fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
    expect(screen.getByLabelText('Vídeo: Marcha no lugar').getAttribute('src')).toBe('/hybrid15-media/marcha-no-lugar-40s.mp4');
    for(let i=0;i<3;i++) fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    const video=screen.getByLabelText('Vídeo sem narração: Ponte de glúteos no chão') as HTMLVideoElement;
    expect(video.muted).toBe(true);expect(video.loop).toBe(true);
    expect(video.getAttribute('src')).toBe('/gymplan15-media/bodyweight-glute-bridge.mp4');
    fireEvent.error(video);
    expect(video.getAttribute('src')).toContain('workout-free-videos@v2.2.0/media/video/bodyweight-glute-bridge.mp4');
    expect(screen.getByText('SEM NARRAÇÃO')).toBeTruthy();
    expect(screen.queryByText('Recupere a respiração')).toBeNull();
    expect(screen.queryByRole('button',{name:'Silenciar narração'})).toBeNull();
    expect(screen.getByRole('timer').textContent).toBe('0:25');
    fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(screen.getByLabelText('Vídeo: Flexão inclinada').getAttribute('src')).toBe('/hybrid15-media/flexao-inclinada-pexels-v1-25s.mp4');
  });
  it('cobre as 17 fases de movimento em todas as semanas e não mostra movimento em pausas', () => {
    for (const week of [1,2,3,4] as const) {
      const plan = hybridPlan(week);
      const moves = plan.filter(p=>['warmup','work','cooldown'].includes(p.kind));
      expect(moves).toHaveLength(17);
      for(const phase of moves) {
        expect(demoForPhase(phase)?.frames).toHaveLength(2);
        const {unmount} = render(<Hybrid15Demonstration phase={phase}/>);
        expect(screen.getByRole('figure',{name:'Demonstração visual: '+phase.name})).toBeTruthy();
        expect(screen.getAllByRole('img')).toHaveLength(2);
        unmount();
      }
      for(const phase of plan.filter(p=>p.kind==='rest'||p.kind==='round-break')) expect(demoForPhase(phase)).toBeUndefined();
    }
  });
  it('associa os 27 vídeos originais às quatro semanas e alternativa 35/25', () => {
    const names: Record<string,string> = {'warm-1':'marcha-no-lugar','warm-2':'mobilidade-shared-v4','warm-3':'passo-lateral','station-1':'agachamento-cadeira','station-2':'flexao-inclinada-pexels-v1','station-3':'remada-mochila-rocketbox-v1','station-4':'marcha-rapida-shared-v4','station-5':'dead-bug-owngym-v1','cool-1':'panturrilha-owngym-v1','cool-2':'quadriceps','cool-3':'peito','cool-4':'posterior-wide-v2'};
    const used = new Set<string>();
    for (const [week,alternative] of [[1,false],[2,false],[3,false],[4,false],[4,true]] as const) {
      const plan = hybridPlan(week,alternative);
      expect(plan.filter(p=>videoForPhase(p))).toHaveLength(17);
      for (const phase of plan) {
        const key = phase.kind === 'work' ? 'station-' + phase.station : phase.id;
        const name = names[key];
        const src = videoForPhase(phase);
        expect(src).toBe(name ? '/hybrid15-media/' + name + '-' + phase.seconds + 's.mp4' : undefined);
        if(src) used.add(src);
      }
    }
    expect(used.size).toBe(27);
  });
  it('preenche a mídia de posterior com pôster próprio e recupera original preservando posição e narração',()=>{
    const phase=hybridPlan(1).find(p=>p.id==='cool-4')!;
    render(<Hybrid15Media phase={phase} running={false} narration onNarrationChange={vi.fn()} onVideoProgress={vi.fn()}/>);
    const video=screen.getByLabelText('Vídeo: '+phase.name) as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/hybrid15-media/posterior-wide-v2-30s.mp4');
    expect(video.getAttribute('poster')).toBe('/hybrid15-media/posterior-wide-v2-poster.webp');
    expect(video.parentElement?.getAttribute('data-framing')).toBe('wide');
    expect(video.parentElement?.querySelector('.hybrid-video-backdrop')).toBeNull();
    video.currentTime=13;fireEvent.error(video);fireEvent.loadedMetadata(video);
    expect(video.getAttribute('src')).toBe('/hybrid15-media/posterior-30s.mp4');
    expect(video.getAttribute('poster')).toBe('/hybrid15-media/posterior-poster.webp');
    expect(video.parentElement?.getAttribute('data-framing')).toBeNull();
    expect(video.currentTime).toBe(13);expect(video.muted).toBe(true);expect(document.querySelector('audio')?.getAttribute('src')).toBe('/hybrid15-audio/natural-v1/posterior-30s.mp3');
  });
  it('não usa loop, mantém a narração e pausa o vídeo com o cronômetro', () => {
    const plan = hybridPlan(1);
    const phase = plan[0];
    const onNarrationChange = vi.fn();
    const onVideoProgress = vi.fn();
    const {rerender} = render(<Hybrid15Media phase={phase} running narration onNarrationChange={onNarrationChange} onVideoProgress={onVideoProgress}/>);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    const video = screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
    expect(video.loop).toBe(false);
    expect(video.playsInline).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Silenciar narração'}));
    expect(onNarrationChange).toHaveBeenCalledWith(false);
    video.currentTime=10;
    fireEvent.timeUpdate(video);
    expect(onVideoProgress).toHaveBeenLastCalledWith(phase.id,10,false);
    rerender(<Hybrid15Media phase={phase} running={false} narration={false} onNarrationChange={onNarrationChange} onVideoProgress={onVideoProgress}/>);
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    const deadBug = plan.find(p=>p.kind==='work'&&p.station===5)!;
    rerender(<Hybrid15Media phase={deadBug} running narration={false} onNarrationChange={onNarrationChange} onVideoProgress={onVideoProgress}/>);
    expect(screen.getByLabelText('Vídeo: Dead bug alternado').getAttribute('src')).toBe('/hybrid15-media/dead-bug-owngym-v1-25s.mp4');
    for (const [id,name] of [['cool-1','panturrilha-owngym-v1'],['cool-2','quadriceps'],['cool-3','peito'],['cool-4','posterior-wide-v2']]) {
      const stretch=plan.find(p=>p.id===id)!;
      expect(stretch.seconds).toBe(30);
      rerender(<Hybrid15Media phase={stretch} running narration={false} onNarrationChange={onNarrationChange} onVideoProgress={onVideoProgress}/>);
      const stretchVideo=screen.getByLabelText('Vídeo: '+stretch.name) as HTMLVideoElement;
      expect(stretchVideo.getAttribute('src')).toBe('/hybrid15-media/'+name+'-30s.mp4');
      expect(stretchVideo.loop).toBe(false);
      expect(screen.queryAllByRole('img')).toHaveLength(0);
      stretchVideo.currentTime=30;
      fireEvent.ended(stretchVideo);
      expect(onVideoProgress).toHaveBeenLastCalledWith(stretch.id,30,true);
    }
  });
  it('usa o vídeo lateral real da flexão inclinada e restaura a mídia narrada original mantendo a posição se falhar',()=>{
    const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===2)!;
    const onVideoProgress=vi.fn();
    render(<Hybrid15Media phase={phase} running={true} narration={true} onNarrationChange={vi.fn()} onVideoProgress={onVideoProgress}/>);
    const video=screen.getByLabelText('Vídeo: Flexão inclinada') as HTMLVideoElement;
    expect(video.getAttribute('src')).toContain('flexao-inclinada-pexels-v1-25s.mp4');
    expect(screen.getByText(/RDNE Stock Project/)).toBeTruthy();
    video.currentTime=9; fireEvent.timeUpdate(video);
    expect(onVideoProgress).toHaveBeenLastCalledWith(phase.id,9,false);
    fireEvent.error(video);
    expect(video.getAttribute('src')).toBe('/hybrid15-media/flexao-inclinada-25s.mp4');
    fireEvent.loadedMetadata(video);
    expect(video.currentTime).toBe(9);
    expect(video.muted).toBe(true);
  });
  it('apresenta animação anatômica do dead bug como demonstração licenciada e conserva a narração original no fallback',()=>{
    const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===5)!;
    render(<Hybrid15Media phase={phase} running={false} narration={true} onNarrationChange={vi.fn()} onVideoProgress={vi.fn()}/>);
    const video=screen.getByLabelText('Vídeo: Dead bug alternado') as HTMLVideoElement;
    expect(video.getAttribute('src')).toContain('dead-bug-owngym-v1-25s.mp4');
    expect(screen.getByText('OwnGym exercise library').getAttribute('href')).toBe('https://assets.owngym.app/developers/');
    expect(screen.getByText('CC BY 4.0').getAttribute('href')).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(screen.getByText(/Animação 3D anatômica/)).toBeTruthy();
    fireEvent.error(video);
    expect(video.getAttribute('src')).toBe('/hybrid15-media/dead-bug-25s.mp4');
  });
  it('usa marcha sem salto, mobilidade real e panturrilha com dois lados, sem misturar as fases',()=>{
    const phases=hybridPlan(1);
    for(const [phase,expected] of [[phases.find(p=>p.kind==='work'&&p.station===4)!,'marcha-rapida-shared-v4-25s.mp4'],[phases.find(p=>p.id==='warm-2')!,'mobilidade-shared-v4-40s.mp4'],[phases.find(p=>p.id==='cool-1')!,'panturrilha-owngym-v1-30s.mp4']] as const){
      const {unmount}=render(<Hybrid15Media phase={phase} running={false} narration={true} onNarrationChange={vi.fn()} onVideoProgress={vi.fn()}/>);
      const video=screen.getByLabelText('Vídeo: '+phase.name) as HTMLVideoElement;
      expect(video.getAttribute('src')).toContain(expected);
      if(phase.id==='cool-1')expect(screen.getByText(/GIF convertido, ampliado e espelhado/)).toBeTruthy();
      if(phase.id==='warm-2')expect(screen.getByText(/Polina Tankilevitch/)).toBeTruthy();
      fireEvent.error(video);
      expect(video.getAttribute('src')).not.toContain(expected);
      expect(video.muted).toBe(true);
      unmount();
    }
  });
  it('demonstra remada animada bilateral e conserva fallback estático e áudio antigo oculto',()=>{
    const phase=hybridPlan(1).find(p=>p.kind==='work'&&p.station===3)!;
    const onVideoProgress=vi.fn();
    render(<Hybrid15Media phase={phase} running narration onNarrationChange={vi.fn()} onVideoProgress={onVideoProgress}/>);
    const media=screen.getByLabelText('Vídeo: '+phase.name) as HTMLVideoElement;
    expect(media.getAttribute('src')).toBe('/hybrid15-media/remada-mochila-rocketbox-v1-25s.mp4');
    expect(media.className).not.toContain('opacity-0');
    expect(media.muted).toBe(true);
    expect(media.loop).toBe(false);
    expect(screen.getByText('ANIMAÇÃO 3D')).toBeTruthy();
    expect(screen.getByText('MIT').getAttribute('href')).toBe('/funcional15-media/LICENSE-Microsoft-Rocketbox-MIT.txt');
    expect(screen.getByText(/Voz original reeditada com pausas/)).toBeTruthy();
    media.currentTime=7;fireEvent.timeUpdate(media);
    expect(onVideoProgress).toHaveBeenLastCalledWith(phase.id,7,false);
    fireEvent.error(media);
    expect(media.getAttribute('src')).toBe('/hybrid15-media/remada-mochila-reference-v1-25s.mp4');
    expect(media.className).toContain('opacity-0');
    expect(screen.getByLabelText('Narração sincronizada: '+phase.name)).toBe(media);
    expect(screen.getByRole('img',{name:/Posições de referência da remada/}).getAttribute('src')).toBe('/hybrid15-media/remada-mochila-reference-v1-poster.webp');
    expect(screen.getByText('POSIÇÕES NARRADAS')).toBeTruthy();
    expect(screen.queryByText('ANIMAÇÃO 3D')).toBeNull();
    fireEvent.loadedMetadata(media);
    expect(media.currentTime).toBe(7);
    fireEvent.error(media);
    expect(media.getAttribute('src')).toBe('/hybrid15-media/remada-mochila-25s.mp4');
    expect(media.className).toContain('opacity-0');
    expect(screen.getByRole('img',{name:/Posições de referência da remada/}).getAttribute('src')).toBe('/hybrid15-media/remada-mochila-reference-v1-poster.webp');
    fireEvent.loadedMetadata(media);
    expect(media.currentTime).toBe(7);
    expect(media.muted).toBe(true);
  });
  it('segue o tempo real do vídeo e muda de fase somente quando termina', () => {
    render(<Hybrid15 />);
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar · 15:00' }));
    const v = screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:40');
    v.currentTime=12;
    fireEvent.timeUpdate(v);
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:28');
    fireEvent.waiting(v);
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:28');
    fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:28');
    fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
    v.currentTime=40;
    fireEvent.timeUpdate(v);
    expect(screen.getByLabelText('Vídeo: Marcha no lugar')).toBeTruthy();
    fireEvent.ended(v);
    expect(screen.getByLabelText('Vídeo: Mobilidade + agachamento parcial').getAttribute('src')).toBe('/hybrid15-media/mobilidade-shared-v4-40s.mp4');
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:40');
  });
  it('preserva protocolo narrado, semanas, alternativa e técnica acessível na preparação', () => {
    render(<Hybrid15/>);
    expect(screen.getByText('2 min aquecer')).toBeTruthy();
    expect(screen.getByText('11 min circuito')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:/1\. Agachamento para cadeira/}));
    expect(screen.getByText('Joelhos alinhados com os pés; não despencar.')).toBeTruthy();
    expect(screen.getByRole('button',{name:/1\. Agachamento para cadeira/}).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('button',{name:/Semana 4/}));
    const alternative=screen.getByLabelText(/Manter 35\/25/);
    fireEvent.click(alternative);
    expect(screen.getByTestId('hybrid-work-rest').textContent).toMatch('35s esforço · 25s');
    fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
    for(let i=0;i<3;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(screen.getByLabelText('Vídeo: Agachamento para cadeira').getAttribute('src')).toBe('/hybrid15-media/agachamento-cadeira-35s.mp4');
    expect(screen.getByTestId('hybrid-completed-stations').textContent).toBe('0/10');
  });
  it('mantém aviso visual sincronizado ao vídeo e descarta sem modificar o histórico', () => {
    render(<Hybrid15/>);
    fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
    expect(screen.getByRole('button',{name:'Silenciar narração e aviso sonoro'}).getAttribute('aria-pressed')).toBe('true');
    const video=screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
    expect(video.muted).toBe(true);
    expect(screen.queryByRole('button',{name:'Silenciar narração'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Silenciar narração e aviso sonoro'}));expect(video.muted).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'Ativar narração e aviso sonoro'}));expect(video.muted).toBe(true);
    expect(video.getAttribute('poster')).toBe('/hybrid15-media/marcha-no-lugar-poster.webp');
    video.currentTime=34;fireEvent.timeUpdate(video);
    expect(screen.queryByTestId('hybrid-countdown-warning')).toBeNull();
    video.currentTime=35;fireEvent.timeUpdate(video);
    expect(screen.getByTestId('hybrid-countdown-warning')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('0:05');
    fireEvent.click(screen.getByRole('button',{name:'Ativar tema escuro'}));
    expect(screen.getByTestId('hybrid-main').getAttribute('data-player-theme')).toBe('dark');
    video.currentTime=40;fireEvent.ended(video);
    expect(screen.queryByTestId('hybrid-countdown-warning')).toBeNull();
    expect(screen.getByRole('timer').textContent).toBe('0:40');
    fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));
    fireEvent.click(screen.getByRole('button',{name:/^Encerrar$/}));
    fireEvent.click(screen.getByRole('button',{name:'Voltar à ficha sem salvar'}));
    fireEvent.click(screen.getByRole('button',{name:'Cancelar'}));
    expect(screen.getByRole('heading',{name:'Sessão parcial'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Voltar à ficha sem salvar'}));
    fireEvent.click(screen.getByRole('button',{name:'Descartar sessão'}));
    expect(screen.getByRole('button',{name:'Iniciar · 15:00'})).toBeTruthy();
    expect(localStorage.getItem('kyron:hybrid15:history:v1:test-user')).toBeNull();
  });
  it('avisa a troca de lado no meio de cada alongamento unilateral sem mudar os vídeos ou o tempo',()=>{
    render(<Hybrid15/>);
    fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
    for(let i=0;i<25;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    for(const [name,id] of [['Quadríceps','quadriceps'],['Posterior das pernas','posterior-wide-v2']]){
      const video=screen.getByLabelText('Vídeo: '+name) as HTMLVideoElement;
      expect(video.getAttribute('src')).toBe('/hybrid15-media/'+id+'-30s.mp4');
      expect(screen.getByTestId('hybrid-stretch-side-cue').textContent).toBe('Primeiro lado');
      video.currentTime=14.99;fireEvent.timeUpdate(video);
      expect(screen.getByTestId('hybrid-stretch-side-cue').textContent).toBe('Primeiro lado');
      video.currentTime=15;fireEvent.timeUpdate(video);
      expect(screen.getByRole('timer').textContent).toBe('0:15');
      expect(screen.getByTestId('hybrid-stretch-side-cue').textContent).toBe('Troque o lado agora');
      expect(screen.getByTestId('hybrid-stretch-side-cue').getAttribute('role')).toBe('status');
      fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
      expect(screen.getByTestId('hybrid-stretch-side-cue').textContent).toBe('Troque o lado agora');
      fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
      video.currentTime=20;fireEvent.timeUpdate(video);
      expect(screen.getByTestId('hybrid-stretch-side-cue').textContent).toBe('Segundo lado');
      if(id==='quadriceps'){
        fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
        expect(screen.getByLabelText('Vídeo: Peito')).toBeTruthy();
        expect(screen.queryByTestId('hybrid-stretch-side-cue')).toBeNull();
        fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
      }
    }
  });
  it('login do deep link mantém o destino e não força o dashboard', async () => {
    render(<Auth stayOnRoute />);
    expect(screen.getByText('Entre ou continue como convidado para abrir o Híbrido 15.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /continuar como convidado/i })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'test@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
    await waitFor(() => expect(mocks.signIn).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: /^entrar$/i })).toBeTruthy());
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('login normal continua enviando ao dashboard', async () => {
    render(<Auth />);
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'test@example.invalid' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: /^entrar$/i }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
  });

 it('reinicia vídeo narrado na mesma fase, ignora mídia anterior e preserva pausa e mute',()=>{
  const {container}=render(<Hybrid15/>);
  fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
  const initial=screen.getByRole('timer').textContent;
  const original=container.querySelector('[data-testid="hybrid-demonstration-stage"] video') as HTMLVideoElement;
  original.currentTime=10;fireEvent.timeUpdate(original);
  expect(screen.getByRole('timer').textContent).not.toBe(initial);
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
  const mute=original.muted;
  fireEvent.click(screen.getByRole('button',{name:'Reiniciar fase atual'}));
  const replacement=container.querySelector('[data-testid="hybrid-demonstration-stage"] video') as HTMLVideoElement;
  expect(replacement).not.toBe(original);expect(replacement.currentTime).toBe(0);
  expect(replacement.getAttribute('src')).toBe(original.getAttribute('src'));expect(replacement.muted).toBe(mute);
  expect(screen.getByRole('timer').textContent).toBe(initial);
  expect(screen.getByRole('button',{name:'Retomar'})).toBeTruthy();
  fireEvent.timeUpdate(original);expect(screen.getByRole('timer').textContent).toBe(initial);
 });
  it('mantém relógio e execução congelados diante de callback de vídeo em pausa',()=>{
    render(<Hybrid15/>);fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
    const video=screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
    video.currentTime=3;fireEvent.timeUpdate(video);expect(screen.getByRole('timer').textContent).toBe('0:37');
    fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
    video.currentTime=5;fireEvent.timeUpdate(video);fireEvent.pause(video);
    expect(screen.getByRole('timer').textContent).toBe('0:37');
    fireEvent.click(screen.getByRole('button',{name:'Retomar'}));fireEvent.timeUpdate(video);
    expect(screen.getByRole('timer').textContent).toBe('0:35');
    video.currentTime=4;fireEvent.timeUpdate(video);expect(screen.getByRole('timer').textContent).toBe('0:35');
  });

});
