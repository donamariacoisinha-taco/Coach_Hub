// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PrepExerciseCard } from './WorkoutPreparation';
import type { WorkoutExercise } from '../types';

vi.mock('../context/ExercisePreviewContext',()=>({useExercisePreview:()=>({openExercisePreview:vi.fn()})}));
vi.mock('../lib/api/supabase',()=>({supabase:{}}));
afterEach(cleanup);

const name='Crucifixo Máquina (Peck Deck) - Voador';
const empty=()=>{};
const ex={id:'fixture-1',exercise_name:name,sets:4,reps:'9',weight:40} as WorkoutExercise;
const props={ex,idx:1,total:3,activeMenuId:null,setActiveMenuId:empty,onUpdateWeight:empty,onUpdateReps:empty,
  onEditSetsReps:empty,onAddNote:empty,onUpdateNote:empty,onRemoveNote:empty,onReplace:empty,onRemove:empty,
  onDuplicate:empty,onAddBelow:empty,onToggleOptional:empty,onMoveUp:empty,onMoveDown:empty};

it('preserva o nome completo para leitores de tela, em uma linha visual, e as duas setas',()=>{
  const up=vi.fn(),down=vi.fn();
  const {rerender}=render(<PrepExerciseCard {...props} onMoveUp={up} onMoveDown={down}/>);
  expect(screen.getByText(name).classList.contains('truncate')).toBe(true);
  expect(screen.getByRole('heading',{name})).toBeTruthy();
  expect(screen.queryByTitle('Arraste para reordenar')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:`Mover ${name} para cima`}));
  fireEvent.click(screen.getByRole('button',{name:`Mover ${name} para baixo`}));
  expect(up).toHaveBeenCalledWith(1);
  expect(down).toHaveBeenCalledWith(1);
  rerender(<PrepExerciseCard {...props} idx={0} total={1} onMoveUp={up} onMoveDown={down}/>);
  expect((screen.getByRole('button',{name:`Mover ${name} para cima`}) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button',{name:`Mover ${name} para baixo`}) as HTMLButtonElement).disabled).toBe(true);
});

it('mostra o nome completo no menu quando a linha é estreita',()=>{
  render(<PrepExerciseCard {...props} activeMenuId={ex.id}/>);
  expect(screen.getAllByText(name).length).toBe(2);
  expect(screen.getByRole('button',{name:'Substituir'})).toBeTruthy();
});
