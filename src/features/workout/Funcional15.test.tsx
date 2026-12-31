// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(), goBack: vi.fn(),
  getExercises: vi.fn(async () => [{ id: 'library-1', name: 'Cardio da biblioteca', image_url: 'https://example.test/cardio-reference.webp', muscle_group: 'Cardio', muscle_group_id: 'cardio', movement_pattern: 'cardio', training_goal: 'endurance', type: 'bodyweight', instructions: 'Movimento controlado', is_active: true, difficulty_level: 'intermediate' }]),
  getFavorites: vi.fn(async () => ['library-1']),
  openSelector: vi.fn(),
}));
vi.mock('../../navigation/navigation', () => ({ useNavigation: () => ({ navigate: mocks.navigate, goBack: mocks.goBack }) }));
vi.mock('../../store/authStore', () => ({ useAuthStore: (selector: (state: any) => unknown) => selector({ session: { user: { id: 'test-user' } } }) }));
vi.mock('../../lib/api/exerciseApi', () => ({ exerciseApi: { getExercises: mocks.getExercises, getFavorites: mocks.getFavorites } }));
vi.mock('../../components/ExerciseReplaceScreen', () => ({
  ExerciseReplaceScreen: (props: any) => {
    mocks.openSelector(props);
    return <div role="dialog" aria-label="Substituir estação"><button onClick={props.onClose}>Cancelar substituição</button>{props.availableExercises.map((ex: any) => <button key={ex.id} onClick={() => props.onSelect(ex)}>{ex.name}</button>)}</div>;
  }
}));
vi.mock('./Funcional15Media', async () => {
  const actual = await vi.importActual<typeof import('./Funcional15Media')>('./Funcional15Media');
  return { ...actual,
    Funcional15Media: (props: { phase: { id: string }; running: boolean }) => <span data-testid="mock-funcional-media" data-phase-id={props.phase.id} data-running={String(props.running)}>Demonstração teste</span>,
  };
});
import Funcional15, { Funcional15CatalogCard, Funcional15History } from './Funcional15';
import { readFuncionalHistory, readFuncionalPreference } from '../../domain/workout/funcional15';

const startName='Iniciar treino · 25 min';
const openSheet=()=>fireEvent.click(screen.getByRole('button',{name:'Editar ficha'}));
const closeSheet=()=>fireEvent.click(screen.getByRole('button',{name:'Concluir'}));
const reveal=(name:string)=>fireEvent.click(screen.getByRole('button',{name:'Ações de '+name}));
const replaceStation=(name:string)=>{reveal(name);fireEvent.click(screen.getByRole('button',{name:'Substituir '+name}));};
const swipe=(node:HTMLElement,x1:number,y1:number,x2:number,y2:number)=>{
  const emit=(type:string,x:number,y:number)=>{const evt=new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(evt,{pointerId:{value:1},isPrimary:{value:true}});fireEvent(node,evt);};
  emit('pointerdown',x1,y1);emit('pointermove',x2,y2);emit('pointerup',x2,y2);
};

describe('Acesso ao Funcional 15', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks();vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{}); });
  afterEach(() => { cleanup();vi.restoreAllMocks(); });
  it('abre as cinco demonstrações exatas antes de iniciar e restaura foco',async()=>{
    render(<Funcional15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const preview=screen.getByTestId('funcional-station-preview');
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
  it('sincroniza a voz real da fase Funcional e usa trilhas próprias no GymPlan',async()=>{
    const paused=new WeakMap<HTMLMediaElement,boolean>();
    vi.spyOn(HTMLMediaElement.prototype,'paused','get').mockImplementation(function(this:HTMLMediaElement){return paused.get(this)??true});
    vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(function(this:HTMLMediaElement){paused.set(this,false);return Promise.resolve()});
    vi.mocked(HTMLMediaElement.prototype.pause).mockImplementation(function(this:HTMLMediaElement){paused.set(this,true)});
    vi.spyOn(HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4);
    const rendered=render(<Funcional15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      const audio=rendered.container.querySelector('audio')!;
      expect(audio.getAttribute('src')).toBeNull();fireEvent.click(screen.getByRole('button',{name:startName}));
      expect(audio.getAttribute('src')).toContain('warm-1-120s.mp3');expect(audio.paused).toBe(false);
      act(()=>vi.advanceTimersByTime(10000));expect(audio.currentTime).toBeGreaterThan(8);
      fireEvent.click(screen.getByRole('button',{name:'Pausar'}));expect(audio.paused).toBe(true);
      fireEvent.click(screen.getByRole('button',{name:'Retomar'}));expect(audio.paused).toBe(false);
      fireEvent.click(screen.getByRole('button',{name:'Desativar som e narração'}));expect(audio.paused).toBe(true);
      fireEvent.click(screen.getByRole('button',{name:'Ativar som e narração'}));expect(audio.paused).toBe(false);
      fireEvent.click(screen.getByRole('button',{name:'Reiniciar fase atual'}));expect(audio.currentTime).toBe(0);
      for(let i=0;i<3;i++) fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
      expect(audio.getAttribute('src')).toMatch(/hiit15-audio.*high-knees-40s/);
      fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toContain('rest-20s.mp3');
      fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toMatch(/funcional15-audio.*push-up-40s/);
      fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));expect(audio.paused).toBe(true);
      rendered.unmount();expect(audio.getAttribute('src')).toBeNull();expect(readFuncionalHistory(localStorage,'test-user')).toHaveLength(0);
    }finally{vi.useRealTimers();}
    localStorage.clear();
    const gym=render(<Funcional15 gymplan/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const gymAudio=gym.container.querySelector('audio')!;
    expect(gymAudio.getAttribute('src')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Iniciar treino · 15 min'}));
    expect(gymAudio.getAttribute('src')).toContain('gymplan15-audio/kokoro-v1/warm-1-60s.mp3');
    expect(gymAudio.paused).toBe(false);
    expect(screen.getByRole('button',{name:'Desativar som e narração'}).getAttribute('aria-pressed')).toBe('true');
    for(let i=0;i<3;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(gymAudio.getAttribute('src')).toMatch(/gymplan15-audio.*dumbbell-goblet-squat-25s/);
    fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
    expect(gymAudio.getAttribute('src')).toMatch(/gymplan15-audio.*rest-35s/);
    fireEvent.click(screen.getByRole('button',{name:'Desativar som e narração'}));
    expect(gymAudio.paused).toBe(true);
    gym.unmount();expect(gymAudio.getAttribute('src')).toBeNull();
  });
  it('mostra o card e abre a rota funcional15', () => {
    render(<Funcional15CatalogCard />);
    expect(screen.getByRole('heading', { name: 'Funcional 15 — Corpo inteiro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver programa' }));
    expect(mocks.navigate).toHaveBeenCalledWith('funcional15');
  });
  it('compacta a ficha com tempo global, miniaturas corretas e iniciar fora da área rolável', async () => {
    render(<Funcional15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    const content = screen.getByTestId('funcional-scroll-content');
    const dock = screen.getByTestId('funcional-action-dock');
    expect(within(screen.getByTestId('funcional-station-preview')).getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByTestId('funcional-station-list')).toBeNull();
    expect(content.contains(dock)).toBe(false);
    expect(dock.contains(screen.getByRole('button', { name: startName }))).toBe(true);
    expect(within(dock).getByText(/Dor no peito, sensação de desmaio/)).toBeTruthy();
    openSheet();const list=screen.getByTestId('funcional-station-list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).queryByText(/segundos de esforço|30s esforço/)).toBeNull();
    expect(screen.getByTestId('funcional-global-work-rest').textContent).toContain('40s esforço · 20s recuperação');
    expect(screen.getByAltText('Demonstração: Posição da criança').getAttribute('src')).toContain('/funcional15-media/childs-pose-pexels-v1.webp');
    expect(within(list).getByRole('img', { name: 'Demonstração: Flexão de braços' }).getAttribute('src')).toBe('/funcional15-media/push-up-cc0-v1.webp');
    expect(within(list).getByRole('img',{name:'Demonstração: Inclinação alternada com alcance ao pé'}).getAttribute('src')).toBe('/funcional15-media/hip-hinge-rocketbox-v1.webp');
    const details = within(list).getByRole('button', { name: 'Detalhes de Flexão de braços' });
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(false);
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(true);
    replaceStation('Flexão de braços');
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    const updatedList=screen.getByTestId('funcional-station-list');
    expect(within(updatedList).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' }).getAttribute('src')).toBe('https://example.test/cardio-reference.webp');
    const actualImage = within(updatedList).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' });
    fireEvent.error(actualImage);
    expect(within(updatedList).getByRole('img', { name: 'Sem imagem: Cardio da biblioteca' })).toBeTruthy();
    closeSheet();
    fireEvent.click(screen.getByRole('button', { name: /Alta 40/ }));
    expect(screen.getByTestId('funcional-global-work-rest').textContent).toContain('40s esforço · 20s recuperação');
  });
  it('uses exact video poster ahead of unrelated catalog image and provides playback for video-only replacements',async()=>{
    const base='https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/';
    const fixture={muscle_group:'Peito',muscle_group_id:'chest',movement_pattern:'push',training_goal:'endurance',type:'bodyweight',instructions:'Execução controlada',is_active:true,difficulty_level:'intermediate'};
    mocks.getExercises.mockResolvedValueOnce([
      {...fixture,id:'gym-local',name:'Flexão GymPlan',image_url:'',video_url:base+'push-up.mp4'},
      {...fixture,id:'gym-image',name:'Agachamento GymPlan',image_url:'https://example.test/catalog-agachamento.webp',video_url:base+'bodyweight-jump-squat.mp4'},
      {...fixture,id:'gym-remote',name:'Remo GymPlan',image_url:'',video_url:base+'concept-2-rowing-machine.mp4'}
    ] as any);
    render(<Funcional15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    openSheet();replaceStation('Flexão de braços');
    fireEvent.click(screen.getByRole('button',{name:'Flexão GymPlan'}));
    let list=screen.getByTestId('funcional-station-list');
    expect(within(list).getByRole('img',{name:'Demonstração: Flexão GymPlan'}).getAttribute('src')).toBe('/gymplan15-media/push-up.webp');
    replaceStation('Flexão GymPlan');fireEvent.click(screen.getByRole('button',{name:'Agachamento GymPlan'}));
    list=screen.getByTestId('funcional-station-list');
    const catalogImage=within(list).getByRole('img',{name:'Demonstração: Agachamento GymPlan'});
    expect(catalogImage.getAttribute('src')).toBe('/gymplan15-media/bodyweight-jump-squat.webp');
    fireEvent.error(catalogImage);expect(within(list).getByRole('img',{name:'Vídeo disponível: Agachamento GymPlan'})).toBeTruthy();
    replaceStation('Agachamento GymPlan');fireEvent.click(screen.getByRole('button',{name:'Remo GymPlan'}));
    list=screen.getByTestId('funcional-station-list');
    expect(within(list).getByRole('img',{name:'Vídeo disponível: Remo GymPlan'})).toBeTruthy();
    fireEvent.click(within(list).getByRole('button',{name:'Detalhes de Remo GymPlan'}));
    expect(list.querySelector('video')).toBeNull();
    fireEvent.click(within(list).getByRole('button',{name:'Ver demonstração: Remo GymPlan'}));
    expect(list.querySelector('video')?.getAttribute('src')).toBe(base+'concept-2-rowing-machine.mp4');
    expect(list.querySelector('video')?.hasAttribute('poster')).toBe(false);
    closeSheet();expect(screen.getByRole('img',{name:'Vídeo disponível: Remo GymPlan'})).toBeTruthy();
  });
  it('oferece todos os níveis e abre a biblioteca com o movimento original', async () => {
    render(<Funcional15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Muito alta/ }));
    expect(screen.getByRole('button', { name: /Muito alta/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: startName })).toBeTruthy();
    openSheet();replaceStation('Flexão de braços');
    const props = mocks.openSelector.mock.calls.at(-1)?.[0] as any;
    expect(props.replacingIndex).toBe(1);
    expect(props.currentExercise).toMatchObject({ name: 'Flexão de braços', muscle_group: 'Peito', movement_pattern: 'push', training_goal: 'endurance' });
    expect(props.favoriteIds.has('library-1')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    expect(screen.queryByRole('dialog',{name:'Substituir estação'})).toBeNull();
    expect(screen.getByRole('dialog',{name:'Editar ficha'})).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ações de Cardio da biblioteca' })).toBeTruthy();
    expect(readFuncionalPreference(localStorage, 'test-user').stations[1].id).toBe('library-1');
    closeSheet();fireEvent.click(screen.getByRole('button', { name: startName }));
    expect(screen.getByRole('heading', { name: 'Marcha progressiva' })).toBeTruthy();
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    expect(screen.getByRole('heading', { name: 'Cardio da biblioteca' })).toBeTruthy();
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:45');
    fireEvent.click(screen.getByRole('button',{name:'Orientações de segurança'}));
    expect(within(screen.getByRole('dialog')).getByText('Movimento controlado')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Concluir'}));
    fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(screen.getByRole('button', { name: 'Retomar' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar treino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar' }));
    fireEvent.change(screen.getByLabelText('Esforço percebido (1–10)'), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar sessão' }));
    expect(screen.getByRole('heading', { name: 'Sessão registrada' })).toBeTruthy();
    expect(readFuncionalHistory(localStorage, 'test-user')[0]).toMatchObject({ status: 'partial', level: 'veryHigh', completedStations: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Ver histórico' }));
    expect(mocks.navigate).toHaveBeenCalledWith('history', { tab: 'timed' });
    cleanup(); render(<Funcional15History />);
    expect(screen.getByText(/Parcial/)).toBeTruthy();
  });
  it('exibe a demonstração em todas as fases, mantém a segurança e pausa a mídia junto do relógio', async () => {
    render(<Funcional15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: startName }));
    const check = (kind: string, id: string) => {
      expect(screen.getByTestId('funcional-demonstration-stage').getAttribute('data-phase-kind')).toBe(kind);
      expect(screen.getByTestId('mock-funcional-media').getAttribute('data-phase-id')).toBe(id);
    };
    check('warmup', 'warm-1');
    expect(screen.getByRole('progressbar', { name: 'Progresso do treino' })).toBeTruthy();
    expect(screen.getByRole('timer', { name: 'Tempo restante' })).toBeTruthy();
    expect(within(screen.getByTestId('funcional-demonstration-stage')).getByRole('button',{name:'Orientações de segurança'})).toBeTruthy();
    const dock = screen.getByTestId('funcional-action-dock');
    const content = screen.getByTestId('funcional-scroll-content');
    expect(content.contains(dock)).toBe(false);
    expect(within(dock).queryByText(/Dor no peito, sensação de desmaio/)).toBeNull();
    expect(within(dock).getByRole('button', { name: 'Pausar' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Pular fase' })).toBeTruthy();
    expect(screen.getByTestId('funcional-main').getAttribute('data-funcional-theme')).toBe('light');
    fireEvent.click(screen.getByRole('button',{name:'Ativar tema escuro'}));expect(screen.getByTestId('funcional-main').getAttribute('data-funcional-theme')).toBe('dark');
    fireEvent.click(screen.getByRole('button',{name:'Ativar tema claro'}));expect(screen.getByTestId('funcional-main').getAttribute('data-funcional-theme')).toBe('light');
    expect(screen.getByRole('button',{name:'Desativar som e narração'})).toBeTruthy();
    expect(screen.getByRole('progressbar',{name:'Progresso do treino'}).getAttribute('aria-valuemax')).toBe('1500');
    expect(screen.getByTestId('funcional-completed-stations').textContent).toBe('0/15');
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(screen.getByTestId('mock-funcional-media').getAttribute('data-running')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Retomar' }));
    expect(screen.getByTestId('mock-funcional-media').getAttribute('data-running')).toBe('true');
    const skip = () => fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    skip(); check('warmup', 'warm-2');
    skip(); check('warmup', 'warm-3');
    skip(); check('work', 'r1-s1-work');
    skip(); check('rest', 'r1-s1-rest');
    for (let i = 0; i < 29; i++) skip();
    check('cooldown', 'cool-1');
    skip(); check('cooldown', 'cool-child');
    skip(); check('cooldown', 'cool-2');
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar treino' }));
    expect(screen.getByTestId('mock-funcional-media').getAttribute('data-running')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar pausado' }));
    expect(screen.getByRole('button', { name: 'Retomar' })).toBeTruthy();
  });
  it('mantém a ficha após retorno e permite restaurar o padrão', async () => {
    const { unmount } = render(<Funcional15 />);
    fireEvent.click(screen.getByRole('button', { name: /Alta 40/ }));
    openSheet();replaceStation('Flexão de braços');
    fireEvent.click(screen.getByRole('button', { name: 'Flexão de braços com joelhos apoiados' }));
    unmount(); render(<Funcional15 />);
    expect(screen.getByRole('button', { name: /Alta 40/ }).getAttribute('aria-pressed')).toBe('true');
    openSheet();expect(screen.getByRole('button', { name: 'Ações de Flexão de braços com joelhos apoiados' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }));
    expect(screen.getByRole('button', { name: 'Ações de Flexão de braços' })).toBeTruthy();closeSheet();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
  it('mantém intensidade, gestos e foco acessível de edição',async()=>{
    render(<Funcional15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    const controls=screen.getByTestId('funcional-level-control');
    swipe(controls,125,20,20,23);expect(screen.getByRole('button',{name:/Moderada 30/}).getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(screen.getByRole('button',{name:/Moderada/}),{key:'ArrowRight'});expect(screen.getByRole('button',{name:/Alta 40/}).getAttribute('aria-pressed')).toBe('true');
    const opener=screen.getByRole('button',{name:'Editar ficha'});fireEvent.click(opener);
    const sheet=screen.getByRole('dialog',{name:'Editar ficha'});expect(sheet.getAttribute('aria-modal')).toBe('true');
    const row=screen.getByTestId('funcional-station-row-1').firstElementChild as HTMLElement;
    swipe(row,220,10,215,110);expect(screen.queryByRole('button',{name:'Substituir Flexão de braços'})).toBeNull();
    swipe(row,220,10,75,15);expect(screen.getByRole('button',{name:'Ver técnica de Flexão de braços'})).toBeTruthy();expect(mocks.openSelector).not.toHaveBeenCalled();
    const replace=screen.getByRole('button',{name:'Substituir Flexão de braços'});replace.focus();fireEvent.keyDown(replace,{key:'Escape'});
    expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Flexão de braços'}));
    reveal('Flexão de braços');expect(document.activeElement).toBe(screen.getByRole('button',{name:'Substituir Flexão de braços'}));
    fireEvent.click(screen.getByRole('button',{name:'Ver técnica de Flexão de braços'}),{detail:0});expect(document.activeElement).toBe(screen.getByRole('button',{name:'Detalhes de Flexão de braços'}));
    replaceStation('Flexão de braços');fireEvent.click(screen.getByRole('button',{name:'Cancelar substituição'}));expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Flexão de braços'}));
    replaceStation('Flexão de braços');fireEvent.click(screen.getByRole('button',{name:'Cardio da biblioteca'}));expect(document.activeElement).toBe(screen.getByRole('button',{name:'Ações de Cardio da biblioteca'}));
    expect(within(screen.getByRole('dialog',{name:'Editar ficha'})).queryByRole('button',{name:/excluir/i})).toBeNull();
    fireEvent.keyDown(screen.getByRole('dialog',{name:'Editar ficha'}),{key:'Escape'});expect(document.activeElement).toBe(opener);
  });
  it('sinaliza os últimos cinco segundos sem contar estações puladas',async()=>{
    render(<Funcional15/>);await waitFor(()=>expect(screen.queryByRole('status')).toBeNull());
    vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
    try{
      fireEvent.click(screen.getByRole('button',{name:startName}));
      act(()=>{vi.advanceTimersByTime(115100);});
      expect(screen.getByTestId('funcional-countdown-warning').textContent).toContain('Últimos 5 segundos');
      expect(screen.getByTestId('funcional-completed-stations').textContent).toBe('0/15');
    }finally{vi.useRealTimers();}
  });


 it('reinicia somente a fase corrente e mantém seu estado de pausa/execução',()=>{
  vi.useFakeTimers({toFake:['setInterval','clearInterval','performance']});
  try{
   render(<Funcional15/>);fireEvent.click(screen.getByRole('button',{name:startName}));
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
