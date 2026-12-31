// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,renderHook,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:vi.fn(),goBack:vi.fn()})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:any)=>unknown)=>s({session:{user:{id:'guest-hybrid-audio-lifecycle'}}})}));
import Hybrid15 from './Hybrid15';
import Hybrid15Media from './Hybrid15Media';
import {hybridPlan} from '../../domain/workout/hybrid15';
import {useWorkoutCountdownCue} from './useWorkoutCountdownCue';

describe('Híbrido áudio lifecycle',()=>{
 let mediaPaused:WeakMap<HTMLMediaElement,boolean>;
 let pending:(()=>void)[];
 let deferAudio:boolean;
 beforeEach(()=>{
  localStorage.clear();mediaPaused=new WeakMap;pending=[];deferAudio=false;
  vi.spyOn(HTMLMediaElement.prototype,'paused','get').mockImplementation(function(this:HTMLMediaElement){return mediaPaused.get(this)??true});
  vi.spyOn(HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4);
  vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(this:HTMLMediaElement){
   if(deferAudio&&this.tagName==='AUDIO') return new Promise<void>(resolve=>pending.push(()=>{mediaPaused.set(this,false);resolve();}));
   mediaPaused.set(this,false);return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(this:HTMLMediaElement){mediaPaused.set(this,true)});
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
 });
 afterEach(()=>{cleanup();vi.restoreAllMocks()});
 const plan=hybridPlan(1);
 const a={phase:plan[0],running:true,narration:true,onNarrationChange:vi.fn(),onVideoProgress:vi.fn()};
 it('Híbrido atual pausa áudio imediato ao desmontar e mantém vídeo mudo',async()=>{
  const {container,unmount}=render(<Hybrid15Media {...a}/>);
  await act(async()=>{await Promise.resolve()});
  const audio=container.querySelector('audio')!,video=container.querySelector('video')!;
  expect(audio.paused).toBe(false);expect(video.muted).toBe(true);
  unmount();expect(audio.isConnected).toBe(false);expect(audio.paused).toBe(true);
 });
 it('Híbrido troca rapidamente de fase enquanto áudio pendente não permite ressuscitar faixa antiga',async()=>{
  deferAudio=true;
  const {container,rerender}=render(<Hybrid15Media {...a}/>);
  await act(async()=>{await Promise.resolve()});
  const audio=container.querySelector('audio')!;
  expect(pending.length).toBeGreaterThan(0);
  const old=[...pending];pending=[];
  rerender(<Hybrid15Media {...a} phase={plan[1]}/>);
  expect(audio.isConnected).toBe(false);
  expect(audio.paused).toBe(true);
  await act(async()=>{old.forEach(f=>f());await Promise.resolve()});
  expect(audio.paused).toBe(true);
 });
 it('Híbrido pausar enquanto áudio pendente não permite ressuscitar faixa',async()=>{
  deferAudio=true;
  const {container,rerender}=render(<Hybrid15Media {...a}/>);
  await act(async()=>{await Promise.resolve()});
  const audio=container.querySelector('audio')!;
  expect(pending.length).toBeGreaterThan(0);
  const old=[...pending];pending=[];
  rerender(<Hybrid15Media {...a} running={false}/>);
  expect(audio.paused).toBe(true);
  await act(async()=>{old.forEach(f=>f());await Promise.resolve()});
  expect(audio.paused).toBe(true);
 });
 it('Híbrido silenciar enquanto áudio pendente não permite ressuscitar faixa',async()=>{
  deferAudio=true;
  const {container,rerender}=render(<Hybrid15Media {...a}/>);
  await act(async()=>{await Promise.resolve()});
  const audio=container.querySelector('audio')!;
  expect(pending.length).toBeGreaterThan(0);
  const old=[...pending];pending=[];
  rerender(<Hybrid15Media {...a} narration={false}/>);
  expect(audio.paused).toBe(true);
  await act(async()=>{old.forEach(f=>f());await Promise.resolve()});
  expect(audio.paused).toBe(true);
 });
 it('controle real de som no Híbrido invalida o play pendente ao pausar',async()=>{
  const {container}=render(<Hybrid15/>);
  fireEvent.click(screen.getByRole('button',{name:'Iniciar · 15:00'}));
  await act(async()=>{await Promise.resolve()});
  const audio=container.querySelector('audio')!,video=container.querySelector('video')!;
  expect(audio.paused).toBe(false);expect(video.muted).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Silenciar narração e aviso sonoro'}));
  expect(audio.paused).toBe(true);
  deferAudio=true;
  fireEvent.click(screen.getByRole('button',{name:'Ativar narração e aviso sonoro'}));
  expect(pending.length).toBeGreaterThan(0);
  const old=[...pending];pending=[];
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
  await act(async()=>{old.forEach(f=>f());await Promise.resolve()});
  expect(audio.paused).toBe(true);
  expect(video.muted).toBe(true);
 });
});
describe('Avisa 5s - WebAudio mock',()=>{
 afterEach(()=>{cleanup();vi.unstubAllGlobals()});
 it('só toca com opt-in, uma vez por fase, sem repetir ao pausar; silencia ao fechar',async()=>{
  const start=vi.fn(),stop=vi.fn(),close=vi.fn(async()=>{}),freq={value:0};
  const resume=vi.fn(async()=>{});
  const oscillator={type:'',frequency:freq,connect:vi.fn(),disconnect:vi.fn(),start,stop,onended:null};
  const gain={gain:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()};
  const audio={state:'running',resume,close,currentTime:0,destination:{},createOscillator:vi.fn(()=>oscillator),createGain:vi.fn(()=>gain)};
  vi.stubGlobal('AudioContext',class {constructor(){return audio}});
  const {result,rerender,unmount}=renderHook(({key,remaining,running})=>useWorkoutCountdownCue(key,remaining,running),{initialProps:{key:'phase1:0',remaining:7000,running:true}});
  expect(start).not.toHaveBeenCalled();
  await act(async()=>{result.current.toggleSound();await Promise.resolve()});
  expect(result.current.soundEnabled).toBe(true);
  rerender({key:'phase1:0',remaining:4999,running:true});expect(start).toHaveBeenCalledTimes(1);
  rerender({key:'phase1:0',remaining:3000,running:false});rerender({key:'phase1:0',remaining:3000,running:true});expect(start).toHaveBeenCalledTimes(1);
  rerender({key:'phase2:0',remaining:4999,running:true});expect(start).toHaveBeenCalledTimes(2);
  rerender({key:'phase2:1',remaining:4999,running:true});expect(start).toHaveBeenCalledTimes(3);
  unmount();expect(close).toHaveBeenCalledTimes(1);
 });
});
