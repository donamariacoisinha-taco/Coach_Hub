// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {act,cleanup,render,screen,waitFor} from '@testing-library/react';
const fx=vi.hoisted(()=>({owner:'qa-a',history:vi.fn(),profile:vi.fn(),ensureProfile:vi.fn(),dash:vi.fn(),workoutDetails:vi.fn(),authCallback:null as any,guestProfile:{id:'guest-user-id',name:'Guest local',onboarding_completed:true}}));
vi.mock('./lib/api/authApi',()=>({GUEST_USER_ID:'guest-user-id',isGuestSession:(s:any)=>s?.user?.id==='guest-user-id',authApi:{getUser:async()=>({id:fx.owner}),getSession:async()=>({user:{id:fx.owner}}),onAuthStateChange:(callback:any)=>{fx.authCallback=callback;return {unsubscribe(){fx.authCallback=null;}}}}}));
vi.mock('./lib/api/workoutApi',()=>({workoutApi:{getWorkoutHistory:fx.history,getWorkoutDetails:fx.workoutDetails,getEvolutionLogs:vi.fn().mockResolvedValue([]),getWorkoutLogsSimple:vi.fn().mockResolvedValue([]),countWorkoutHistory:vi.fn().mockResolvedValue(0),getDashboardData:fx.dash,getGuestDashboardData:()=>({workoutName:'Dashboard only guest',profile:fx.guestProfile})}}));
vi.mock('./lib/api/profileApi',()=>({profileApi:{getProfile:fx.profile,ensureProfile:fx.ensureProfile}}));
vi.mock('./lib/api/exerciseApi',()=>({exerciseApi:{getExercises:vi.fn().mockResolvedValue([])}}));
vi.mock('./lib/api/systemTemplatesApi',()=>({systemTemplatesApi:{getTemplates:vi.fn().mockResolvedValue([])}}));
vi.mock('./lib/api/supabase',()=>({supabase:{from:()=>{throw Error('no real database')}}}));

vi.mock('./components/ProgressPhotos',()=>({default:()=>null}));
vi.mock('./components/BioReport',()=>({default:()=>null}));
vi.mock('./components/ShareCard',()=>({default:()=>null}));
vi.mock('./components/EvolutionPanel',()=>({EvolutionPanel:()=>null}));
vi.mock('./features/workout/Garmin15',()=>({default:()=>null,Garmin15History:()=>null}));
vi.mock('./features/workout/Hybrid15',()=>({default:()=>null,Hybrid15History:()=>null}));
vi.mock('./features/workout/Hiit15',()=>({default:()=>null,Hiit15History:()=>null}));
vi.mock('./features/workout/Funcional15',()=>({default:()=>null,Funcional15History:()=>null,GymPlan15History:()=>null}));
vi.mock('./features/user/components/WeeklyCheckIn',()=>({WeeklyCheckIn:()=>null}));
vi.mock('./features/user/components/ReadinessScore',()=>({ReadinessScore:()=>null}));
vi.mock('./features/user/components/EvolutionTimeline',()=>({EvolutionTimeline:()=>null}));
vi.mock('./features/user/components/BodyRecompositionVisualizer',()=>({BodyRecompositionVisualizer:()=>null}));
vi.mock('./features/user/components/ProgressPhotoSystem',()=>({ProgressPhotoSystem:()=>null}));
vi.mock('./features/user/components/ProfileActions',()=>({ProfileActions:()=>null}));
vi.mock('./services/cloudinaryService',()=>({cloudinaryService:{}}));
vi.mock('./components/Auth',()=>({default:()=>null}));
vi.mock('./components/LandingPage',()=>({LandingPage:()=>null}));
vi.mock('./hooks/useSync',()=>({useSync:()=>{}}));
vi.mock('./app/store/workoutStore',()=>({useWorkoutStore:()=>({isHydrated:true})}));
vi.mock('./domain/eke/ekeService',()=>({ekeService:{initialize:async()=>{}}}));
vi.mock('./lib/utils/imagePrefetcher',()=>({imagePrefetcher:{prefetchBatch:()=>{}}}));
vi.mock('./components/GlobalExercisePreviewModal',()=>({GlobalExercisePreviewModal:()=>null}));
vi.mock('./features/onboarding/SmartOnboarding',()=>({default:()=>null}));
vi.mock('./features/workout/WorkoutPlayer',()=>({default:()=>null}));
vi.mock('./components/WorkoutEditor',()=>({default:()=>null}));
vi.mock('./components/WorkoutPreparation',()=>({WorkoutPreparation:()=>null}));
vi.mock('./features/admin/AdminPanelV2',()=>({default:()=>null}));
vi.mock('./components/ExerciseLibrary',()=>({default:()=>null}));
vi.mock('./features/dashboard/MinhaDieta',()=>({MinhaDieta:()=>null}));
vi.mock('./features/dashboard/Dashboard',()=>({default:({ownerId}:any)=><Dash ownerId={ownerId}/>}));
vi.mock('./lib/guest/guestPersistence',()=>({getGuestProfile:()=>fx.guestProfile,saveGuestProfile:()=>fx.guestProfile}));
import App from './App';
import {NavigationContext} from './navigation/navigation';
import HistoryView from './components/HistoryView';
import ProfileViewV2 from './features/user/ProfileViewV2';
import {useSmartQuery} from './hooks/useSmartQuery';
import {cacheStore} from './lib/cache/cacheStore';
import {useUserStore} from './store/userStore';
import {useAuthStore} from './store/authStore';
import {dashboardCacheKey, loadOwnerDashboard, invalidateDashboardCache} from './lib/cache/dashboardCache';
import {usePrefetch} from './hooks/usePrefetch';
import {ErrorProvider} from './hooks/useErrorHandler';
function Dash({ownerId}:{ownerId:string}) {
  const q=useSmartQuery(dashboardCacheKey(ownerId),()=>loadOwnerDashboard(ownerId),{revalidateOnFocus:false});
  return <> {(q.data as any)?.workoutName||'Aguardando'} </>;
}
const changeOwner = (owner: string) => act(() => {
  fx.owner=owner;
  fx.authCallback?.('SIGNED_IN',{user:{id:owner}});
});
const goTo = (view:string,params:any={}) => act(() => {
  const state={view,params};
  window.history.pushState(state,'','/'+view);
  window.dispatchEvent(new PopStateEvent('popstate',{state}));
});
const record=(owner:string)=>({id:'history-'+owner,user_id:owner,category_id:'w-'+owner,category_name:'History only '+owner,created_at:'2026-12-30T12:00:00Z',completed_at:'2026-12-30T12:30:00Z',duration_minutes:30,exercises_count:1});
const profile=(owner:string)=>({id:owner,name:'Profile only '+owner,full_name:'Profile only '+owner,gender:'Masculino',height:175,weight:80,age:40,onboarding_completed:true});
beforeEach(()=>{localStorage.clear();cacheStore.clear();fx.owner='qa-a';fx.authCallback=null;window.history.replaceState({},'','/dashboard');fx.history.mockReset().mockImplementation((id:string)=>Promise.resolve([record(id)]));fx.dash.mockReset().mockImplementation((id:string)=>Promise.resolve({workoutName:'Dashboard only '+id}));fx.profile.mockReset().mockImplementation((id:string)=>Promise.resolve(profile(id)));fx.ensureProfile.mockReset().mockImplementation((id:string)=>Promise.resolve(profile(id)));useUserStore.getState().setProfile(null);useAuthStore.getState().setSession({user:{id:'qa-a'}});Object.defineProperty(window,'matchMedia',{configurable:true,value:()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}})});});
afterEach(cleanup);
it('keeps prior dashboards scoped and loads B instead of A after remount',async()=>{
 const a=render(<Dash ownerId="qa-a"/>);await screen.findByText('Dashboard only qa-a');a.unmount();
 fx.owner='qa-b';useAuthStore.getState().setSession({user:{id:'qa-b'}});
 render(<Dash ownerId="qa-b"/>);await screen.findByText('Dashboard only qa-b');
 expect(screen.queryByText('Dashboard only qa-a')).toBeNull();
 expect(fx.dash.mock.calls).toEqual([['qa-a'],['qa-b']]);
 expect(cacheStore.get(dashboardCacheKey('qa-a'))).toEqual({workoutName:'Dashboard only qa-a'});
});
it('does not allow a delayed dashboard response or prefetch to poison another owner',async()=>{
 let done:any;fx.dash.mockImplementationOnce(()=>new Promise(r=>done=r));const a=render(<Dash ownerId="qa-a"/>);
 await waitFor(()=>expect(done).toBeTypeOf('function'));a.unmount();fx.owner='qa-b';
 render(<Dash ownerId="qa-b"/>);await screen.findByText('Dashboard only qa-b');
 await act(async()=>done({workoutName:'Dashboard late qa-a'}));
 expect(cacheStore.get(dashboardCacheKey('qa-b'))).toEqual({workoutName:'Dashboard only qa-b'});
 await expect(loadOwnerDashboard('qa-a')).rejects.toThrow('A conta mudou');
 expect(screen.queryByText('Dashboard late qa-a')).toBeNull();
});
it('scopes prefetch and invalidation, and never requests guest data remotely',async()=>{
 const Prefetch=({ownerId}:{ownerId:string})=>{const p=usePrefetch();return <button onClick={()=>p(dashboardCacheKey(ownerId),()=>loadOwnerDashboard(ownerId))}>prefetch</button>};
 const a=render(<Prefetch ownerId="qa-a"/>);await act(async()=>screen.getByText('prefetch').click());
 await waitFor(()=>expect(cacheStore.get(dashboardCacheKey('qa-a'))).toBeTruthy());a.unmount();
 fx.owner='guest-user-id';render(<Dash ownerId="guest-user-id"/>);await screen.findByText('Dashboard only guest');
 expect(fx.dash.mock.calls).toEqual([['qa-a']]);
 invalidateDashboardCache('qa-a');expect(cacheStore.get(dashboardCacheKey('qa-a'))).toBeNull();
 expect(cacheStore.get(dashboardCacheKey('guest-user-id'))).toBeTruthy();
});
it('App remounts actual HistoryView on same-route account change; no old history remains',async()=>{
 window.history.replaceState({},'','/history');render(<App/>);await waitFor(()=>expect(fx.authCallback).toBeTypeOf('function'));
 await waitFor(()=>expect(useUserStore.getState().profile?.id).toBe('qa-a'));
 goTo('history',{tab:'sessions'});await screen.findByText('History only qa-a');
 changeOwner('qa-b');await screen.findByText('History only qa-b');expect(screen.queryByText('History only qa-a')).toBeNull();
 expect(fx.history.mock.calls).toEqual([['qa-a'],['qa-b']]);
});
it('profile old unmounted request cannot overwrite global user store of new account',async()=>{
 let done:any;fx.profile.mockImplementationOnce(()=>new Promise(r=>done=r));
 const a=render(<NavigationContext.Provider value={{current:{view:'profile',params:{}},navigate:vi.fn(),goBack:vi.fn(),theme:'light',toggleTheme:vi.fn(),profile:null}}><ProfileViewV2 ownerId="qa-a"/></NavigationContext.Provider>);
 await waitFor(()=>expect(done).toBeTypeOf('function'));a.unmount();fx.owner='qa-b';useAuthStore.getState().setSession({user:{id:'qa-b'}});
 render(<NavigationContext.Provider value={{current:{view:'profile',params:{}},navigate:vi.fn(),goBack:vi.fn(),theme:'light',toggleTheme:vi.fn(),profile:null}}><ProfileViewV2 ownerId="qa-b"/></NavigationContext.Provider>);
 await waitFor(()=>expect(useUserStore.getState().profile?.id).toBe('qa-b'));await act(async()=>done(profile('qa-a')));
 expect(useUserStore.getState().profile?.id).toBe('qa-b');
});
it('App ignores old ensureProfile after switch and retains same-owner profile on token refresh',async()=>{
 let done:any;fx.ensureProfile.mockImplementationOnce(()=>new Promise(r=>done=r));render(<App/>);
 await waitFor(()=>expect(done).toBeTypeOf('function'));changeOwner('qa-b');
 await waitFor(()=>expect(useUserStore.getState().profile?.id).toBe('qa-b'));await act(async()=>done(profile('qa-a')));
 expect(useUserStore.getState().profile?.id).toBe('qa-b');let refreshDone:any;
 fx.ensureProfile.mockImplementationOnce(()=>new Promise(r=>refreshDone=r));
 act(()=>fx.authCallback('TOKEN_REFRESHED',{user:{id:'qa-b'}}));
 expect(useUserStore.getState().profile?.id).toBe('qa-b');
 await act(async()=>refreshDone(profile('qa-b')));expect(useUserStore.getState().profile?.id).toBe('qa-b');
});
it('provider INITIAL_SESSION null does not override a valid local guest session',async()=>{
 fx.owner='guest-user-id';localStorage.setItem('kyron_guest_session','{"user":{"id":"guest-user-id"}}');
 render(<App/>);await waitFor(()=>expect(fx.authCallback).toBeTypeOf('function'));
 act(()=>fx.authCallback('INITIAL_SESSION',null));await screen.findByText('Dashboard only guest');
 expect(useUserStore.getState().profile?.id).toBe('guest-user-id');expect(fx.ensureProfile).not.toHaveBeenCalled();
});

it('maintains one live auth listener under StrictMode and ignores obsolete init',async()=>{
 render(<React.StrictMode><App/></React.StrictMode>);await screen.findByText('Dashboard only qa-a');
 expect(fx.authCallback).toBeTypeOf('function');
 changeOwner('qa-b');await screen.findByText('Dashboard only qa-b');
 expect(screen.queryByText('Dashboard only qa-a')).toBeNull();
});
