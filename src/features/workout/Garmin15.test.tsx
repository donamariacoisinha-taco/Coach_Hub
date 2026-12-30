// @vitest-environment jsdom
import React from 'react';
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {GARMIN_MOVES,readGarminHistory} from '../../domain/workout/garmin15';
const mocks=vi.hoisted(()=>({navigate:vi.fn(),play:vi.fn(async()=>{}),pause:vi.fn()}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:mocks.navigate})}));
vi.mock('../../store/authStore',()=>({useAuthStore:(s:(v:any)=>unknown)=>s({session:{user:{id:'guest-test'}}})}));
vi.mock('../../store/userStore',()=>({useUserStore:(s:(v:any)=>unknown)=>s({profile:null})}));
import Garmin15,{Garmin15CatalogCard} from './Garmin15';
describe('Ficha Garmin',()=>{
 beforeEach(()=>{localStorage.clear();vi.useFakeTimers();vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(mocks.play);vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(mocks.pause);});
 afterEach(()=>{cleanup();vi.useRealTimers();vi.restoreAllMocks()});
 it('mostra sete prévias exatas antes de iniciar e mantém a ficha sem registro',()=>{
  render(<Garmin15/>);expect(screen.getByRole('heading',{name:'Garmin'})).toBeTruthy();
  for(const m of GARMIN_MOVES){fireEvent.click(screen.getByRole('button',{name:'Ver técnica de '+m.name}));const dialog=screen.getByRole('dialog');const video=dialog.querySelector('video');
   if(m.media?.video){expect(video?.getAttribute('src')).toBe(m.media.video);expect(video?.getAttribute('poster')).toBe(m.media.poster)}
   else expect(within(dialog).getByRole('img').getAttribute('src')).toBe(m.media?.poster);
   fireEvent.click(within(dialog).getByRole('button',{name:'Fechar'}));
  }
  expect(localStorage.length).toBe(0);
 });
 it('começa em 60s e respeita a pausa; pula sem completar estações; encerra com slider e descarta sem salvar',()=>{
  render(<Garmin15/>);fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  expect(screen.getByRole('timer').textContent).toBe('1:00');expect(screen.getByRole('heading',{name:'Agachamento'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));act(()=>vi.advanceTimersByTime(5000));expect(screen.getByRole('timer').textContent).toBe('1:00');
  fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(screen.getByRole('heading',{name:'Abdominal engatinhado'})).toBeTruthy();expect(screen.getByText('0/14')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Encerrar treino'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar'}));
  expect(screen.getByRole('heading',{name:'Treino finalizado'})).toBeTruthy();fireEvent.change(screen.getByRole('slider'),{target:{value:'8'}});
  fireEvent.click(screen.getByRole('button',{name:'Voltar sem salvar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar'}));expect(screen.getByRole('heading',{name:'Garmin'})).toBeTruthy();expect(readGarminHistory(localStorage,'guest-test')).toHaveLength(0);
 });
 it('usa a locução gravada nos marcos, sem repetir ao pausar ou retomar',()=>{
  const {container}=render(<Garmin15/>);fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  const audio=container.querySelector('audio')!;expect(audio.getAttribute('src')).toBe('/garmin15-audio/s1-start.mp3');
  act(()=>vi.advanceTimersByTime(30000));expect(audio.getAttribute('src')).toBe('/garmin15-audio/s1-30.mp3');
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));expect(mocks.pause).toHaveBeenCalled();
  const before=mocks.play.mock.calls.length;fireEvent.click(screen.getByRole('button',{name:'Continuar'}));
  expect(audio.getAttribute('src')).toBe('/garmin15-audio/s1-30.mp3');
  // Video may resume independently; the audio remains at same cue and is not recreated.
  expect(container.querySelector('audio')).toBe(audio);
  act(()=>vi.advanceTimersByTime(15000));expect(audio.getAttribute('src')).toBe('/garmin15-audio/15.mp3');
  act(()=>vi.advanceTimersByTime(10000));expect(audio.getAttribute('src')).toBe('/garmin15-audio/5.mp3');
  fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toBe('/garmin15-audio/s2-start.mp3');
  fireEvent.click(screen.getByRole('button',{name:'Desativar voz'}));expect(mocks.pause).toHaveBeenCalled();
 });
 it('oferece acesso independente pelo catálogo',()=>{render(<Garmin15CatalogCard/>);fireEvent.click(screen.getByRole('button',{name:'Ver programa'}));expect(mocks.navigate).toHaveBeenCalledWith('garmin15');});
});
