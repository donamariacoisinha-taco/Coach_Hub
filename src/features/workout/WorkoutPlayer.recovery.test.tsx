// @vitest-environment jsdom
import React from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import WorkoutPlayer from './WorkoutPlayer';
import {useWorkoutStore} from '../../app/store/workoutStore';
import {cacheStore} from '../../lib/cache/cacheStore';
import {SetType} from '../../types';

const h=vi.hoisted(()=>{
 const uid='qa-owner', workoutId='11111111-1111-4111-8111-111111111111', historyId='22222222-2222-4222-8222-222222222222';
 const base=(id:string,exercise_id:string,exercise_name:string,muscle_group:string)=>({id,category_id:workoutId,exercise_id,exercise_name,muscle_group,order:0,sets:2,reps:'10',weight:20,rest_time:90,default_rpe:8,sets_json:Array.from({length:2},()=>({reps:'10',weight:20,rest_time:90,rpe:8,type:'NORMAL'}))});
 return {uid,workoutId,historyId,baseRows:[base('row-a','chest-a','Supino QA','Peito')],partial:{user_id:uid,workout_id:workoutId,history_id:historyId,start_time:'2026-12-30T18:00:00Z',current_index:0,current_set:1},logs:new Map<string,any>(),save:vi.fn(),undo:vi.fn(),navigate:vi.fn(),showError:vi.fn(),offline:false};
});
vi.mock('../../lib/api/supabase',()=>({supabase:{}}));
vi.mock('../../lib/api/authApi',()=>({GUEST_USER_ID:'guest-user-id',authApi:{getUser:async()=>({id:h.uid})}}));
vi.mock('../../lib/offline/offlineQueue',()=>({offlineQueue:{getSnapshot:async()=>({queue:[],deadLetters:[]}),addToQueue:vi.fn()}}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:h.navigate,goBack:vi.fn()})}));
vi.mock('../../context/ExercisePreviewContext',()=>({useExercisePreview:()=>({openExercisePreview:vi.fn()})}));
vi.mock('../../hooks/useErrorHandler',()=>({useErrorHandler:()=>({showError:h.showError,showSuccess:vi.fn()})}));
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:async()=>[{id:'chest-a',name:'Supino QA',muscle_group:'Peito'},{id:'chest-b',name:'Supino inclinado QA',muscle_group:'Peito'},{id:'leg-a',name:'Agachamento QA',muscle_group:'Pernas'}],getFavorites:async()=>[],getPublicExercises:async()=>[{id:'chest-a',name:'Supino QA',muscle_group:'Peito'},{id:'chest-b',name:'Supino inclinado QA',muscle_group:'Peito'},{id:'leg-a',name:'Agachamento QA',muscle_group:'Pernas'}]}}));
vi.mock('../../components/VictoryScreen',()=>({VictoryScreen:()=>null}));
vi.mock('../../lib/api/workoutApi',()=>({workoutApi:new Proxy({
 getWorkoutInitData:async()=>({category:{id:h.workoutId,user_id:h.uid,name:'Ficha QA'},exercises:structuredClone(h.baseRows),partialSession:h.offline?null:h.partial,offlineFallback:h.offline}),
 getPartialSession:async()=>h.offline?null:h.partial,
 getWorkoutLogsSimple:async()=>h.offline?[]:[...h.logs.values()],
 getLastSet:async()=>null,
 getExercisePrescription:async()=>null,
 updatePartialSession:async()=>{},
 upsertPartialSession:async()=>{},
 startWorkoutHistory:async()=>{throw new Error('Não pode criar outra sessão')},
 saveSetLog:async(row:any)=>{h.save(row);h.logs.set(row.exercise_id+':'+row.set_number,row);return{error:null}},
 undoSetLog:async(history:string,user:string,exercise:string,set:number)=>{h.undo(history,user,exercise,set);h.logs.delete(exercise+':'+set);return{error:null}},
},{get(target,key){return (target as any)[key]|| (async()=>[])}})}));

beforeEach(()=>{localStorage.clear();cacheStore.clear();useWorkoutStore.getState().resetWorkout();h.logs.clear();h.offline=false;vi.clearAllMocks();localStorage.setItem('kyron:workout-player-variant:v2','new');vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});if(!Element.prototype.scrollIntoView)Element.prototype.scrollIntoView=()=>{};});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});
const renderPlayer=()=>render(<WorkoutPlayer workoutId={h.workoutId}/>);
const ready=async()=>{const button=await screen.findByRole('button',{name:'Concluir série'});await waitFor(()=>expect((button as HTMLButtonElement).disabled).toBe(false));return button;};
it('auth: Retomar recovers session list despite original server plan; offline preserves rest, values and idempotent logs',async()=>{
 renderPlayer();
 fireEvent.click(await screen.findByRole('button',{name:'Substituir exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Supino inclinado QA'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises[0]?.exercise_id).toBe('chest-b'));
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Agachamento QA'}));
 await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Séries'}),{target:{value:'2'}});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Carga (kg)'}),{target:{value:'10'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises.map(row=>row.exercise_id)).toEqual(['chest-b','leg-a']));
 const first=await ready();
 fireEvent.click(screen.getByRole('button',{name:'Aumentar carga em 2 kg'}));
 fireEvent.click(screen.getByRole('button',{name:'Aumentar repetições'}));
 fireEvent.click(first);
 await waitFor(()=>expect(h.logs.size).toBe(1));
 const recorded=[...h.logs.values()][0];
 expect(recorded.exercise_id).toBe('chest-b');
 expect(recorded.client_id).toBeTruthy();
 await screen.findByRole('heading',{name:'Ajustar próxima série 2'});
 const key='workout_continuity_state_'+h.historyId;
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(key)||'{}').setClientIds).toBeTruthy());
 expect(JSON.parse(localStorage.getItem(key)!).ownerId).toBe(h.uid);
 const rows=structuredClone(useWorkoutStore.getState().exercises);
 cleanup();cacheStore.clear('workout_init_'+h.workoutId);
 h.offline=true;
 renderPlayer();
 await screen.findByRole('heading',{name:'Ajustar próxima série 2'});
 expect(useWorkoutStore.getState().historyId).toBe(h.historyId);
 expect(useWorkoutStore.getState().exercises).toEqual(rows);
 expect(useWorkoutStore.getState().currentSet).toBe(1);
 // Remote log is reconciled on a subsequent online reload, even after global store was cleared.
 cleanup();cacheStore.clear('workout_init_'+h.workoutId);useWorkoutStore.getState().resetWorkout();h.offline=false;
 renderPlayer();
 await screen.findByRole('heading',{name:'Ajustar próxima série 2'});
 expect(useWorkoutStore.getState().exercises).toEqual(rows);
 const restored=JSON.parse(localStorage.getItem(key)!);
 expect(restored.completedSetsByExercise['0']).toEqual([0]);
 expect(restored.setClientIds[h.historyId+':chest-b:1']).toBe(recorded.client_id);
 const undo=await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(undo);await waitFor(()=>expect(h.undo).toHaveBeenCalledWith(h.historyId,h.uid,'chest-b',1));
 await ready();expect(h.logs.size).toBe(0);
 fireEvent.click(screen.getByRole('button',{name:'Concluir série'}));await waitFor(()=>expect(h.logs.size).toBe(1));
 expect([...h.logs.values()][0].client_id).toBe(recorded.client_id);
 expect(h.baseRows[0].exercise_id).toBe('chest-a');
},30000);
