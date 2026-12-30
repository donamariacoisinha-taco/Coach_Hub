// @vitest-environment jsdom
import React from 'react';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {readGarminHistory} from '../../domain/workout/garmin15';
const mocks=vi.hoisted(()=>({navigate:vi.fn(),play:vi.fn(async()=>{}),pause:vi.fn(),user:{id:'guest-test'}}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:mocks.navigate})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:any)=>unknown)=>s({session:{user:mocks.user}})}));
vi.mock('../../store/userStore',()=>({useUserStore:(s:(v:any)=>unknown)=>s({profile:null})}));
import Garmin15 from './Garmin15';
describe('Garmin: animação ilustrativa do salto lateral',()=>{
 beforeEach(()=>{localStorage.clear();vi.useFakeTimers();vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(mocks.play);vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(mocks.pause)});
 afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks()});
 it('mantém a animação aprovada em ambas as voltas, silenciada, com poster, fallback original, tempo e voz',()=>{
  render(<Garmin15/>);
  const name='Agachamento com saltos e inclinação lateral';
  fireEvent.click(screen.getByRole('button',{name:'Ver técnica de '+name}));
  let video=screen.getByLabelText('Demonstração: '+name) as HTMLVideoElement;
  expect(video.getAttribute('src')).toBe('/garmin15-media/sidejump-illustrated-v1.mp4');
  expect(video.getAttribute('poster')).toBe('/garmin15-media/sidejump-illustrated-v1.webp');
  expect(video.loop&&video.muted).toBe(true);
  expect(screen.getByText(/Animação ilustrativa de 16 poses/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Fechar'}));
  fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  for(let i=0;i<5;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
  video=screen.getByLabelText('Demonstração: '+name) as HTMLVideoElement;
  expect(video.getAttribute('src')).toBe('/garmin15-media/sidejump-illustrated-v1.mp4');
  expect(document.querySelector('audio')?.getAttribute('src')).toBe('/garmin15-audio/continuous/s6.mp3');
  expect(screen.getByRole('timer').textContent).toBe('1:00');
  fireEvent.error(video);
  expect(screen.getByAltText('Referência de duas posições: '+name).getAttribute('src')).toBe('/garmin15-media/sidejump.png');
  for(let i=0;i<8;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
  video=screen.getByLabelText('Demonstração: '+name) as HTMLVideoElement;
  expect(video.getAttribute('src')).toBe('/garmin15-media/sidejump-illustrated-v1.mp4');
  expect(document.querySelector('audio')?.getAttribute('src')).toBe('/garmin15-audio/continuous/s6.mp3');
  expect(screen.getByRole('timer').textContent).toBe('1:00');
  expect(readGarminHistory(localStorage,'guest-test')).toHaveLength(0);
 });
});
