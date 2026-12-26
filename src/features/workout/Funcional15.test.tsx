// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    return <div role="dialog" aria-label="Substituir estação">{props.availableExercises.map((ex: any) => <button key={ex.id} onClick={() => props.onSelect(ex)}>{ex.name}</button>)}</div>;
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

describe('Acesso ao Funcional 15', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  afterEach(() => { cleanup(); });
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
    const list = screen.getByTestId('funcional-station-list');
    expect(content.contains(dock)).toBe(false);
    expect(dock.contains(screen.getByRole('button', { name: 'Iniciar · 25:00' }))).toBe(true);
    expect(within(dock).getByText(/Dor no peito, sensação de desmaio/)).toBeTruthy();
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).queryByText(/segundos de esforço|30s esforço/)).toBeNull();
    expect(screen.getByTestId('funcional-global-work-rest').textContent).toContain('40s esforço · 20s recuperação');
    expect(screen.getByAltText('Demonstração: Posição da criança').getAttribute('src')).toContain('/funcional15-media/childs-pose.webp');
    expect(within(list).getByRole('img', { name: 'Demonstração: Flexão de braços' }).getAttribute('src')).toBe('/funcional15-media/push-up.webp?v=realistic-20261226');
    const details = within(list).getByRole('button', { name: 'Detalhes de Flexão de braços' });
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(false);
    fireEvent.click(details);
    expect(details.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(details.getAttribute('aria-controls')!)?.hidden).toBe(true);
    fireEvent.click(within(list).getByRole('button', { name: 'Substituir Flexão de braços' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    expect(within(list).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' }).getAttribute('src')).toBe('https://example.test/cardio-reference.webp');
    const actualImage = within(list).getByRole('img', { name: 'Demonstração: Cardio da biblioteca' });
    fireEvent.error(actualImage);
    expect(within(list).getByRole('img', { name: 'Sem imagem: Cardio da biblioteca' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Alta 40/ }));
    expect(screen.getByTestId('funcional-global-work-rest').textContent).toContain('40s esforço · 20s recuperação');
  });
  it('oferece todos os níveis e abre a biblioteca com o movimento original', async () => {
    render(<Funcional15 />);
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Muito alta/ }));
    expect(screen.getByRole('button', { name: /Muito alta/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Iniciar · 25:00' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Substituir Flexão de braços' }));
    const props = mocks.openSelector.mock.calls.at(-1)?.[0] as any;
    expect(props.replacingIndex).toBe(1);
    expect(props.currentExercise).toMatchObject({ name: 'Flexão de braços', muscle_group: 'Peito', movement_pattern: 'push', training_goal: 'endurance' });
    expect(props.favoriteIds.has('library-1')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cardio da biblioteca' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Substituir Cardio da biblioteca' })).toBeTruthy();
    expect(readFuncionalPreference(localStorage, 'test-user').stations[1].id).toBe('library-1');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar · 25:00' }));
    expect(screen.getByRole('heading', { name: 'Marcha progressiva' })).toBeTruthy();
    for (let i = 0; i < 5; i++) fireEvent.click(screen.getByRole('button', { name: 'Pular fase' }));
    expect(screen.getByRole('heading', { name: 'Cardio da biblioteca' })).toBeTruthy();
    expect(screen.getByLabelText('Tempo restante').textContent).toBe('0:45');
    expect(screen.getByText('Movimento controlado')).toBeTruthy();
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
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar · 25:00' }));
    const check = (kind: string, id: string) => {
      expect(screen.getByTestId('funcional-demonstration-stage').getAttribute('data-phase-kind')).toBe(kind);
      expect(screen.getByTestId('mock-funcional-media').getAttribute('data-phase-id')).toBe(id);
    };
    check('warmup', 'warm-1');
    expect(screen.getByRole('progressbar', { name: 'Progresso do treino' })).toBeTruthy();
    expect(screen.getByRole('timer', { name: 'Tempo restante' })).toBeTruthy();
    expect(screen.getByText('Orientações de segurança')).toBeTruthy();
    const dock = screen.getByTestId('funcional-action-dock');
    const content = screen.getByTestId('funcional-scroll-content');
    expect(content.contains(dock)).toBe(false);
    expect(within(dock).getByText(/Dor no peito, sensação de desmaio/)).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Pausar' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Pular fase' })).toBeTruthy();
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
    fireEvent.click(screen.getByRole('button', { name: 'Substituir Flexão de braços' }));
    fireEvent.click(screen.getByRole('button', { name: 'Flexão de braços com joelhos apoiados' }));
    unmount(); render(<Funcional15 />);
    expect(screen.getByRole('button', { name: 'Substituir Flexão de braços com joelhos apoiados' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Alta 40/ }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }));
    expect(screen.getByRole('button', { name: 'Substituir Flexão de braços' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
  });
});
