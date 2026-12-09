// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SetCard } from './WorkoutPlayer';

vi.mock('../../lib/api/supabase',()=>({supabase:{}}));
vi.mock('../../lib/offline/offlineQueue',()=>({offlineQueue:{}}));
afterEach(cleanup);

it('atualiza o volume ao digitar carga e reps antes de desfocar sem mudar os valores históricos',()=>{
  const fn=()=>{};
  const {container}=render(<SetCard idx={1} setData={{weight:30,reps:10,rpe:8}} isCurrent intensity="MEDIUM" userLevel="INTERMEDIATE"
    setFocusedIdx={fn} setIsInputFocused={fn} setIsFooterVisible={fn}
    volumeComparison={{today:[{number:1,weight:30,reps:12}],last:[{number:1,weight:27.5,reps:10},{number:2,weight:30,reps:10}]}}/>);
  const currentBar=container.querySelector<HTMLElement>('[data-volume-bar="current"] > div')!;
  const priorBar=container.querySelector<HTMLElement>('[data-volume-bar="last"] > div')!;
  const initialPrior=priorBar.style.width;
  const initialCurrent=parseFloat(currentBar.style.width);
  expect(screen.getByText('Atual (prévia) 660 kg')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox',{name:'Carga da série 2, em kg'}),{target:{value:'32,5'}});
  expect(screen.getByText('Atual (prévia) 685 kg')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox',{name:'Repetições da série 2'}),{target:{value:'12'}});
  expect(screen.getByText('Atual (prévia) 750 kg')).toBeTruthy();
  expect(screen.getByText('Último treino 575 kg')).toBeTruthy();
  expect(screen.getByText('+175 kg')).toBeTruthy();
  expect(parseFloat(currentBar.style.width)).toBeGreaterThan(initialCurrent);
  expect(priorBar.style.width).toBe(initialPrior);
});
