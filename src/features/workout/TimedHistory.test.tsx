// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {describe,it,expect,vi,afterEach} from 'vitest';
const mocks=vi.hoisted(()=>({user:'guest-a'}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:vi.fn(),goBack:vi.fn()})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:unknown)=>unknown)=>s({session:{user:{id:mocks.user}}})}));
vi.mock('../../store/userStore',()=>({useUserStore:(s:(v:unknown)=>unknown)=>s({profile:null})}));
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:vi.fn(async()=>[]),getFavorites:vi.fn(async()=>[])}}));
vi.mock('../../components/ExerciseReplaceScreen',()=>({ExerciseReplaceScreen:()=>null}));
import {Garmin15History} from './Garmin15';
import {Hiit15History} from './Hiit15';
import {Funcional15History,GymPlan15History} from './Funcional15';
import {Hybrid15History} from './Hybrid15';
import {readGarminHistory,saveGarminSession,type GarminSession} from '../../domain/workout/garmin15';
import {readHiitHistory,saveHiitSession,type HiitSession} from '../../domain/workout/hiit15';
import {readFuncionalHistory,saveFuncionalSession,type FuncionalSession} from '../../domain/workout/funcional15';
import {readGymplanHistory,saveGymplanSession} from '../../domain/workout/gymplan15';
import {readHybridHistory,saveHybridSession,type HybridSession} from '../../domain/workout/hybrid15';
const rows=[
 ['garmin15',Garmin15History],['hiit15',Hiit15History],['funcional15',Funcional15History],['gymplan15',GymPlan15History],['hybrid15',Hybrid15History]
] as const;
const row=(id='synthetic-one')=>({id,completedAt:'2026-11-01T12:00:00Z',date:'2026-11-01T12:00:00Z',status:'partial' as const,level:'moderate' as const,week:1 as const,alternative:false,stations:['r1-s1-work'],rounds:0,effort:7,names:['Synthetic A'],elapsedSeconds:900,completedStations:1,activeSeconds:123,recoverySeconds:45,calories:[76,99] as [number,number],reps:{},notes:'Synthetic A',discomfort:false});
afterEach(()=>{cleanup();localStorage.clear();mocks.user='guest-a';vi.restoreAllMocks()});
describe('timed history regression',()=>{
 for(const [mode,Page] of rows)it(mode+' isolates users and displays saved metrics',async()=>{
 const key=(u:string)=>'kyron:'+mode+':history:v1:'+u;
 localStorage.setItem(key('guest-a'),JSON.stringify([row()]));
 localStorage.setItem(key('guest-b'),JSON.stringify([{...row('synthetic-two'),completedAt:'2026-10-01T10:00:00Z',date:'2026-10-01T10:00:00Z',completedStations:2,effort:9}]));
 const view=render(<Page/>);await act(async()=>{});
 expect(screen.getByText(/esforço 7(?:\/10)?/)).toBeTruthy();
 expect(view.container.textContent).toMatch(/Ativo 2:03 · Recuperação 0:45/);
 expect(view.container.textContent).toMatch(/76–99 kcal estimadas/);
 if(mode==='garmin15')expect(view.container.textContent).toMatch(/Parcial/);
 mocks.user='guest-b';view.rerender(<Page/>);await act(async()=>{});
 expect(screen.queryByText(/esforço 7(?:\/10)?/)).toBeNull();
 expect(screen.getByText(/esforço 9(?:\/10)?/)).toBeTruthy();
 });
 for(const [mode,Page] of rows)it(mode+' malformed rows do not crash render',async()=>{
 localStorage.setItem('kyron:'+mode+':history:v1:guest-a',JSON.stringify([null,{},row()]));
 const spy=vi.spyOn(console,'error').mockImplementation(()=>{});
 const view=render(<Page/>);await act(async()=>{});
 expect(view.container.textContent).toMatch(/esforço 7/); expect(spy).not.toHaveBeenCalled();
 spy.mockRestore();
 });
});

it('legacy Garmin does not infer status or create missing metrics', async()=>{
  const {status,activeSeconds,recoverySeconds,calories,...legacy}=row();
  void status; void activeSeconds; void recoverySeconds; void calories;
  localStorage.setItem('kyron:garmin15:history:v1:guest-a',JSON.stringify([legacy]));
  const view=render(<Garmin15History/>); await act(async()=>{});
  expect(view.container.textContent).toContain('Situação não registrada');
  expect(view.container.textContent).not.toMatch(/Ativo |Recuperação |kcal/);
});

it('all five mode-specific upserts preserve old valid rows and malformed records',()=>{
  const session = row();
  const modes = [
    ['garmin15', readGarminHistory, () => saveGarminSession(localStorage,'guest-a',session as GarminSession)],
    ['hiit15', readHiitHistory, () => saveHiitSession(localStorage,'guest-a',session as HiitSession)],
    ['funcional15', readFuncionalHistory, () => saveFuncionalSession(localStorage,'guest-a',session as FuncionalSession)],
    ['gymplan15', readGymplanHistory, () => saveGymplanSession(localStorage,'guest-a',session as FuncionalSession)],
    ['hybrid15', readHybridHistory, () => saveHybridSession(localStorage,'guest-a',session as HybridSession)],
  ] as const;
  for (const [mode,read,save] of modes) {
    const key='kyron:'+mode+':history:v1:guest-a';
    const raw=[null,{id:session.id},row('previous')];
    localStorage.setItem(key,JSON.stringify(raw));
    save();save();
    expect(read(localStorage,'guest-a').map(r=>r.id)).toEqual([session.id,'previous']);
    expect(read(localStorage,'guest-b')).toEqual([]);
    expect(JSON.parse(localStorage.getItem(key)!)).toEqual([session,...raw]);
  }
});
