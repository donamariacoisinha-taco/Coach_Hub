// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  comFoto: {
    id: 'ex-com-foto', name: 'Supino reto', muscle_group: 'Peito', is_active: true,
    image_url: 'https://cdn.example.com/supino.jpg',
  },
  semFoto: {
    id: 'ex-sem-foto', name: 'Terra romeno', muscle_group: 'Pernas', is_active: true,
    image_url: null, static_frame_url: null,
  },
  comVideo: {
    id: 'ex-com-video', name: 'Rosca Zottman', muscle_group: 'Braços', is_active: true,
    image_url: null, static_frame_url: null, video_url: 'https://kyron.uno/exercise-videos/owngym-v1/owngym-zottman-curl.mp4',
  },
  favoritado: {
    id: 'ex-favoritado', name: 'Agachamento livre', muscle_group: 'Pernas', is_active: true,
    image_url: 'https://cdn.example.com/agachamento.jpg',
  },
}));

vi.mock('../navigation/navigation', () => ({
  useNavigation: () => ({ navigate: vi.fn(), current: { params: {} } }),
}));
vi.mock('./ExerciseProgress', () => ({ ExerciseProgress: () => null }));
vi.mock('../services/geminiService', () => ({
  geminiService: { callAI: vi.fn().mockRejectedValue(new Error('sem sessão')) },
}));
vi.mock('../lib/api/authApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/api/authApi')>('../lib/api/authApi');
  return { ...actual, authApi: { getUser: vi.fn().mockResolvedValue({ id: 'user-1' }) } };
});
vi.mock('../lib/api/workoutApi', () => ({ workoutApi: {} }));
vi.mock('../lib/api/exerciseApi', () => ({
  exerciseApi: {
    getExercises: vi.fn().mockResolvedValue([fixtures.comFoto, fixtures.semFoto, fixtures.comVideo, fixtures.favoritado]),
    getMuscleGroups: vi.fn().mockResolvedValue([]),
    getFavorites: vi.fn().mockResolvedValue([]),
    isAdmin: vi.fn().mockResolvedValue(false),
    toggleFavorite: vi.fn().mockResolvedValue(undefined),
  },
}));

import ExerciseLibrary from './ExerciseLibrary';
import { ExercisePreviewProvider, useExercisePreview } from '../context/ExercisePreviewContext';
import { geminiService } from '../services/geminiService';
import { exerciseApi } from '../lib/api/exerciseApi';
import { authApi } from '../lib/api/authApi';
import { loadExerciseLibrary } from '../lib/exercises/loadExerciseLibrary';
import { cacheStore } from '../lib/cache/cacheStore';

const renderLibrary = () => render(<ExerciseLibrary />);

describe('Biblioteca de Exercícios: imagem ausente e busca sem resultado', () => {
  beforeEach(() => {
    cacheStore.clear();
    vi.clearAllMocks();
    vi.mocked(authApi.getUser).mockResolvedValue({ id: 'user-1' } as any);
    vi.mocked(exerciseApi.getFavorites).mockResolvedValue([]);
    vi.mocked(exerciseApi.isAdmin).mockResolvedValue(false);
    vi.mocked(geminiService.callAI).mockReset().mockRejectedValue(new Error('sem sessão'));
  });
  afterEach(cleanup);

  it('mostra um ícone neutro (não uma foto genérica) quando o exercício não tem imagem', async () => {
    const { container } = renderLibrary();
    await screen.findByText('Terra romeno');

    const semFotoCard = screen.getByText('Terra romeno').closest('.relative') as HTMLElement;
    expect(semFotoCard.querySelector('img')).toBeNull();
    expect(semFotoCard.querySelector('svg')).toBeTruthy();

    const comFotoCard = screen.getByText('Supino reto').closest('.relative') as HTMLElement;
    expect(comFotoCard.querySelector('img')?.getAttribute('src')).toBe('https://cdn.example.com/supino.jpg');
    // Nenhum card deve usar a foto de banco de imagens genérica como fallback.
    expect(container.querySelectorAll('img[src*="unsplash.com"]').length).toBe(0);
  });

  it('oferece botão de vídeo acessível sem pré-carregar mídia nem abrir dicas por IA', async () => {
    const PreviewProbe = () => {
      const { previewExercise } = useExercisePreview();
      return <output>{previewExercise?.video}</output>;
    };
    const { container } = render(<ExercisePreviewProvider><ExerciseLibrary /><PreviewProbe /></ExercisePreviewProvider>);
    const play = await screen.findByRole('button', { name: 'Assistir demonstração de Rosca Zottman' });
    expect(play.querySelector('svg.lucide-play')).toBeTruthy();
    expect(container.querySelector('video')).toBeNull();
    const emptyCard = screen.getByText('Terra romeno').closest('.relative') as HTMLElement;
    expect(emptyCard.querySelector('svg.lucide-dumbbell')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Assistir demonstração de Terra romeno' })).toBeNull();
    expect(screen.getByText('Supino reto').closest('.relative')?.querySelector('img')?.getAttribute('src')).toBe(fixtures.comFoto.image_url);
    fireEvent.click(play);
    expect(screen.getByText(fixtures.comVideo.video_url)).toBeTruthy();
    expect(geminiService.callAI).not.toHaveBeenCalled();
  });

  it('mostra um estado vazio claro quando a busca não encontra nada', async () => {
    renderLibrary();
    await screen.findByText('Supino reto');

    fireEvent.change(screen.getByPlaceholderText('BUSCAR EXERCÍCIO...'), {
      target: { value: 'zzzznoexistexyz' },
    });

    await waitFor(() => expect(screen.getByText('Nenhum resultado')).toBeTruthy());
    expect(screen.queryByText('Supino reto')).toBeNull();
  });

  it('mostra o exercício favoritado no topo da lista', async () => {
    (exerciseApi.getFavorites as any).mockResolvedValueOnce(['ex-favoritado']);
    renderLibrary();
    await screen.findByText('Agachamento livre');

    const nomes = screen.getAllByRole('heading', { level: 4 }).map((el) => el.textContent);
    expect(nomes[0]).toBe('Agachamento livre');
  });

  it('mantém favorito confirmado ao sair e voltar, inclusive com cache ainda válido', async () => {
    renderLibrary();
    const favorite = await screen.findByRole('button', { name: 'Favorito: Agachamento livre' });
    expect(favorite.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(favorite);
    await waitFor(() => expect(favorite.getAttribute('aria-pressed')).toBe('true'));
    cleanup();
    renderLibrary();
    const restored = await screen.findByRole('button', { name: 'Favorito: Agachamento livre' });
    expect(restored.getAttribute('aria-pressed')).toBe('true');
    expect(exerciseApi.toggleFavorite).toHaveBeenCalledWith('user-1', fixtures.favoritado.id, false);
    expect(screen.getAllByRole('heading', { level: 4 })[0].textContent).toBe(fixtures.favoritado.name);
  });

  it('não compartilha favoritos ou o estado de administrador entre contas', async () => {
    const inactive = { id: 'qa-inativo', name: 'Inativo QA', muscle_group: 'Peito', is_active: false };
    vi.mocked(exerciseApi.getExercises).mockResolvedValueOnce([fixtures.comFoto, fixtures.favoritado, inactive] as any)
      .mockResolvedValueOnce([fixtures.comFoto, fixtures.favoritado, inactive] as any);
    vi.mocked(exerciseApi.getFavorites).mockResolvedValueOnce([fixtures.favoritado.id]);
    vi.mocked(exerciseApi.isAdmin).mockResolvedValueOnce(true);
    const { rerender, container } = render(<ExerciseLibrary ownerId="user-1" />);
    await screen.findByText(fixtures.favoritado.name);
    expect(container.querySelector('svg.lucide-settings')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Favorito: Agachamento livre' }).getAttribute('aria-pressed')).toBe('true');
    vi.mocked(authApi.getUser).mockResolvedValue({ id: 'guest-user-id' } as any);
    rerender(<ExerciseLibrary ownerId="guest-user-id" />);
    expect(container.querySelector('svg.lucide-settings')).toBeNull();
    await screen.findByText(fixtures.comFoto.name);
    expect(screen.getByRole('button', { name: 'Favorito: Agachamento livre' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(inactive.name)).toBeNull();
    expect(exerciseApi.getFavorites).toHaveBeenLastCalledWith('guest-user-id');
  });

  it('aborta uma carga de catálogo antiga quando o proprietário muda durante a espera', async () => {
    let deliver!: (rows: any) => void;
    vi.mocked(exerciseApi.getExercises).mockImplementationOnce(() => new Promise(resolve => { deliver = resolve; }));
    const request = loadExerciseLibrary('user-1');
    await waitFor(() => expect(deliver).toBeTypeOf('function'));
    vi.mocked(authApi.getUser).mockResolvedValue({ id: 'guest-user-id' } as any);
    deliver([fixtures.comFoto]);
    await expect(request).rejects.toThrow('A sessão mudou');
  });

  it('ignora uma dica biomecânica tardia do exercício anterior', async () => {
    let completeA!: (value: any) => void;
    let completeB!: (value: any) => void;
    vi.mocked(geminiService.callAI)
      .mockImplementationOnce(() => new Promise(resolve => { completeA = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { completeB = resolve; }));
    renderLibrary();
    await screen.findByText(fixtures.comFoto.name);
    fireEvent.click(screen.getByText(fixtures.comFoto.name));
    await waitFor(() => expect(completeA).toBeTypeOf('function'));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar detalhes do exercício' }));
    fireEvent.click(screen.getByText(fixtures.favoritado.name));
    await waitFor(() => expect(completeB).toBeTypeOf('function'));
    await act(async () => completeB({ text: 'Dica correta B' }));
    expect(await screen.findByText(/Dica correta B/)).toBeTruthy();
    await act(async () => completeA({ text: 'Dica incorreta A' }));
    expect(screen.queryByText(/Dica incorreta A/)).toBeNull();
    expect(screen.getByText(/Dica correta B/)).toBeTruthy();
  });

  it('troca miniatura quebrada por mensagem honesta sem foto genérica', async () => {
    const { container } = renderLibrary();
    await screen.findByText(fixtures.comFoto.name);
    const card = screen.getByText(fixtures.comFoto.name).closest('.relative') as HTMLElement;
    fireEvent.error(card.querySelector('img')!);
    expect(card.querySelector('img')).toBeNull();
    expect(card.textContent).toContain('Demonstração indisponível');
    expect(container.querySelector('img[src*="unsplash.com"]')).toBeNull();
  });
});
