// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {requestMediaPlayback,stopMediaPlayback} from './guardedMediaPlayback';

describe('playback intent',()=>{
 let node:HTMLAudioElement,playing:boolean,queue:{complete:()=>void;fail:(error:Error)=>void}[];
 beforeEach(()=>{
  playing=false;queue=[];
  node=document.createElement('audio');document.body.append(node);
  vi.spyOn(node,'paused','get').mockImplementation(()=>!playing);
  vi.spyOn(node,'play').mockImplementation(()=>new Promise<void>((resolve,reject)=>queue.push({complete:()=>{playing=true;resolve()},fail:reject})));
  vi.spyOn(node,'pause').mockImplementation(()=>{playing=false});
 });
 afterEach(()=>{node.remove();vi.restoreAllMocks()});
 it('deduplicates pending requests for one connected node',async()=>{
  const a=requestMediaPlayback(node);
  const b=requestMediaPlayback(node);
  expect(b).toBe(a);expect(queue).toHaveLength(1);
  queue[0].complete();expect(await a).toBe(true);expect(node.paused).toBe(false);
 });
 it('does not let a stale completion pause a newer valid resume request',async()=>{
  const a=requestMediaPlayback(node);stopMediaPlayback(node);
  const b=requestMediaPlayback(node);expect(queue).toHaveLength(2);
  queue[1].complete();expect(await b).toBe(true);
  queue[0].complete();expect(await a).toBe(false);
  expect(node.paused).toBe(false);
 });
 it('suppresses pending old errors after intent changes but propagates current errors',async()=>{
  const a=requestMediaPlayback(node);stopMediaPlayback(node);
  const b=requestMediaPlayback(node);
  queue[0].fail(new Error('superseded'));expect(await a).toBe(false);
  queue[1].fail(new Error('current'));await expect(b).rejects.toThrow('current');
 });
 it('stops a late completion after detached node or paused intent',async()=>{
  const a=requestMediaPlayback(node);node.remove();queue[0].complete();
  expect(await a).toBe(false);expect(node.paused).toBe(true);
  document.body.append(node);
  const b=requestMediaPlayback(node);stopMediaPlayback(node);queue[1].complete();
  expect(await b).toBe(false);expect(node.paused).toBe(true);
 });
 it('allows an explicit user gesture to supersede a pending autoplay without stopping the new play',async()=>{
  const a=requestMediaPlayback(node);const b=requestMediaPlayback(node,true);expect(queue).toHaveLength(2);
  queue[0].complete();expect(await a).toBe(false);queue[1].complete();expect(await b).toBe(true);expect(node.paused).toBe(false);
 });
});
