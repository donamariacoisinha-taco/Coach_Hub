// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({navigate:vi.fn(),goBack:vi.fn(),getExercises:vi.fn(async()=>[]),getFavorites:vi.fn(async()=>[]),openSelector:vi.fn()}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:mocks.navigate,goBack:mocks.goBack})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(selector:(s:any)=>unknown)=>selector({session:{user:{id:'gymplan-test'}}})}));
vi.mock('../../lib/api/exerciseApi',()=>({exerciseApi:{getExercises:mocks.getExercises,getFavorites:mocks.getFavorites}}));
vi.mock('../../components/ExerciseReplaceScreen',()=>({ExerciseReplaceScreen:(props:any)=>{mocks.openSelector(props);return <div role="dialog" aria-label="Substituir estação">{props.availableExercises.map((x:any)=><button key={x.id} onClick={()=>props.onSelect(x)}>{x.name}</button>)}</div>;}}));
import Funcional15,{GymPlan15CatalogCard,GymPlan15History} from './Funcional15';
import {GymPlan15Media} from './GymPlan15Media';
import {GYMPLAN_CHOICES,gymplanPlan,readGymplanHistory,readGymplanPreference} from '../../domain/workout/gymplan15';

describe('GymPlan 15 — fluxo de preparação e treino',()=>{
 beforeEach(()=>{localStorage.clear();vi.clearAllMocks();vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});});
 afterEach(()=>{cleanup();vi.restoreAllMocks();});
 it('card abre programa próprio de 15 minutos',()=>{
  render(<GymPlan15CatalogCard/>);
  expect(screen.getByRole('heading',{name:'GymPlan 15 — Força e mobilidade'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Ver programa'}));expect(mocks.navigate).toHaveBeenCalledWith('gymplan15');
 });
 it('limita seleção ao GymPlan, mantém níveis e ações fixas sem acessar catálogo privado',()=>{
  render(<Funcional15 gymplan/>);
  expect(screen.getByText('15 min',{exact:true})).toBeTruthy();
  expect(screen.getByRole('button',{name:'Leve 25s / 35s'}).getAttribute('aria-pressed')).toBe('true');
  expect(within(screen.getByTestId('funcional-station-preview')).getAllByRole('img').every(e=>e.getAttribute('src')?.startsWith('/gymplan15-media/'))).toBe(true);
  const dock=screen.getByTestId('funcional-action-dock');expect(dock.contains(screen.getByRole('button',{name:'Iniciar treino · 15 min'}))).toBe(true);
  expect(screen.getByTestId('funcional-scroll-content').contains(dock)).toBe(false);
  fireEvent.click(screen.getByRole('button',{name:'Editar ficha'}));
  fireEvent.click(screen.getByRole('button',{name:'Ações de Agachamento goblet'}));
  fireEvent.click(screen.getByRole('button',{name:'Substituir Agachamento goblet'}));
  const props=mocks.openSelector.mock.calls.at(-1)?.[0];
  expect(props.availableExercises).toHaveLength(GYMPLAN_CHOICES.length);
  expect(props.availableExercises.every((e:any)=>e.id.startsWith('gymplan15:'))).toBe(true);
  fireEvent.click(screen.getByRole('button',{name:'Passada caminhando'}));
  expect(readGymplanPreference(localStorage,'gymplan-test').stations[0].id).toBe('gymplan15:dumbbell-walking-lunge');
  expect(mocks.getExercises).not.toHaveBeenCalled();expect(mocks.getFavorites).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Concluir'}));
  fireEvent.click(screen.getByRole('button',{name:'Moderada 30s / 30s'}));
  fireEvent.click(screen.getByRole('button',{name:'Iniciar treino · 15 min'}));
  expect(screen.getByRole('heading',{name:'Rotação torácica em quatro apoios'})).toBeTruthy();
  expect(screen.getByLabelText('Demonstração: Rotação torácica em quatro apoios').getAttribute('src')).toBe('/gymplan15-media/quadruped-extension-rotation.mp4');
  expect(screen.getByRole('timer').textContent).toBe('1:00');
  fireEvent.click(screen.getByRole('button',{name:'Ativar tema escuro'}));expect(screen.getByTestId('funcional-main').getAttribute('data-funcional-theme')).toBe('dark');
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));expect(screen.getByRole('button',{name:'Retomar'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Retomar'}));
  for(let i=0;i<3;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
  expect(screen.getByRole('heading',{name:'Passada caminhando'})).toBeTruthy();
  expect(screen.getByLabelText('Demonstração: Passada caminhando').getAttribute('src')).toBe('/gymplan15-media/dumbbell-walking-lunge.mp4');
  expect(screen.getByTestId('funcional-completed-stations').textContent).toBe('0/10');
  fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(screen.getByText('Recupere o fôlego')).toBeTruthy();
  expect(document.querySelector('video')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));
  fireEvent.click(within(screen.getByRole('group',{name:'Confirmar encerramento'})).getByRole('button',{name:'Encerrar'}));
  fireEvent.click(screen.getByRole('button',{name:'Voltar à ficha sem salvar'}));
  fireEvent.click(screen.getByRole('button',{name:'Descartar sessão'}));
  expect(readGymplanHistory(localStorage,'gymplan-test')).toEqual([]);
  expect(screen.getByRole('button',{name:'Iniciar treino · 15 min'})).toBeTruthy();
 });
 it('cada exercício usa vídeo silencioso em loop e fallback do mesmo movimento; nenhum boneco de outra fonte',()=>{
   const phase=gymplanPlan('moderate').find(p=>p.kind==='work')!;
   render(<GymPlan15Media phase={phase} running/>);
   const video=screen.getByLabelText('Demonstração: Agachamento goblet') as HTMLVideoElement;
   expect(video.muted&&video.loop&&video.playsInline).toBe(true);
   expect(video.getAttribute('poster')).toBe('/gymplan15-media/dumbbell-goblet-squat.webp');
   fireEvent.error(video);expect(screen.getByAltText('Referência: Agachamento goblet').getAttribute('src')).toBe('/gymplan15-media/dumbbell-goblet-squat.webp');
   expect(screen.getByRole('link',{name:'CC0'}).getAttribute('href')).toContain('LICENSE-GymPlan-CC0.txt');
 });
 it('histórico tem seção independente e sem dados fabricados',()=>{
   render(<GymPlan15History/>);
   expect(screen.getByRole('heading',{name:'GymPlan 15 — Força e mobilidade · sessões'})).toBeTruthy();
   expect(screen.getByText('Nenhuma sessão registrada.')).toBeTruthy();
 });
});
