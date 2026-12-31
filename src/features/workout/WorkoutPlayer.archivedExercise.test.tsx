// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import WorkoutPlayer from './WorkoutPlayer';
import {createGuestWorkout,getGuestDashboard} from '../../lib/guest/guestPersistence';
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

const mk=(weight:number)=>({reps:'10',weight,rest_time:60,type:SetType.NORMAL,rpe:8});
const row=(id:string,name:string,weight:number)=>({exercise_id:id,exercise_name:name,muscle_group:'Peito',sets:2,reps:'10',weight,rest_time:60,sets_json:[mk(weight),mk(weight)]});
const getState=()=>useWorkoutStore.getState();
const readRecord=()=>JSON.parse(localStorage.getItem('workout_continuity_state_'+getState().historyId)||'{}');
async function completeClassic(){
 const el=await screen.findByRole('button',{name:/^CONCLUIR( SÉRIE)?$/i});
 await waitFor(()=>expect((el as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(el);
 await screen.findByRole('button',{name:'Desfazer última série'});
 await waitFor(()=>expect(readRecord().completedSetsByExercise?.[getState().currentIndex]).toEqual([0]));
}

const setup = () => {
 localStorage.setItem('kyron:workout-player-variant:v2','classic');
 const w=createGuestWorkout({name:'QA20 synthetic',exercises:[row('chest-a','Supino QA',20),row('demo','Remada QA',44),row('demo2','Agachamento QA',66)]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 return w;
};
async function panelRemove(name:string){
 fireEvent.click(screen.getByTitle('Painel de Protocolo Adaptativo'));
 await screen.findByText('Próximos exercícios');
 fireEvent.click(await screen.findByRole('button',{name:'Opções de '+name}));
 fireEvent.click(await screen.findByRole('button',{name:'Excluir Exercício'}));
}

async function finishPartial(w:any,expected:any[]){
 fireEvent.click(await screen.findByRole('button',{name:'Alternar para o player Moderno'}));
 fireEvent.click(await screen.findByRole('button',{name:'Sair ou encerrar treino'}));
 await screen.findByRole('heading',{name:'Encerrar treino?'});
 const save=screen.getByRole('button',{name:'Finalizar sessão parcial'});
 expect((save as HTMLButtonElement).disabled).toBe(false);
 fireEvent.click(save);
 await screen.findByRole('heading',{name:'Treino registrado'});
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(getGuestDashboard().history).toHaveLength(1));
 const logs=getGuestDashboard().history[0].workout_sets_logs;
 expect(logs).toHaveLength(expected.length);
 expected.forEach(row=>expect(logs).toContainEqual(expect.objectContaining(row)));
 expect(getGuestDashboard().workouts.find(x=>x.id===w.id)?.exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo','demo2']);
}
it('removing an unrelated pending exercise during rest keeps current series, timer, and undo after reload',async()=>{
 const w=setup();await completeClassic();
 const before=readRecord();
 expect(before.isResting).toBe(true);
 await panelRemove('Remada QA');
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2']));
 const after=readRecord();
 expect(after).toMatchObject({isResting:true,pendingSetToComplete:0,currentSet:1,currentIndex:0,restStartAt:before.restStartAt,restEndAt:before.restEndAt});
 expect(after.completedSetsByExercise[0]).toEqual([0]);
 expect(after.lastCompletion.row.exercise_id).toBe('chest-a');
 cleanup();getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('button',{name:'Desfazer última série'});
 expect(readRecord()).toMatchObject({isResting:true,pendingSetToComplete:0,currentSet:1,currentIndex:0,restEndAt:before.restEndAt});
 await finishPartial(w,[{exercise_id:'chest-a',weight_achieved:20,reps_achieved:10}]);
},25000);
it('archive with executed sets blocks adding/replacing that identity after recovery; can still finish valid history',async()=>{
 const w=setup();vi.stubGlobal('confirm',()=>true);
 await screen.findByRole('button',{name:'Próximo'});
 fireEvent.click(screen.getByRole('button',{name:'Próximo'}));
 await waitFor(()=>expect(getState().currentIndex).toBe(1));
 await completeClassic();
 fireEvent.click(await screen.findByRole('button',{name:/^PULAR( DESCANSO)?$/i}));
 await waitFor(()=>expect(getState().currentSet).toBe(2));
 fireEvent.click(screen.getByRole('button',{name:'Anterior'}));
 await waitFor(()=>expect(getState().currentIndex).toBe(0));
 await panelRemove('Remada QA');
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2']));
 expect(readRecord().removedExecution?.[0]?.exercise?.exercise_id).toBe('demo');
 cleanup();getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Remada QA'}));
 await waitFor(()=>expect(mocks.showError).toHaveBeenCalledWith(expect.objectContaining({message:expect.stringContaining('já tem séries realizadas')})));
 expect(screen.queryByRole('dialog',{name:'Configurar exercício para esta sessão'})).toBeNull();
 expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2']);
 // Switching modes closes the selector via remount without losing archive.
 cleanup();getState().resetWorkout();render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Substituir'}));
 fireEvent.click(await screen.findByRole('button',{name:'Costas'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Remada QA'}));
 await waitFor(()=>expect(mocks.showError).toHaveBeenCalledTimes(2));
 expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2']);
 cleanup();getState().resetWorkout();render(<WorkoutPlayer workoutId={w.id}/>);
 await finishPartial(w,[{exercise_id:'demo',weight_achieved:44,reps_achieved:10}]);
},25000);
it('removed exercise with no execution can be re-added legitimately',async()=>{
 const w=setup();await screen.findByRole('button',{name:'Próximo'});
 await panelRemove('Remada QA');
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2']));
 expect(readRecord().removedExecution).toEqual([]);
 const add=screen.getAllByRole('button',{name:'Adicionar exercício'})[0]; fireEvent.click(add);
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Remada QA'}));
 await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo2','demo']));
 expect(mocks.showError).not.toHaveBeenCalled();
},25000);
it('removing resting active exercise requires explicit decision, keeps completed set and allows undo only',async()=>{
 // Freeze only the wall clock: real async DOM timers keep working.
 const now=vi.spyOn(Date,'now').mockReturnValue(1_800_000_000_000);
 const w=setup(); await completeClassic();
 const start=readRecord().restStartAt;
 expect(start).toBe(1_800_000_000_000);
 const confirmMock=vi.fn(()=>false);vi.stubGlobal('confirm',confirmMock);
 fireEvent.click(screen.getByTitle('Painel de Protocolo Adaptativo'));
 await screen.findByRole('button',{name:'Opções de Supino QA'});
 fireEvent.click(screen.getByRole('button',{name:'Opções de Supino QA'}));
 fireEvent.click(await screen.findByRole('button',{name:'Excluir Exercício'}));
 expect(confirmMock).toHaveBeenCalledWith(expect.stringContaining('encerrar o descanso atual'));
 expect(readRecord().isResting).toBe(true);
 expect(getState().exercises).toHaveLength(3);
 // Simulate a user taking time to decide; preserve measured rest, not zero.
 now.mockReturnValue(start+1500);
 confirmMock.mockReturnValue(true);
 fireEvent.click(screen.getByRole('button',{name:'Opções de Supino QA'}));
 fireEvent.click(await screen.findByRole('button',{name:'Excluir Exercício'}));
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['demo','demo2']));
 expect(readRecord()).toMatchObject({isResting:false,pendingSetToComplete:null,currentSet:1,currentIndex:0,timeLeft:0});
 expect(readRecord().removedExecution[0].sets[0]).toMatchObject({weight:20,reps:10,set_number:1,rest_time_actual:2});
 // Undo of removal should restore the series without assigning it to Remada.
 fireEvent.click(screen.getByRole('button',{name:'Desfazer'}));
 await waitFor(()=>expect(getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-a','demo','demo2']));
 expect(readRecord().removedExecution).toEqual([]);
 expect(readRecord().completedSetsByExercise[0]).toEqual([0]);
 expect(readRecord().confirmedSets[0]).toEqual([0]);
 expect(getState().currentIndex).toBe(1);
},25000);
