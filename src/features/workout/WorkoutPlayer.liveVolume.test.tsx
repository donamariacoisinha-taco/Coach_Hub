// @vitest-environment jsdom
import {useState} from 'react';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {SetCard} from './WorkoutPlayer';
import {SeriesLoadComparison} from './SeriesLoadComparison';
import {cumulativeSetVolume,quickAdjustSetIndex} from '../../domain/workout/exerciseComparison';
vi.mock('../../lib/api/supabase',()=>({supabase:{}}));
vi.mock('../../lib/offline/offlineQueue',()=>({offlineQueue:{}}));
afterEach(cleanup);

it('preview central se atualiza ao digitar sem desfocar; nenhum cartão contém barras ou duplicação',()=>{
 const fn=()=>{};
 const today=[{number:1,weight:30,reps:12}],last=[{number:1,weight:27.5,reps:10},{number:2,weight:30,reps:10}];
 function Harness(){
  const [draft,setDraft]=useState<{weight:string;reps:string}|null>(null);
  const shared={intensity:'MEDIUM',userLevel:'INTERMEDIATE',setFocusedIdx:fn,setIsInputFocused:fn,setIsFooterVisible:fn};
  return <>
   <SeriesLoadComparison data={cumulativeSetVolume(today,last,2,draft??{weight:'30',reps:'10'})} seriesNumber={2}/>
   <SetCard {...shared} idx={0} setData={{weight:30,reps:12,rpe:8}} isCompleted/>
   <SetCard {...shared} idx={1} setData={{weight:30,reps:10,rpe:8}} isCurrent onVolumeDraft={setDraft}/>
   <SetCard {...shared} idx={2} setData={{weight:50,reps:8,rpe:8}}/>
  </>;
 }
 const {container}=render(<Harness/>);
 expect(screen.getAllByRole('region',{name:'Comparação de volume acumulado da série atual'})).toHaveLength(1);
 expect(screen.getByText('Volume · série 2')).toBeTruthy();
 expect(screen.getByText('Atual (prévia) 660 kg')).toBeTruthy();
 fireEvent.change(screen.getByRole('textbox',{name:'Carga da série 2, em kg'}),{target:{value:'32,5'}});
 expect(screen.getByText('Atual (prévia) 685 kg')).toBeTruthy();
 fireEvent.change(screen.getByRole('textbox',{name:'Repetições da série 2'}),{target:{value:'12'}});
 expect(screen.getByText('Atual (prévia) 750 kg')).toBeTruthy();
 expect(screen.getByText('· Último 575 kg')).toBeTruthy();
 expect(screen.getByText('+175 kg')).toBeTruthy();
 fireEvent.change(screen.getByRole('textbox',{name:'Carga da série 3, em kg'}),{target:{value:'70'}});
 expect(screen.getByText('Atual (prévia) 750 kg')).toBeTruthy();
 expect(container.querySelector('[data-volume-bar]')).toBeNull();
});

it('descanso mostra apenas a série atual confirmada; próxima série editável não é somada até avançar',()=>{
 const today=[{number:1,weight:40,reps:9}],last=[{number:1,weight:40,reps:9},{number:2,weight:45,reps:9}];
 const player=(current:number,draft?:{weight:string;reps:string})=><SeriesLoadComparison data={cumulativeSetVolume(today,last,current,draft)} seriesNumber={current}/>;
 const {rerender}=render(player(1));
 expect(screen.getByText('Atual 360 kg')).toBeTruthy();
 expect(screen.queryByText(/Atual \(prévia\)/)).toBeNull();
 expect(quickAdjustSetIndex(0,true,2,new Set([0]),0)).toBe(1);
 rerender(player(1)); expect(screen.getByText('Atual 360 kg')).toBeTruthy();
 rerender(player(2,{weight:'47',reps:'10'}));
 expect(screen.getByText('Atual (prévia) 830 kg')).toBeTruthy();
 expect(screen.getByText('· Último 765 kg')).toBeTruthy();
});
