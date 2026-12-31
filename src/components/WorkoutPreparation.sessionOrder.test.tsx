// @vitest-environment jsdom
import React from 'react';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {WorkoutPreparation} from './WorkoutPreparation';
const h=vi.hoisted(()=>({navigate:vi.fn(),goBack:vi.fn(),error:vi.fn(),success:vi.fn(),preview:vi.fn(),save:vi.fn(),update:vi.fn(),reset:vi.fn(),rows:[
{id:'row-a',exercise_id:'a',exercise_name:'Agachamento',sort_order:0,sets:3,reps:'10',weight:25,rest_time:90,muscle_group:'Pernas',sets_json:[{reps:'10',weight:25,rest_time:90,type:'NORMAL'}]},
{id:'row-b',exercise_id:'b',exercise_name:'Remada',sort_order:1,sets:4,reps:'12',weight:42,rest_time:45,muscle_group:'Costas',sets_json:[{reps:'12',weight:42,rest_time:45,type:'NORMAL'}]}
]}));
vi.mock('../navigation/navigation',()=>({useNavigation:()=>({navigate:h.navigate,goBack:h.goBack})}));
vi.mock('../context/ExercisePreviewContext',()=>({useExercisePreview:()=>({openExercisePreview:h.preview})}));
vi.mock('../hooks/useErrorHandler',()=>({useErrorHandler:()=>({showError:h.error,showSuccess:h.success})}));
vi.mock('../services/athleteMemoryEngine',()=>({playHapticFeedback:()=>{}}));
vi.mock('../lib/api/workoutApi',()=>({workoutApi:{}}));
vi.mock('../lib/api/authApi',()=>({authApi:{}}));
vi.mock('../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:async()=>[{id:'a',name:'Agachamento',image_url:'/a.webp',video_url:'/a.mp4',muscle_group:'Pernas'},{id:'b',name:'Remada',image_url:'/b.webp',video_url:'/b.mp4',muscle_group:'Costas'}]}}));
vi.mock('../lib/cache/cacheStore',()=>({cacheStore:{clear:vi.fn()}}));
vi.mock('../lib/guest/guestPersistence',()=>({getGuestDashboard:()=>({history:[]}),getGuestWorkout:()=>({name:'Ficha de teste',exercises:h.rows}),readGuestWorkoutTemp:()=>null,saveGuestWorkoutTemp:h.save,updateGuestWorkoutExercises:h.update}));
vi.mock('../app/store/workoutStore',()=>{const state={currentWorkoutId:null,historyId:null,resetWorkout:h.reset};return {useWorkoutStore:Object.assign((selector:(s:typeof state)=>unknown)=>selector(state),{getState:()=>state})}});
vi.mock('./ExerciseReplaceScreen',()=>({ExerciseReplaceScreen:()=>null}));
afterEach(()=>{cleanup();vi.clearAllMocks()});
it('reordena somente a sessão com os controles e inicia sem alterar a ficha',async()=>{
 render(<WorkoutPreparation workoutId="guest-workout-test"/>);
 const down=await screen.findByRole('button',{name:'Mover Agachamento para baixo'});
 expect((screen.getByRole('button',{name:'Mover Agachamento para cima'}) as HTMLButtonElement).disabled).toBe(true);
 fireEvent.click(down);
 await waitFor(()=>expect(h.save).toHaveBeenCalled());
 const saved=h.save.mock.calls.at(-1)?.[1];
 expect(saved.map((row:any)=>row.id)).toEqual(['row-b','row-a']);
 expect(saved[0]).toMatchObject({sets:4,reps:'12',weight:42,rest_time:45});
 expect(h.rows.map(row=>row.id)).toEqual(['row-a','row-b']);
 expect(h.update).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Ver demonstração de Remada'}));expect(h.preview).toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:/iniciar protocolo/i}));
 await waitFor(()=>expect(h.navigate).toHaveBeenCalledWith('workout',{id:'guest-workout-test'}));
 expect(h.save.mock.calls.at(-1)?.[1].map((row:any)=>row.id)).toEqual(['row-b','row-a']);
 expect(h.update).not.toHaveBeenCalled();
 expect(h.error).not.toHaveBeenCalled();
});

it('mostra séries reais, não inventa calorias nem recomenda esforço fisiológico fixo',async()=>{
 render(<WorkoutPreparation workoutId="guest-workout-test"/>);
 await screen.findByRole('button',{name:'Mover Agachamento para baixo'});
 expect(screen.getByLabelText('Estimativa de calorias indisponível').textContent).toBe('— kcal');
 expect(screen.queryByText('104 Kcal')).toBeNull();
 expect(screen.queryByText(/fibras do tipo IIb|estabilidade escapular|estimulação neural/i)).toBeNull();
 expect(screen.getByText(/2 exercícios e 2 séries previstas\./)).toBeTruthy();
 expect(screen.getByText('Séries previstas')).toBeTruthy();
 expect(screen.getByText('Reordenar os exercícios afeta somente esta sessão.')).toBeTruthy();
});
