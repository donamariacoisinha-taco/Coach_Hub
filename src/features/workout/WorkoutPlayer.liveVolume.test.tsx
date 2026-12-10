// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SetCard } from './WorkoutPlayer';
import { quickAdjustSetIndex } from "../../domain/workout/exerciseComparison";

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

it('durante o descanso edita a prévia da próxima série sem alterar a série concluída',()=>{
  const editIndex=quickAdjustSetIndex(0,true,2,new Set([0]),0);
  expect(editIndex).toBe(1);
  const fn=()=>{};
  const shared={isCurrent:true,intensity:'MEDIUM',userLevel:'INTERMEDIATE',setFocusedIdx:fn,setIsInputFocused:fn,setIsFooterVisible:fn,
    volumeComparison:{today:[{number:1,weight:40,reps:9}],last:[{number:1,weight:40,reps:9},{number:2,weight:45,reps:9}]}};
  const player=(nextWeight:number,nextReps:number)=><>
    <SetCard {...shared} idx={0} setData={{weight:40,reps:9,rpe:8}} isCompleted/>
    <SetCard {...shared} idx={editIndex!} setData={{weight:nextWeight,reps:nextReps,rpe:8}}/>
  </>;
  const {rerender}=render(player(45,9));
  expect(screen.getByText('Atual 360 kg')).toBeTruthy();
  expect(screen.getByText('Atual (prévia) 765 kg')).toBeTruthy();
  rerender(player(47,9));
  expect(screen.getByText('Atual (prévia) 783 kg')).toBeTruthy();
  rerender(player(47,10));
  expect(screen.getByText('Atual (prévia) 830 kg')).toBeTruthy();
  expect(screen.getByText('Atual 360 kg')).toBeTruthy();
  expect(screen.getByText('Último treino 765 kg')).toBeTruthy();
  expect(quickAdjustSetIndex(1,true,2,new Set([1]),1)).toBeNull();
  expect(quickAdjustSetIndex(0,false,2,new Set([0]),null)).toBeNull();
  expect(quickAdjustSetIndex(1,false,2,new Set([0]),null)).toBe(1);
});
