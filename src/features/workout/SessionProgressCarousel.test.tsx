// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {sessionProgress} from '../../domain/workout/sessionProgress';
import {SessionProgressCarousel} from './SessionProgressCarousel';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

const row=(weight:number,reps:number)=>({weight,reps});
const exercises=[{exercise_name:'Remada'},{exercise_name:'Supino'},{exercise_name:'Barra'},{exercise_name:'Agachamento'}];
const data={
  exercises,
  savedSets:{0:[row(40,9),row(70,10)],1:[row(20,12)],2:[row(0,7)],3:[row(90,6)]},
  savedCompleted:{0:new Set([0]),1:new Set([0]),2:new Set([0])},
};
it('counts each confirmed set once across exercises, including unloaded sets, and excludes plans',()=>{
 const p=sessionProgress({...data,active:{index:1,sets:[row(25,12),row(99,10)],completed:new Set([0])}});
 expect(p).toMatchObject({volume:660,series:3,reps:28,points:[0,360,660,660]});
 expect(p.groups.map(g=>[g.name,g.volume])).toEqual([['Remada',360],['Supino',300],['Barra',0]]);
 const undone=sessionProgress({...data,active:{index:1,sets:[row(25,12)],completed:new Set()}});
 expect(undone.volume).toBe(360);
 expect(undone.series).toBe(2);
});
it('keeps all panels on the current session and updates after another exercise is completed',()=>{
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true})));
 const {rerender}=render(<SessionProgressCarousel progress={sessionProgress(data)}/>);
 expect(within(screen.getByRole('group',{name:/Resumo da sessão/})).getByText('600 kg')).toBeTruthy();
 expect(screen.queryByText('Último treino')).toBeNull();
 const viewport=screen.getByRole('region',{name:/Deslize/});
 Object.defineProperty(viewport,'clientWidth',{value:320});
 viewport.scrollTo=vi.fn((options?:ScrollToOptions|number)=>{viewport.scrollLeft=typeof options==='number'?options:options?.left??0;fireEvent.scroll(viewport);});
 viewport.scrollLeft=320;fireEvent.scroll(viewport);
 const series=screen.getByRole('region',{name:'Detalhes das séries'});
 expect(within(series).getByText('Remada')).toBeTruthy();
 expect(within(series).getByText('Supino')).toBeTruthy();
 expect(within(series).queryByText('Agachamento')).toBeNull();
 expect(series.classList.contains('overflow-y-auto')).toBe(true);
 expect(viewport.classList.contains('h-36')).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Evolução'}));
 expect(screen.getByRole('img',{name:/600 kg.*3 séries/})).toBeTruthy();
 rerender(<SessionProgressCarousel progress={sessionProgress({...data,active:{index:3,sets:[row(90,6)],completed:new Set([0])}})}/>);
 expect(screen.getByRole('img',{name:/1\.140 kg.*4 séries/})).toBeTruthy();
 fireEvent.keyDown(viewport,{key:'Home'});
 expect(within(screen.getByRole('group',{name:/Resumo da sessão/})).getByText('1.140 kg')).toBeTruthy();
});
it('distinguishes loading from a workout with no completed sets',()=>{
 const {rerender}=render(<SessionProgressCarousel progress={null}/>);
 expect(screen.getAllByText(/Carregando os dados/).length).toBe(3);
 rerender(<SessionProgressCarousel progress={sessionProgress({...data,savedCompleted:{}})}/>);
 expect(screen.getAllByText(/Conclua uma série/).length).toBe(3);
});
