// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ExerciseSelectorRow } from './ExerciseSelectorRow';
import { filterExerciseSelectorCandidates, sortReplacementCandidates } from './exerciseSelector';

afterEach(cleanup);
const exercise = { id: 'apoio-i', name: 'Apoio inclinado', muscle_group: 'Peito', equipment: 'Peso corporal' };

it('favorita e desfavorita sem acionar o botão de substituição', () => {
  const onToggleFavorite = vi.fn(), onSelect = vi.fn(), onPreview = vi.fn();
  const props = { exercise, onToggleFavorite, onSelect, onPreview, busy: false };
  const { rerender } = render(<ExerciseSelectorRow {...props} favorite={false} />);
  const favorite = () => screen.getByRole('button', { name: 'Favorito: Apoio inclinado' });
  expect(favorite().getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(favorite());
  expect(onToggleFavorite).toHaveBeenLastCalledWith('apoio-i', false);
  expect(onSelect).not.toHaveBeenCalled();
  rerender(<ExerciseSelectorRow {...props} favorite />);
  expect(favorite().getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(favorite());
  expect(onToggleFavorite).toHaveBeenLastCalledWith('apoio-i', true);
  fireEvent.click(screen.getByRole('button', { name: 'Substituir por Apoio inclinado' }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(exercise);
});

it('evita toque repetido enquanto o favorito salva, sem bloquear a substituição', () => {
  const onToggleFavorite = vi.fn(), onSelect = vi.fn();
  render(<ExerciseSelectorRow {...{ exercise, onToggleFavorite, onSelect }} onPreview={vi.fn()}
    favorite={false} busy={false} favoriteBusy />);
  expect((screen.getByRole('button', { name: 'Favorito: Apoio inclinado' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Favorito: Apoio inclinado' }));
  expect(onToggleFavorite).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Substituir por Apoio inclinado' }));
  expect(onSelect).toHaveBeenCalledTimes(1);
});

it('põe os favoritos à frente sem trazer de volta exercícios excluídos pelos filtros', () => {
  const rows = [
    { ...exercise, id: 'z', name: 'Voador' },
    { ...exercise, id: 'x', name: 'Remada', muscle_group: 'Costas' },
    exercise,
    { ...exercise, id: 'b', name: 'Crucifixo' },
  ];
  const results = filterExerciseSelectorCandidates(rows, '', 'Peito');
  expect(sortReplacementCandidates(results, ['z', 'x']).map(row => row.id)).toEqual(['z', exercise.id, 'b']);
  expect(rows.map(row => row.id)).toEqual(['z', 'x', exercise.id, 'b']);
});

it('permite abrir mídia válida de vídeo, frame ou miniatura, mesmo sem image_url', () => {
  const onPreview=vi.fn();
  const props={favorite:false,busy:false,onPreview,onSelect:vi.fn()};
  const {rerender}=render(<ExerciseSelectorRow {...props} exercise={{...exercise,video_url:'https://example.invalid/video.mp4'}}/>);
  const preview=()=>screen.getByRole('button',{name:'Ver demonstração de Apoio inclinado'});
  fireEvent.click(preview());
  expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({id:exercise.id}),{image:'',video:'https://example.invalid/video.mp4'});
  for(const field of ['static_frame_url','thumbnail_url']) {
    rerender(<ExerciseSelectorRow {...props} exercise={{...exercise,[field]:'https://example.invalid/frame.webp'}}/>);
    fireEvent.click(preview());
    expect(onPreview).toHaveBeenLastCalledWith(expect.objectContaining({id:exercise.id}),{image:'https://example.invalid/frame.webp',video:undefined});
  }
  rerender(<ExerciseSelectorRow {...props} exercise={exercise}/>);
  expect((screen.getByRole('button',{name:'Demonstração indisponível: Apoio inclinado'}) as HTMLButtonElement).disabled).toBe(true);
});
