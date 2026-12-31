import { describe, expect, it } from 'vitest';
import {
  filterExerciseSelectorCandidates,
  remapIndexedExerciseState,
  replaceOrSwapExercise,
  exercisePresentationSnapshot,
  resolveExercisePresentation,
} from './exerciseSelector';

describe('filterExerciseSelectorCandidates', () => {
  const candidates = [
    {
      id: 'cable-triceps',
      name: 'Extensão unilateral no cabo',
      commercial_alias: 'Tríceps unilateral no cabo',
      muscle_group: 'Braços',
      is_active: true,
    },
    {
      id: 'technical-triceps',
      name: 'Pressão na polia',
      muscle_group: 'Braços',
      muscle_groups: ['Braços'],
      secondary_muscles: ['Tríceps braquial'],
      tags: ['polia'],
      biomechanics: { agonist_muscles: ['Tríceps braquial'], primary_joint_actions: ['Extensão de cotovelo'] },
      is_active: true,
    },
    {
      id: 'inactive-triceps',
      name: 'Tríceps inativo',
      muscle_group: 'Tríceps',
      is_active: false,
    },
  ];

  it('encontra tríceps por alias, músculos secundários e biomecânica', () => {
    expect(filterExerciseSelectorCandidates(candidates, '', 'Tríceps').map(item => item.id))
      .toEqual(['cable-triceps', 'technical-triceps']);
  });

  it('normaliza acentos e pesquisa aliases comerciais', () => {
    expect(filterExerciseSelectorCandidates(candidates, 'triceps unilateral', 'Tudo').map(item => item.id))
      .toEqual(['cable-triceps']);
  });
});

describe('replaceOrSwapExercise', () => {
  it('troca com o exercício adjacente sem duplicar e preserva os conjuntos', () => {
    const exercises = [
      { id: 'row-a', exercise_id: 'a', exercise_name: 'A', order: 0, sets_json: [{ weight: 10 }] },
      { id: 'row-b', exercise_id: 'b', exercise_name: 'B', order: 1, sets_json: [{ weight: 20 }] },
    ];

    const result = replaceOrSwapExercise(exercises, 0, { id: 'b', name: 'B' });

    expect(result.swappedWithIndex).toBe(1);
    expect(result.exercises.map(item => item.exercise_id)).toEqual(['b', 'a']);
    expect(result.exercises[0].sets_json[0].weight).toBe(20);
    expect(result.exercises[1].sets_json[0].weight).toBe(10);
    expect(result.exercises.map(item => item.order)).toEqual([0, 1]);
  });
});

describe('remapIndexedExerciseState', () => {
  it('limpa o progresso da posição em uma substituição por exercício novo', () => {
    expect(remapIndexedExerciseState({ 0: 'feito-a', 1: 'feito-b' }, 1, null))
      .toEqual({ 0: 'feito-a' });
  });

  it('move o progresso com os exercícios durante um swap', () => {
    expect(remapIndexedExerciseState({ 0: 'progresso-a', 1: 'progresso-b' }, 0, 1))
      .toEqual({ 0: 'progresso-b', 1: 'progresso-a' });
  });
});

describe('exercise presentation identity', () => {
  it('drops every previous image/video/equipment and joined metadata on a new ID while preserving plan fields', () => {
    const old = { id:'row-a', category_id:'plan', exercise_id:'a', exercise_name:'Supino',
      exercise_image:'/supino.webp', image_url:'/supino-other.webp', static_frame_url:'/supino-frame.webp',
      thumbnail_url:'/supino-thumb.webp', video_url:'/supino.mp4', exercise_video:'/supino-old.mp4',
      equipment:'Halteres', instructions:'Dica do supino', technical_tips:'Técnica anterior', anatomical_cut:'Peitoral',
      exercises:{id:'a',name:'Supino',image_url:'/supino.webp'}, sets:3, weight:20, reps:'10', order:2,
      sets_json:[{weight:20, reps:'10'}], notes:'Nota da ficha', superset_id:'grupo' };
    const next = replaceOrSwapExercise([old],0,{id:'b',name:'Remada',equipment:'Máquina',muscle_group:'Costas'}).exercises[0] as any;
    expect(next).toMatchObject({id:'row-a',category_id:'plan',exercise_id:'b',metadata_exercise_id:'b',exercise_name:'Remada',muscle_group:'Costas',equipment:'Máquina',sets:3,weight:20,reps:'10',order:2,notes:'Nota da ficha',superset_id:'grupo',sets_json:old.sets_json});
    for(const key of ['exercise_image','image_url','static_frame_url','thumbnail_url','video_url','exercise_video','instructions','technical_tips','anatomical_cut','exercises']) expect(next[key]).toBeUndefined();
    expect(old.exercise_image).toBe('/supino.webp');
  });
});

it('maps candidate image/video/thumbnail and rejects old ID and name matching',()=>{
  const candidate={id:'b',name:'Remada',equipment:'Cabo',static_frame_url:'/b-frame.webp',thumbnail_url:'/b-thumb.webp',video_url:'/b.mp4'};
  const snapshot=exercisePresentationSnapshot(candidate);
  expect(snapshot).toMatchObject({metadata_exercise_id:'b',exercise_image:'/b-frame.webp',thumbnail_url:'/b-thumb.webp',video_url:'/b.mp4',equipment:'Cabo'});
  const row={exercise_id:'b',...snapshot};
  expect(resolveExercisePresentation(row)).toEqual({image:'/b-frame.webp',video:'/b.mp4',equipment:'Cabo'});
  expect(resolveExercisePresentation({...row,exercise_id:'c'}, {id:'b',name:'Same',image_url:'/wrong.webp'})).toEqual({});
  expect(resolveExercisePresentation({exercise_id:'b',exercise_image:'/old.webp',equipment:'Halteres'}, {id:'b',name:'Remada',equipment:'Máquina'})).toEqual({image:undefined,video:undefined,equipment:'Máquina'});
  expect(resolveExercisePresentation({exercise_id:'b',exercises:{id:'a',image_url:'/wrong.webp'}})).toEqual({image:undefined,video:undefined,equipment:undefined});
});
it('swaps existing rows and keeps their own media and sets',()=>{
  const rows=[{id:'row-a',exercise_id:'a',exercise_name:'A',equipment:'Halteres',exercise_image:'/a.webp',sets_json:[{weight:20}]},
              {id:'row-b',exercise_id:'b',exercise_name:'B',equipment:'Máquina',exercise_image:'/b.webp',sets_json:[{weight:44}]}];
  const swapped=replaceOrSwapExercise(rows,0,{id:'b',name:'B',equipment:'Cabo',image_url:'/changed.webp'});
  expect(swapped.swappedWithIndex).toBe(1);
  expect(swapped.exercises).toEqual([{...rows[1],order:0},{...rows[0],order:1}]);
});
