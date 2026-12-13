// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavigationContext } from '../navigation/navigation';
import { ErrorProvider } from '../hooks/useErrorHandler';

const editorData = vi.hoisted(() => ({
  folders: [],
  muscleGroups: [],
  exercises: [],
  favorites: [],
  category: null,
  workoutExercises: [{
    id: 'row-leg',
    exercise_id: 'leg-press',
    exercise_name_snapshot: 'Leg press',
    sets_json: [{ reps: '12', weight: 0, rest_time: 60 }],
  }],
}));

vi.mock('../lib/api/authApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/api/authApi')>('../lib/api/authApi');
  return {
    ...actual,
    authApi: { getUser: vi.fn().mockResolvedValue({ id: 'user-1' }) },
  };
});

vi.mock('../lib/api/workoutApi', () => ({
  workoutApi: {
    getWorkoutEditorData: vi.fn().mockResolvedValue(editorData),
    createCategory: vi.fn(() => new Promise(() => {})),
    replaceWorkoutExercises: vi.fn().mockResolvedValue([]),
    deleteExercisesByCategory: vi.fn().mockResolvedValue(undefined),
  },
}));

import WorkoutEditor from './WorkoutEditor';

const navigation = {
  current: { view: 'editor' as const, params: {} },
  navigate: vi.fn(),
  goBack: vi.fn(),
  theme: 'light' as const,
  toggleTheme: vi.fn(),
  profile: null,
};

const renderEditor = (workoutId: string | null = null) => render(
  <NavigationContext.Provider value={navigation}>
    <ErrorProvider>
      <WorkoutEditor workoutId={workoutId} />
    </ErrorProvider>
  </NavigationContext.Provider>,
);

describe('Ajuste Técnico não rouba o foco do nome', () => {
  afterEach(() => cleanup());

  it('digitar 80 no peso não altera o nome e aceita o número inteiro', async () => {
    renderEditor(null);
    const name = await screen.findByPlaceholderText('Nome do Treino');
    fireEvent.change(name, { target: { value: 'Pernas' } });
    fireEvent.click(await screen.findByText('Leg press'));

    const peso = await screen.findByLabelText('Peso (kg)');
    peso.focus();
    fireEvent.change(peso, { target: { value: '8' } });
    expect(document.activeElement).toBe(peso);
    expect(name).toHaveProperty('value', 'Pernas');

    fireEvent.change(peso, { target: { value: '80' } });
    expect(document.activeElement).toBe(peso);
    expect(name).toHaveProperty('value', 'Pernas');
    expect(peso).toHaveProperty('value', '80');

    fireEvent.change(peso, { target: { value: '60' } });
    expect(peso).toHaveProperty('value', '60');
    expect(name).toHaveProperty('value', 'Pernas');
  });

  it('treino novo salva direto, com Salvando..., sem perguntar se é permanente', async () => {
    renderEditor(null);
    const name = await screen.findByPlaceholderText('Nome do Treino');
    fireEvent.change(name, { target: { value: 'Pernas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(screen.queryByText(/Deseja tornar essas edições permanentes/i)).toBeNull();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Salvando/i })).toBeTruthy();
    });
    expect(screen.queryByText(/Deseja tornar essas edições permanentes/i)).toBeNull();
  });

  it('editar uma ficha existente ainda pergunta se a mudança é permanente', async () => {
    renderEditor('ficha-1');
    const name = await screen.findByPlaceholderText('Nome do Treino');
    fireEvent.change(name, { target: { value: 'Pernas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText(/Deseja tornar essas edições permanentes/i)).toBeTruthy();
  });
});
