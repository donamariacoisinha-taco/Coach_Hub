// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {ExerciseComparisonCarousel} from './ExerciseComparisonCarousel';

const mocked=vi.hoisted(()=>({
 guest:vi.fn(), from:vi.fn(), eq:vi.fn(), neq:vi.fn(), not:vi.fn(), rows:vi.fn(),
}));
vi.mock('../../lib/guest/guestPersistence',()=>({getGuestDashboard:mocked.guest}));
vi.mock('../../lib/api/supabase',()=>({supabase:{from:mocked.from}}));

const props={name:'Crucifixo máquina',exerciseId:'same',historyId:'running',userId:'owner',guest:true,planned:3,
 today:[{number:1,weight:30,reps:12},{number:2,weight:30,reps:10}]};
const log=(set_number:number,weight_achieved:number,reps_achieved:number,exercise_id='same')=>({set_number,weight_achieved,reps_achieved,exercise_id});

beforeEach(()=>{
 vi.clearAllMocks();
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:true})));
 mocked.guest.mockReturnValue({history:[{id:'old',completed_at:'2026-12-01',workout_sets_logs:[log(1,27.5,12),log(2,27.5,10),log(3,27.5,12),log(1,99,12,'different')]}]});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});

describe('ExerciseComparisonCarousel',()=>{
 it('starts with matching completed sets, then supports swiping, buttons and keys without querying guest data remotely',async()=>{
  render(<ExerciseComparisonCarousel {...props}/>);
  expect(await screen.findByText('+9%')).toBeTruthy();
  expect(screen.getByRole('heading',{name:'Crucifixo máquina'})).toBeTruthy();
  expect(screen.getByText('605 kg')).toBeTruthy();
  expect(mocked.from).not.toHaveBeenCalled();

  const viewport=screen.getByRole('region',{name:/Deslize/});
  Object.defineProperty(viewport,'clientWidth',{value:320});
  viewport.scrollTo=vi.fn((options?:ScrollToOptions|number)=>{viewport.scrollLeft=typeof options==="number"?options:options?.left??0;fireEvent.scroll(viewport);});
  viewport.scrollLeft=320;fireEvent.scroll(viewport);
  expect(screen.getByRole('button',{name:'Séries'}).getAttribute('aria-current')).toBe('true');
  const series=screen.getByRole('group',{name:/Comparação por série/});
  const scrollingSeries=within(series).getByRole('region',{name:'Detalhes das séries'});
  expect(viewport.classList.contains('h-36')).toBe(true);
  expect(viewport.style.height).toBe('');
  expect(scrollingSeries.classList.contains('overflow-y-auto')).toBe(true);
  expect(within(scrollingSeries).getByText('Ainda não feita hoje.')).toBeTruthy();
  fireEvent.keyDown(scrollingSeries,{key:'End'});
  expect(screen.getByRole('button',{name:'Séries'}).getAttribute('aria-current')).toBe('true');
  fireEvent.click(screen.getByRole('button',{name:'Evolução'}));
  expect(screen.getByRole('img',{name:/Último: 27,5 kg; Hoje: 30 kg/})).toBeTruthy();
  expect(viewport.classList.contains('h-36')).toBe(true);
  expect(viewport.style.height).toBe('');
  fireEvent.keyDown(viewport,{key:'Home'});
  expect(screen.getByRole('button',{name:'Resumo'}).getAttribute('aria-current')).toBe('true');
 });
 it('scopes account history and renders a distinct no-history state',async()=>{
  const chain={
   select:vi.fn().mockReturnThis(),eq:mocked.eq.mockReturnThis(),neq:mocked.neq.mockReturnThis(),
   not:mocked.not.mockReturnThis(),order:vi.fn().mockReturnThis(),limit:vi.fn().mockReturnThis(),
   abortSignal:mocked.rows.mockResolvedValue({data:[],error:null}),
  };
  mocked.from.mockReturnValue(chain);
  render(<ExerciseComparisonCarousel {...props} guest={false}/>);
  await waitFor(()=>expect(screen.getAllByText('Ainda não há outro treino registrado deste exercício.').length).toBeGreaterThan(0));
  expect(mocked.guest).not.toHaveBeenCalled();
  expect(mocked.eq).toHaveBeenCalledWith('exercise_id','same');
  expect(mocked.eq).toHaveBeenCalledWith('user_id','owner');
  expect(mocked.neq).toHaveBeenCalledWith('history_id','running');
  expect(mocked.not).toHaveBeenCalledWith('workout_history.completed_at','is',null);
 });
});
