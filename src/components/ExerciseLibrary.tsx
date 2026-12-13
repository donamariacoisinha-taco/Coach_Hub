
import React, { useState, useEffect, useMemo } from 'react';
import { Exercise } from '../types';
import { authApi } from '../lib/api/authApi';
import { exerciseApi } from '../lib/api/exerciseApi';
import { workoutApi } from '../lib/api/workoutApi';
import { geminiService } from '../services/geminiService';
import { AI_TIP_TIMEOUT_MS, raceWithTimeout } from '../lib/aiTipTimeout';
import { useNavigation } from '../navigation/navigation';
import { useExercisePreview } from '../context/ExercisePreviewContext';
import { ExerciseProgress } from './ExerciseProgress';
import { ScreenState } from './ui/ScreenState';
import { ExerciseSkeleton } from './ui/Skeleton';
import { WindowedList } from './ui/WindowedList';
import { SubFilterChips } from './SubFilterChips';
import { useSmartQuery } from '../hooks/useSmartQuery';
import { usePrefetch } from '../hooks/usePrefetch';
import { Search, MoreVertical, Info, History, TrendingUp, X, ChevronRight, Heart, Settings, Sparkles, Dumbbell, Shield, Star, BarChart3 } from 'lucide-react';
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
import { buildCatalogFilterGroups, exerciseMatchesCatalogFilter } from '../lib/exercises/catalogSubgroups';

const ExerciseLibrary: React.FC = () => {
  const { navigate } = useNavigation();
  const { openExercisePreview } = useExercisePreview();
  const prefetch = usePrefetch();
  const [favoriteExerciseIds, setFavoriteExerciseIds] = useState<Set<string>>(new Set());
  const [isAdmin, setIsAdmin] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('Todos');
  const [selectedSubgroup, setSelectedSubgroup] = useState<string | null>(null);
  const [selectedSide, setSelectedSide] = useState<'all' | 'front' | 'back'>('all');
  const [adminActiveFilter, setAdminActiveFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [showEkeExplanation, setShowEkeExplanation] = useState(false);
  const [aiTip, setAiTip] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const libraryQuery = useSmartQuery('exercise_library', async () => {
    const user = await authApi.getUser();
    if (!user) throw new Error("Usuário não autenticado");

    const [exercises, muscleGroups, favorites, isAdminUser] = await Promise.all([
      exerciseApi.getExercises(),
      exerciseApi.getMuscleGroups(),
      exerciseApi.getFavorites(user.id),
      exerciseApi.isAdmin(user.id)
    ]);

    return {
      exercises,
      muscleGroups,
      favorites: new Set(favorites),
      isAdmin: isAdminUser
    };
  }, {
    revalidateOnFocus: true,
    refreshInterval: 300000 // 5 minutes
  });

  const { data, status, isFetching, refresh } = libraryQuery;
  const exercises = data?.exercises || [];
  const muscleGroups = data?.muscleGroups || [];
  const hasActiveFilter = searchQuery.trim().length > 0 || selectedMuscle !== 'Todos' || selectedSide !== 'all' || !!selectedSubgroup;

  useEffect(() => {
    if (data) {
      setFavoriteExerciseIds(data.favorites);
      setIsAdmin(data.isAdmin);
    }
  }, [data]);

  const toggleFavorite = async (e: React.MouseEvent, exerciseId: string) => {
    e.stopPropagation();
    const user = await authApi.getUser();
    if (!user) return;
    const isFav = favoriteExerciseIds.has(exerciseId);
    try {
      await exerciseApi.toggleFavorite(user.id, exerciseId, isFav);
      if (isFav) {
        setFavoriteExerciseIds(prev => { const next = new Set(prev); next.delete(exerciseId); return next; });
      } else {
        setFavoriteExerciseIds(prev => new Set(prev).add(exerciseId));
      }
      if ('vibrate' in navigator) navigator.vibrate(5);
    } catch (err) { console.error(err); }
  };

  const fetchAiTip = async (exName: string) => {
    setLoadingAi(true);
    setAiTip(null);
    try {
      const result = await raceWithTimeout(geminiService.callAI({
        prompt: `Dê uma dica biomecânica avançada (curta) para o exercício: ${exName}.`
      }), AI_TIP_TIMEOUT_MS);
      setAiTip(result.text || "Foque na técnica.");
    } catch (err) { 
      console.warn("[AI] Tip error:", err);
      setAiTip("Foque na execução controlada. A dica automática não chegou a tempo."); 
    }
    finally { setLoadingAi(false); }
  };

  const handleOpenDetail = (ex: Exercise) => {
    setSelectedExercise(ex);
    fetchAiTip(ex.name);
  };

  const handlePrefetchProgress = (id: string) => {
    prefetch(`exercise_progress_${id}`, async () => {
      return exerciseApi.getExerciseProgress(id);
    });
  };

  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      const matchesSearch = buildExerciseSearchText(ex)
        .includes(normalizeExerciseFilterText(searchQuery));

      const isParentMatch = muscleGroups.length > 0
        ? exerciseMatchesCatalogFilter(ex, { parent: selectedMuscle, subgroup: selectedSubgroup }, muscleGroups)
        : exerciseMatchesMuscleFilter(ex, selectedMuscle)
          && (!selectedSubgroup || exerciseMatchesMuscleFilter(ex, selectedSubgroup));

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
  }, [exercises, searchQuery, selectedMuscle, selectedSubgroup, selectedSide, favoriteExerciseIds, isAdmin, adminActiveFilter, muscleGroups]);

  const parentMuscleGroups = useMemo(() => {
    const visibleExercises = exercises.filter((exercise) => {
      if (!isAdmin && exercise.is_active === false) return false;
      if (isAdmin && adminActiveFilter === 'active' && exercise.is_active === false) return false;
      if (isAdmin && adminActiveFilter === 'inactive' && exercise.is_active !== false) return false;
      if (selectedSide === 'all') return true;

      return getExerciseFilterSide(exercise) === selectedSide;
    });

    const fromCatalog = buildCatalogFilterGroups(visibleExercises, muscleGroups, { includeInactive: isAdmin });
    const groups = fromCatalog.length > 0
      ? fromCatalog
      : buildExerciseFilterGroups(visibleExercises, { includeInactive: isAdmin });
    return groups.map((group) => ({
      id: group.name,
      name: group.name,
      subgroups: group.subgroups.map((subgroup) => subgroup.name),
    }));
  }, [exercises, muscleGroups, selectedSide, isAdmin, adminActiveFilter]);

  const subgroupOptions = parentMuscleGroups.find((group) => group.name === selectedMuscle)?.subgroups ?? [];

  useEffect(() => {
    if (selectedSubgroup && !subgroupOptions.includes(selectedSubgroup)) {
      setSelectedSubgroup(null);
    }
  }, [selectedSubgroup, subgroupOptions]);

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
                type="button"
                onClick={() => { setSelectedSide(side as any); setSelectedMuscle('Todos'); setSelectedSubgroup(null); }} 
                className={`flex-1 min-h-11 text-[9px] font-black uppercase tracking-wider py-3 rounded-xl transition-all whitespace-nowrap text-center ${selectedSide === side ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {side === 'all' ? 'Tudo' : side === 'front' ? 'Anterior' : 'Posterior'}
              </button>
            ))}
          </div>

          <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-6 px-6">
            <button 
              type="button"
              onClick={() => { setSelectedMuscle('Todos'); setSelectedSubgroup(null); }} 
              className={`min-h-11 px-5 py-3.5 rounded-2xl text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${selectedMuscle === 'Todos' ? 'bg-slate-900 border-slate-900 text-white shadow-md' : 'bg-white border-slate-100 text-slate-500 hover:text-slate-800'}`}
            >
              Todos
            </button>
            {parentMuscleGroups.map(mg => (
              <button 
                key={mg.id} 
                type="button"
                onClick={() => { setSelectedMuscle(mg.name); setSelectedSubgroup(null); }} 
                className={`min-h-11 px-5 py-3.5 rounded-2xl text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all border ${selectedMuscle === mg.name ? 'bg-slate-900 border-slate-900 text-white shadow-md' : 'bg-white border-slate-100 text-slate-500 hover:text-slate-800'}`}
              >
                {mg.name}
              </button>
            ))}
          </div>
          {selectedMuscle !== 'Todos' && subgroupOptions.length > 0 && (
            <SubFilterChips
              cuts={subgroupOptions}
              selectedCut={selectedSubgroup}
              onSelect={setSelectedSubgroup}
              label={`Subgrupos de ${selectedMuscle}`}
              className="-mx-6 px-6"
            />
          )}
        </div>

        <div className="space-y-1">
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
            <WindowedList<Exercise>
              items={filteredExercises}
              estimateHeight={120}
              getKey={(ex) => ex.id}
              renderItem={(ex) => (
              <div key={ex.id} className="relative">
                <div 
                  onClick={() => handleOpenDetail(ex)}
                  onMouseEnter={() => handlePrefetchProgress(ex.id)}
                  className={`bg-white hover:bg-slate-50/50 active:bg-slate-100/50 transition-all cursor-pointer p-4 rounded-3xl border border-slate-100 mb-3 shadow-[0_4px_16px_rgba(15,23,42,0.015)] flex items-center justify-between ${!ex.is_active ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!ex.image_url && !ex.static_frame_url) return;
                        openExercisePreview(
                          ex.name || "",
                          ex.image_url || ex.static_frame_url || "",
                          ex.muscle_group || ""
                        );
                      }}
                      className={`w-[84px] h-14 bg-slate-50/50 border border-slate-100 rounded-2xl overflow-hidden flex items-center justify-center p-2 shrink-0 shadow-inner transition-all z-10 ${(ex.image_url || ex.static_frame_url) ? 'cursor-zoom-in hover:scale-[1.05] active:scale-95' : ''}`}
                    >
                      {(ex.image_url || ex.static_frame_url) ? (
                        <img
                          src={ex.image_url || ex.static_frame_url}
                          className="w-full h-full object-contain"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <Dumbbell size={20} className="text-slate-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-center flex-wrap gap-1.5 mb-1">
                        <h4 className="text-sm font-bold text-slate-900 uppercase tracking-tight truncate leading-tight">{ex.name}</h4>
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
                      <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">{ex.muscle_group}{ex.subgroup ? ` • ${ex.subgroup}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 grow-0 shrink-0">
                    <button 
                      onClick={(e) => toggleFavorite(e, ex.id)} 
                      className={`w-10 h-10 rounded-2xl bg-slate-50 border border-slate-100 hover:bg-slate-100 flex items-center justify-center transition-all active:scale-90 ${favoriteExerciseIds.has(ex.id) ? 'text-amber-500 bg-amber-50/30' : 'text-slate-300'}`}
                    >
                      <Heart size={14} fill={favoriteExerciseIds.has(ex.id) ? "currentColor" : "none"} />
                    </button>
                    <ChevronRight size={14} className="text-slate-300 mr-0.5" />
                  </div>
                </div>
              </div>
              )}
            />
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
              <button onClick={() => setSelectedExercise(null)} className="w-12 h-12 flex items-center justify-center text-slate-300 active:text-slate-900 transition-colors">
                <X size={24} />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-6 space-y-12 no-scrollbar pb-32">
              <div
                onClick={() => {
                  if (!selectedExercise.image_url && !selectedExercise.static_frame_url) return;
                  openExercisePreview(
                    selectedExercise.name || "",
                    selectedExercise.image_url || selectedExercise.static_frame_url || "",
                    selectedExercise.muscle_group || ""
                  );
                }}
                className={`w-full aspect-[3/2] bg-[#F7F8FA] rounded-[2.5rem] overflow-hidden flex items-center justify-center p-6 transition-all ${(selectedExercise.image_url || selectedExercise.static_frame_url) ? 'cursor-zoom-in hover:scale-[1.01] active:scale-98' : ''}`}
              >
                {(selectedExercise.image_url || selectedExercise.static_frame_url) ? (
                  <img
                    src={selectedExercise.image_url || selectedExercise.static_frame_url}
                    className="w-full h-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 text-slate-300">
                    <Dumbbell size={48} />
                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">Sem imagem disponível</p>
                  </div>
                )}
              </div>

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
                onClick={() => setSelectedExercise(null)}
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

export default ExerciseLibrary;
