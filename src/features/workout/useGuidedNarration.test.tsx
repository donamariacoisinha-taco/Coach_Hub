// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {useGuidedNarration,type GuidedNarrationTarget} from './useGuidedNarration';
function Harness({target}:{target?:GuidedNarrationTarget}) {
 const n=useGuidedNarration(target);
 return <><audio ref={n.audioRef} onLoadedMetadata={n.loadedMetadata}/><button onClick={n.toggleSound}>Som</button>{n.playbackBlocked&&<button onClick={n.retryPlayback}>Retomar voz</button>}</>;
}
const phase={key:'a:0',src:'/a.mp3',elapsed:0,running:true};
describe('Narração guiada',()=>{
 let paused:WeakMap<HTMLMediaElement,boolean>;
 beforeEach(()=>{paused=new WeakMap();vi.spyOn(HTMLMediaElement.prototype,'paused','get').mockImplementation(function(this:HTMLMediaElement){return paused.get(this)??true});vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(this:HTMLMediaElement){paused.set(this,false);return Promise.resolve()});vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(this:HTMLMediaElement){paused.set(this,true)});vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});vi.spyOn(HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4)});
 afterEach(()=>{cleanup();vi.restoreAllMocks()});
 it('alinha play, pausa, retomada, mute, troca, reinício, fim e desmontagem ao relógio',async()=>{
  const r=render(<Harness target={phase}/>);const audio=r.container.querySelector('audio')!;
  expect(audio.paused).toBe(false);expect(audio.getAttribute('src')).toBe('/a.mp3');
  r.rerender(<Harness target={{...phase,elapsed:11}}/>);expect(audio.currentTime).toBe(11);
  r.rerender(<Harness target={{...phase,elapsed:11,running:false}}/>);expect(audio.paused).toBe(true);
  r.rerender(<Harness target={{...phase,elapsed:11}}/>);expect(audio.paused).toBe(false);
  fireEvent.click(screen.getByText('Som'));expect(audio.paused).toBe(true);
  r.rerender(<Harness target={{...phase,elapsed:16}}/>);expect(audio.paused).toBe(true);
  fireEvent.click(screen.getByText('Som'));expect(audio.currentTime).toBe(16);expect(audio.paused).toBe(false);
  r.rerender(<Harness target={{key:'b:0',src:'/b.mp3',elapsed:0,running:true}}/>);expect(audio.getAttribute('src')).toBe('/b.mp3');expect(audio.currentTime).toBe(0);
  r.rerender(<Harness target={{key:'b:0',src:'/b.mp3',elapsed:8,running:true}}/>);
  r.rerender(<Harness target={{key:'b:1',src:'/b.mp3',elapsed:0,running:true}}/>);expect(audio.currentTime).toBe(0);
  r.rerender(<Harness/>);expect(audio.paused).toBe(true);expect(audio.getAttribute('src')).toBeNull();
  r.rerender(<Harness target={phase}/>);expect(audio.paused).toBe(false);
  r.unmount();expect(audio.paused).toBe(true);expect(audio.getAttribute('src')).toBeNull();
  await act(async()=>{});
 });
 it('recupera permissão de autoplay após toque explícito',async()=>{
  vi.spyOn(HTMLMediaElement.prototype,'play').mockRejectedValueOnce(new DOMException('blocked','NotAllowedError'));
  const r=render(<Harness target={phase}/>);await act(async()=>{});
  expect(screen.getByText('Retomar voz')).toBeTruthy();
  r.rerender(<Harness target={{...phase,elapsed:4}}/>);
  fireEvent.click(screen.getByText('Retomar voz'));await act(async()=>{});
  const audio=r.container.querySelector('audio')!;
  expect(audio.paused).toBe(false);expect(audio.currentTime).toBe(4);expect(screen.queryByText('Retomar voz')).toBeNull();
 });
 it('uma promessa play atrasada não ressuscita voz quando pausa ou desmonta',async()=>{
  let settle:()=>void=()=>{};
  vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(this:HTMLMediaElement){return new Promise<void>(resolve=>{settle=()=>{paused.set(this,false);resolve()}})});
  const r=render(<Harness target={phase}/>);const audio=r.container.querySelector('audio')!;
  r.rerender(<Harness target={{...phase,running:false}}/>);await act(async()=>{settle();await Promise.resolve()});expect(audio.paused).toBe(true);
  r.rerender(<Harness target={phase}/>);r.unmount();await act(async()=>{settle();await Promise.resolve()});expect(audio.paused).toBe(true);
 });
});
