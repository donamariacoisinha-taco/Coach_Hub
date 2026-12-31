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
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:async()=>[{id:'demo',name:'Remada QA',muscle_group:'Costas'},{id:'demo2',name:'Agachamento QA',muscle_group:'Pernas'}],getFavorites:async()=>['back-fav'],getPublicExercises:async()=>[{id:'demo',name:'Remada QA',muscle_group:'Costas'},{id:'demo2',name:'Agachamento QA',muscle_group:'Pernas'},{id:'chest-a',name:'Supino QA',muscle_group:'Peito',movement_pattern:'push'},{id:'chest-b',name:'Supino inclinado QA',muscle_group:'Peito',movement_pattern:'push'},{id:'back-fav',name:'Puxada favorita QA',muscle_group:'Costas',movement_pattern:'pull'},{id:'back-other',name:'Remada alternativa QA',muscle_group:'Costas',movement_pattern:'pull'}]}}));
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
 await waitFor(()=>expect((screen.getByRole('button',{name:'Salvar e Sair'}) as HTMLButtonElement).disabled).toBe(false));
 expect(getGuestDashboard().history).toHaveLength(0);
 return w;
}
it('última série exige escolha antes de persistir; descartar não cria histórico',async()=>{
 await reachFinish();fireEvent.click(screen.getByRole('button',{name:'Descartar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar descarte'}));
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
 await waitFor(()=>expect((screen.getByRole('button',{name:'Salvar e Sair'}) as HTMLButtonElement).disabled).toBe(false));
 expect(getGuestDashboard().history).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Descartar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar descarte'}));
 await waitFor(()=>expect(mocks.navigate).toHaveBeenCalledWith('dashboard'));
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);

it('desfaz a série terminal antes de salvar e permite concluir novamente, sem duplicar histórico',async()=>{
 await reachFinish();const undo=screen.getByRole('button',{name:'Desfazer última série'});
 await waitFor(()=>expect((undo as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(undo);await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Escolha de finalização'})).toBeNull());
 expect(getGuestDashboard().history).toHaveLength(0);
 const finish=await screen.findByRole('button',{name:'Finalizar treino'});await waitFor(()=>expect((finish as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(finish);const rest=await screen.findByRole('button',{name:'Pular descanso'});fireEvent.click(rest);
 await screen.findByRole('heading',{name:'Treino encerrado'},{timeout:5000});
 await waitFor(()=>expect((screen.getByRole('button',{name:'Salvar e Sair'}) as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(screen.getByRole('button',{name:'Salvar e Sair'}));
 await waitFor(()=>expect(getGuestDashboard().history).toHaveLength(1));expect(getGuestDashboard().history[0].workout_sets_logs).toHaveLength(1);
},20000);
for(const variant of ['new','classic']){
 it('adiciona exercício configurado na sessão sem alterar a posição usando '+variant,async()=>{
  localStorage.setItem('kyron:workout-player-variant:v2',variant);
  const w=createGuestWorkout({name:'QA adicionar',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8},{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8}]}]});
  render(<WorkoutPlayer workoutId={w.id}/>);
  const add=await screen.findByRole('button',{name:'Adicionar exercício'},{timeout:5000});fireEvent.click(add);
  const option=await screen.findByRole('button',{name:'Selecionar Agachamento QA'},{timeout:5000});fireEvent.click(option);
  const modal=await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'},{timeout:5000});
  expect(modal).toBeTruthy();
  fireEvent.change(screen.getByRole('spinbutton',{name:'Séries'}),{target:{value:'4'}});
  fireEvent.change(screen.getByRole('spinbutton',{name:'Repetições'}),{target:{value:'8'}});
  fireEvent.change(screen.getByRole('spinbutton',{name:'Carga (kg)'}),{target:{value:'10'}});
  fireEvent.change(screen.getByRole('spinbutton',{name:'Descanso (s)'}),{target:{value:'45'}});
  fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
  await waitFor(()=>expect(useWorkoutStore.getState().exercises).toHaveLength(2));
  expect(useWorkoutStore.getState().currentIndex).toBe(0);
  expect(useWorkoutStore.getState().exercises[1]).toMatchObject({exercise_id:'demo2',sets:4,reps:'8',weight:10,rest_time:45});
  expect(useWorkoutStore.getState().exercises[1].sets_json).toHaveLength(4);
  expect(getGuestDashboard().history).toHaveLength(0);
 },15000);
}
it('ajusta o descanso no moderno em quinze segundos e desfaz a série sem alterar a anterior',async()=>{
 const w=createGuestWorkout({name:'QA descanso',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8},{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8}]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 const complete=await screen.findByRole('button',{name:'Concluir série'},{timeout:5000});await waitFor(()=>{expect((complete as HTMLButtonElement).disabled).toBe(false);expect(useWorkoutStore.getState().historyId).toBeTruthy()});await new Promise(resolve=>setTimeout(resolve,250));fireEvent.click(complete);
 const plus=await screen.findByRole('button',{name:'Aumentar descanso em 15 segundos'});fireEvent.click(plus);
 expect(screen.getByText(/^1:1[45]$/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Reduzir descanso em 15 segundos'}));expect(screen.getByText(/^(1:00|0:59)$/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'Desfazer última série'}));await screen.findByRole('button',{name:'Concluir série'});
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);

it('edita carga, reps e esforço da série atual e, durante descanso, somente da próxima',async()=>{
 const w=createGuestWorkout({name:'QA controles',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8},{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8}]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 const increase=await screen.findByRole('button',{name:'Aumentar carga em 2 kg'});await waitFor(()=>{expect((increase as HTMLButtonElement).disabled).toBe(false);expect(useWorkoutStore.getState().historyId).toBeTruthy()});await new Promise(resolve=>setTimeout(resolve,250));
 fireEvent.click(increase);fireEvent.click(screen.getByRole('button',{name:'Aumentar repetições'}));fireEvent.change(screen.getByRole('slider',{name:'Esforço percebido de 1 a 10'}),{target:{value:'7'}});
 await waitFor(()=>expect(useWorkoutStore.getState().exercises[0].sets_json?.[0]).toMatchObject({weight:22,reps:'11',rpe:7}));
 fireEvent.click(screen.getByRole('button',{name:'Concluir série'}));
 await screen.findByRole('heading',{name:'Ajustar próxima série 2'});
 fireEvent.click(screen.getByRole('button',{name:'Aumentar carga em 2 kg'}));
 fireEvent.click(screen.getByRole('button',{name:'Aumentar repetições'}));
 fireEvent.click(screen.getByRole('button',{name:'RPE 9'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises[0].sets_json?.[1]).toMatchObject({weight:22,reps:'11',rpe:9}));
 expect(useWorkoutStore.getState().exercises[0].sets_json?.[0]).toMatchObject({weight:22,reps:'11',rpe:7});
 fireEvent.click(screen.getByRole('button',{name:'Desfazer última série'}));await screen.findByRole('button',{name:'Concluir série'});
 expect(useWorkoutStore.getState().exercises[0].sets_json?.[1]).toMatchObject({weight:22,reps:'11',rpe:9});
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);

it('tocar Costas substitui a recomendação inicial de Peito e prioriza favoritos deste grupo',async()=>{
 const w=createGuestWorkout({name:'QA substituir',exercises:[{exercise_id:'chest-a',exercise_name:'Supino QA',muscle_group:'Peito',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8},{reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8}]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 const replace=await screen.findByRole('button',{name:'Substituir exercício'});fireEvent.click(replace);
 await screen.findByRole('button',{name:'Selecionar Supino inclinado QA'});
 const costas=await screen.findByRole('button',{name:'Costas'});fireEvent.click(costas);
 const favorite=await screen.findByRole('button',{name:'Selecionar Puxada favorita QA'});
 expect(screen.queryByRole('button',{name:'Selecionar Supino inclinado QA'})).toBeNull();
 const other=await screen.findByRole('button',{name:'Selecionar Remada alternativa QA'});
 expect(favorite.compareDocumentPosition(other)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
},15000);

it('retoma o plano executado após fechar/reabrir, com substituição, novo exercício, descanso e desfazer preservados',async()=>{
 const mkSet={reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8};
 const w=createGuestWorkout({name:'QA retomar',exercises:[{exercise_id:'chest-a',exercise_name:'Supino QA',muscle_group:'Peito',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[mkSet,mkSet]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Substituir exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Supino inclinado QA'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises[0]?.exercise_id).toBe('chest-b'));
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Agachamento QA'}));
 await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Séries'}),{target:{value:'2'}});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Repetições'}),{target:{value:'8'}});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Carga (kg)'}),{target:{value:'10'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises.map(row=>row.exercise_id)).toEqual(['chest-b','demo2']));
 const complete=await screen.findByRole('button',{name:'Concluir série'});await waitFor(()=>expect((complete as HTMLButtonElement).disabled).toBe(false));
 await new Promise(resolve=>setTimeout(resolve,250));
 fireEvent.click(complete);
 await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(screen.getByRole('button',{name:'Aumentar descanso em 15 segundos'}));
 const historyId=useWorkoutStore.getState().historyId!;
 const key='workout_continuity_state_'+historyId;
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(key)||'{}').lastCompletion?.row?.exercise_id).toBe('chest-b'));
 const rows=useWorkoutStore.getState().exercises;
 const before=JSON.parse(localStorage.getItem(key)!);
 expect(before.exerciseSnapshot.map((row:any)=>row.exercise_id)).toEqual(['chest-b','demo2']);
 expect(before.isResting).toBe(true);
 expect(before.pendingSetToComplete).toBe(0);
 // Simulates interruption after persistent draft was committed, without using the original template.
 cleanup();useWorkoutStore.getState().resetWorkout();
 // The per-history snapshot is enough even if the global persisted store is absent.
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('heading',{name:'Ajustar próxima série 2'});
 await screen.findByRole('button',{name:'Desfazer última série'});
 expect(useWorkoutStore.getState().historyId).toBe(historyId);
 expect(useWorkoutStore.getState().currentSet).toBe(1);
 expect(useWorkoutStore.getState().exercises).toEqual(rows);
 const recovered=JSON.parse(localStorage.getItem(key)!);
 expect(recovered.isResting).toBe(true);
 expect(recovered.completedSetsByExercise['0']).toEqual([0]);
 expect(recovered.timeLeft).toBeGreaterThan(60);
 expect(getGuestDashboard().workouts[0].exercises.map((row:any)=>row.exercise_id)).toEqual(['chest-a']);
 expect(getGuestDashboard().history).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Desfazer última série'}));await screen.findByRole('button',{name:'Concluir série'});
 expect(useWorkoutStore.getState().exercises.map(row=>row.exercise_id)).toEqual(['chest-b','demo2']);
 expect(getGuestDashboard().history).toHaveLength(0);
},20000);

it('retoma no clássico a mesma fila alterada e mantém a conclusão/descanso recuperados',async()=>{
 const mkSet={reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8};
 const w=createGuestWorkout({name:'QA clássico retomada',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',muscle_group:'Costas',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[mkSet,mkSet]}]});
 localStorage.setItem('kyron:workout-player-variant:v2','classic');
 render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar exercício'}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Agachamento QA'}));
 await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Séries'}),{target:{value:'2'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises.map(row=>row.exercise_id)).toEqual(['demo','demo2']));
 const complete=await screen.findByRole('button',{name:/^CONCLUIR( SÉRIE)?$/i});
 await waitFor(()=>expect((complete as HTMLButtonElement).disabled).toBe(false));
 await new Promise(resolve=>setTimeout(resolve,250));fireEvent.click(complete);
 await screen.findByRole('button',{name:'Desfazer última série'});
 const key='workout_continuity_state_'+useWorkoutStore.getState().historyId;
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(key)||'{}').isResting).toBe(true));
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('button',{name:'Desfazer última série'});
 expect(useWorkoutStore.getState().exercises.map(row=>row.exercise_id)).toEqual(['demo','demo2']);
 expect(useWorkoutStore.getState().currentSet).toBe(1);
 expect(JSON.parse(localStorage.getItem(key)!).completedSetsByExercise['0']).toEqual([0]);
 fireEvent.click(screen.getByRole('button',{name:'Desfazer última série'}));
 await screen.findByRole('button',{name:/^CONCLUIR( SÉRIE)?$/i});
 expect(getGuestDashboard().history).toHaveLength(0);
},20000);

it('reabrir a decisão final permite desfazer a última série persistida sem criar outro histórico',async()=>{
 const w=await reachFinish(),historyId=useWorkoutStore.getState().historyId;
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('heading',{name:'Treino encerrado'});
 expect(useWorkoutStore.getState().historyId).toBe(historyId);
 const undo=await screen.findByRole('button',{name:'Desfazer última série'});
 fireEvent.click(undo);
 await screen.findByRole('button',{name:'Finalizar treino'});
 expect(getGuestDashboard().history).toHaveLength(0);
},15000);

it('Clássico: resumo único acima das séries acompanha edição, confirmação, recuperação e desfazer',async()=>{
 const mk={reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8};
 const w=createGuestWorkout({name:'QA volume compacto',exercises:[{exercise_id:'demo',exercise_name:'Remada QA',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[mk,mk]}]});
 localStorage.setItem('kyron:workout-player-variant:v2','classic');
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByText('Atual (prévia) 200 kg');
 expect(screen.getAllByTestId('current-series-volume')).toHaveLength(1);
 const summary=screen.getByTestId('current-series-volume');
 const field=screen.getByRole('textbox',{name:'Carga da série 1, em kg'});
 expect(summary.compareDocumentPosition(field)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.getByText('Sem série equivalente no último treino')).toBeTruthy();
 expect(document.querySelector('[data-volume-bar]')).toBeNull();
 fireEvent.change(field,{target:{value:'24'}});
 expect(screen.getByText('Atual (prévia) 240 kg')).toBeTruthy();
 fireEvent.blur(field);
 const next=screen.getByRole('textbox',{name:'Carga da série 2, em kg'});
 fireEvent.change(next,{target:{value:'30'}});fireEvent.blur(next);
 expect(screen.getByText('Atual (prévia) 240 kg')).toBeTruthy();
 const complete=await screen.findByRole('button',{name:/^CONCLUIR( SÉRIE)?$/i});
 await waitFor(()=>expect((complete as HTMLButtonElement).disabled).toBe(false));
 fireEvent.click(complete);await screen.findByText('Atual 240 kg');
 expect(screen.queryByText(/Atual \(prévia\)/)).toBeNull();
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByText('Atual 240 kg');
 expect(screen.getAllByTestId('current-series-volume')).toHaveLength(1);
 fireEvent.click(await screen.findByRole('button',{name:'Desfazer última série'}));
 await screen.findByText('Atual (prévia) 240 kg');
 expect(getGuestDashboard().history).toHaveLength(0);
},20000);

it('substitui A por B, retoma, remove pendência só de hoje, corrige 200 para 220, grava uma vez e preserva a ficha',async()=>{
 const mk={reps:'10',weight:20,rest_time:60,type:SetType.NORMAL,rpe:8};
 const w=createGuestWorkout({name:'QA revisão segura',exercises:[
  {exercise_id:'chest-a',exercise_name:'Supino QA',muscle_group:'Peito',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[mk,mk]},
  {exercise_id:'demo2',exercise_name:'Agachamento QA',muscle_group:'Pernas',sets:2,reps:'10',weight:20,rest_time:60,sets_json:[mk,mk]}]});
 render(<WorkoutPlayer workoutId={w.id}/>);
 fireEvent.click(await screen.findByRole('button',{name:'Substituir exercício'}));fireEvent.click(await screen.findByRole('button',{name:'Selecionar Supino inclinado QA'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises[0]?.exercise_id).toBe('chest-b'));
 await waitFor(()=>expect(useWorkoutStore.getState().historyId).toBeTruthy());
 // Replacement uses its own history/default; actual values are entered via real controls.
 const up=await screen.findByRole('button',{name:'Aumentar carga em 2 kg'});
 await waitFor(()=>expect((up as HTMLButtonElement).disabled).toBe(false));
 const current=Number(useWorkoutStore.getState().exercises[0].sets_json?.[0]?.weight||0);
 for(let i=current;i<20;i+=2)fireEvent.click(up);
 const down=screen.getByRole('button',{name:'Reduzir repetições'});const reps=Number(useWorkoutStore.getState().exercises[0].sets_json?.[0]?.reps||12);
 for(let i=reps;i>10;i--)fireEvent.click(down);
 expect(useWorkoutStore.getState().exercises[0].sets_json?.[0]).toMatchObject({weight:20,reps:'10'});
 fireEvent.click(screen.getByRole('button',{name:'Concluir série'}));
 await screen.findByRole('button',{name:'Desfazer última série'});
 const historyId=useWorkoutStore.getState().historyId;
 const key='workout_continuity_state_'+historyId;
 await waitFor(()=>expect(JSON.parse(localStorage.getItem(key)||'{}').completedSetsByExercise['0']).toEqual([0]));
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('button',{name:'Desfazer última série'});
 expect(useWorkoutStore.getState().historyId).toBe(historyId);
 fireEvent.click(await screen.findByRole('button',{name:'Sair ou encerrar treino'}));
 await screen.findByRole('heading',{name:'Encerrar treino?'});
 expect(screen.getByTestId('final-volume').textContent).toBe('200 kg');
 fireEvent.click(screen.getByRole('button',{name:'Remover séries pendentes de Agachamento QA do treino de hoje'}));
 await waitFor(()=>expect(useWorkoutStore.getState().exercises.map(e=>e.exercise_id)).toEqual(['chest-b']));
 expect(screen.getByTestId('final-volume').textContent).toBe('200 kg');
 fireEvent.click(screen.getByRole('button',{name:'Revisar séries concluídas'}));
 const field=await screen.findByRole('spinbutton',{name:'Supino inclinado QA série 1: Carga (kg)'});
 fireEvent.change(field,{target:{value:'22'}});
 expect(screen.getByTestId('review-volume').textContent).toBe('220 kg');
 fireEvent.click(screen.getByRole('button',{name:'Salvar correções'}));
 expect(screen.getByTestId('final-volume').textContent).toBe('220 kg');
 expect(getGuestDashboard().history).toHaveLength(0);
 fireEvent.click(screen.getByRole('button',{name:'Finalizar sessão parcial'}));
 await screen.findByRole('heading',{name:'Treino registrado'});
 expect(screen.getByTestId('final-volume').textContent).toBe('220 kg');
 expect((screen.getByRole('radio',{name:/Manter apenas no histórico/}) as HTMLInputElement).checked).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'Confirmar escolha'}));
 await waitFor(()=>expect(getGuestDashboard().history).toHaveLength(1));
 const entry=getGuestDashboard().history[0];
 expect(entry.partial).toBe(true);expect(entry.total_volume).toBe(220);expect(entry.workout_sets_logs).toHaveLength(1);
 expect(entry.workout_sets_logs[0]).toMatchObject({exercise_id:'chest-b',set_number:1,weight_achieved:22,reps_achieved:10});
 expect(getGuestDashboard().workouts.find((x:any)=>x.id===w.id)?.exercises.map((e:any)=>e.exercise_id)).toEqual(['chest-a','demo2']);
 cleanup();useWorkoutStore.getState().resetWorkout();render(<WorkoutPlayer workoutId={w.id}/>);
 await screen.findByRole('button',{name:'Substituir exercício'});
 expect(getGuestDashboard().history).toHaveLength(1);
 expect(getGuestDashboard().history[0].workout_sets_logs).toHaveLength(1);
},25000);
