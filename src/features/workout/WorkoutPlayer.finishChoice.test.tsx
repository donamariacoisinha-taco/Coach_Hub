// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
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
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:async()=>[{id:'demo',name:'Remada QA',muscle_group:'Costas'}],getFavorites:async()=>[],getPublicExercises:async()=>[]}}));
vi.mock('../../components/VictoryScreen',()=>({VictoryScreen:()=>null}));
beforeEach(()=>{localStorage.clear();useWorkoutStore.getState().resetWorkout();vi.clearAllMocks();localStorage.setItem('kyron:workout-player-variant:v2','new');vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});if(!Element.prototype.scrollIntoView)Element.prototype.scrollIntoView=()=>{}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});
async function reachFinish(){
 const w=createGuestWorkout({name:'QA finalização local',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:1,reps:'10',weight:20,rest_time:1,sets_json:[{reps:'10',weight:20,rest_time:1,type:SetType.NORMAL,rpe:8}]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 const finish=await screen.findByRole('button',{name:'Finalizar treino'}, {timeout:5000});
 await waitFor(()=>{expect((finish as HTMLButtonElement).disabled).toBe(false);expect(useWorkoutStore.getState().historyId).toBeTruthy()});
 await new Promise(resolve=>setTimeout(resolve,250));
 fireEvent.click(finish);
 const rest=screen.queryByRole('button',{name:'Pular descanso'});
 if(rest){fireEvent.click(rest);}
 await screen.findByRole('heading',{name:'Treino encerrado'},{timeout:5000});
 expect(getGuestDashboard().history).toHaveLength(0);
 return w;
}
it('última série exige escolha antes de persistir; descartar não cria histórico',async()=>{
 await reachFinish();fireEvent.click(screen.getByRole('button',{name:'Descartar'}));
 await waitFor(()=>expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));expect(getGuestDashboard().history).toHaveLength(0);
},15000);
it('salvar grava a sessão exatamente depois da escolha e somente as séries registradas',async()=>{
 await reachFinish();fireEvent.click(screen.getByRole('button',{name:'Salvar e Sair'}));
 await waitFor(()=>expect(getGuestDashboard().history).toHaveLength(1));const history=getGuestDashboard().history[0];
 expect(history.workout_sets_logs).toHaveLength(1);expect(history.workout_sets_logs[0]).toMatchObject({exercise_id:'demo',weight_achieved:20,reps_achieved:10});
},15000);

it('reabrir o jogador durante a escolha continua sem gravar sessão e mantém a decisão explícita',async()=>{
 const w=await reachFinish();cleanup();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('heading',{name:'Treino encerrado'},{timeout:5000});
 expect(getGuestDashboard().history).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Descartar'}));
 await waitFor(()=>expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);
