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
 it('sincroniza uma faixa contínua por fase com o relógio, incluindo pausa, silêncio e mudanças de fase',()=>{
  const paused=new WeakMap<HTMLMediaElement,boolean>();
  vi.spyOn(HTMLMediaElement.prototype,'paused','get').mockImplementation(function(this:HTMLMediaElement){return paused.get(this)??true});
  vi.spyOn(HTMLMediaElement.prototype,'readyState','get').mockReturnValue(4);
  vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(this:HTMLMediaElement){paused.set(this,false);return Promise.resolve()});
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(function(this:HTMLMediaElement){paused.set(this,true)});
  const {container}=render(<Garmin15/>);fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  const audio=container.querySelector('audio')!;const path='/garmin15-audio/continuous/';
  expect(audio.getAttribute('src')).toBe(path+'s1.mp3');expect(audio.paused).toBe(false);
  act(()=>vi.advanceTimersByTime(12000));expect(Math.abs(audio.currentTime-12)).toBeLessThan(.7);
  fireEvent.click(screen.getByRole('button',{name:'Pausar'}));expect(audio.paused).toBe(true);
  const pausePoint=audio.currentTime;act(()=>vi.advanceTimersByTime(8000));expect(audio.currentTime).toBe(pausePoint);
  fireEvent.click(screen.getByRole('button',{name:'Continuar'}));expect(audio.paused).toBe(false);expect(audio.currentTime).toBeCloseTo(12,0);
  fireEvent.click(screen.getByRole('button',{name:'Desativar voz'}));expect(audio.paused).toBe(true);
  act(()=>vi.advanceTimersByTime(18000));expect(audio.currentTime).toBeCloseTo(12,0);
  fireEvent.click(screen.getByRole('button',{name:'Ativar orientação por voz'}));expect(audio.paused).toBe(false);expect(audio.currentTime).toBeCloseTo(30,0);
  act(()=>vi.advanceTimersByTime(15000));expect(audio.getAttribute('src')).toBe(path+'s1.mp3');expect(Math.abs(audio.currentTime-45)).toBeLessThan(.7);
  fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toBe(path+'s2.mp3');expect(audio.currentTime).toBeCloseTo(0,1);
  fireEvent.click(screen.getByRole('button',{name:'Voltar fase'}));expect(audio.getAttribute('src')).toBe(path+'s1.mp3');expect(audio.currentTime).toBeCloseTo(0,1);
  for(let i=0;i<7;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toBe(path+'rest.mp3');
  for(let i=0;i<8;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.getAttribute('src')).toBe(path+'final-rest.mp3');
  fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));expect(audio.paused).toBe(true);expect(screen.getByRole('heading',{name:'Treino finalizado'})).toBeTruthy();
  expect(container.querySelector('audio')).toBe(audio);expect(readGarminHistory(localStorage,'guest-test')).toHaveLength(0);
 });
 it('carrega a faixa correta quando avança pausado sem iniciar reprodução',()=>{
  const {container}=render(<Garmin15/>);fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  const audio=container.querySelector('audio')!;fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
  const count=mocks.play.mock.calls.length;fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
  expect(audio.getAttribute('src')).toBe('/garmin15-audio/continuous/s2.mp3');expect(mocks.play.mock.calls.length).toBe(count);
 });
 it('usa a grade, métricas, controles circulares e próxima fase do design HIIT sem mudar a preparação',()=>{
  render(<Garmin15/>);expect(screen.getByTestId('garmin-main').hasAttribute('data-hiit-player')).toBe(false);
  expect(screen.getByRole('heading',{name:'Garmin'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Iniciar treino'}));
  const main=screen.getByTestId('garmin-main'),dock=screen.getByTestId('garmin-action-dock'),content=screen.getByTestId('garmin-scroll-content');
  expect(main.hasAttribute('data-hiit-player')).toBe(true);
  expect(main.getAttribute('data-player-theme')).toBe('light');
  expect(content.classList.contains('hiit-player-content')).toBe(true);
  expect(content.contains(dock)).toBe(false);
  expect(content.contains(screen.getByTestId('garmin-demonstration-stage'))).toBe(true);
  expect(content.contains(screen.getByTestId('garmin-metrics'))).toBe(true);
  expect(within(screen.getByRole('region',{name:'Próxima fase'})).getByText('Abdominal engatinhado')).toBeTruthy();
  expect(dock.querySelector('.hiit-glass-primary')).toBeTruthy();
  expect(main.querySelector('header')?.contains(screen.getByRole('button',{name:'Encerrar treino'}))).toBe(true);
  const guide=screen.getByRole('button',{name:'Orientações de segurança'});
  expect(screen.getByTestId('garmin-demonstration-stage').contains(guide)).toBe(true);expect(dock.contains(guide)).toBe(false);
  fireEvent.click(guide);expect(screen.getByRole('dialog',{name:'Guia do exercício'})).toBeTruthy();expect(content.hasAttribute('inert')).toBe(true);
  expect(screen.getByText(/Orientação gravada Elyvox/)).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'Concluir'}));
  expect(screen.getByRole('button',{name:'Continuar'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Tema escuro'}));expect(main.getAttribute('data-player-theme')).toBe('dark');
  for(let i=0;i<7;i++)fireEvent.click(screen.getByRole('button',{name:'Pular fase'}));
  expect(screen.getByRole('timer').textContent).toBe('0:30');
  expect(screen.getByRole('img',{name:'Próximo exercício'})).toBeTruthy();
  expect(within(screen.getByRole('region',{name:'Próxima fase'})).getByText('Agachamento')).toBeTruthy();
 });
 it('oferece acesso independente pelo catálogo',()=>{render(<Garmin15CatalogCard/>);fireEvent.click(screen.getByRole('button',{name:'Ver programa'}));expect(mocks.navigate).toHaveBeenCalledWith('garmin15');});
});
