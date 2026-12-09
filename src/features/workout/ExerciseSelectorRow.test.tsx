// @vitest-environment jsdom
import { cleanup,fireEvent,render,screen } from '@testing-library/react';
import { afterEach,expect,it,vi } from 'vitest';
import { ExerciseSelectorRow } from './ExerciseSelectorRow';
afterEach(cleanup);

it('favoritar não seleciona, não abre a imagem e mantém o estado acessível',()=>{
  const onSelect=vi.fn(),onFavorite=vi.fn(),onPreview=vi.fn();
  const props={exercise:{id:'remada',name:'Remada',muscle_group:'Costas'},busy:false,onSelect,onFavorite,onPreview};
  const {rerender}=render(<ExerciseSelectorRow {...props} favorite={false}/>);
  const heart=screen.getByRole('button',{name:'Favorito: Remada'});
  expect(heart.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(heart);
  expect(onFavorite).toHaveBeenCalledWith('remada');
  expect(onSelect).not.toHaveBeenCalled();
  expect(onPreview).not.toHaveBeenCalled();
  rerender(<ExerciseSelectorRow {...props} favorite={true}/>);
  expect(heart.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Selecionar Remada'}));
  expect(onSelect).toHaveBeenCalledWith(props.exercise);
  expect(onFavorite).toHaveBeenCalledOnce();
  rerender(<ExerciseSelectorRow {...props} favorite={true} favoriteBusy/>);
  expect((heart as HTMLButtonElement).disabled).toBe(true);
});
