// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../types';
import { ExerciseReplaceScreen } from './ExerciseReplaceScreen';

vi.mock('../context/ExercisePreviewContext', () => ({
  useExercisePreview: () => ({ openExercisePreview: vi.fn() }),
}));

const exercise = (id: string, name: string, data: Partial<Exercise> = {}): Exercise => ({
  id, name, muscle_group_id: '', muscle_group: 'Peito', type: 'Composto',
  difficulty_level: 'intermediate', is_active: true, ...data,
});
const supino = exercise('a', 'Supino inclinado barra', {
  subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength',
});
const similar = exercise('b', 'Supino inclinado halteres', {
  subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength',
});
const fly = exercise('c', 'Crucifixo', { movement_pattern: 'isolation', training_goal: 'hypertrophy' });
const row = exercise('d', 'Remada', { muscle_group: 'Costas', movement_pattern: 'pull', training_goal: 'strength' });
const list = [supino, similar, fly, row];
const selected = { exercise_id: supino.id, exercise_name: supino.name, muscle_group: supino.muscle_group };

describe('Substituir exercício — editor e preparação', () => {
  afterEach(cleanup);

  it('opens with preselected editable filters, ranks a matching exercise, and can select a different muscle from the complete library', async () => {
    const onSelect = vi.fn();
    render(<ExerciseReplaceScreen isOpen replacingIndex={0} availableExercises={list} currentExercise={selected} onSelect={onSelect} onClose={() => {}} />);
    await waitFor(() => expect((screen.getByLabelText('Movimento') as HTMLSelectElement).value).toBe('Empurrar'));
    expect((screen.getByLabelText('Objetivo') as HTMLSelectElement).value).toBe('Força');
    expect(screen.getByText(similar.name)).toBeTruthy();
    expect(screen.queryByText(row.name)).toBeNull();
    expect(screen.queryByText(supino.name)).toBeNull();

    fireEvent.change(screen.getByLabelText('Movimento'), { target: { value: 'Isolamento' } });
    fireEvent.change(screen.getByLabelText('Objetivo'), { target: { value: 'Hipertrofia' } });
    await waitFor(() => expect(screen.getByText(fly.name)).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: 'Ver toda a biblioteca' }));
    await waitFor(() => expect(screen.getByText(row.name)).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText('BUSCAR EXERCÍCIO...'), { target: { value: 'Remada' } });
    expect(screen.queryByText(fly.name)).toBeNull();
    fireEvent.click(screen.getByText(row.name));
    expect(onSelect).toHaveBeenCalledWith(row);
  });

  it('hydrates default filters when richer metadata arrives and does not reapply them after a user change', async () => {
    const onSelect = vi.fn();
    const props = { isOpen: true, replacingIndex: 0, currentExercise: selected, onSelect, onClose: () => {} };
    const { rerender } = render(<ExerciseReplaceScreen {...props} availableExercises={[]} />);
    rerender(<ExerciseReplaceScreen {...props} availableExercises={list} />);
    await waitFor(() => expect((screen.getByLabelText('Objetivo') as HTMLSelectElement).value).toBe('Força'));
    fireEvent.click(screen.getByRole('button', { name: 'Ver toda a biblioteca' }));
    rerender(<ExerciseReplaceScreen {...props} availableExercises={[...list]} />);
    expect((screen.getByLabelText('Objetivo') as HTMLSelectElement).value).toBe('');
    expect(screen.getByText(row.name)).toBeTruthy();
  });

  it('keeps add mode free of automatic replacement filters and supports multi-selection', () => {
    render(<ExerciseReplaceScreen isOpen replacingIndex={null} availableExercises={list} onSelect={() => {}} onClose={() => {}} />);
    expect(screen.queryByLabelText('Filtros de substituição')).toBeNull();
    expect(screen.getByText(supino.name)).toBeTruthy();
    expect(screen.getByText(row.name)).toBeTruthy();
    fireEvent.click(screen.getByText(row.name));
    expect(screen.getByText('Adicionar 1 Exercício')).toBeTruthy();
  });
  it('oferece explicitamente os vídeos GymPlan aprovados e permite escolher fora do filtro original', async () => {
    const onSelect=vi.fn();
    const gym = exercise('g','Ponte de glúteos',{muscle_group:'Pernas',equipment:'Solo',video_url:'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/bodyweight-glute-bridge.mp4'});
    const rejected=exercise('x','Dead bug não revisado',{muscle_group:'Abdômen',video_url:'https://cdn.jsdelivr.net/gh/namnq/workout-free-videos@v2.2.0/media/video/dead-bug.mp4'});
    render(<ExerciseReplaceScreen isOpen replacingIndex={0} availableExercises={[...list,gym,rejected]} currentExercise={selected} onSelect={onSelect} onClose={()=>{}} />);
    expect(screen.queryByText(gym.name)).toBeNull();
    const filter=screen.getByRole('button',{name:'Vídeos GymPlan · 1'});
    fireEvent.click(filter);
    await waitFor(()=>expect(screen.getByText(gym.name)).toBeTruthy());
    expect(screen.queryByText(similar.name)).toBeNull();
    expect(screen.queryByText(rejected.name)).toBeNull();
    expect(screen.getByText('Vídeo GymPlan · Solo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Ver demonstração: '+gym.name}));
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(gym.name));
    expect(onSelect).toHaveBeenCalledWith(gym);
    fireEvent.click(screen.getByRole('button',{name:'Ver toda a biblioteca'}));
    await waitFor(()=>expect(screen.getByText(similar.name)).toBeTruthy());
  });

});
