
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Exercise } from '../types';
import { authApi } from '../lib/api/authApi';
import { exerciseApi } from '../lib/api/exerciseApi';
import { geminiService } from '../services/geminiService';
import { AI_TIP_TIMEOUT_MS, raceWithTimeout } from '../lib/aiTipTimeout';
import { useNavigation } from '../navigation/navigation';
import ExerciseMediaPreview from './ExerciseMediaPreview';
import { useExercisePreview } from '../context/ExercisePreviewContext';
import { ExerciseProgress } from './ExerciseProgress';
import { ScreenState } from './ui/ScreenState';
import { ExerciseSkeleton } from './ui/Skeleton';
import { useSmartQuery } from '../hooks/useSmartQuery';
import { exerciseLibraryCacheKey, type ExerciseLibraryData } from '../lib/exercises/libraryCache';
import { loadExerciseLibrary, requireExerciseLibraryOwner } from '../lib/exercises/loadExerciseLibrary';
import { useCatalogExerciseMedia } from '../lib/exercises/catalogMedia';
import { Search, MoreVertical, Info, History, TrendingUp, X, ChevronRight, Heart, Settings, Sparkles, Dumbbell, Play, Shield, Star, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ekeService } from '../domain/eke/ekeService';
import { EKEExplanation } from './eke/EKEExplanation';
import { Goal, ExperienceLevel } from '../types';
import {
  buildExerciseFilterGroups,
  buildExerciseSearchText,
  exerciseMatchesMuscleFilter,
  getExerciseFilterSide,
  normalizeExerciseFilterText,
} from '../lib/exercises/exerciseFilters';

function LibraryCardMedia({ exercise }: { exercise: Exercise }) {
  const media = useCatalogExerciseMedia(exercise);
  const { openExercisePreview } = useExercisePreview();
  return <div className="w-[84px] h-14 bg-slate-50/50 border border-slate-100 rounded-2xl overflow-hidden flex items-center justify-center p-1 shrink-0 shadow-inner z-10">
    {media.available ? <button type="button"
      aria-label={media.image ? `Ver demonstração de ${exercise.name}` : `Assistir demonstração de ${exercise.name}`}
      className="w-full h-full min-h-11 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700 flex items-center justify-center cursor-zoom-in"
      onClick={e => { e.stopPropagation(); openExercisePreview(exercise.name, media.image, exercise.muscle_group, media.video); }}>
      {media.image ? <img src={media.image} alt="" className="w-full h-full object-contain" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={media.onImageError} />
        : <Play size={22} className="text-blue-700" aria-hidden="true" />}
    </button> : <div title="Demonstração indisponível" className="text-slate-500 text-center">
      <Dumbbell size={20} aria-hidden="true" className="mx-auto" /><span className="block text-[8px] leading-none font-semibold mt-0.5">Sem mídia</span><span className="sr-only">Demonstração indisponível</span>
    </div>}
  </div>;
}
function LibraryDetailMedia({ exercise }: { exercise: Exercise; key?: string }) {
  const { openExercisePreview } = useExercisePreview();
  const media = useCatalogExerciseMedia(exercise);
  return <div className="w-full aspect-[3/2] bg-[#F7F8FA] rounded-[2.5rem] overflow-hidden flex items-center justify-center p-6 text-slate-600">
    {media.video ? <ExerciseMediaPreview name={exercise.name} image={media.image} video={media.video} />
      : media.image ? <button type="button" aria-label={`Ver demonstração de ${exercise.name}`} className="w-full h-full cursor-zoom-in"
          onClick={() => openExercisePreview(exercise.name, media.image, exercise.muscle_group)}>
          <img src={media.image} alt={exercise.name} className="w-full h-full object-contain" referrerPolicy="no-referrer" onError={media.onImageError} />
        </button>
      : <p role="status" className="text-sm font-semibold text-slate-600">Demonstração indisponível.</p>}
  </div>;
}

const OwnedExerciseLibrary: React.FC<{ ownerId: string }> = ({ ownerId }) => {
  const { navigate } = useNavigation();
  const cacheKey = exerciseLibraryCacheKey(ownerId);
  const activeRef = useRef(true);
  const favoriteBusyRef = useRef(new Set<string>());
  const [favoriteBusy, setFavoriteBusy] = useState(new Set<string>());
  const [favoriteError, setFavoriteError] = useState('');
  const tipGeneration = useRef(0);
  useEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; tipGeneration.current += 1; };
  }, []);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('Todos');
  const [selectedSide, setSelectedSide] = useState<'all' | 'front' | 'back'>('all');
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [showEkeExplanation, setShowEkeExplanation] = useState(false);
  const [aiTip, setAiTip] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const libraryQuery = useSmartQuery(cacheKey, () => loadExerciseLibrary(ownerId), {
    revalidateOnFocus: true, refreshInterval: 300000,
  });
  const { data, status, isFetching, refresh, mutate } = libraryQuery;
  const latestData = useRef<ExerciseLibraryData | null>(data);
  latestData.current = data;
  const exercises = data?.exercises || [];
  const favoriteExerciseIds = data?.favorites || new Set<string>();
  const isAdmin = data?.isAdmin === true;
  const hasActiveFilter = searchQuery.trim().length > 0 || selectedMuscle !== 'Todos' || selectedSide !== 'all';

  const toggleFavorite = async (e: React.MouseEvent, exerciseId: string) => {
    e.stopPropagation();
    if (favoriteBusyRef.current.has(exerciseId)) return;
    favoriteBusyRef.current.add(exerciseId);
    setFavoriteBusy(new Set(favoriteBusyRef.current));
    setFavoriteError('');
    const isFav = latestData.current?.favorites.has(exerciseId) === true;
    try {
      await requireExerciseLibraryOwner(ownerId);
      await exerciseApi.toggleFavorite(ownerId, exerciseId, isFav);
      await requireExerciseLibraryOwner(ownerId);
      if (!activeRef.current || !latestData.current) return;
      const favorites = new Set(latestData.current.favorites);
      if (isFav) favorites.delete(exerciseId); else favorites.add(exerciseId);
      const updated = { ...latestData.current, favorites };
      latestData.current = updated;
      mutate(updated);
      if ('vibrate' in navigator) navigator.vibrate(5);
    } catch (error) {
      if (activeRef.current) setFavoriteError('Não foi possível alterar o favorito. Tente novamente.');
      console.warn('[ExerciseLibrary] Favorite unavailable:', error);
    } finally {
      favoriteBusyRef.current.delete(exerciseId);
      if (activeRef.current) setFavoriteBusy(new Set(favoriteBusyRef.current));
    }
  };

  const fetchAiTip = async (ex: Exercise) => {
    const request = ++tipGeneration.current;
    const stillCurrent = () => activeRef.current && tipGeneration.current === request;
    setLoadingAi(true);
    setAiTip(null);
    try {
      await requireExerciseLibraryOwner(ownerId);
      if (!stillCurrent()) return;
      const result = await raceWithTimeout(geminiService.callAI({
        prompt: `Dê uma dica biomecânica avançada (curta) para o exercício: ${ex.name}.`
      }), AI_TIP_TIMEOUT_MS);
      await requireExerciseLibraryOwner(ownerId);
      if (stillCurrent()) setAiTip(result.text || "Foque na técnica.");
    } catch (error) {
      if (stillCurrent()) setAiTip("Foque na execução controlada. A dica automática não chegou a tempo.");
    } finally {
      if (stillCurrent()) setLoadingAi(false);
    }
  };

  const handleOpenDetail = (ex: Exercise) => {
    setSelectedExercise(ex);
    setShowEkeExplanation(false);
    void fetchAiTip(ex);
  };
  const closeDetail = () => {
    tipGeneration.current += 1;
    setSelectedExercise(null);
    setLoadingAi(false);
    setAiTip(null);
    setShowEkeExplanation(false);
  };

  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      const matchesSearch = buildExerciseSearchText(ex)
        .includes(normalizeExerciseFilterText(searchQuery));

      const isParentMatch = exerciseMatchesMuscleFilter(ex, selectedMuscle);

      const matchesSide = selectedSide === 'all' || getExerciseFilterSide(ex) === selectedSide;
      
      let matchesStatus = true;
      if (isAdmin) {
        if (adminActiveFilter === 'active') matchesStatus = ex.is_active !== false;
        else if (adminActiveFilter === 'inactive') matchesStatus = ex.is_active === false;
      } else {
        matchesStatus = ex.is_active !== false;
      }

      return matchesSearch && matchesSide && isParentMatch && matchesStatus;
    }).sort((a, b) => {
      const aFav = favoriteExerciseIds.has(a.id);
      const bFav = favoriteExerciseIds.has(b.id);
      if (aFav === bFav) return 0;
      return aFav ? -1 : 1;
    });
  }, [exercises, searchQuery, selectedMuscle, selectedSide, favoriteExerciseIds, isAdmin, adminActiveFilter]);

  const parentMuscleGroups = useMemo(() => {
    const visibleExercises = exercises.filter((exercise) => {
      if (!isAdmin && exercise.is_active === false) return false;
      if (isAdmin && adminActiveFilter === 'active' && exercise.is_active === false) return false;
      if (isAdmin && adminActiveFilter === 'inactive' && exercise.is_active !== false) return false;
      if (selectedSide === 'all') return true;

      return getExerciseFilterSide(exercise) === selectedSide;
    });

    return buildExerciseFilterGroups(visibleExercises, { includeInactive: isAdmin }).map((group) => ({
      id: group.name,
      name: group.name,
    }));
  }, [exercises, selectedSide, isAdmin, adminActiveFilter]);

  return (
    <div className="min-h-screen bg-[#F7F8FA] pb-32">
      <header className="px-6 pt-12 pb-8 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Enciclopédia</p>
          <h2 className="text-3xl font-black text-slate-900 tracking-tighter uppercase leading-none">Exercícios</h2>
        </div>
        {isAdmin && (
          <button 
            onClick={() => navigate('admin', { initialTab: 'anatomy' })} 
            className="w-12 h-12 flex items-center justify-center text-slate-400 hover:text-slate-900 active:scale-90 transition-all bg-white border border-slate-100 rounded-2xl shadow-sm"
          >
            <Settings size={20} />
          </button>
        )}
      </header>

      <div className="px-6 space-y-8">
        <div className="relative">
          <Search size={16} className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" placeholder="BUSCAR EXERCÍCIO..." value={searchQuery} 
            onChange={e => setSearchQuery(e.target.value)} 
            className="w-full pl-14 pr-6 py-4.5 bg-white border border-slate-100 rounded-2xl text-slate-900 font-extrabold text-xs outline-none focus:border-slate-900 transition-all uppercase tracking-widest shadow-sm" 
          />
        </div>

        <div className="space-y-5">
          <div className="bg-slate-200/50 p-1 rounded-2xl flex items-center justify-between w-full border border-slate-200/20 shadow-inner">
            {['all', 'front', 'back'].map(side => (
              <button 
                key={side} 
                onClick={() => { setSelectedSide(side as any); setSelectedMuscle('Todos'); }} 
                className={`flex-1 text-[9px] font-black uppercase tracking-wider py-3 rounded-xl transition-all whitespace-nowrap text-center ${selectedSide === side ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {side === 'all' ? 'Tudo' : side === 'front' ? 'Anterior' : 'Posterior'}
              </button>
            ))}
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-6 px-6">
            <button 
              onClick={() => setSelectedMuscle('Todos')} 
              className={`px-5 py-3.5 rounded-2xl text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${selectedMuscle === 'Todos' ? 'bg-slate-900 border-slate-900 text-white shadow-md' : 'bg-white border-slate-100 text-slate-500 hover:text-slate-800'}`}
            >
              Todos
            </button>
            {parentMuscleGroups.map(mg => (
              <button 
                key={mg.id} 
                onClick={() => setSelectedMuscle(mg.name)} 
                className={`px-5 py-3.5 rounded-2xl text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${selectedMuscle === mg.name ? 'bg-slate-900 border-slate-900 text-white shadow-md' : 'bg-white border-slate-100 text-slate-500 hover:text-slate-800'}`}
              >
                {mg.name}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          {favoriteError && <p role="alert" className="text-sm text-rose-700">{favoriteError}</p>}
          <ScreenState
            status={status === 'success' && filteredExercises.length === 0 ? 'empty' : status}
            isFetching={isFetching}
            skeleton={<ExerciseSkeleton />}
            onRetry={refresh}
            emptyState={hasActiveFilter ? undefined : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center text-slate-200 mb-6">
                  <Dumbbell size={32} />
                </div>
                <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                  Nenhum exercício disponível
                </h3>
                <p className="mt-2 text-sm text-slate-400 font-medium max-w-[240px]">
                  Ainda não há exercícios cadastrados nesta categoria.
                </p>
              </div>
            )}
          >
            {filteredExercises.map((ex, idx) => (
              <div key={ex.id} className="relative">
                <div 
                  onClick={() => handleOpenDetail(ex)}
                  className={`bg-white hover:bg-slate-50/50 active:bg-slate-100/50 transition-all cursor-pointer p-4 rounded-3xl border border-slate-100 mb-3 shadow-[0_4px_16px_rgba(15,23,42,0.015)] flex items-center justify-between ${!ex.is_active ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <LibraryCardMedia exercise={ex} />
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center flex-wrap gap-1.5 mb-1">
                        <h4 className="text-sm font-bold text-slate-900 uppercase tracking-tight truncate leading-tight"><button type="button" aria-label={`Detalhes de ${ex.name}`} onClick={e => { e.stopPropagation(); handleOpenDetail(ex); }} className="text-left rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700">{ex.name}</button></h4>
                        {ex.quality_status === 'premium' && (
                          <div className="flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-50 border border-blue-100/30 rounded text-[6.5px] font-[1000] text-blue-600 uppercase tracking-widest shrink-0">
                            <Shield size={6} fill="currentColor" /> Premium
                          </div>
                        )}
                        {(ex.performance_score || 0) > 85 && (
                          <div className="flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-50 border border-amber-100/30 rounded text-[6.5px] font-[1000] text-amber-600 uppercase tracking-widest shrink-0">
                            <Star size={6} fill="currentColor" /> Top
                          </div>
                        )}
                      </div>
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{ex.muscle_group}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 grow-0 shrink-0">
                    <button 
                      type="button" aria-label={`Favorito: ${ex.name}`} aria-pressed={favoriteExerciseIds.has(ex.id)} disabled={favoriteBusy.has(ex.id)}
                      onClick={(e) => toggleFavorite(e, ex.id)} 
                      className={`w-11 h-11 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 flex items-center justify-center transition-all active:scale-90 ${favoriteExerciseIds.has(ex.id) ? 'text-amber-500 bg-amber-50/30' : 'text-slate-300'}`}
                    >
                      <Heart size={14} fill={favoriteExerciseIds.has(ex.id) ? "currentColor" : "none"} />
                    </button>
                    <ChevronRight size={14} className="text-slate-300 mr-0.5" />
                  </div>
                </div>
              </div>
            ))}
          </ScreenState>
        </div>
      </div>

      <AnimatePresence>
        {selectedExercise && (
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[1000] bg-white flex flex-col lg:left-24"
          >
            <header className="px-6 pt-12 pb-8 flex justify-between items-center border-b border-slate-50">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase truncate pr-4">{selectedExercise.name}</h3>
                  <button 
                    onClick={() => setShowEkeExplanation(true)}
                    className="flex items-center gap-2"
                  >
                    {selectedExercise.quality_status === 'premium' && (
                      <div className="flex items-center gap-1 px-1.5 py-0.5 bg-blue-50 rounded text-[7px] font-black text-blue-600 uppercase tracking-widest shrink-0">
                        <Shield size={8} fill="currentColor" /> Premium
                      </div>
                    )}
                    {(selectedExercise.performance_score || 0) > 85 && (
                      <div className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-50 rounded text-[7px] font-black text-amber-600 uppercase tracking-widest shrink-0">
                        <Star size={8} fill="currentColor" /> Top
                      </div>
                    )}
                    <Info size={12} className="text-slate-300" />
                  </button>
                </div>
                <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] mt-1.5">{selectedExercise.muscle_group}</p>
              </div>
              <button onClick={closeDetail} aria-label="Fechar detalhes do exercício" className="w-12 h-12 flex items-center justify-center text-slate-300 active:text-slate-900 transition-colors">
                <X size={24} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-6 space-y-12 no-scrollbar pb-32">
              <LibraryDetailMedia key={selectedExercise.id} exercise={selectedExercise} />

              <div className="space-y-12">
                <div>
                  <div className="flex items-center gap-2 mb-6">
                    <Sparkles size={14} className="text-blue-600" />
                    <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.3em]">Dica Biomecânica</p>
                  </div>
                  <div className="bg-[#F7F8FA] p-10 rounded-[3rem] italic text-slate-900 text-xl font-black leading-relaxed tracking-tight">
                    {loadingAi ? (
                      <div className="flex items-center gap-4">
                        <div className="w-4 h-4 border-2 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-slate-400 text-[10px] not-italic font-black uppercase tracking-widest">Sincronizando...</span>
                      </div>
                    ) : `"${aiTip || "Foque na técnica."}"`}
                  </div>
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Instruções</p>
                  <p className="text-base text-slate-600 leading-relaxed font-medium">
                    {selectedExercise.instructions || "Protocolo em catalogação."}
                  </p>
                </div>

                <div className="border-t border-slate-50 pt-12">
                  <ExerciseProgress exerciseId={selectedExercise.id} name={selectedExercise.name} />
                </div>
              </div>
            </div>

            <footer className="px-6 py-10 border-t border-slate-50 bg-white pb-safe">
              <button 
                onClick={closeDetail}
                className="w-full py-6 bg-slate-900 rounded-3xl font-black text-white uppercase text-xs tracking-[0.3em] shadow-2xl shadow-slate-900/20 active:scale-95 transition-all"
              >Fechar</button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      <EKEExplanation 
        exercise={selectedExercise!}
        context={{
          muscleGroup: selectedExercise?.muscle_group || '',
          goal: Goal.HYPERTROPHY, // Default context for library explanation
          level: ExperienceLevel.INTERMEDIATE
        }}
        isOpen={showEkeExplanation && !!selectedExercise}
        onClose={() => setShowEkeExplanation(false)}
      />
    </div>
  );
};

// App supplies the authenticated session identity. The fallback supports
// isolated renderers without a navigation session; never render cached data
// until a user has been resolved.
const ExerciseLibrary: React.FC<{ ownerId?: string | null }> = ({ ownerId }) => {
  const [resolvedOwner, setResolvedOwner] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (ownerId !== undefined) return;
    let cancelled = false;
    authApi.getUser().then(user => {
      if (!cancelled && user?.id) setResolvedOwner(user.id);
      else if (!cancelled) setError(true);
    }).catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [ownerId]);
  const owner = ownerId === undefined ? resolvedOwner : ownerId;
  if (!owner) return error ? <p role="alert">Sessão indisponível. Entre novamente.</p> : <p role="status">Carregando exercícios…</p>;
  return <OwnedExerciseLibrary key={owner} ownerId={owner} />;
};

export default ExerciseLibrary;
