// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
vi.mock('../navigation/navigation', () => ({useNavigation:()=>({navigate:vi.fn(),current:{params:{tab:'sessions'}}})}));
vi.mock('./ProgressPhotos',()=>({default:()=>null}));vi.mock('./BioReport',()=>({default:()=>null}));vi.mock('./ShareCard',()=>({default:()=>null}));
const {from}=vi.hoisted(()=>({from:vi.fn(()=>{throw new Error('guest must not access network')})}));
vi.mock('../lib/api/supabase',()=>({supabase:{from}}));
vi.mock('../lib/api/authApi',()=>({GUEST_USER_ID:'guest-user-id',authApi:{getUser:vi.fn().mockResolvedValue({id:'guest-user-id'})}}));
vi.mock('../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:vi.fn().mockResolvedValue([])}}));
vi.mock('../lib/api/profileApi',()=>({profileApi:{getProfile:vi.fn().mockResolvedValue(null)}}));
vi.mock('../lib/api/systemTemplatesApi',()=>({systemTemplatesApi:{getTemplates:vi.fn().mockResolvedValue([])}}));
import HistoryView from './HistoryView';
import {ErrorProvider} from '../hooks/useErrorHandler';
import {GUEST_DASHBOARD_KEY,deleteGuestHistoryEntry} from '../lib/guest/guestPersistence';
import {workoutApi} from '../lib/api/workoutApi';
const id='guest-completed-a', other='guest-completed-b', active='guest-active-c';
const cache='rubi_dashboard_cache_guest-user-id';
const plan={id:'w',name:'Ficha original',exercises:[{id:'set1',exercise_id:'e'}]};
const seed=()=>{
  const completed_at=new Date(Date.now()-10000).toISOString();
  const completed=(id:string,workout_name:string)=>({id,category_id:'w',workout_name,completed_at,duration_minutes:10,partial:false,workout_sets_logs:[{exercise_id:'e',exercise_name:'Supino',set_number:1,weight_achieved:20,reps_achieved:10,rpe:8}]});
  const dashboard={profile:{id:'guest-user-id'},folders:[{id:'f'}],workouts:[plan],stats:{sessions:2},history:[completed(id,'QA Supino'),completed(other,'QA Outro'),{id:active,completed_at:null}]};
  localStorage.setItem(GUEST_DASHBOARD_KEY,JSON.stringify(dashboard));localStorage.setItem(cache,JSON.stringify(dashboard));
  localStorage.setItem('guest_workout_session_w',JSON.stringify({historyId:active}));
};
const stored=()=>JSON.parse(localStorage.getItem(GUEST_DASHBOARD_KEY)!);
beforeEach(()=>{localStorage.clear();from.mockClear();seed()});afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('QA13: Histórico→Excluir→Sim Apagar removes only the guest completed entry and updates count/cache without remote calls',async()=>{
  const before=stored();render(<ErrorProvider><HistoryView/></ErrorProvider>);
  fireEvent.click(await screen.findByRole('button',{name:'Ações da sessão QA Supino'}));fireEvent.click(await screen.findByRole('button',{name:'Excluir'}));fireEvent.click(await screen.findByRole('button',{name:'Sim, Apagar'}));
  await waitFor(()=>expect(stored().history.map((row:any)=>row.id)).toEqual([other,active]));
  expect(from).not.toHaveBeenCalled();expect(stored().stats.sessions).toBe(1);expect(stored().workouts).toEqual(before.workouts);
  expect(stored().history[0]).toEqual(before.history[1]);expect(localStorage.getItem(cache)).toEqual(localStorage.getItem(GUEST_DASHBOARD_KEY));
  expect(JSON.parse(localStorage.getItem('guest_workout_session_w')!).historyId).toBe(active);
  await waitFor(()=>expect(screen.queryByText('QA Supino')).toBeNull());expect(screen.getByText('QA Outro')).toBeTruthy();
  expect(await workoutApi.countWorkoutHistory('guest-user-id')).toBe(1);
});
it('refuses missing, ambiguous and active entries without writing anything',()=>{
  const original=localStorage.getItem(GUEST_DASHBOARD_KEY);expect(()=>deleteGuestHistoryEntry('unknown')).toThrow();expect(()=>deleteGuestHistoryEntry(active)).toThrow();expect(localStorage.getItem(GUEST_DASHBOARD_KEY)).toBe(original);
  const duplicate=stored();duplicate.history.push(duplicate.history[0]);localStorage.setItem(GUEST_DASHBOARD_KEY,JSON.stringify(duplicate));
  expect(()=>deleteGuestHistoryEntry(id)).toThrow('ambígua');expect(stored().history).toHaveLength(4);
});
it('primary commit remains successful even when refreshing the secondary guest cache fails',()=>{
  const setter=Storage.prototype.setItem;vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(key,value){if(key===cache)throw new Error('cache full');return setter.call(this,key,value);});
  expect(()=>deleteGuestHistoryEntry(id)).not.toThrow();expect(stored().history.map((row:any)=>row.id)).toEqual([other,active]);expect(stored().stats.sessions).toBe(1);expect(localStorage.getItem(cache)).toBeNull();
});
