// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ExerciseListItem } from './ExerciseListItem';
import { ExercisePreviewProvider, useExercisePreview } from '../context/ExercisePreviewContext';
import type { Exercise } from '../types';
vi.mock('../services/athleteMemoryEngine', () => ({ playHapticFeedback: vi.fn() }));
afterEach(cleanup);
const base = {id:'qa-16',name:'Exercício teste',muscle_group:'Peito'} as Exercise;
const Probe = () => {
  const { previewExercise } = useExercisePreview();
  return <output>{previewExercise ? JSON.stringify(previewExercise) : 'Sem prévia aberta'}</output>;
};
it('sem mídia nunca abre foto stock como demonstração', () => {
  const onSelect=vi.fn();
  const { container }=render(<ExercisePreviewProvider><ExerciseListItem exercise={base} onSelect={onSelect} isReplacing/><Probe/></ExercisePreviewProvider>);
  const preview=screen.getByRole('button',{name:'Demonstração indisponível: Exercício teste'});
  expect((preview as HTMLButtonElement).disabled).toBe(true);
  expect(container.querySelector('img')).toBeNull();
  fireEvent.click(preview);
  expect(screen.getByText('Sem prévia aberta')).toBeTruthy();
  fireEvent.click(screen.getByText(base.name));
  expect(onSelect).toHaveBeenCalledWith(base);
});
it('usa imagem estática alternativa e depois vídeo, sem herdar foto quebrada', () => {
  const exercise={...base,image_url:'https://example.invalid/image.jpg',static_frame_url:'https://example.invalid/frame.webp',video_url:'https://example.invalid/video.mp4'};
  const {container}=render(<ExercisePreviewProvider><ExerciseListItem exercise={exercise} onSelect={vi.fn()} isReplacing/><Probe/></ExercisePreviewProvider>);
  const preview = screen.getByRole('button',{name:'Ver demonstração: Exercício teste'});
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')?.getAttribute('src')).toBe(exercise.static_frame_url);
  fireEvent.error(container.querySelector('img')!);
  expect(container.querySelector('img')).toBeNull();
  fireEvent.click(preview);
  expect(screen.getByText(/"image":"","muscleGroup":"Peito","video":"https:\/\/example.invalid\/video.mp4"/)).toBeTruthy();
});
