// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import WorkoutPlayer from './WorkoutPlayer';
import {createGuestWorkout,getGuestDashboard,getOrCreateGuestWorkoutSession,getPendingGuestFinalization,resolveGuestFinalization,GUEST_DASHBOARD_KEY,finishGuestWorkout} from '../../lib/guest/guestPersistence';
import {useWorkoutStore} from '../../app/store/workoutStore';
import {SetType} from '../../types';
const mocks=vi.hoisted(()=>({navigate:vi.fn(),goBack:vi.fn(),showError:vi.fn(),showSuccess:vi.fn(),preview:vi.fn()}));
vi.mock('../../lib/api/supabase',()=>({supabase:{}}));
vi.mock('../../lib/offline/offlineQueue',()=>({offlineQueue:{}}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:mocks.navigate,goBack:mocks.goBack})}));
vi.mock('../../context/ExercisePreviewContext',()=>({useExercisePreview:()=>({openExercisePreview:mocks.preview})}));
vi.mock('../../hooks/useErrorHandler',()=>({useErrorHandler:()=>({showError:mocks.showError,showSuccess:mocks.showSuccess})}));
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:async()=>[{id:'demo',name:'Remada QA',muscle_group:'Costas'},{id:'demo2',name:'Agachamento QA',muscle_group:'Pernas'}],getFavorites:async()=>['back-fav'],getPublicExercises:async()=>[{id:'demo',name:'Remada QA',muscle_group:'Costas'},{id:'demo2',name:'Agachamento QA',muscle_group:'Pernas'},{id:'chest-a',name:'Supino QA',muscle_group:'Peito',movement_pattern:'push'},{id:'chest-b',name:'Supino inclinado QA',muscle_group:'Peito',movement_pattern:'push'},{id:'back-fav',name:'Puxada favorita QA',muscle_group:'Costas',movement_pattern:'pull'},{id:'back-other',name:'Remada alternativa QA',muscle_group:'Costas',movement_pattern:'pull'}]}}));
vi.mock('../../components/VictoryScreen',()=>({VictoryScreen:()=>null}));
beforeEach(()=>{localStorage.clear();useWorkoutStore.getState().resetWorkout();vi.clearAllMocks();localStorage.setItem('kyron:workout-player-variant:v2','new');vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});if(!Element.prototype.scrollIntoView)Element.prototype.scrollIntoView=()=>{}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});
const mk={reps:'10',weight:20,rest_time:1,type:SetType.NORMAL,rpe:8};
const make=(two=true)=>createGuestWorkout({name:'QA11 synthetic',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:2,reps:'10',weight:20,rest_time:1,sets_json:[mk,mk]},...(two?[{exercise_id:'demo2',exercise_name:'Agachamento QA',sets:2,reps:'10',weight:20,rest_time:1,sets_json:[mk,mk]}]:[])]});
async function openOneSet(w:any){
 render(<WorkoutPlayer workoutId={w.id}/>);
 const complete=await screen.findByRole('button',{name:'Concluir série'});
 await waitFor(()=>expect(!(complete as HTMLButtonElement).disabled).toBe(true));
 fireEvent.click(complete);
 await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 await screen.findByRole('heading',{name:'Encerrar treino?'});
 expect(screen.getByTestId('final-volume').textContent).toBe('200 kg');
}
it('QA11 zero sets: no save, continue returns to active session; discard leaves zero histories',async()=>{
 const w=make();
 render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Sair ou encerrar treino'}));
 expect((await screen.findByRole('button',{name:'Finalizar sessão parcial'}) as HTMLButtonElement).disabled).toBe(true);
 expect(screen.getByTestId('final-volume').textContent).toBe('0 kg');
 expect(screen.getByText('Indisponível')).toBeTruthy();
 expect(screen.getByText('Sem comparação equivalente disponível.')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Continuar treino'}));
 await screen.findByRole('button',{name:'Concluir série'});
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 fireEvent.click(screen.getByRole('button',{name:'Descartar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar descarte'}));
 await waitFor(()=>expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);
it('QA11 revision invalid then correct; save as new preserves original and completed amount',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 const reps=await screen.findByRole('spinbutton',{name:'Remada QA série 1: Repetições'});
 fireEvent.change(reps,{target:{value:'0'}});
 expect((screen.getByRole('button',{name:'Salvar correções'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(reps,{target:{value:'11'}});
 expect(screen.getByTestId('review-volume').textContent).toBe('220 kg');
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 expect(screen.getByTestId('final-volume').textContent).toBe('220 kg');
 fireEvent.click(screen.getByRole('button',{name:'Remover séries pendentes de Agachamento QA do treino de hoje'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises).toHaveLength(1));
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('radio',{name:/Salvar como nova ficha/}));
 fireEvent.change(screen.getByRole('textbox',{name:'Nome da nova ficha'}),{target:{value:'   '}});
 expect((screen.getByRole('button',{name:'Confirmar escolha'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.change(screen.getByRole('textbox',{name:'Nome da nova ficha'}),{target:{value:'QA11 nova'}});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(getGuestDashboard().workouts.find(x=>x.name==='QA11 nova')).toBeTruthy());
 const d=getGuestDashboard();
 expect(d.history).toHaveLength(1);expect(d.history[0].total_volume).toBe(220);expect(d.history[0].workout_sets_logs).toHaveLength(1);
 expect(d.workouts.find(x=>x.id===w.id)?.exercises.map(x=>x.exercise_id)).toEqual(['demo','demo2']);
 expect(d.workouts.find(x=>x.id===w.id)?.exercises[0].sets_json?.[0].reps).toBe('10');
 expect(d.workouts.find(x=>x.name==='QA11 nova')?.exercises.map(x=>x.exercise_id)).toEqual(['demo','demo2']);
},20000);
it('QA11 update existing with temporary removal preserves pending exercise and planned sets',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Remover séries pendentes de Agachamento QA do treino de hoje'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises).toHaveLength(1));
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 fireEvent.change(await screen.findByRole('spinbutton',{name:'Remada QA série 1: Carga (kg)'}),{target:{value:'24'}});
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('radio',{name:/Atualizar ficha/}));
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(getGuestDashboard().workouts.find(x=>x.id===w.id)?.exercises[0].sets_json?.[0].weight).toBe(24));
 const d=getGuestDashboard();expect(d.history).toHaveLength(1);
 expect(d.workouts.find(x=>x.id===w.id)?.exercises.map(x=>x.exercise_id)).toEqual(['demo','demo2']);
 expect(d.workouts.find(x=>x.id===w.id)?.exercises[0].sets_json?.[1].weight).toBe(20);
},20000);
it('QA11 retry after cache write failure must not duplicate committed history',async()=>{
 const w=make();await openOneSet(w);
 const original=Storage.prototype.setItem;let simulated=false;
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){
   if(!simulated&&key.startsWith('rubi_dashboard_cache_')&&JSON.parse(value)?.history?.length===1){simulated=true;throw new Error('QA synthetic cache write failure after primary history commit');}
   return original.call(this,key,value);
 });
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(simulated).toBe(true);
 expect(mocks.showError).not.toHaveBeenCalled();
 expect(getGuestDashboard().history).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getPendingGuestFinalization(w.id)).toBeNull();
},20000);
it('QA11 correction persists across continuation and reload, completed and later sets remain distinct',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 fireEvent.change(await screen.findByRole('spinbutton',{name:'Remada QA série 1: Carga (kg)'}),{target:{value:'24'}});
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 expect(screen.getByTestId('final-volume').textContent).toBe('240 kg');
 fireEvent.click(screen.getByRole('button',{name:'Continuar treino'}));
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 expect(screen.getByTestId('final-volume').textContent).toBe('240 kg');
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(getGuestDashboard().history).toHaveLength(1));
 expect(getGuestDashboard().history[0].workout_sets_logs[0].weight_achieved).toBe(24);
},20000);
it('QA11 post-save reload recovers pending template choice without starting a second session',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 fireEvent.change(await screen.findByRole('spinbutton',{name:'Remada QA série 1: Carga (kg)'}),{target:{value:'24'}});
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(getGuestDashboard().history).toHaveLength(1);
 const oldSession=getGuestDashboard().history[0].guest_session_id;
 expect(localStorage.getItem('guest_workout_session_'+w.id)).toBeNull();
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(screen.getByTestId('final-volume').textContent).toBe('240 kg');
 expect((screen.getByRole('radio',{name:/Manter apenas no histórico/}) as HTMLInputElement).checked).toBe(true);
 expect(localStorage.getItem('guest_workout_session_'+w.id)).toBeNull();
 // Confirm a choice after reload; the same primary transaction resolves it.
 fireEvent.click(screen.getByRole('radio',{name:/Atualizar ficha/}));
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getGuestDashboard().workouts.find(x=>x.id===w.id)?.exercises[0].sets_json?.[0].weight).toBe(24);
 expect(getPendingGuestFinalization(w.id)).toBeNull();
 // Deliberately retain the Zustand state from the preceding session.
 cleanup();
 render(<WorkoutPlayer workoutId={w.id}/>);
 const complete=await screen.findByRole('button',{name:'Concluir série'});
 await waitFor(()=>expect(!(complete as HTMLButtonElement).disabled).toBe(true));
 const nextSession=getOrCreateGuestWorkoutSession(w.id).sessionId;
 expect(nextSession).not.toBe(oldSession);
 fireEvent.click(complete);
 await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 const saved=getGuestDashboard().history;
 expect(saved).toHaveLength(2);
 expect(new Set(saved.map(row=>row.guest_session_id)).size).toBe(2);
 expect(new Set(saved.map(row=>row.id)).size).toBe(2);
},20000);

it('QA12 clone after secondary cache failure and double press creates one independent ficha',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 const pending=getPendingGuestFinalization(w.id)!;
 fireEvent.click(screen.getByRole('radio',{name:/Salvar como nova ficha/}));
 fireEvent.change(screen.getByRole('textbox',{name:'Nome da nova ficha'}),{target:{value:'QA12 Nova'}});
 const original=Storage.prototype.setItem;let simulated=false;
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){
   if(!simulated&&key.startsWith('rubi_dashboard_cache_')&&JSON.parse(value)?.workouts?.some((x:any)=>x.name==='QA12 Nova')){simulated=true;throw new Error('QA12 synthetic cache failure after clone')}
   return original.call(this,key,value);
 });
 const confirm=screen.getByRole('button',{name:'Confirmar escolha'});
 act(()=>{confirm.click();confirm.click()});
 expect(simulated).toBe(true);
 expect(mocks.showError).not.toHaveBeenCalled();
 const d=getGuestDashboard();
 expect(d.workouts.filter(x=>x.name==='QA12 Nova')).toHaveLength(1);
 expect(d.history).toHaveLength(1);expect(d.stats.sessions).toBe(1);
 expect(getPendingGuestFinalization(w.id)).toBeNull();
 // Storage layer independently handles a stale caller after UI is gone.
 expect(resolveGuestFinalization(w.id,pending.sessionId,'new','QA12 Nova')).toBe('new');
 expect(getGuestDashboard().workouts.filter(x=>x.name==='QA12 Nova')).toHaveLength(1);
},20000);

it('primary failure does not falsely save; retry commits exactly one session',async()=>{
 const w=make();await openOneSet(w);
 const original=Storage.prototype.setItem;let simulated=false;
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){
   if(!simulated&&key===GUEST_DASHBOARD_KEY&&JSON.parse(value)?.history?.length===1){simulated=true;throw new Error('QA primary commit blocked')}
   return original.call(this,key,value);
 });
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await waitFor(()=>expect(mocks.showError).toHaveBeenCalled());
 expect(simulated).toBe(true);expect(getGuestDashboard().history).toHaveLength(0);
 const retry=screen.getByRole('button',{name:'Finalizar sessão parcial'});
 await waitFor(()=>expect(!(retry as HTMLButtonElement).disabled).toBe(true));fireEvent.click(retry);
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getGuestDashboard().stats.sessions).toBe(1);
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 expect(getPendingGuestFinalization(w.id)).toBeNull();
},20000);

it('primary choice failure leaves pending decision and original history; retry clones once',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('radio',{name:/Salvar como nova ficha/}));
 fireEvent.change(screen.getByRole('textbox',{name:'Nome da nova ficha'}),{target:{value:'QA11 clone retry'}});
 const original=Storage.prototype.setItem;let simulated=false;
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){
   if(!simulated&&key===GUEST_DASHBOARD_KEY&&JSON.parse(value)?.workouts?.some((x:any)=>x.name==='QA11 clone retry')){simulated=true;throw new Error('QA choice commit blocked')}
   return original.call(this,key,value);
 });
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(mocks.showError).toHaveBeenCalled());
 expect(simulated).toBe(true);expect(getGuestDashboard().history).toHaveLength(1);
 expect(getGuestDashboard().workouts).toHaveLength(1);
 expect(getPendingGuestFinalization(w.id)).toBeTruthy();
 const retry=screen.getByRole('button',{name:'Confirmar escolha'});
 await waitFor(()=>expect(!(retry as HTMLButtonElement).disabled).toBe(true));fireEvent.click(retry);
 expect(getGuestDashboard().workouts.filter(x=>x.name==='QA11 clone retry')).toHaveLength(1);
 expect(getPendingGuestFinalization(w.id)).toBeNull();
},20000);

it('new session after confirmed choice cannot inherit previous completed performance even with retained player store',async()=>{
 const w=make();await openOneSet(w);
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 fireEvent.change(await screen.findByRole('spinbutton',{name:'Remada QA série 1: Carga (kg)'}),{target:{value:'24'}});
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 // Simulate closure without Victory onDone resetting Zustand.
 const oldSession=getGuestDashboard().history[0].guest_session_id;
 cleanup();
 render(<WorkoutPlayer workoutId={w.id}/>);
 const complete=await screen.findByRole('button',{name:'Concluir série'});
 await waitFor(()=>expect(!(complete as HTMLButtonElement).disabled).toBe(true));
 expect(getOrCreateGuestWorkoutSession(w.id).sessionId).not.toBe(oldSession);
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 expect(screen.getByTestId('final-volume').textContent).toBe('0 kg');
 expect((screen.getByRole('button',{name:'Finalizar sessão parcial'}) as HTMLButtonElement).disabled).toBe(true);
 expect(getGuestDashboard().history).toHaveLength(1);
},20000);

it('primary write followed by an exception is verified, and interrupted draft cleanup remains recoverable',async()=>{
 const w=make();await openOneSet(w);
 const originalSet=Storage.prototype.setItem,originalRemove=Storage.prototype.removeItem;
 let afterCommit=false,cleanupFailed=false;
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(function(this:Storage,key:string,value:string){
   originalSet.call(this,key,value);
   if(!afterCommit&&key===GUEST_DASHBOARD_KEY&&JSON.parse(value)?.history?.length===1){afterCommit=true;throw new Error('QA exception after primary commit')}
 });
 vi.spyOn(Storage.prototype,'removeItem').mockImplementation(function(this:Storage,key:string){
   if(!cleanupFailed&&key==='workout_session_temp_'+w.id){cleanupFailed=true;throw new Error('QA draft cleanup interrupted')}
   return originalRemove.call(this,key);
 });
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(afterCommit&&cleanupFailed).toBe(true);
 expect(mocks.showError).not.toHaveBeenCalled();
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(localStorage.getItem('guest_workout_session_'+w.id)).not.toBeNull();
 cleanup();render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 expect(localStorage.getItem('guest_workout_session_'+w.id)).toBeNull();
 expect(getGuestDashboard().history).toHaveLength(1);
},20000);

it('stale finish retry cannot remove a newer draft or touch another workout',()=>{
 const a=make(),b=make();
 const sessionA=getOrCreateGuestWorkoutSession(a.id),sessionB=getOrCreateGuestWorkoutSession(b.id);
 const result={duration_seconds:70,performance:{0:[{weight:20,reps:10}]}};
 expect(()=>finishGuestWorkout(a.id,{...result,guestSessionId:sessionB.sessionId})).toThrow();
 expect(getGuestDashboard().history).toHaveLength(0);
 finishGuestWorkout(a.id,{...result,guestSessionId:sessionA.sessionId});
 const nextA=getOrCreateGuestWorkoutSession(a.id);
 expect(nextA.sessionId).not.toBe(sessionA.sessionId);
 finishGuestWorkout(a.id,{...result,guestSessionId:sessionA.sessionId});
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getOrCreateGuestWorkoutSession(a.id).sessionId).toBe(nextA.sessionId);
 expect(getOrCreateGuestWorkoutSession(b.id).sessionId).toBe(sessionB.sessionId);
});

it('discard then re-enter same ficha creates a fresh identity and can save',async()=>{
 const w=make();
 render(<WorkoutPlayer workoutId={w.id}/>);
 const start=await screen.findByRole('button',{name:'Concluir série'});
 await waitFor(()=>expect(!(start as HTMLButtonElement).disabled).toBe(true));
 const discarded=getOrCreateGuestWorkoutSession(w.id).sessionId;
 fireEvent.click(screen.getByRole('button',{name:'Sair ou encerrar treino'}));
 fireEvent.click(screen.getByRole('button',{name:'Descartar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar descarte'}));
 await waitFor(()=>expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
 cleanup();
 await openOneSet(w);
 expect(getOrCreateGuestWorkoutSession(w.id).sessionId).not.toBe(discarded);
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getGuestDashboard().history[0].guest_session_id).not.toBe(discarded);
},20000);
