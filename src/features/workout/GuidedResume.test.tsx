// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {readGuidedResume,type GuidedMode} from '../../domain/workout/guidedResume';
const mocks=vi.hoisted(()=>({user:'guest-a'}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:vi.fn(),goBack:vi.fn()})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:any)=>unknown)=>s({session:{user:{id:mocks.user}}})}));
vi.mock('../../store/userStore',()=>({useUserStore:(s:(v:any)=>unknown)=>s({profile:null})}));
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:vi.fn(async()=>[]),getFavorites:vi.fn(async()=>[])}}));
vi.mock('../../components/ExerciseReplaceScreen',()=>({ExerciseReplaceScreen:()=>null}));
import Garmin15 from './Garmin15';
import Hiit15 from './Hiit15';
import Funcional15 from './Funcional15';
import Hybrid15 from './Hybrid15';
import {readGarminHistory} from '../../domain/workout/garmin15';
import {readHiitHistory,saveHiitPreference,defaultHiitPreference,HIIT_ALTERNATIVES} from '../../domain/workout/hiit15';
import {readFuncionalHistory} from '../../domain/workout/funcional15';
import {readGymplanHistory} from '../../domain/workout/gymplan15';
import {readHybridHistory} from '../../domain/workout/hybrid15';

const click=(name:string|RegExp)=>fireEvent.click(screen.getByRole('button',{name}));
const current= (mode:GuidedMode)=>readGuidedResume(localStorage,mocks.user,mode);
const cases=[
 {mode:'garmin15',element:()=> <Garmin15/>,start:'Iniciar treino',history:readGarminHistory, resume:'Continuar'},
 {mode:'hiit15',element:()=> <Hiit15/>,start:'Iniciar treino · 15 min',history:readHiitHistory,resume:'Retomar'},
 {mode:'funcional15',element:()=> <Funcional15/>,start:'Iniciar treino · 25 min',history:readFuncionalHistory,resume:'Retomar'},
 {mode:'gymplan15',element:()=> <Funcional15 gymplan/>,start:'Iniciar treino · 15 min',history:readGymplanHistory,resume:'Retomar'},
 {mode:'hybrid15',element:()=> <Hybrid15/>,start:'Iniciar · 15:00',history:readHybridHistory,resume:'Retomar'},
] as const;
function end(mode:GuidedMode){
 click('Encerrar treino');
 if(mode==='garmin15')fireEvent.click(within(screen.getByRole('dialog',{name:'Confirmar saída'})).getByRole('button',{name:'Confirmar'}));
 else fireEvent.click(within(screen.getByRole('group',{name:'Confirmar encerramento'})).getByRole('button',{name:'Encerrar'}));
}
function effort(mode:GuidedMode){
 if(mode==='garmin15')fireEvent.change(screen.getByLabelText('Esforço percebido'),{target:{value:'7'}});
 else fireEvent.change(screen.getByLabelText('Esforço percebido (1–10)'),{target:{value:'7'}});
}
function discard(mode:GuidedMode){
 if(mode==='garmin15'){click('Voltar sem salvar');fireEvent.click(within(screen.getByRole('dialog',{name:'Confirmar saída'})).getByRole('button',{name:'Confirmar'}));}
 else{click('Voltar à ficha sem salvar');click('Descartar sessão');}
}
describe('retomada das cinco fichas guiadas',()=>{
 beforeEach(()=>{localStorage.clear();mocks.user='guest-a';vi.useFakeTimers();vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});});
 afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks();});
 for(const row of cases)it(row.mode+' recovers paused phase, effort, save and discard without duplicate history',async()=>{
  if(row.mode==='hiit15'){const pref=defaultHiitPreference();pref.level='veryHigh';pref.stations[0]=HIIT_ALTERNATIVES[0];saveHiitPreference(localStorage,mocks.user,pref);}
  let instance=render(row.element());await act(async()=>{});
  expect(current(row.mode)).toBeNull();click(row.start);
  if(row.mode==='hybrid15'){
   const video=screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
   video.currentTime=4;fireEvent.timeUpdate(video);
  }else{act(()=>vi.advanceTimersByTime(1800));click('Pular fase');act(()=>vi.advanceTimersByTime(2200));}
  const before=current(row.mode)!;expect(before).not.toBeNull();
  expect(before.clock.completedWork).toHaveLength(0);
  expect(before.clock.recordedMs?.active??0).toBeGreaterThan(0);
  const remaining=screen.getByRole('timer').textContent;
  instance.unmount();act(()=>vi.advanceTimersByTime(120000));
  instance=render(row.element());await act(async()=>{});
  expect(screen.getByText(/Sessão recuperada e pausada/).classList.contains('sr-only')).toBe(true);
  expect(screen.getByRole('timer').textContent).toBe(remaining);
  expect(screen.getByRole('button',{name:row.resume})).toBeTruthy();
  expect(current(row.mode)).toEqual(before);
  act(()=>vi.advanceTimersByTime(5000));expect(screen.getByRole('timer').textContent).toBe(remaining);
  if(row.mode==='hybrid15'){
   const video=screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;
   fireEvent.loadedMetadata(video);expect(video.currentTime).toBe(4);
  }
  end(row.mode);effort(row.mode);
  const summary=current(row.mode)!;expect(summary.screen).toBe('summary');expect(summary.effort).toBe(7);
  instance.unmount();instance=render(row.element());await act(async()=>{});
  expect(screen.getByText(/Sessão recuperada. Revise/)).toBeTruthy();expect(current(row.mode)?.effort).toBe(7);
  click('Salvar sessão');expect(current(row.mode)).toBeNull();expect(row.history(localStorage,mocks.user)).toHaveLength(1);expect(row.history(localStorage,mocks.user)[0].id).toBe(before.id);
  instance.unmount();instance=render(row.element());await act(async()=>{});
  expect(screen.getByRole('button',{name:row.start})).toBeTruthy();click(row.start);end(row.mode);discard(row.mode);
  expect(current(row.mode)).toBeNull();expect(row.history(localStorage,mocks.user)).toHaveLength(1);
  instance.unmount();instance=render(row.element());await act(async()=>{});
  expect(screen.getByRole('button',{name:row.start})).toBeTruthy();
 });
 for(const row of cases)it(row.mode+' keeps all four controls in the approved shared layout without changing the active session',async()=>{
  render(row.element());await act(async()=>{});click(row.start);
  const prefix=row.mode==='gymplan15'?'funcional':row.mode.replace('15','');
  const dock=screen.getByTestId(prefix+'-action-dock');const timer=screen.getByTestId(prefix+'-timer-panel');
  const reset=screen.getByRole('button',{name:'Reiniciar fase atual'});
  expect(timer.contains(reset)).toBe(true);expect(dock.contains(reset)).toBe(false);
  const buttons=within(dock).getAllByRole('button');expect(buttons).toHaveLength(3);expect(buttons.every(b=>!b.textContent?.trim()&&b.getAttribute('title')===b.getAttribute('aria-label'))).toBe(true);expect(document.querySelector('.guided-media-stage')).toBeTruthy();
  expect(dock.querySelector('.guided-player-capsule')?.children.length).toBe(3);
  expect(dock.querySelector('.guided-control-primary')?.parentElement).toBe(buttons[1]);
  expect(buttons[0].getAttribute('disabled')).not.toBeNull();
  click('Pausar');expect(screen.getByRole('button',{name:row.resume})).toBeTruthy();
  const muteName=row.mode==='garmin15'?/Desativar voz|Ativar orientação por voz/:row.mode==='hybrid15'?/Silenciar narração e aviso sonoro|Ativar narração e aviso sonoro/:/Desativar som e narração|Ativar som e narração/;
  const mute=screen.getByRole('button',{name:muteName});const beforeMute=mute.getAttribute('aria-pressed');fireEvent.click(mute);expect(screen.getByRole('button',{name:muteName}).getAttribute('aria-pressed')).not.toBe(beforeMute);fireEvent.click(screen.getByRole('button',{name:muteName}));
  const initialId=current(row.mode)?.id;click('Pular fase');expect(current(row.mode)?.clock.index).toBe(1);
  click('Reiniciar fase atual');expect(current(row.mode)?.clock.index).toBe(1);
  click('Voltar fase');expect(current(row.mode)?.clock.index).toBe(0);
  expect(current(row.mode)?.id).toBe(initialId);expect(row.history(localStorage,mocks.user)).toHaveLength(0);
 });
 for(const row of cases)it(row.mode+' shows the actual next exercise only in final 10 seconds, respects pause and restart',async()=>{
  render(row.element());await act(async()=>{});click(row.start);
  const badge=()=>document.querySelector('[data-guided-next-preview]');expect(badge()).toBeNull();
  const timer=screen.getByRole('timer');const [m,s]=timer.textContent!.split(':').map(Number);const seconds=m*60+s;
  if(row.mode==='hybrid15'){const video=screen.getByLabelText('Vídeo: Marcha no lugar') as HTMLVideoElement;video.currentTime=seconds-8;fireEvent.timeUpdate(video);}else act(()=>vi.advanceTimersByTime((seconds-8)*1000));
  expect(badge()?.getAttribute('aria-label')).toMatch(/^A seguir: .+/);expect(badge()?.querySelector('video')).toBeNull();
  const visible=badge()?.getAttribute('aria-label');click('Pausar');act(()=>vi.advanceTimersByTime(15000));expect(badge()?.getAttribute('aria-label')).toBe(visible);
  click('Reiniciar fase atual');expect(badge()).toBeNull();click('Pular fase');expect(badge()).toBeNull();
  expect(row.history(localStorage,mocks.user)).toHaveLength(0);
 });
 for(const row of cases)it(row.mode+' previews the next exercise across recovery without mistaking recovery for an exercise',async()=>{
  render(row.element());await act(async()=>{});click(row.start);const badge=()=>document.querySelector('[data-guided-next-preview]');
  const activeIndex=row.mode==='garmin15'?6:3;for(let i=0;i<activeIndex;i++)click('Pular fase');
  const lastEight=()=>{const [m,s]=screen.getByRole('timer').textContent!.split(':').map(Number);act(()=>vi.advanceTimersByTime((m*60+s-8)*1000));};
  if(row.mode==='hybrid15'){const video=document.querySelector('.guided-media-stage video') as HTMLVideoElement;const [m,s]=screen.getByRole('timer').textContent!.split(':').map(Number);video.currentTime=m*60+s-8;fireEvent.timeUpdate(video);}else lastEight();
  const target=badge()?.getAttribute('aria-label');expect(target).toMatch(/^Após o descanso: .+/);click('Pular fase');expect(badge()).toBeNull();lastEight();expect(badge()?.getAttribute('aria-label')).toBe(target?.replace('Após o descanso:','A seguir:'));
  expect(row.history(localStorage,mocks.user)).toHaveLength(0);
 });
 for(const row of cases)it(row.mode+' isolates active and summary sessions by account',async()=>{
  const i=render(row.element());await act(async()=>{});click(row.start);const draft=current(row.mode)!;end(row.mode);effort(row.mode);
  mocks.user='guest-b';i.rerender(row.element());await act(async()=>{});
  expect(screen.getByRole('button',{name:row.start})).toBeTruthy();expect(current(row.mode)).toBeNull();
  mocks.user='guest-a';i.rerender(row.element());await act(async()=>{});
  expect(current(row.mode)?.id).toBe(draft.id);expect(current(row.mode)?.screen).toBe('summary');expect(current(row.mode)?.effort).toBe(7);
  expect(screen.getByText(/Sessão recuperada. Revise/)).toBeTruthy();expect(row.history(localStorage,'guest-b')).toHaveLength(0);
 });
 it('does not restore a stale snapshot after its history row was committed',async()=>{
  let i=render(<Garmin15/>);click('Iniciar treino');end('garmin15');effort('garmin15');
  const key='kyron:guided-resume:v1:garmin15:'+mocks.user,draft=localStorage.getItem(key)!;
  click('Salvar sessão');expect(readGarminHistory(localStorage,mocks.user)).toHaveLength(1);
  localStorage.setItem(key,draft);i.unmount();i=render(<Garmin15/>);await act(async()=>{});
  expect(screen.getByRole('button',{name:'Iniciar treino'})).toBeTruthy();expect(localStorage.getItem(key)).toBeNull();
  expect(readGarminHistory(localStorage,mocks.user)).toHaveLength(1);
 });
 it('storage failure leaves training functional and warns rather than claiming resumability',async()=>{
  const write=Storage.prototype.setItem;
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key,value){
   if(key.startsWith('kyron:guided-resume:'))throw new Error('quota');
   return write.call(this,key,value);
  });
  render(<Garmin15/>);click('Iniciar treino');
  expect(screen.getByText(/Não foi possível guardar a sessão/)).toBeTruthy();
  expect(screen.getByRole('timer')).toBeTruthy();end('garmin15');discard('garmin15');
  expect(screen.getByRole('button',{name:'Iniciar treino'})).toBeTruthy();
 });
 it('does not recover invalid storage records or overwrite on setup',async()=>{
  const key='kyron:guided-resume:v1:hiit15:'+mocks.user;
  localStorage.setItem(key,'{invalid');
  render(<Hiit15/>);await act(async()=>{});expect(screen.getByRole('button',{name:'Iniciar treino · 15 min'})).toBeTruthy();expect(localStorage.getItem(key)).toBe('{invalid');
 });
});
