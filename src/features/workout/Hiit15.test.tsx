// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), goBack: vi.fn(), userId: 'test-user',
  profile: null as any,
  getExercises: vi.fn(async () => [{ id: 'library-1', name: 'Cardio da biblioteca', image_url: 'https://example.test/cardio-reference.webp', muscle_group: 'Cardio', muscle_group_id: 'cardio', movement_pattern: 'cardio', training_goal: 'endurance', type: 'bodyweight', instructions: 'Movimento controlado', is_active: true, difficulty_level: 'intermediate' }]),
  getFavorites: vi.fn(async () => ['library-1']),

  openSelector: vi.fn(),
}));
vi.mock('../../navigation/navigation', () => ({ useNavigation: () => ({ navigate: mocks.navigate, goBack: mocks.goBack }) }));
vi.mock('../../store/authStore', () => ({ useAuthStore: (selector: (state: any) => unknown) => selector({ session: { user: { id: mocks.userId } } }) }));
vi.mock('../../store/userStore', () => ({useUserStore: (selector: (state: any) => unknown) => selector({profile:mocks.profile})}));
vi.mock('../../lib/api/exerciseApi', () => ({ exerciseApi: { getExercises: mocks.getExercises, getFavorites: mocks.getFavorites } }));
vi.mock('../../components/ExerciseReplaceScreen', () => ({
  ExerciseReplaceScreen: (props: any) => {
    mocks.openSelector(props);
    return <div role="dialog" aria-label="Substituir estação"><button onClick={props.onClose}>Cancelar substituição</button>{props.availableExercises.map((ex: any) => <button key={ex.id} onClick={() => props.onSelect(ex)}>{ex.name}</button>)}</div>;
  }
}));
vi.mock('./Hiit15Media', async () => {
  const actual = await vi.importActual<typeof import('./Hiit15Media')>('./Hiit15Media');
  return { ...actual,
    Hiit15Media: (props: { phase: { id: string }; running: boolean }) => <span data-testid="mock-hiit-media" data-phase-id={props.phase.id} data-running={String(props.running)}>Demonstração teste</span>,
  };

});
import Hiit15, { Hiit15CatalogCard, Hiit15History } from './Hiit15';
import { readHiitHistory, readHiitPreference } from '../../domain/workout/hiit15';

const startName='Iniciar treino · 15 min';
const openSheet=()=>fireEvent.click(screen.getByRole('button',{name:'Editar ficha'}));
const openEnergy=()=>fireEvent.click(screen.getByRole('button',{name:'Editar dados'}));
const closeSheet=()=>fireEvent.click(screen.getByRole('button',{name:'Concluir'}));
const reveal=(name:string)=>fireEvent.click(screen.getByRole('button',{name:'Ações de '+name}));
const replaceStation=(name:string)=>{reveal(name);fireEvent.click(screen.getByRole('button',{name:'Substituir '+name}));};
const swipe=(node:HTMLElement,x1:number,y1:number,x2:number,y2:number)=>{
  const emit=(type:string,x:number,y:number)=>{
    const evt=new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});
    Object.defineProperties(evt,{pointerId:{value:1},isPrimary:{value:true}});
    fireEvent(node,evt);
  };
  emit('pointerdown',x1,y1);emit('pointermove',x2,y2);emit('pointerup',x2,y2);
};

describe('Acesso ao HIIT 15', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); mocks.userId='test-user'; mocks.profile=null; vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{}); });
  afterEach(() => { cleanup();vi.restoreAllMocks(); });
  it('abre as cinco demonstrações exatas antes de iniciar e restaura foco',async()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const preview=screen.getByTestId('hiit-station-preview');
    const buttons=within(preview).getAllByRole('button');expect(buttons).toHaveLength(5);
    for(const button of buttons){
      const poster=button.querySelector('img')?.getAttribute('src');
      expect(poster).toBeTruthy();
      fireEvent.click(button);
      const dialog=screen.getByRole('dialog');
      const video=dialog.querySelector('video') as HTMLVideoElement;
      expect(video).toBeTruthy();expect(video.getAttribute('poster')).toBe(poster);
      expect(video.controls&&video.muted&&video.playsInline&&!video.autoplay).toBe(true);
      expect(screen.queryByRole('timer')).toBeNull();
      expect(screen.queryByRole('button',{name:startName})).toBeNull();
      fireEvent.keyDown(dialog,{key:'Escape'});expect(document.activeElement).toBe(button);
    }
    expect(localStorage.length).toBe(0);expect(screen.getByRole('button',{name:startName})).toBeTruthy();
  });
  it('mostra todos os blocos de 15 minutos, abre aquecimento e volta à calma e mantém editor sem iniciar',async()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    expect(screen.getByRole('heading',{name:'Aquecimento 3 min'})).toBeTruthy();
    expect(screen.getByRole('heading',{name:'Circuito principal 10 min'})).toBeTruthy();
    expect(screen.getByRole('heading',{name:'Volta à calma 2 min'})).toBeTruthy();
    expect(within(screen.getByRole('list',{name:'Exercícios de aquecimento'})).getAllByRole('button')).toHaveLength(3);
    expect(within(screen.getByRole('list',{name:'Exercícios de volta à calma'})).getAllByRole('button')).toHaveLength(2);
    for(const name of ['Marcha progressiva','Mobilidade dinâmica','Corrida leve ou marcha rápida','Marcha leve','Respiração e mobilidade leve']){
      const button=screen.getByRole('button',{name:'Ver demonstração e técnica de '+name});
      const img=button.querySelector('img')?.getAttribute('src');
      fireEvent.click(button);
      const dialog=screen.getByRole('dialog',{name});
      expect(within(dialog).getByText(/60s/)).toBeTruthy();
      const video=dialog.querySelector('video') as HTMLVideoElement;
      expect(video).toBeTruthy();expect(video.getAttribute('poster')).toBe(img);
      expect(video.controls&&video.muted&&!video.autoplay).toBe(true);
      fireEvent.keyDown(dialog,{key:'Escape'});expect(document.activeElement).toBe(button);
    }
    fireEvent.click(screen.getByRole('button',{name:/Recuperação ativa 30s/}));
    expect(screen.getByRole('dialog',{name:'Recuperação ativa'})).toBeTruthy();closeSheet();
    openSheet();const editor=screen.getByRole('dialog',{name:'Editar ficha'});
    expect(within(editor).getByRole('heading',{name:'Aquecimento 3 min'})).toBeTruthy();
    expect(within(editor).getByRole('heading',{name:'Recuperação 5:00 no circuito'})).toBeTruthy();
    expect(within(editor).getByRole('heading',{name:'Volta à calma 2 min'})).toBeTruthy();
    fireEvent.click(within(editor).getByRole('button',{name:'Ver demonstração e técnica de Marcha progressiva'}));
    expect(within(editor).getByLabelText('Vídeo: Marcha progressiva')).toBeTruthy();
    fireEvent.click(within(editor).getByRole('button',{name:'Ver demonstração e técnica de Marcha progressiva'}));
    fireEvent.click(within(editor).getByRole('button',{name:'Detalhes de Burpee'}));
    expect(within(editor).getByLabelText('Vídeo: Burpee')).toBeTruthy();
    expect(screen.queryByRole('timer')).toBeNull();closeSheet();expect(localStorage.length).toBe(0);
  });
  it('mostra o card e abre a rota hiit15', () => {
    render(<Hiit15CatalogCard />);
    expect(screen.getByRole('heading', { name: 'HIIT 15 — Cardio Intenso' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver programa' }));
    expect(mocks.navigate).toHaveBeenCalledWith('hiit15');
  });
  it('compacta a ficha com tempo global, miniaturas corretas e iniciar fora da área rolável', async () => {
    render(<Hiit15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    const content = screen.getByTestId('hiit-scroll-content');
    const dock = screen.getByTestId('hiit-action-dock');
    expect(content.contains(dock)).toBe(false);
    expect(dock.contains(screen.getByRole('button', { name: startName }))).toBe(true);
    expect(within(dock).getByText(/Dor no peito, sensação de desmaio/)).toBeTruthy();
    expect(within(screen.getByTestId('hiit-station-preview')).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByTestId('hiit-station-list')).toBeNull();
    openSheet();
    const list=screen.getByTestId('hiit-station-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).queryByText(/segundos de esforço|30s esforço/)).toBeNull();
    expect(screen.getByTestId('hiit-global-work-rest').textContent).toContain('30s esforço · 30s recuperação');
    expect(within(list).getByRole('img', { name: 'Demonstração: Burpee' }).getAttribute('src')).toBe('/hiit15-real/burpees-v3.webp');
    const details = within(list).getByRole('button', { name: 'Detalhes de Burpee' });
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(false);
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(true);
    replaceStation('Burpee');
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    const updatedList=screen.getByTestId('hiit-station-list');
    expect(within(updatedList).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' }).getAttribute('src')).toBe('https://example.test/cardio-reference.webp');
    const actualImage = within(updatedList).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' });
    fireEvent.error(actualImage);
    expect(within(updatedList).getByRole('img', { name: 'Sem imagem: Cardio da biblioteca' })).toBeTruthy();
    closeSheet();
    fireEvent.click(screen.getByRole('button', { name: /Alta 40/ }));
    expect(screen.getByTestId('hiit-global-work-rest').textContent).toContain('40s esforço · 20s recuperação');
  });
  it('uses exact video poster ahead of unrelated catalog image and provides playback for video-only replacements',async()=>{
    const base='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';
    const fixture={muscle_group:'Peito',muscle_group_id:'chest',movement_pattern:'push',training_goal:'endurance',type:'bodyweight',instructions:'Execução controlada',is_active:true,difficulty_level:'intermediate'};
    mocks.getExercises.mockResolvedValueOnce([
      {...fixture,id:'gym-local',name:'Flexão GymPlan',image_url:'',video_url:base+'push-up.mp4'},
      {...fixture,id:'gym-image',name:'Agachamento GymPlan',image_url:'https://example.test/catalog-agachamento.webp',video_url:base+'bodyweight-jump-squat.mp4'},
      {...fixture,id:'gym-remote',name:'Remo GymPlan',image_url:'',video_url:base+'concept-2-rowing-machine.mp4'}
    ] as any);
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openSheet();replaceStation('Burpee');
    fireEvent.click(screen.getByRole('button',{name:'Flexão GymPlan'}));
    let list=screen.getByTestId('hiit-station-list');
    expect(within(list).getByRole('img',{name:'Demonstração: Flexão GymPlan'}).getAttribute('src')).toBe('/gymplan15-media/push-up.webp');
    replaceStation('Flexão GymPlan');fireEvent.click(screen.getByRole('button',{name:'Agachamento GymPlan'}));
    list=screen.getByTestId('hiit-station-list');
    const catalogImage=within(list).getByRole('img',{name:'Demonstração: Agachamento GymPlan'});
    expect(catalogImage.getAttribute('src')).toBe('/gymplan15-media/bodyweight-jump-squat.webp');
    fireEvent.error(catalogImage);expect(within(list).getByRole('img',{name:'Vídeo disponível: Agachamento GymPlan'})).toBeTruthy();
    replaceStation('Agachamento GymPlan');fireEvent.click(screen.getByRole('button',{name:'Remo GymPlan'}));
    list=screen.getByTestId('hiit-station-list');
    expect(within(list).getByRole('img',{name:'Vídeo disponível: Remo GymPlan'})).toBeTruthy();
    fireEvent.click(within(list).getByRole('button',{name:'Detalhes de Remo GymPlan'}));
    expect(list.querySelector('video')?.getAttribute('src')).toBe(base+'concept-2-rowing-machine.mp4');
    expect(list.querySelector('video')?.hasAttribute('poster')).toBe(false);
    closeSheet();expect(screen.getByRole('img',{name:'Vídeo disponível: Remo GymPlan'})).toBeTruthy();
  });
  it('oferece todos os níveis e abre a biblioteca com o movimento original', async () => {
    render(<Hiit15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Muito alta/ }));
    expect(screen.getByRole('button', { name: /Muito alta/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: startName })).toBeTruthy();
    openSheet();replaceStation('Burpee');
    const props = mocks.openSelector.mock.calls.at(-1)?.[0] as any;
    expect(props.replacingIndex).toBe(1);
    expect(props.currentExercise).toMatchObject({ name: 'Burpee', muscle_group: 'Cardio', movement_pattern: 'cardio', training_goal: 'endurance', replacement_context: 'cardio' });
    expect(props.favoriteIds.has('library-1')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    expect(screen.queryByRole('dialog',{name:'Substituir estação'})).toBeNull();
    expect(screen.getByRole('dialog',{name:'Editar ficha'})).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ações de Cardio da biblioteca' })).toBeTruthy();
    expect(readHiitPreference(localStorage, 'test-user').stations[1].id).toBe('library-1');
    closeSheet();
    fireEvent.click(screen.getByRole('button', { name: startName }));
    expect(screen.getByRole('heading', { name: 'Marcha progressiva' })).toBeTruthy();
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    expect(screen.getByRole('heading', { name: 'Cardio da biblioteca' })).toBeTruthy();
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:45');
    const guideButton=screen.getByRole('button',{name:'Orientações de segurança'});
    fireEvent.click(guideButton);expect(within(screen.getByRole('dialog')).getByText('Movimento controlado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Concluir'}));expect(document.activeElement).toBe(guideButton);
    expect(screen.getByRole('button',{name:'Retomar'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(screen.getByRole('button', { name: 'Retomar' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar treino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar' }));
    fireEvent.change(screen.getByLabelText('Esforço percebido (1–10)'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar sessão' }));
    expect(screen.getByRole('heading', { name: 'Sessão registrada' })).toBeTruthy();
    expect(readHiitHistory(localStorage, 'test-user')[0]).toMatchObject({ status: 'partial', level: 'veryHigh', completedStations: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Ver histórico' }));
    expect(mocks.navigate).toHaveBeenCalledWith('history', { tab: 'timed' });
    cleanup(); render(<Hiit15History />);
    expect(screen.getByText(/Parcial/)).toBeTruthy();
  });
  it('exibe a demonstração em todas as fases, mantém a segurança e pausa a mídia junto do relógio', async () => {
    render(<Hiit15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: startName }));
    const check = (kind: string, id: string) => {
      expect(screen.getByTestId('hiit-demonstration-stage').getAttribute('data-phase-kind')).toBe(kind);
      expect(screen.getByTestId('mock-hiit-media').getAttribute('data-phase-id')).toBe(id);
    };
    check('warmup', 'warm-1');
    expect(screen.getByRole('progressbar', { name: 'Progresso do treino' })).toBeTruthy();
    expect(screen.getByRole('timer', { name: 'Tempo restante' })).toBeTruthy();
    expect(screen.getByRole('progressbar', {name: 'Tempo restante da fase'})).toBeTruthy();
    expect(screen.getByTestId('hiit-metrics')).toBeTruthy();
    expect(screen.getByRole('button',{name:'Orientações de segurança'})).toBeTruthy();
    const dock = screen.getByTestId('hiit-action-dock');
    const content = screen.getByTestId('hiit-scroll-content');
    expect(content.contains(dock)).toBe(false);
    expect(content.contains(screen.getByTestId('hiit-timer-panel'))).toBe(false);
    expect(within(dock).queryByText(/Dor no peito, sensação de desmaio/)).toBeNull();
    expect(within(dock).getByRole('button', { name: 'Pausar' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Pular fase' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-running')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Retomar' }));
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-running')).toBe('true');
    const skip = () => fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    skip(); check('warmup', 'warm-2');
    skip(); check('warmup', 'warm-3');
    skip(); check('work', 'r1-s1-work');
    skip(); check('rest', 'r1-s1-rest');
    for (let i = 0; i < 19; i++) skip();
    check('cooldown', 'cool-1');
    skip(); check('cooldown', 'cool-2');
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar treino' }));
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-running')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar pausado' }));
    expect(screen.getByRole('button', { name: 'Retomar' })).toBeTruthy();
  });
  it('usa perfil local do convidado sem consultar Supabase', async () => {
    mocks.userId='guest-user-id';
    mocks.profile={id:'guest-user-id',weight:80,age:40,height:175,gender:'female'};
    render(<Hiit15 />);openEnergy();
    await waitFor(() => expect(screen.getByLabelText('Seu peso (kg) para ativar o contador')).toHaveProperty('value','80'));
    expect(screen.getByLabelText(/Sexo biológico/)).toHaveProperty('value','female');
  });
  it('não transfere dados nem grava sessão entre contas ao trocar de usuário', async () => {
    const {rerender}=render(<Hiit15/>);
    await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openEnergy();fireEvent.change(screen.getByLabelText('Seu peso (kg) para ativar o contador'), {target:{value:'80'}});
    closeSheet();fireEvent.click(screen.getByRole('button',{name:startName}));
    mocks.profile={id:'test-user',weight:80}; // stale profile of the previous account must not be reused
    mocks.userId='other-user';
    rerender(<Hiit15/>);
    await waitFor(()=>expect(screen.getByRole('button',{name:startName})).toBeTruthy());
    openEnergy();expect(screen.getByLabelText('Seu peso (kg) para ativar o contador')).toHaveProperty('value','');
    expect(readHiitHistory(localStorage,'other-user')).toEqual([]);
  });
  it('conta kcal durante a execução, não durante pausa nem salto de fase', async () => {
    render(<Hiit15/>);
    await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openEnergy();fireEvent.change(screen.getByLabelText('Seu peso (kg) para ativar o contador'),{target:{value:'89'}});closeSheet();
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try {
      fireEvent.click(screen.getByRole('button',{name:startName}));
      const value=()=>screen.getByTestId('hiit-live-kcal').textContent;
      expect(value()).toBe('≈ 0–0');
      act(()=>vi.advanceTimersByTime(20000));
      const first=value(); expect(first).not.toBe('≈ 0–0');
      fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
      const paused=value();
      act(()=>vi.advanceTimersByTime(30000)); expect(value()).toBe(paused);
      fireEvent.click(screen.getByRole('button',{name:'Pular fase'})); expect(value()).toBe(paused);
      fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
      act(()=>vi.advanceTimersByTime(20000)); expect(value()).not.toBe(paused);
    } finally {vi.useRealTimers();}
  });
  it('destaca somente os últimos cinco segundos, sem alterar o relógio e narração e som silenciáveis',async()=>{
    render(<Hiit15/>);
    await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      fireEvent.click(screen.getByRole('button',{name:startName}));
      expect(screen.getByRole('button',{name:'Desativar som e narração'}).getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(screen.getByRole('button',{name:'Desativar som e narração'}));
      expect(screen.getByRole('button',{name:'Ativar som e narração'}).getAttribute('aria-pressed')).toBe('false');
      act(()=>vi.advanceTimersByTime(54000));
      expect(screen.queryByTestId('hiit-countdown-warning')).toBeNull();
      act(()=>vi.advanceTimersByTime(1000));
      expect(screen.getByTestId('hiit-countdown-warning')).toBeTruthy();
      expect(screen.getByRole('timer').textContent).toBe('0:05');
      act(()=>vi.advanceTimersByTime(5000));
      expect(screen.queryByTestId('hiit-countdown-warning')).toBeNull();
      expect(screen.getByRole('timer').textContent).toBe('1:00');
    }finally{vi.useRealTimers();}
  });
  it('narra a fase real, silencia, retoma, reinicia, troca e para ao encerrar sem salvar',async()=>{
    const paused=new WeakMap<HTMLMediaElement,boolean>();
    vi.spyOn(HTMLMediaElement.prototype,'paused','get').mockImplementation(function(this:HTMLMediaElement){return paused.get(this)??true});
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(function(this:HTMLMediaElement){paused.set(this,false);return Promise.resolve()});
    vi.mocked(HTMLMediaElement.prototype.pause).mockImplementation(function(this:HTMLMediaElement){paused.set(this,true)});
    vi.spyOn(HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4);
    const rendered=render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      const audio=rendered.container.querySelector('audio')!;
      expect(audio.getAttribute('src')).toBeNull();
      fireEvent.click(screen.getByRole('button',{name:startName}));
      expect(audio.getAttribute('src')).toContain('warm-1-60s.mp3');expect(audio.paused).toBe(false);
      act(()=>vi.advanceTimersByTime(10000));expect(audio.currentTime).toBeGreaterThan(8);
      fireEvent.click(screen.getByRole('button',{name:'Pausar'}));expect(audio.paused).toBe(true);
      const frozen=audio.currentTime;act(()=>vi.advanceTimersByTime(5000));expect(audio.currentTime).toBe(frozen);
      fireEvent.click(screen.getByRole('button',{name:'Retomar'}));expect(audio.paused).toBe(false);
      fireEvent.click(screen.getByRole('button',{name:'Desativar som e narração'}));expect(audio.paused).toBe(true);
      act(()=>vi.advanceTimersByTime(5000));fireEvent.click(screen.getByRole('button',{name:'Ativar som e narração'}));expect(audio.paused).toBe(false);
      expect(audio.currentTime).toBeGreaterThan(13);
      fireEvent.click(screen.getByRole('button',{name:'Reiniciar fase atual'}));expect(audio.currentTime).toBe(0);
      fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toContain('warm-2-60s.mp3');
      fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));expect(audio.paused).toBe(true);
      rendered.unmount();expect(audio.getAttribute('src')).toBeNull();expect(readHiitHistory(localStorage,'test-user')).toHaveLength(0);
    }finally{vi.useRealTimers();}
  });
  it('aproveita peso, idade, altura e sexo do perfil sem gravar alterações', async () => {
    mocks.profile={id:'test-user',weight:89,age:49,height:1.81,sex:'masculino'};
    render(<Hiit15 />);openEnergy();
    await waitFor(() => expect(screen.getByLabelText('Seu peso (kg) para ativar o contador')).toHaveProperty('value','89'));
    expect(screen.getByLabelText('Altura (cm)')).toHaveProperty('value','181');
    expect(screen.getByLabelText(/Sexo biológico/)).toHaveProperty('value','male');
    expect(screen.getByText('Estimativa personalizada de repouso')).toBeTruthy();
  });
  it('abre no tema claro, alterna escuro sem reiniciar e exibe estimativa ativa após informar peso', async () => {
    render(<Hiit15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    openEnergy();fireEvent.change(screen.getByLabelText('Seu peso (kg) para ativar o contador'), {target: {value: '89'}});
    fireEvent.change(screen.getByLabelText('Idade (anos)'), {target: {value: '49'}});
    fireEvent.change(screen.getByLabelText('Altura (cm)'), {target: {value: '181'}});
    fireEvent.change(screen.getByLabelText(/Sexo biológico/), {target: {value: 'male'}});
    expect(screen.getByText('Estimativa personalizada de repouso')).toBeTruthy();
    closeSheet();fireEvent.click(screen.getByRole('button', {name:startName}));
    expect(screen.getByTestId('hiit-main').getAttribute('data-player-theme')).toBe('light');
    expect(screen.getByTestId('hiit-live-kcal').textContent).toContain('0–0');
    fireEvent.click(screen.getByRole('button', {name:'Ativar tema escuro'}));
    expect(screen.getByTestId('hiit-main').getAttribute('data-player-theme')).toBe('dark');
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-phase-id')).toBe('warm-1');
    fireEvent.click(screen.getByRole('button', {name:'Ativar tema claro'}));
    expect(screen.getByTestId('hiit-main').getAttribute('data-player-theme')).toBe('light');
    expect(screen.getByRole('button', {name:'Pausar'})).toBeTruthy();
  });
  it('esclarece a posição programada e permite voltar à ficha sem gravar sessão após confirmação', async () => {
    render(<Hiit15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: startName }));
    expect(screen.getByText('Posição no treino')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Progresso do treino' }).getAttribute('aria-valuetext')).toContain('programados');
    fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    expect(screen.getByTestId('hiit-completed-stations').textContent).toBe('0/10');
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar treino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à ficha sem salvar' }));
    expect(screen.getByRole('group', { name: 'Confirmar descarte' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('heading', { name: 'Sessão parcial' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à ficha sem salvar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descartar sessão' }));
    expect(screen.getByRole('button', { name: startName })).toBeTruthy();
    expect(readHiitHistory(localStorage, 'test-user')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: startName }));
    expect(screen.getByTestId('hiit-completed-stations').textContent).toBe('0/10');
  });
  it('mantém a ficha após retorno e permite restaurar o padrão', async () => {
    const { unmount } = render(<Hiit15 />);
    fireEvent.click(screen.getByRole('button', { name: /Alta 40/ }));
    openSheet();replaceStation('Burpee');
    fireEvent.click(screen.getByRole('button', { name: 'Burpee sem salto' }));
    unmount(); render(<Hiit15 />);
    expect(screen.getByRole('button', { name: /Alta 40/ }).getAttribute('aria-pressed')).toBe('true');
    openSheet();
    expect(screen.getByRole('button', { name: 'Ações de Burpee sem salto' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }));
    expect(screen.getByRole('button', { name: 'Ações de Burpee' })).toBeTruthy();
    expect(within(screen.getByTestId('hiit-station-list')).getAllByRole('listitem')).toHaveLength(5);
    closeSheet();await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });

  it('intensidade aceita toque, setas de teclado e gesto horizontal sem reagir a rolagem vertical', async ()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const control=screen.getByTestId('hiit-level-control');
    const moderate=screen.getByRole('button',{name:/Moderada 30/});
    expect(moderate.getAttribute('aria-pressed')).toBe('true');
    swipe(control,20,20,120,24);
    expect(screen.getByRole('button',{name:/Alta 40/}).getAttribute('aria-pressed')).toBe('true');
    swipe(control,120,10,123,120);
    expect(screen.getByRole('button',{name:/Alta 40/}).getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(screen.getByRole('button',{name:/Alta 40/}),{key:'ArrowRight'});
    expect(screen.getByRole('button',{name:/Muito alta/}).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(moderate);
    expect(readHiitPreference(localStorage,'test-user').level).toBe('moderate');
  });
  it('a folha revela ações por gesto ou botão e nunca substitui automaticamente nem exclui uma estação', async ()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const opener=screen.getByRole('button',{name:'Editar ficha'});fireEvent.click(opener);
    const sheet=screen.getByRole('dialog',{name:'Editar ficha'});
    expect(sheet.getAttribute('aria-modal')).toBe('true');
    expect(screen.queryByRole('button',{name:startName})).toBeNull();
    const row=screen.getByTestId('hiit-station-row-1').firstElementChild as HTMLElement;
    swipe(row,220,10,215,100);
    expect(screen.queryByRole('button',{name:'Substituir Burpee'})).toBeNull();
    swipe(row,220,10,75,15);
    expect(screen.getByRole('button',{name:'Substituir Burpee'})).toBeTruthy();
    expect(screen.getByRole('button',{name:'Ver técnica de Burpee'})).toBeTruthy();
    expect(mocks.openSelector).not.toHaveBeenCalled();
    expect(readHiitPreference(localStorage,'test-user').stations).toHaveLength(5);
    fireEvent.click(screen.getByRole('button',{name:'Ver técnica de Burpee'}));
    expect(screen.getByRole('button',{name:'Detalhes de Burpee'}).getAttribute('aria-expanded')).toBe('true');
    reveal('Saltos laterais');
    expect(screen.queryByRole('button',{name:'Substituir Burpee'})).toBeNull();
    expect(screen.getByRole('button',{name:'Substituir Saltos laterais'})).toBeTruthy();
    expect(within(sheet).queryByRole('button',{name:/excluir/i})).toBeNull();
    fireEvent.keyDown(sheet,{key:'Escape'});
    expect(screen.queryByRole('dialog',{name:'Editar ficha'})).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
  it('restaura o foco do menu por teclado, técnica e substituição confirmada ou cancelada', async ()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openSheet();
    const more=screen.getByRole('button',{name:'Ações de Burpee'});
    more.focus();fireEvent.click(more,{detail:0});
    let replacement=screen.getByRole('button',{name:'Substituir Burpee'});
    expect(document.activeElement).toBe(replacement);
    fireEvent.keyDown(replacement,{key:'Escape'});
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Burpee'}));
    reveal('Burpee');
    fireEvent.click(screen.getByRole('button',{name:'Ver técnica de Burpee'}),{detail:0});
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Detalhes de Burpee'}));
    replaceStation('Burpee');
    fireEvent.click(screen.getByRole('button',{name:'Cancelar substituição'}));
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Burpee'}));
    replaceStation('Burpee');
    fireEvent.click(screen.getByRole('button',{name:'Cardio da biblioteca'}));
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Cardio da biblioteca'}));
    closeSheet();openSheet();
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Fechar editar ficha'}));
  });
  it('mantém resumo e controles na grade compacta e abre guia modal que pausa e devolve foco',async()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button',{name:startName}));
    const main=screen.getByTestId('hiit-main');
    expect(main.hasAttribute('data-hiit-player')).toBe(true);
    const content=screen.getByTestId('hiit-scroll-content');
    const dock=screen.getByTestId('hiit-action-dock');
    expect(content.classList.contains('hiit-player-content')).toBe(true);
    expect(content.contains(screen.getByTestId('hiit-demonstration-stage'))).toBe(true);
    expect(content.contains(screen.getByTestId('hiit-metrics'))).toBe(true);
    expect(content.contains(screen.getByRole('region',{name:'Próxima fase'}))).toBe(true);
    expect(content.contains(dock)).toBe(false);
    expect(screen.queryByText(/Comece com passos leves/)).toBeNull();
    const guide=within(screen.getByTestId('hiit-demonstration-stage')).getByRole('button',{name:'Orientações de segurança'});
    expect(guide.getAttribute('aria-haspopup')).toBe('dialog');
    expect(within(dock).queryByText(/Pare e procure avaliação/)).toBeNull();
    fireEvent.click(guide);
    const modal=screen.getByRole('dialog',{name:'Guia do exercício'});
    expect(modal.getAttribute('aria-modal')).toBe('true');
    expect(within(modal).getByText(/Comece com passos leves/)).toBeTruthy();
    expect(within(modal).getByText(/Técnica antes da velocidade/)).toBeTruthy();
    expect(within(modal).getByText(/dor no peito/i)).toBeTruthy();
    expect(content.hasAttribute('inert')).toBe(true);
    expect(dock.hasAttribute('inert')).toBe(true);
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-running')).toBe('false');
    fireEvent.keyDown(modal,{key:'Escape'});
    expect(document.activeElement).toBe(guide);
    expect(screen.getByRole('button',{name:'Retomar'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
    expect(screen.getByTestId('mock-hiit-media').getAttribute('data-running')).toBe('true');
    fireEvent.click(screen.getByRole('button',{name:'Ativar tema escuro'}));
    fireEvent.click(guide);
    expect(main.getAttribute('data-player-theme')).toBe('dark');
    expect(screen.getByRole('dialog',{name:'Guia do exercício'})).toBeTruthy();
  });
  it('resultado parcial usa apenas tempo efetivamente contado, kcal reais ou ausência de estimativa, slider sem valor inicial e sem salvar por si',async()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      fireEvent.click(screen.getByRole('button',{name:startName}));
      act(()=>vi.advanceTimersByTime(12000));
      fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
      act(()=>vi.advanceTimersByTime(25000));
      fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
      fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));
      fireEvent.click(screen.getByRole('button',{name:'Encerrar'}));
      expect(screen.getByRole('heading',{name:'Sessão parcial'})).toBeTruthy();
      expect(screen.getByTestId('hiit-summary-duration').textContent).toBe('0:12');
      expect(screen.getByTestId('hiit-summary-stations').textContent).toBe('0/10');
      expect(screen.getByTestId('hiit-summary-kcal').textContent).toBe('—');
      const slider=screen.getByRole('slider',{name:'Esforço percebido (1–10)'}) as HTMLInputElement;
      expect(slider.type).toBe('range');expect(slider.min).toBe('1');expect(slider.max).toBe('10');expect(slider.step).toBe('1');
      expect(screen.getByTestId('hiit-effort-value').textContent).toBe('—/10');
      const save=screen.getByRole('button',{name:'Salvar sessão'}) as HTMLButtonElement;
      expect(save.disabled).toBe(true);
      fireEvent.keyDown(slider,{key:'Enter'});
      expect(screen.getByTestId('hiit-effort-value').textContent).toBe('5/10');expect(save.disabled).toBe(false);
      fireEvent.change(slider,{target:{value:'8'}});
      expect(screen.getByTestId('hiit-effort-description').textContent).toBe('Intenso');
      expect(slider.getAttribute('aria-valuetext')).toBe('8 de 10, Intenso');
      fireEvent.click(screen.getByRole('button',{name:'Ativar tema escuro'}));
      expect(screen.getByTestId('hiit-main').getAttribute('data-player-theme')).toBe('dark');
      fireEvent.click(screen.getByRole('button',{name:'Voltar à ficha sem salvar'}));
      expect(save.disabled).toBe(true);
      fireEvent.click(screen.getByRole('button',{name:'Descartar sessão'}));
      expect(readHiitHistory(localStorage,'test-user')).toEqual([]);
    }finally{vi.useRealTimers();}
  });
  it('conquista completa mostra duração e estações do relógio e mesma estimativa ativa calculada, sem mudar o histórico',async()=>{
    render(<Hiit15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openEnergy();fireEvent.change(screen.getByLabelText('Seu peso (kg) para ativar o contador'),{target:{value:'80'}});closeSheet();
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      fireEvent.click(screen.getByRole('button',{name:startName}));
      // All timed phases, no skips. Last tick changes screen to summary.
      act(()=>vi.advanceTimersByTime(900000));
      expect(screen.getByRole('heading',{name:'Treino concluído'})).toBeTruthy();
      expect(screen.getByTestId('hiit-summary-duration').textContent).toBe('15:00');
      expect(screen.getByTestId('hiit-summary-stations').textContent).toBe('10/10');
      expect(screen.getByTestId('hiit-summary-kcal').textContent).toMatch(/^≈ \d+–\d+$/);
      expect(screen.getByRole('button',{name:'Salvar sessão'}).hasAttribute('disabled')).toBe(true);
      fireEvent.change(screen.getByRole('slider'),{target:{value:'7'}});
      fireEvent.click(screen.getByRole('button',{name:'Salvar sessão'}));
      expect(screen.getByRole('heading',{name:'Sessão registrada'})).toBeTruthy();
      expect(readHiitHistory(localStorage,'test-user')[0]).toMatchObject({effort:7,completedStations:10,status:'complete'});
    }finally{vi.useRealTimers();}
  });


 it('reinicia somente a fase corrente e mantém seu estado de pausa/execução',()=>{
  vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
  try{
   render(<Hiit15/>);fireEvent.click(screen.getByRole('button',{name:startName}));
   const initial=screen.getByRole('timer').textContent;
   act(()=>vi.advanceTimersByTime(5000));expect(screen.getByRole('timer').textContent).not.toBe(initial);
   fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
   fireEvent.click(screen.getByRole('button',{name:'Reiniciar fase atual'}));
   expect(screen.getByRole('timer').textContent).toBe(initial);
   expect(screen.getByRole('button',{name:'Retomar'})).toBeTruthy();
   act(()=>vi.advanceTimersByTime(5000));expect(screen.getByRole('timer').textContent).toBe(initial);
   fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
   act(()=>vi.advanceTimersByTime(3000));expect(screen.getByRole('timer').textContent).not.toBe(initial);
   fireEvent.click(screen.getByRole('button',{name:'Reiniciar fase atual'}));
   expect(screen.getByRole('timer').textContent).toBe(initial);
   expect(screen.getByRole('button',{name:'Pausar'})).toBeTruthy();
  }finally{vi.useRealTimers();}
 });
});
