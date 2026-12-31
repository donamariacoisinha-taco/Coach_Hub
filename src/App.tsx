import {dashboardSectionFromPath,dashboardSectionPath} from './features/dashboard/dashboardPreferences';
import Garmin15 from './features/workout/Garmin15';

import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { UserProfile } from './types';
import { NavigationContext, NavigationState, Theme, View } from './navigation/navigation';
import Auth from './components/Auth';
import { LandingPage } from './components/LandingPage';
import { useSync } from './hooks/useSync';
import { useUserStore } from './store/userStore';
import { useAuthStore } from './store/authStore';
import { ErrorProvider } from './hooks/useErrorHandler';
import { authApi, isGuestSession } from './lib/api/authApi';
import { profileApi } from './lib/api/profileApi';
import { exerciseApi } from './lib/api/exerciseApi';
import { exerciseLibraryCacheKey } from './lib/exercises/libraryCache';
import { loadExerciseLibrary as loadScopedExerciseLibrary } from './lib/exercises/loadExerciseLibrary';
import { usePrefetch } from './hooks/usePrefetch';
import { imagePrefetcher } from './lib/utils/imagePrefetcher';
import { cacheStore } from './lib/cache/cacheStore';
import { dashboardCacheKey, loadOwnerDashboard } from './lib/cache/dashboardCache';
import { useWorkoutStore } from './app/store/workoutStore';
import { Home, Dumbbell, History as HistoryIcon, User, Shield, Flame, Apple, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GlobalExercisePreviewModal } from './components/GlobalExercisePreviewModal';
import { ExercisePreviewProvider } from './context/ExercisePreviewContext';
import { NavItem } from './components/ui/NavItem';
import { isAdmin } from './lib/utils/auth';
import { ekeService } from './domain/eke/ekeService';
const kyronLogo = '/icons/kyron-symbol.svg';
import { getGuestProfile } from './lib/guest/guestPersistence';

const loadOnboarding = () => import('./features/onboarding/SmartOnboarding');
const loadDashboard = () => import('./features/dashboard/Dashboard');
const loadHybrid15 = () => import('./features/workout/Hybrid15');
const loadHiit15 = () => import('./features/workout/Hiit15');
const loadFuncional15 = () => import('./features/workout/Funcional15');
const loadWorkoutPlayer = () => import('./features/workout/WorkoutPlayer');
const loadWorkoutEditor = () => import('./components/WorkoutEditor');
const loadWorkoutPreparation = () => import('./components/WorkoutPreparation');
const loadAdmin = () => import('./features/admin/AdminPanelV2');
const loadHistory = () => import('./components/HistoryView');
const loadProfile = () => import('./features/user/ProfileViewV2');
const loadExerciseLibrary = () => import('./components/ExerciseLibrary');
const loadDiet = () => import('./features/dashboard/MinhaDieta');

const SmartOnboarding = lazy(loadOnboarding);
const Dashboard = lazy(loadDashboard);
const Hybrid15 = lazy(loadHybrid15);
const Hiit15 = lazy(loadHiit15);
const Funcional15 = lazy(loadFuncional15);
const WorkoutPlayer = lazy(loadWorkoutPlayer);
const WorkoutEditor = lazy(loadWorkoutEditor);
const WorkoutPreparation = lazy(() => loadWorkoutPreparation().then(module => ({ default: module.WorkoutPreparation })));
const AdminPanelV2 = lazy(loadAdmin);
const HistoryView = lazy(loadHistory);
const ProfileViewV2 = lazy(loadProfile);
const ExerciseLibrary = lazy(loadExerciseLibrary);
const MinhaDieta = lazy(() => loadDiet().then(module => ({ default: module.MinhaDieta })));

const PROTECTED_VIEWS: View[] = ['dashboard', 'workout', 'editor', 'history', 'admin', 'profile', 'library', 'dieta', 'preparation', 'hybrid15', 'hiit15', 'funcional15', 'gymplan15', 'garmin15'];
const RouteLoadingFallback: React.FC = () => (
  <div
    className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center"
    role="status"
    aria-live="polite"
    aria-label="Carregando tela"
  >
    <div className="mb-4 h-8 w-8 animate-spin rounded-full border-4 border-[#7BA7FF] border-t-transparent" />
    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
      Preparando sua experiência...
    </p>
  </div>
);

const getPathFromState = (view: View, params: any) => {
  switch (view) {
    case 'landing': return '/';
    case 'dashboard': return dashboardSectionPath(params.dashboardSection||(params.folderId?'muscle':'home'));
    case 'hybrid15': return '/hybrid15';
    case 'hiit15': return '/hiit15';
    case 'funcional15': return '/funcional15';
    case 'gymplan15': return '/gymplan15';
    case 'garmin15': return '/garmin15';
    case 'workout': return params.id ? `/workout/${params.id}` : '/workout';
    case 'preparation': return params.id ? `/preparation/${params.id}` : '/preparation';
    case 'editor': return params.id ? `/editor/${params.id}` : '/editor';
    case 'profile': return '/profile';
    case 'history': return '/history';
    case 'library': return '/library';
    case 'dieta': return '/dieta';
    case 'admin': return '/admin';
    case 'auth': return '/auth';
    case 'onboarding': return '/onboarding';
    default: return '/';
  }
};

const getStateFromUrl = (): NavigationState => {
  const path = window.location.pathname;
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return { view: 'landing', params: {} };
  const view = parts[0] as View;
  const id = parts[1];
  if(view==='dashboard')return {view,params:{dashboardSection:dashboardSectionFromPath(id)}};
  const validViews: View[] = ['auth', 'onboarding', 'dashboard', 'workout', 'preparation', 'editor', 'history', 'admin', 'profile', 'library', 'dieta', 'hybrid15', 'hiit15', 'funcional15', 'gymplan15', 'garmin15'];
  if (validViews.includes(view)) return { view, params: id ? { id } : {} };
  return { view: 'landing', params: {} };
};

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const { profile: storedProfile, setProfile } = useUserStore();
  const ownerId = session?.user?.id as string | undefined;
  const profile = storedProfile?.id === ownerId ? storedProfile : null;
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('coach_theme') as Theme) || 'light');
  const [navState, setNavState] = useState<NavigationState>(getStateFromUrl);
  const { isHydrated } = useWorkoutStore();
  const prefetch = usePrefetch();
  const isInitializing = useRef(false);
  const activeOwner = useRef<string | null>(null);
  const ownerEpoch = useRef(0);
  const profileRequest = useRef(0);
  const authEventCount = useRef(0);

  const applySession = (next: any) => {
    const nextOwner = next?.user?.id || null;
    if (activeOwner.current !== nextOwner) {
      activeOwner.current = nextOwner;
      ownerEpoch.current++;
      profileRequest.current++;
      if (useUserStore.getState().profile?.id !== nextOwner) setProfile(null);
    }
    setSession(next);
    useAuthStore.getState().setSession(next);
  };

  const enterGuestMode = (guestSession: any) => {
    setProfile(getGuestProfile() as UserProfile);
    setLoading(false);
    if (getStateFromUrl().view === 'auth' || getStateFromUrl().view === 'landing') {
      navigate('dashboard');
    }
  };

  // Initial Prefetching
  useEffect(() => {
    const preloadRoutes = () => {
      void loadDashboard();
      void loadWorkoutEditor();
      void loadWorkoutPlayer();
      void loadWorkoutPreparation();
      void loadHistory();
      void loadProfile();
      void loadExerciseLibrary();
      void loadDiet();
    };
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(preloadRoutes);
    else window.setTimeout(preloadRoutes, 300);
  }, []);

  useEffect(() => {
    const initPrefetch = async () => {
      if (localStorage.getItem('kyron_guest_session')) return;
      // 1. Prefetch most used exercises images
      try {
        const exercises = await exerciseApi.getExercises();
        const topImages = exercises.slice(0, 10).map(ex => ex.image_url).filter(Boolean) as string[];
        imagePrefetcher.prefetchBatch(topImages);
      } catch (e) {
        console.warn("Initial image prefetch failed", e);
      }
    };
    
    initPrefetch();
  }, []);

  // 1. Core Services & Theme
  useSync();
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const fetchProfile = async (userId: string) => {
    const request = ++profileRequest.current;
    const epoch = ownerEpoch.current;
    const isCurrent = () => activeOwner.current === userId && ownerEpoch.current === epoch && profileRequest.current === request;
    if (!isCurrent()) return;
    console.log(`[APP][DEBUG] Buscando/Garantindo perfil do usuário: ${userId}`);
    try {
      if (!isHydrated) {
        console.log("[APP] Aguardando hidratação do store...");
        return; 
      }

      // Garantir que o perfil existe
      const profileData = await profileApi.ensureProfile(userId);
      if (!isCurrent()) return;

      if (!profileData || profileData.id !== userId) {
        console.error(`[APP] Falha crítica: Perfil não pôde ser garantido para ${userId}`);
        setProfile(null);
        navigate('auth');
        return;
      }

      console.log(`[APP] Perfil carregado:`, { 
        id: profileData.id, 
        completed: profileData.onboarding_completed 
      });

      setProfile(profileData);
      
      const urlState = getStateFromUrl();
      
      // Se o onboarding não estiver completo, o usuário DEVE ir para o onboarding
      if (!profileData.onboarding_completed) {
        console.log("[APP] Onboarding incompleto, redirecionando...");
        if (urlState.view !== 'onboarding') {
          navigate('onboarding');
        }
      } else {
        // Se estiver logado e na tela de entrada/auth, decide para onde ir
        if (urlState.view === 'landing' || urlState.view === 'auth' || urlState.view === 'onboarding') {
          navigate('dashboard');
        }
      }
    } catch (err) {
      if (isCurrent()) console.error("[APP] Erro crítico ao carregar perfil:", err);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  };

  // 2. Efeito de Inicialização Principal
  useEffect(() => {
    // Definimos o timeout de segurança IMEDIATAMENTE para evitar telas brancas infinitas
    const safetyTimeout = setTimeout(() => {
      setLoading(curr => {
        if (curr) console.warn("[APP] Inicialização lenta detectada. Forçando desbloqueio da UI.");
        return false;
      });
    }, 8000); 

    if (!isHydrated) {
      console.log("[APP] Aguardando hidratação do store para iniciar...");
      return () => clearTimeout(safetyTimeout);
    }
    
    if (isInitializing.current) return () => clearTimeout(safetyTimeout);
    isInitializing.current = true;
    let alive = true;

    const initApp = async () => {
      const initialEvents = authEventCount.current;
      console.log("[APP] Iniciando inicialização...");
      try {
        await ekeService.initialize();
        console.log("[APP] EKE Initialized");
        const currentSession = await authApi.getSession();
        // A newer auth event is authoritative; a delayed initial read must not restore the old owner.
        if (!alive || authEventCount.current !== initialEvents) return;
        applySession(currentSession);
        
        if (isGuestSession(currentSession)) {
          enterGuestMode(currentSession);
        } else if (currentSession) {
          console.log("[APP] Sessão ativa encontrada:", currentSession.user.id);
          await fetchProfile(currentSession.user.id);
        } else {
          console.log("[APP] Nenhuma sessão ativa.");
          setLoading(false);
        }
      } catch (err) {
        if (alive && authEventCount.current === initialEvents) {
          console.error("[APP] Erro crítico na inicialização:", err);
          setLoading(false);
        }
      } finally {
        if (authEventCount.current === initialEvents) clearTimeout(safetyTimeout);
      }
    };

    initApp();

    const subscription = authApi.onAuthStateChange((event, s) => {
      if (!alive) return;
      console.log(`[AUTH] Evento detectado: ${event}`);
      if (event === 'INITIAL_SESSION' && !s && localStorage.getItem('kyron_guest_session')) return;
      authEventCount.current++;
      applySession(s);
      if (isGuestSession(s)) {
        enterGuestMode(s);
      } else if (s) {
        fetchProfile(s.user.id);
      } else {
        setProfile(null);
        setLoading(false);
        // Keep this protected deep link in place so its normal login can return to the requested program.
        const requestedView = getStateFromUrl().view;
        if (requestedView !== 'hybrid15' && requestedView !== 'hiit15' && requestedView !== 'funcional15' && requestedView !== 'gymplan15' && requestedView !== 'garmin15' && PROTECTED_VIEWS.includes(requestedView)) {
          navigate('landing');
        }
      }
    });

    const handlePopState = (event: PopStateEvent) => setNavState(event.state || getStateFromUrl());
    window.addEventListener('popstate', handlePopState);
    const cleanupInterval = setInterval(() => cacheStore.cleanup(), 600000);

    return () => {
      alive = false;
      isInitializing.current = false;
      ownerEpoch.current++;
      profileRequest.current++;
      authEventCount.current++;
      subscription.unsubscribe();
      clearTimeout(safetyTimeout);
      window.removeEventListener('popstate', handlePopState);
      clearInterval(cleanupInterval);
    };
  }, [isHydrated]); // Executa uma vez após hidratação

  // 3. Efeito Reativo de Perfil
  useEffect(() => {
    if (isHydrated && session && !isGuestSession(session) && !profile && !loading) {
      fetchProfile(session.user.id);
    }
  }, [isHydrated, session, profile, loading]);

  const navigate = (view: View, params: any = {}) => {
    if ('vibrate' in navigator) navigator.vibrate(5);
    const newState = { view, params };
    const path = getPathFromState(view, params);
    try {
      if (window.location.pathname !== path) {
        window.history.pushState(newState, '', path);
      }
    } catch (e) {
      console.warn("History API indisponível:", e);
    }
    setNavState(newState);
  };

  const goBack = () => {
    if (navState.view === 'admin') {
      navigate('dashboard');
    } else if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate('dashboard');
    }
  };

  const toggleTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    localStorage.setItem('coach_theme', newTheme);
  };

  if (loading) return (
    <div className="h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
      {/* Light atmospheric glow */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[450px] h-[450px] rounded-full blur-[100px] bg-[#7BA7FF]/5 animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[450px] h-[450px] rounded-full blur-[100px] bg-[#818CF8]/5" />
      </div>
      <div className="relative z-10 flex flex-col items-center">
        <div className="w-10 h-10 border-4 border-[#7BA7FF] border-t-transparent rounded-full animate-spin mb-6" />
        <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.25em]">Carregando Seu OS de Alta Performance...</p>
      </div>
    </div>
  );

  const isSuspended = Boolean(
    session?.user?.id
    && profile?.account_status === 'suspended'
    && !isAdmin(profile)
  );

  if (isSuspended) {
    return (
      <div className="h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white relative overflow-hidden font-sans">
        <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden select-none">
          <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full blur-[120px] bg-[#818CF8]/5" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full blur-[120px] bg-rose-500/5" />
        </div>

        <div className="relative z-10 max-w-md w-full bg-slate-900 border border-slate-800 p-10 rounded-[3rem] shadow-2xl flex flex-col items-center">
          <div className="w-16 h-16 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-2xl flex items-center justify-center mb-6">
            <Lock size={28} />
          </div>
          
          <h2 className="text-2xl font-black text-white tracking-tight uppercase">Acesso Bloqueado</h2>
          <p className="text-[10px] font-bold text-[#7BA7FF] uppercase tracking-widest mt-2">Kyron OS // Segurança de Base de Dados</p>
          
          <p className="text-xs text-slate-450 mt-6 leading-relaxed font-semibold">
            Seu perfil de atleta foi classificado com estado <span className="text-amber-400 font-black uppercase">Suspenso</span> por um administrador do sistema.
          </p>
          <p className="text-xs text-slate-450 mt-3 leading-relaxed font-semibold">
            Suas preferências, treinos, e histórico de evolução permanecem <span className="text-emerald-400 font-black">protegidos e intactos</span> em nossos servidores, mas o acesso ativo aos recursos premium e rotinas está bloqueado temporariamente.
          </p>

          <div className="w-full pt-8 mt-8 border-t border-slate-800">
            <button 
              onClick={async () => {
                await authApi.signOut();
                window.location.reload();
              }}
              className="w-full h-12 bg-white hover:bg-slate-100 text-slate-950 font-black text-xs uppercase tracking-widest rounded-2xl transition-all active:scale-98 cursor-pointer"
            >
              Entrar com Outro Usuário
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isImmersive = ['workout', 'hybrid15', 'hiit15', 'funcional15', 'gymplan15', 'garmin15', 'preparation', 'onboarding', 'editor', 'landing', 'auth'].includes(navState.view);

  const streakValue = profile?.workout_streak || 0;
  const readiness = Math.min(98, 78 + Math.min(streakValue * 2, 12));
  let primaryGlow = "from-[#7BA7FF]/8"; 
  let secondaryGlow = "to-[#818CF8]/6"; 
  
  if (readiness >= 90) {
    primaryGlow = "from-[#FBBF24]/8";
    secondaryGlow = "to-[#7BA7FF]/6";
  } else if (readiness > 70 && readiness < 90) {
    primaryGlow = "from-[#60A5FA]/8";
    secondaryGlow = "to-[#A5C8FF]/6";
  } else {
    primaryGlow = "from-[#818CF8]/8";
    secondaryGlow = "to-[#C084FC]/6";
  }

  return (
    <ErrorProvider>
      <NavigationContext.Provider value={{ current: navState, navigate, goBack, theme, toggleTheme, profile }}>
        <ExercisePreviewProvider>
          <div className="h-screen flex flex-col lg:flex-row bg-[#F8FAFC] overflow-hidden text-slate-900 relative">
          
          {/* Dynamic Living Background Engine - Atmospheric subtle glows */}
          <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden select-none">
            <div className={`absolute top-[-15%] left-[-10%] w-[550px] h-[550px] rounded-full blur-[130px] mix-blend-multiply living-blur-1 bg-gradient-to-tr ${primaryGlow}`} />
            <div className={`absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full blur-[120px] mix-blend-screen living-blur-2 bg-gradient-to-br ${secondaryGlow}`} />
          </div>

          {!isImmersive && session && (
            <aside className="hidden lg:flex w-24 bg-white/70 backdrop-blur-xl border-r border-slate-200/40 flex-col items-center shrink-0 justify-between py-10 shadow-[4px_0_30px_rgba(15,23,42,0.02)] z-30">
               <div className="w-10 h-10 bg-gradient-to-tr from-[#7BA7FF]/15 via-white/85 to-[#818CF8]/15 backdrop-blur-md border border-white/40 rounded-xl flex items-center justify-center overflow-hidden shadow-md p-0 shrink-0">
                 <img src={kyronLogo} alt="KYRON OS" className="h-8 w-8 object-contain" />
               </div>
               
               {profile?.workout_streak && profile.workout_streak > 0 && (
                 <div className="flex flex-col items-center gap-1.5 my-6">
                   <Flame size={20} className="text-[#818CF8] fill-[#818CF8]/20 animate-pulse" />
                   <span className="text-[10px] font-extrabold text-[#818CF8] tracking-widest uppercase">{profile.workout_streak}d</span>
                 </div>
               )}

                <div className="flex flex-col items-center gap-7 w-full py-4">
                  <NavItem 
                    id="dashboard"
                    icon={Home}
                    label="Feed"
                    showLabel={true}
                    isActive={navState.view === 'dashboard'}
                    onClick={() => navigate('dashboard')}
                    onMouseEnter={() => {
                      void loadDashboard();
                      if (ownerId) void prefetch(dashboardCacheKey(ownerId), () => loadOwnerDashboard(ownerId));
                    }}
                  />
                  
                  <NavItem
                    id="library"
                    icon={Dumbbell}
                    label="Library"
                    showLabel={true}
                    isActive={navState.view === 'library'}
                    onClick={() => navigate('library')}
                    onMouseEnter={() => session?.user?.id && prefetch(exerciseLibraryCacheKey(session.user.id), async () => {
                        void loadExerciseLibrary();
                        return loadScopedExerciseLibrary(session.user.id);
                      })}
                  />
                  
                  <NavItem 
                    id="dieta"
                    icon={Apple}
                    label="Nutrition"
                    showLabel={true}
                    isActive={navState.view === 'dieta'}
                    onClick={() => navigate('dieta')}
                    onMouseEnter={() => {
                      void loadDiet();
                    }}
                  />
                  
                  <NavItem 
                    id="history"
                    icon={HistoryIcon}
                    label="Evolution"
                    showLabel={true}
                    isActive={navState.view === 'history'}
                    onClick={() => navigate('history')}
                    onMouseEnter={() => { void loadHistory(); }}
                  />

                  {isAdmin(profile) && (
                    <NavItem 
                      id="admin"
                      icon={Shield}
                      label="Admin"
                      showLabel={true}
                      isActive={navState.view === 'admin'}
                      onClick={() => navigate('admin')}
                      onMouseEnter={() => {
                        void loadAdmin();
                      }}
                      badge="Pro"
                    />
                  )}
                  
                  <NavItem 
                    id="profile"
                    icon={User}
                    label="Identity"
                    showLabel={true}
                    isActive={navState.view === 'profile'}
                    onClick={() => navigate('profile')}
                    onMouseEnter={() => { void loadProfile(); }}
                  />
                </div>
              </aside>
            )}

          <main className={`flex-1 min-h-0 ${navState.view === 'workout' ? 'overflow-hidden' : 'overflow-y-auto'} no-scrollbar relative z-10 bg-transparent`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={navState.view + (navState.params.id || '') + (navState.view==='dashboard'?(navState.params.dashboardSection||''):'')}
                initial={{ opacity: 0, scale: 0.995, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.995, y: -10 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className={navState.view === 'workout' ? 'h-full min-h-0 overflow-hidden' : 'min-h-full'}
              >
                {(navState.view === 'hybrid15' || navState.view === 'hiit15' || navState.view === 'funcional15' || navState.view === 'gymplan15' || navState.view === 'garmin15') && !session ? (
                  <Auth stayOnRoute programName={navState.view === 'garmin15' ? 'Garmin' : navState.view === 'gymplan15' ? 'GymPlan 15' : navState.view === 'funcional15' ? 'Funcional 15' : navState.view === 'hiit15' ? 'HIIT 15' : undefined} onBack={() => navigate('landing')} />
                ) : PROTECTED_VIEWS.includes(navState.view) && !session ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center min-h-[50vh]">
                    <div className="w-8 h-8 border-4 border-[#7BA7FF] border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sincronizando Sessão...</p>
                  </div>
                ) : (
                  <Suspense fallback={<RouteLoadingFallback />}>
                    {navState.view === 'landing' && <LandingPage onStart={() => navigate('auth')} onLogin={() => navigate('auth')} />}
                    {navState.view === 'auth' && <Auth onBack={() => navigate('landing')} />}
                    {navState.view === 'onboarding' && <SmartOnboarding />}
                    {navState.view === 'dashboard' && ownerId && <Dashboard key={ownerId} ownerId={ownerId} initialFolderId={navState.params?.folderId} section={navState.params?.dashboardSection} />}
                    {navState.view === 'workout' && <WorkoutPlayer workoutId={navState.params.id} />}
                    {navState.view === 'hybrid15' && <Hybrid15 key={session?.user?.id || 'no-session'} />}
                    {navState.view === 'hiit15' && <Hiit15 key={session?.user?.id || 'no-session'} />}
                    {navState.view === 'funcional15' && <Funcional15 key={session?.user?.id || 'no-session'} />}
                    {navState.view === 'gymplan15' && <Funcional15 gymplan key={session?.user?.id || 'no-session'} />}
                    {navState.view === 'garmin15' && <Garmin15 key={session?.user?.id || 'no-session'} />}
                    {navState.view === 'preparation' && <WorkoutPreparation workoutId={navState.params.id} />}
                    {navState.view === 'editor' && <WorkoutEditor workoutId={navState.params.id} />}
                    {navState.view === 'history' && ownerId && <HistoryView key={ownerId} />}
                    {navState.view === 'library' && session?.user?.id && <ExerciseLibrary key={session.user.id} ownerId={session.user.id} />}
                    {navState.view === 'dieta' && <MinhaDieta />}
                    {navState.view === 'profile' && ownerId && <ProfileViewV2 key={ownerId} ownerId={ownerId} />}
                    {navState.view === 'admin' && (
                      isAdmin(profile) ? <AdminPanelV2 onBack={goBack} /> : ownerId && <Dashboard key={ownerId} ownerId={ownerId} initialFolderId={navState.params?.folderId} />
                    )}
                  </Suspense>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          {!isImmersive && session && navState.view !== 'admin' && (
            <div className="lg:hidden fixed bottom-5 left-2 right-2 min-[370px]:left-4 min-[370px]:right-4 z-50">
              <nav className="h-[4.5rem] bg-white/75 backdrop-blur-xl border border-white/40 px-1 min-[370px]:px-2 flex items-center justify-around rounded-[1.80rem] shadow-[0_12px_45px_rgba(15,23,42,0.08)]">
                {[
                  { id: 'dashboard', icon: Home, label: 'Feed' },
                  { id: 'library', icon: Dumbbell, label: 'Library' },
                  { id: 'dieta', icon: Apple, label: 'Nutrition' },
                  { id: 'admin', icon: Shield, label: 'Admin', adminOnly: true, badge: 'Pro' },
                  { id: 'history', icon: HistoryIcon, label: 'Evolution' },
                  { id: 'profile', icon: User, label: 'Identity' }
                ].filter(item => !item.adminOnly || isAdmin(profile)).map((item) => (
                  <NavItem 
                    key={item.id}
                    id={item.id}
                    icon={item.icon}
                    label={item.label}
                    showLabel={true}
                    className="flex-1 px-0 min-[370px]:px-0 sm:px-0"
                    isActive={navState.view === item.id}
                    onClick={() => navigate(item.id as View)}
                    badge={item.badge}
                    onMouseEnter={() => {
                      if (item.id === 'dashboard') {
                        void loadDashboard();
                        if (ownerId) void prefetch(dashboardCacheKey(ownerId), () => loadOwnerDashboard(ownerId));
                      }
                      if (item.id === 'library') session?.user?.id && prefetch(exerciseLibraryCacheKey(session.user.id), async () => {
                        void loadExerciseLibrary();
                        return loadScopedExerciseLibrary(session.user.id);
                      });
                      if (item.id === 'history') void loadHistory();
                      if (item.id === 'profile') void loadProfile();
                      if (item.id === 'dieta') void loadDiet();
                      if (item.id === 'admin') void loadAdmin();
                    }}
                  />
                ))}
              </nav>
            </div>
          )}
        </div>
        <GlobalExercisePreviewModal />
      </ExercisePreviewProvider>
    </NavigationContext.Provider>
  </ErrorProvider>
  );
};

export default App;
