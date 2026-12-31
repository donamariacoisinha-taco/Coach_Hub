// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { cacheStore } from '../cache/cacheStore';
import { exerciseLibraryCacheKey } from '../exercises/libraryCache';

const mocks = vi.hoisted(()=>({ from:vi.fn(), requests:[] as Array<(value:any)=>void> }));
vi.mock('./supabase',()=>({supabase:{from:mocks.from}}));
import { exerciseApi } from './exerciseApi';
beforeEach(()=>{
  localStorage.clear();cacheStore.clear();mocks.requests.length=0;mocks.from.mockReset();
  mocks.from.mockImplementation((table:string)=>{
    if(table!=='user_favorite_exercises') throw new Error('unexpected table');
    return {
      select:()=>({eq:()=>new Promise(resolve=>mocks.requests.push(resolve))}),
      insert:vi.fn(async()=>({error:null})),
    };
  });
});
it('favorito confirmado invalida o cache de biblioteca e impede resultado antigo de sobrescrever edição',async()=>{
  const user='owner-race-qa';
  const key=exerciseLibraryCacheKey(user);
  cacheStore.set(key,{favorites:new Set(['x'])});
  const first=exerciseApi.getFavorites(user);
  expect(mocks.requests.length).toBe(1);
  await exerciseApi.toggleFavorite(user,'b',false);
  expect(cacheStore.get(key)).toBeNull();
  const next=exerciseApi.getFavorites(user);
  expect(mocks.requests.length).toBe(2);
  mocks.requests[1]({data:[{exercise_id:'b'}],error:null});
  expect(await next).toEqual(['b']);
  mocks.requests[0]({data:[{exercise_id:'x'}],error:null});
  expect(await first).toEqual(['b']);
  expect(await exerciseApi.getFavorites(user)).toEqual(['b']);
  expect(JSON.parse(localStorage.getItem(`rubi_favorites_cache_${user}`)||'null')).toEqual(['b']);
});
