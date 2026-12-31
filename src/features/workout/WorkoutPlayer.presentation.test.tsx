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
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{
 getExercises:async()=>[],
 getFavorites:async()=>[],
 getPublicExercises:async()=>[
   {id:'chest-a',name:'Supino QA',muscle_group:'Peito',equipment:'Halteres',image_url:'/supino-qa.webp'},
   {id:'back-b',name:'Remada QA',muscle_group:'Costas',equipment:'Máquina'},
   {id:'back-c',name:'Remada cabo QA',muscle_group:'Costas',equipment:'Cabo',static_frame_url:'/remada-qa.webp'},
   {id:'leg-d',name:'Agachamento QA',muscle_group:'Pernas',equipment:'Barra',image_url:'/agachamento-qa.webp'},
 ],
}}));
vi.mock('../../components/VictoryScreen',()=>({VictoryScreen:()=>null}));
beforeEach(()=>{localStorage.clear();useWorkoutStore.getState().resetWorkout();vi.clearAllMocks();localStorage.setItem('kyron:workout-player-variant:v2','new');vi.stubGlobal('ResizeObserver',class{observe(){} unobserve(){} disconnect(){}});if(!Element.prototype.scrollIntoView)Element.prototype.scrollIntoView=()=>{}});
afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.restoreAllMocks();});


const loadRows=()=>useWorkoutStore.getState().exercises as any[];
const imageSources=()=>Array.from(document.querySelectorAll('img')).map(img=>img.getAttribute('src'));
const select=async(variant:string,name:string,group:string)=>{
 fireEvent.click(await screen.findByRole('button',{name:variant==='new'?'Substituir exercício':'Substituir'}));
 fireEvent.click(await screen.findByRole('button',{name:group}));
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar '+name}));
};
it.each(['new','classic'])('new identity controls media/equipment and survives guest reload in %s',async variant=>{
 localStorage.setItem('kyron:workout-player-variant:v2',variant);
 const workout=createGuestWorkout({name:'QA metadados',exercises:[{exercise_id:'chest-a',exercise_name:'Supino QA',muscle_group:'Peito',weight:20,sets:2,reps:'10',rest_time:60,sets_json:Array.from({length:2},()=>({reps:'10',weight:20,rest_time:60,rpe:8,type:SetType.NORMAL}))}]});
 render(<WorkoutPlayer workoutId={workout.id}/>);
 await waitFor(()=>expect(imageSources()).toContain('/supino-qa.webp'));
 // Select a different group with no demonstration. The old image MUST disappear.
 await select(variant,'Remada QA','Costas');
 await waitFor(()=>expect(loadRows()[0]).toMatchObject({exercise_id:'back-b',equipment:'Máquina',metadata_exercise_id:'back-b'}));
 expect(loadRows()[0].exercise_image).toBeUndefined();
 await waitFor(()=>expect(imageSources()).not.toContain('/supino-qa.webp'));
 if(variant==='new')expect(await screen.findByText('Demonstração ainda indisponível')).toBeTruthy();
 else expect(await screen.findByText(/Costas • Máquina/i)).toBeTruthy();
 // When the new catalogue entry has media it must be used, including static_frame_url.
 await select(variant,'Remada cabo QA','Costas');
 await waitFor(()=>expect(loadRows()[0]).toMatchObject({exercise_id:'back-c',equipment:'Cabo',metadata_exercise_id:'back-c',exercise_image:'/remada-qa.webp'}));
 await waitFor(()=>expect(imageSources()).toContain('/remada-qa.webp'));
 expect(imageSources()).not.toContain('/supino-qa.webp');
 // Add another exercise; it must use its own metadata and never modify the original template.
 fireEvent.click(await screen.findByRole('button',{name:'Adicionar exercício'}));
 expect(screen.queryByText(/Substitutos com Polia reduzem/)).toBeNull();
 fireEvent.click(await screen.findByRole('button',{name:'Selecionar Agachamento QA'}));
 await screen.findByRole('dialog',{name:'Configurar exercício para esta sessão'});
 fireEvent.change(screen.getByRole('spinbutton',{name:'Séries'}),{target:{value:'2'}});
 fireEvent.click(screen.getByRole('button',{name:'Adicionar à sessão'}));
 await waitFor(()=>expect(loadRows()[1]).toMatchObject({exercise_id:'leg-d',equipment:'Barra',exercise_image:'/agachamento-qa.webp',sets:2}));
 const original=getGuestDashboard().workouts.find(x=>x.id===workout.id);
 expect(original.exercises.map((r:any)=>r.exercise_id)).toEqual(['chest-a']);
 cleanup();useWorkoutStore.getState().resetWorkout();
 render(<WorkoutPlayer workoutId={workout.id}/>);
 await waitFor(()=>expect(loadRows().map(r=>r.exercise_id)).toEqual(['back-c','leg-d']));
 await waitFor(()=>expect(imageSources()).toContain('/remada-qa.webp'));
 expect(imageSources()).not.toContain('/supino-qa.webp');
 expect(loadRows()[0].equipment).toBe('Cabo');
 expect(loadRows()[1].equipment).toBe('Barra');
},20000);
