// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
  },
}));

import ExerciseLibrary from './ExerciseLibrary';
import { ExercisePreviewProvider, useExercisePreview } from '../context/ExercisePreviewContext';
import { geminiService } from '../services/geminiService';
import { exerciseApi } from '../lib/api/exerciseApi';
import { cacheStore } from '../lib/cache/cacheStore';

const renderLibrary = () => render(<ExerciseLibrary />);

describe('Biblioteca de Exercícios: imagem ausente e busca sem resultado', () => {
  beforeEach(() => cacheStore.clear());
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
});
