// @vitest-environment jsdom
import React from 'react';
import {cleanup,fireEvent,render,screen,within,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import Dashboard from './Dashboard';
import {saveDashboardStyle,saveDashboardTheme} from './dashboardPreferences';
const fx=vi.hoisted(()=>({
 navigate:vi.fn(),reset:vi.fn(),refresh:vi.fn(async()=>{}),mutate:vi.fn(),showError:vi.fn(),showSuccess:vi.fn(),
 owner:'guest-user-id',profile:null as any,data:null as any,storeState:{} as any
}));
vi.mock('../../navigation/navigation',()=>({useNavigation:()=>({navigate:fx.navigate})}));
vi.mock('../../lib/api/authApi',()=>({GUEST_USER_ID:'guest-user-id',isGuestSession:(s:any)=>s?.user?.id==='guest-user-id',authApi:{getUser:async()=>({id:fx.owner}),getSession:async()=>({user:{id:fx.owner}})}}));
vi.mock('../../hooks/useSmartQuery',()=>({useSmartQuery:()=>({data:fx.data,status:'success',isFetching:false,error:null,refresh:fx.refresh,mutate:fx.mutate})}));
vi.mock('../../hooks/usePrefetch',()=>({usePrefetch:()=>vi.fn()}));
vi.mock('../../hooks/useErrorHandler',()=>({useErrorHandler:()=>({showError:fx.showError,showSuccess:fx.showSuccess})}));
vi.mock('../../hooks/usePredictive',()=>({usePredictive:()=>({context:{completedToday:false},nextAction:{suggestedWorkoutId:'fixture-a',title:'Treino sugerido',description:'Descrição real'}})}));
vi.mock('../../app/store/workoutStore',()=>({useWorkoutStore:{getState:()=>({...fx.storeState,resetWorkout:fx.reset})}}));
vi.mock('../../store/userStore',()=>({useUserStore:()=>({profile:fx.profile})}));
vi.mock('../../lib/api/workoutApi',()=>({workoutApi:{getPartialSession:async()=>null,createFolder:vi.fn(async(_id,name)=>({id:'new-folder',name}))}}));
vi.mock('../../lib/api/premiumProtocolsApi',()=>({premiumProtocolsApi:{getProtocols:async()=>[]}}));
vi.mock('../../lib/api/PremiumProtocolRealtimeService',()=>({premiumProtocolRealtimeService:{subscribe:()=>()=>{}}}));
vi.mock('../../lib/api/systemTemplatesApi',()=>({systemTemplatesApi:{detectUpdates:async()=>[]}}));
vi.mock('./components/PremiumLibraryV3',()=>({PremiumLibraryV3:()=> <div>Biblioteca Premium simulada</div>}));
vi.mock('./components/ProtocolEvolutionDashboard',()=>({ProtocolEvolutionDashboard:()=> <div>Evolução simulada</div>}));
vi.mock('./ProgressIntelligence',()=>({ProgressIntelligence:()=> <div>Métricas simuladas</div>}));
describe('Dashboard atual: aparência sem trocar ações',()=>{
 beforeEach(()=>{
  localStorage.clear();vi.clearAllMocks();fx.owner='guest-user-id';fx.profile={id:fx.owner,name:'Atleta Teste'};fx.storeState={};
  fx.data={profile:fx.profile,workouts:[{id:'fixture-a',name:'Treino real QA',folder_id:'folder-a',exercises_count:4},{id:'fixture-b',name:'Ficha sem pasta QA',folder_id:null,exercises_count:2}],folders:[{id:'folder-a',name:'Pasta QA'}],history:[],stats:{sessions:0},muscleGroups:[]};
  Element.prototype.scrollIntoView=()=>{};Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addEventListener(){},removeEventListener(){}})});
 });
 afterEach(()=>{cleanup();vi.restoreAllMocks()});
 it('home A default shows real suggestion, personal card, guided programs and open preparation',()=>{
  const r=render(<Dashboard ownerId={fx.owner}/>);
  expect(r.container.querySelector('[data-dashboard-style]')?.getAttribute('data-dashboard-style')).toBe('A');
  expect(within(screen.getByRole('region',{name:'Treino de hoje'})).getByText('Treino real QA')).toBeTruthy();
  expect(screen.queryByText(/999 dias/)).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Abrir Treino real QA'}));expect(fx.navigate).toHaveBeenLastCalledWith('preparation',{id:'fixture-a'});
  fireEvent.click(screen.getByRole('button',{name:'Minhas fichas'}));expect(fx.navigate).toHaveBeenLastCalledWith('dashboard',{dashboardSection:'muscle'});
  fireEvent.click(screen.getByRole('button',{name:/Garmin —/}));expect(fx.navigate).toHaveBeenLastCalledWith('garmin15');
 });
 it.each(['A','B','C'] as const)('style %s puts one metrics/calendar block before today workout without duplicates',style=>{
  saveDashboardStyle(fx.owner,style);
  render(<Dashboard ownerId={fx.owner}/>);
  const metrics=screen.getByRole('region',{name:'Métricas e calendário'});
  const today=screen.getByRole('region',{name:'Treino de hoje'});
  expect(metrics.compareDocumentPosition(today)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getAllByRole('region',{name:'Progresso semanal'})).toHaveLength(1);
  expect(screen.getAllByRole('region',{name:'Meta semanal'})).toHaveLength(1);
  expect(within(metrics).getByText('Dados insuficientes')).toBeTruthy();
  expect(within(metrics).getByText('A frequência semanal ainda não está no perfil.')).toBeTruthy();
  expect(screen.getAllByRole('heading',{name:'Métricas & Calendário'})).toHaveLength(1);
  if(style==='C')expect(within(metrics).getByRole('button',{name:'Calendário'})).toBeTruthy();
 });
 it('muscle route preserves folders, editing, starting and creating without fictional records',async()=>{
  saveDashboardStyle(fx.owner,'C');saveDashboardTheme(fx.owner,'dark');
  const r=render(<Dashboard ownerId={fx.owner} section="muscle"/>);
  expect(r.container.querySelector('[data-dashboard-dark]')?.getAttribute('data-dashboard-dark')).toBe('true');
  expect(screen.getByRole('heading',{name:'Musculação'})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Sem pasta'}));
  expect(screen.getByRole('heading',{name:'Ficha sem pasta QA'})).toBeTruthy();
  expect(screen.queryByRole('heading',{name:'Treino real QA',level:3})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Editar Ficha sem pasta QA'}));expect(fx.navigate).toHaveBeenLastCalledWith('editor',{id:'fixture-b'});
  fireEvent.click(screen.getByRole('button',{name:'Abrir ficha'}));expect(fx.navigate).toHaveBeenLastCalledWith('preparation',{id:'fixture-b'});
  fireEvent.click(screen.getByRole('button',{name:'Criar ficha'}));expect(fx.navigate).toHaveBeenLastCalledWith('editor');
  fireEvent.click(screen.getByRole('button',{name:'Pasta QA'}));expect(screen.getByRole('heading',{name:'Treino real QA',level:3})).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'Voltar ao Feed'}));expect(fx.navigate).toHaveBeenLastCalledWith('dashboard');
 });
 it('other account remains A even when guest C was saved, secondary deep link has no duplicate personal list',async()=>{
  saveDashboardStyle(fx.owner,'C');
  fx.owner='synthetic-user-2';fx.profile={id:fx.owner,name:'Outro Atleta'};fx.data={...fx.data,profile:fx.profile};
  const r=render(<Dashboard ownerId={fx.owner} section="guided"/>);
  expect(r.container.querySelector('[data-dashboard-style]')?.getAttribute('data-dashboard-style')).toBe('A');
  expect(screen.getByRole('heading',{name:'Treinos guiados por voz'})).toBeTruthy();
  expect(screen.queryByText('Treino real QA')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Funcional 15 —/}));expect(fx.navigate).toHaveBeenLastCalledWith('funcional15');
 });
});
