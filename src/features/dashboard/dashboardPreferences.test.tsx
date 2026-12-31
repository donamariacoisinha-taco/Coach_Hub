// @vitest-environment jsdom
import React from 'react';
import {act,render,cleanup,fireEvent,screen} from '@testing-library/react';
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {dashboardStyleKey,dashboardThemeKey,dashboardSectionFromPath,dashboardSectionPath,readDashboardStyle,readDashboardTheme,saveDashboardStyle,saveDashboardTheme,useDashboardAppearance} from './dashboardPreferences';
import DashboardAppearancePicker from './DashboardAppearancePicker';
import {DashboardHomeModes,GuidedSecondary,EditorialCalendar,GUIDED_PROGRAMS} from './DashboardExperience';
import {buildCalendarDays} from './dashboardDayState';
function Observer({owner}:{owner:string}){const a=useDashboardAppearance(owner);return <output data-testid="observer">{a.style},{a.theme},{String(a.dark)}</output>}
describe('Dashboard styles, account isolation and navigation',()=>{
 beforeEach(()=>{localStorage.clear();Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})})});
 afterEach(()=>{cleanup();vi.restoreAllMocks()});
 it('starts at A for guest and unknown accounts; changing preference is immediate and owner-scoped',()=>{
  const r=render(<><DashboardAppearancePicker owner="account-a"/><Observer owner="account-a"/><Observer owner="guest-user-id"/></>);
  expect(screen.getAllByTestId('observer').map(x=>x.textContent)).toEqual(['A,light,false','A,light,false']);
  fireEvent.click(screen.getByRole('button',{name:'Proposta C — Editorial'}));
  fireEvent.click(screen.getByRole('button',{name:'Escuro'}));
  expect(readDashboardStyle('account-a')).toBe('C');expect(readDashboardTheme('account-a')).toBe('dark');
  expect(screen.getAllByTestId('observer').map(x=>x.textContent)).toEqual(['C,dark,true','A,light,false']);
  expect(localStorage.getItem(dashboardStyleKey('guest-user-id'))).toBeNull();
  r.rerender(<><DashboardAppearancePicker owner="account-b"/><Observer owner="account-b"/><Observer owner="account-a"/></>);
  expect(screen.getAllByTestId('observer').map(x=>x.textContent)).toEqual(['A,light,false','C,dark,true']);
  fireEvent.click(screen.getByRole('button',{name:'Proposta B — Por modalidade'}));
  expect(readDashboardStyle('account-b')).toBe('B');expect(readDashboardStyle('account-a')).toBe('C');
  fireEvent.click(screen.getByRole('button',{name:'Restaurar padrão'}));expect(readDashboardStyle('account-b')).toBe('A');expect(readDashboardStyle('account-a')).toBe('C');
 });
 it('handles unknown values, absent owner, unavailable storage and cross-account events safely',()=>{
  localStorage.setItem(dashboardStyleKey('a'),'unknown');localStorage.setItem(dashboardThemeKey('a'),'unknown');
  expect(readDashboardStyle('a')).toBe('A');expect(readDashboardTheme('a')).toBe('light');expect(saveDashboardStyle(null,'C')).toBe(false);
  vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('blocked')});
  expect(saveDashboardTheme('a','dark')).toBe(false);
 });
 it('supports explicit deep link section paths and no unknown state',()=>{
  expect(dashboardSectionPath('guided')).toBe('/dashboard/guiados');expect(dashboardSectionPath('muscle')).toBe('/dashboard/musculacao');
  expect(dashboardSectionFromPath('guiados')).toBe('guided');expect(dashboardSectionFromPath('musculacao')).toBe('muscle');
  expect(dashboardSectionFromPath('untrusted')).toBe('home');expect(dashboardSectionPath(undefined)).toBe('/dashboard');
 });
 it('A displays actual personal workouts only, no invented A/B/C, all 5 programs and create action',()=>{
  const navigate=vi.fn(),start=vi.fn();
  const r=render(<DashboardHomeModes style="A" navigate={navigate} workouts={[{id:'1',name:'Minha ficha',exercises_count:4},{id:'public',name:'Pública',is_public_admin:true},{id:'temp-1',name:'Transitória'}]} start={start}/>);
  expect(screen.getByText('Minha ficha')).toBeTruthy();expect(screen.queryByText('Treino A')).toBeNull();expect(screen.queryByText('Pública')).toBeNull();
  for(const p of GUIDED_PROGRAMS){fireEvent.click(screen.getByRole('button',{name:new RegExp(p.name+' —')}));expect(navigate).toHaveBeenLastCalledWith(p.route)}
  fireEvent.click(screen.getByRole('button',{name:'Abrir Minha ficha'}));expect(start).toHaveBeenCalledWith('1');
  fireEvent.click(screen.getByRole('button',{name:'Criar nova ficha'}));expect(navigate).toHaveBeenLastCalledWith('editor');
  r.rerender(<DashboardHomeModes style="A" navigate={navigate} workouts={[]} start={start}/>);expect(screen.getByText('Crie sua primeira ficha de musculação.')).toBeTruthy();
 });
 it('B and C enter dedicated sections; guided secondary exposes all routes with correct time',()=>{
  const navigate=vi.fn(),start=vi.fn();
  const r=render(<DashboardHomeModes style="B" navigate={navigate} workouts={[]} start={start}/>);
  fireEvent.click(screen.getByRole('button',{name:/Treinos guiados Por voz/}));expect(navigate).toHaveBeenLastCalledWith('dashboard',{dashboardSection:'guided'});
  fireEvent.click(screen.getByRole('button',{name:/Musculação Fichas/}));expect(navigate).toHaveBeenLastCalledWith('dashboard',{dashboardSection:'muscle'});
  r.rerender(<DashboardHomeModes style="C" navigate={navigate} workouts={[]} start={start}/>);
  fireEvent.click(screen.getByRole('button',{name:/Guiados por voz Garmin/}));expect(navigate).toHaveBeenLastCalledWith('dashboard',{dashboardSection:'guided'});
  fireEvent.click(screen.getByRole('button',{name:/Musculação Fichas/}));expect(navigate).toHaveBeenLastCalledWith('dashboard',{dashboardSection:'muscle'});
  r.rerender(<GuidedSecondary navigate={navigate}/>);
  expect(screen.getByRole('button',{name:/Funcional 15 — Corpo inteiro — 25 min total/})).toBeTruthy();
  for(const p of GUIDED_PROGRAMS){fireEvent.click(screen.getByRole('button',{name:new RegExp(p.name+' —')}));expect(navigate).toHaveBeenLastCalledWith(p.route)}
 });
 it('editorial calendar derives real dates and completion/partial, no fake check',()=>{
  const days=buildCalendarDays([{completed_at:'2026-12-31T12:00:00',partial:true}],[],new Date('2026-12-31T13:00:00'));
  render(<EditorialCalendar days={days} onCalendar={vi.fn()}/>);
  expect(screen.getByLabelText(/31 — hoje — sessão parcial/)).toBeTruthy();
  expect(screen.queryByLabelText(/treino concluído/)).toBeNull();
 });
});
