
import React, { useState, useEffect, useMemo } from 'react';
import { WorkoutExercise, Exercise, SetConfig, WorkoutFolder, MuscleGroup, SetType, WorkoutCategory } from '../types';
import { authApi, GUEST_USER_ID } from '../lib/api/authApi';
import { workoutApi } from '../lib/api/workoutApi';
import { createGuestWorkout, updateGuestWorkoutMeta, updateGuestWorkoutExercises } from '../lib/guest/guestPersistence';
import { useNavigation } from '../navigation/navigation';
import { ExerciseReplaceScreen } from './ExerciseReplaceScreen';
import { useErrorHandler } from '../hooks/useErrorHandler';
import { ScreenState } from './ui/ScreenState';
import { WorkoutSkeleton } from './ui/Skeleton';
import { useAsyncState } from '../hooks/useAsyncState';
import { ChevronLeft, Save, PlusCircle, GripVertical, SlidersHorizontal, Trash2, Search, X, MoreVertical, Play, Edit2, Replace, Copy, Clock, Dumbbell, Sparkles, ArrowUpCircle, Info, CheckCircle2, AlertCircle, Loader2, Shield, Star, ChevronUp, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { workoutEngine } from '../domain/workout/workoutEngine';
import { estimatedWorkoutMinutes } from '../domain/workout/workoutEstimate';
import { readPlanSummary } from '../domain/workout/planColumns';
import {
  menuOpensUpward,
  parseLoadDraft,
  parseWholeNumberDraft,
  shouldAutofocusWorkoutName,
  shouldPromptPermanentSave,
  withSetField,
} from '../domain/workout/editorInput';
import { clearWorkoutSessionTemp } from '../lib/guest/guestPersistence';
import { cacheStore } from '../lib/cache/cacheStore';
import { ekeService } from '../domain/eke/ekeService';
import { Goal, ExperienceLevel } from '../types';

import { ConfirmModal } from './ui/ConfirmModal';

interface SortableItemProps {
  ex: EditorExercise;
  idx: number;
  total: number;
  activeMenuId: string | null;
  setActiveMenuId: (id: string | null) => void;
  setEditingSetsIndex: (idx: number) => void;
  setReplacingIndex: (idx: number) => void;
  setShowExerciseSelector: (show: boolean) => void;
  setExercises: React.Dispatch<React.SetStateAction<EditorExercise[]>>;
}

const SortableExerciseItem: React.FC<SortableItemProps & { 
  onDuplicate: (idx: number) => void, 
  lastAddedId: string | null,
  showGroupLabel?: string | null
}> = ({
  ex,
  idx,
  total,
  activeMenuId,
  setActiveMenuId,
  setEditingSetsIndex,
  setReplacingIndex,
  setShowExerciseSelector,
  setExercises,
  onDuplicate,
  lastAddedId,
  showGroupLabel
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: ex.tempId });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging || activeMenuId === ex.tempId ? 100 : 1,
  };

  const isNew = lastAddedId === ex.tempId;
  const planSummary = readPlanSummary(ex);
  const dragControls = useDragControls();
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const [menuOpensUp, setMenuOpensUp] = React.useState(false);

  const toggleMenu = () => {
    if (activeMenuId === ex.tempId) {
      setActiveMenuId(null);
      return;
    }
    const rect = menuButtonRef.current?.getBoundingClientRect();
    setMenuOpensUp(rect ? menuOpensUpward(rect.top, rect.bottom, window.innerHeight, 280) : false);
    setActiveMenuId(ex.tempId);
  };

  const handleMoveUp = () => {
    if (idx > 0) {
      setExercises((items) => {
        const copy = [...items];
        const temp = copy[idx];
        copy[idx] = copy[idx - 1];
        copy[idx - 1] = temp;
        return copy;
      });
      if ('vibrate' in navigator) navigator.vibrate(10);
    }
  };

  const handleMoveDown = () => {
    if (idx < total - 1) {
      setExercises((items) => {
        const copy = [...items];
        const temp = copy[idx];
        copy[idx] = copy[idx + 1];
        copy[idx + 1] = temp;
        return copy;
      });
      if ('vibrate' in navigator) navigator.vibrate(10);
    }
  };

  return (
    <div className="relative" style={{ zIndex: activeMenuId === ex.tempId ? 50 : 1 }}>
      {showGroupLabel && (
        <div className="px-6 py-3 bg-slate-50/50 border-y border-slate-50 flex items-center justify-between">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">{showGroupLabel}</span>
          <div className="w-1 h-1 rounded-full bg-slate-200" />
        </div>
      )}
      <motion.div 
        ref={setNodeRef} 
        style={style} 
        initial={isNew ? { scale: 0.8, opacity: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 180, damping: 22 }}
        className="relative"
      >
      {/* SWIPE ACTIONS BACKGROUND */}
      <div className="absolute inset-0 flex items-center justify-between px-6 overflow-hidden pointer-events-none">
        <div className="flex items-center gap-2 text-blue-500 font-black text-[10px] uppercase tracking-widest">
          <Copy size={16} /> Duplicar
        </div>
        <div className="flex items-center gap-2 text-red-500 font-black text-[10px] uppercase tracking-widest">
          Remover <Trash2 size={16} />
        </div>
      </div>

      <motion.div 
        drag="x"
        dragControls={dragControls}
        dragListener={false}
        dragDirectionLock
        dragConstraints={{ left: -100, right: 100 }}
        dragElastic={0.2}
        onDragEnd={(_, info) => {
          if (info.offset.x > 80) onDuplicate(idx);
          if (info.offset.x < -80) setExercises(prev => prev.filter(e => e.tempId !== ex.tempId));
        }}
        className={`flex items-center gap-4 transition-all relative z-10 bg-white/75 backdrop-blur-xl rounded-[1.75rem] border border-white/40 p-5 shadow-[0_10px_30px_rgba(15,23,42,0.05)] ${isDragging ? 'shadow-2xl scale-[1.02] border-none z-50' : ''} ${activeMenuId === ex.tempId ? 'z-[60]' : ''} ${isNew ? 'ring-2 ring-blue-500/20' : ''}`}
      >
        {/* DRAG HANDLE - triggering dnd-kit */}
        <div 
          {...attributes} 
          {...listeners}
          style={{ touchAction: 'none' }}
          className="flex items-center justify-center w-12 h-12 text-slate-350 cursor-grab active:cursor-grabbing -ml-2 shrink-0 z-30"
        >
          <GripVertical size={20} />
        </div>

        {/* SWIPE TRIGGER GROUP - triggering framer-motion drag */}
        <div 
          className="flex-1 flex items-center gap-4 min-w-0 h-full py-2"
          onPointerDown={(e) => {
            // Prevent swipe if drag handle was clicked (though z-index should handle it)
            dragControls.start(e);
          }}
        >
          {/* EXERCISE IMAGE */}
          <div className="w-[72px] h-12 bg-slate-50 rounded-lg overflow-hidden shrink-0 flex items-center justify-center p-1.5 border border-slate-100 pointer-events-none">
            <img 
              src={ex.exercise_image || 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=100&h=100&auto=format&fit=crop'} 
              className="w-full h-full object-contain mix-blend-multiply" 
              referrerPolicy="no-referrer" 
            />
          </div>

          {/* INFO */}
          <div 
            className="flex-1 min-w-0 py-0.5"
            onClick={(e) => {
                e.stopPropagation();
                setEditingSetsIndex(idx);
            }}
          >
            {/* Muscle Focus Label */}
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400 font-bold leading-none mb-1.5 truncate">
               {(ex.muscle_group || 'Geral').toUpperCase()}
            </p>

            <div className="flex items-center gap-2">
              <h4 className="text-lg font-semibold text-slate-900 tracking-tight leading-tight break-words">
                {ex.exercise_name}
              </h4>
              {ex.type?.toLowerCase().includes('composto') && (
                <div className="px-1.5 py-0.5 bg-blue-50 rounded text-[7px] font-black text-blue-600 uppercase tracking-widest shrink-0">
                  Base
                </div>
              )}
              {ex.is_optional && (
                <div className="px-1.5 py-0.5 bg-amber-50 rounded text-[7px] font-black text-amber-600 uppercase tracking-widest shrink-0">
                  Bônus
                </div>
              )}
            </div>
            
            {/* Metadata with subtle separation dots */}
            <p className="text-sm text-slate-500 font-semibold mt-1.5 flex items-center gap-2">
              <span>{planSummary.sets || ex.sets || 3} { (planSummary.sets || ex.sets || 3) === 1 ? 'série' : 'séries' }</span>
              <span className="text-slate-300 font-normal">•</span>
              <span>{planSummary.reps} reps</span>
            </p>
          </div>
        </div>

        {/* QUICK ACTIONS INLINE */}
        <div className="flex items-center gap-1 shrink-0 px-2" onPointerDown={(e) => e.stopPropagation()}>
          <button 
            disabled={idx === 0}
            onClick={handleMoveUp}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-all text-slate-400 hover:text-slate-600 opacity-60 hover:opacity-100 disabled:opacity-20 disabled:cursor-not-allowed"
            title="Mover para cima"
          >
            <ChevronUp size={16} className="w-4 h-4" />
          </button>
          <button 
            disabled={idx === total - 1}
            onClick={handleMoveDown}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition-all text-slate-400 hover:text-slate-600 opacity-60 hover:opacity-100 disabled:opacity-20 disabled:cursor-not-allowed"
            title="Mover para baixo"
          >
            <ChevronDown size={16} className="w-4 h-4" />
          </button>
          <button 
            ref={menuButtonRef}
            type="button"
            aria-label={`Opções de ${ex.exercise_name || 'exercício'}`}
            aria-expanded={activeMenuId === ex.tempId}
            onClick={toggleMenu}
            className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${activeMenuId === ex.tempId ? 'bg-slate-900 text-white animate-pulse' : 'text-slate-300 hover:text-slate-900 hover:bg-slate-50'}`}
          >
            <MoreVertical size={20} />
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {activeMenuId === ex.tempId && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            className={`absolute right-0 z-[100] max-h-[min(320px,70vh)] overflow-y-auto bg-white rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-slate-50 p-3 min-w-[190px] space-y-1 ${menuOpensUp ? 'bottom-full mb-2' : 'top-16'}`}
          >
            <button 
              onClick={() => { setEditingSetsIndex(idx); setActiveMenuId(null); }}
              className="w-full flex items-center gap-3 p-3.5 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 rounded-2xl transition"
            >
              <SlidersHorizontal size={14} className="text-blue-500" /> Ajustar Séries
            </button>
            <button 
              onClick={() => { onDuplicate(idx); setActiveMenuId(null); }}
              className="w-full flex items-center gap-3 p-3.5 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 rounded-2xl transition"
            >
              <Copy size={14} className="text-blue-400" /> Duplicar exercício
            </button>
            <button
              onClick={() => { setReplacingIndex(idx); setShowExerciseSelector(true); setActiveMenuId(null); }}
              className="w-full flex items-center gap-3 p-3.5 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 rounded-2xl transition"
            >
              <Replace size={14} className="text-amber-500" /> Substituir
            </button>
            <button
              onClick={() => {
                setExercises(prev => prev.map(e => e.tempId === ex.tempId ? { ...e, is_optional: !e.is_optional } : e));
                setActiveMenuId(null);
              }}
              className="w-full flex items-center gap-3 p-3.5 text-[10px] font-black uppercase tracking-widest text-slate-600 hover:bg-slate-50 rounded-2xl transition"
            >
              <Star size={14} className="text-amber-500" /> {ex.is_optional ? 'Remover marcação de bônus' : 'Marcar como bônus'}
            </button>
            <div className="h-px bg-slate-50 mx-2 my-1" />
            <button 
              onClick={() => { setExercises(prev => prev.filter(e => e.tempId !== ex.tempId)); setActiveMenuId(null); }}
              className="w-full flex items-center gap-3 p-3.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 rounded-2xl transition"
            >
              <Trash2 size={14} /> Remover
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  </div>
);
};

interface WorkoutEditorProps {
  workoutId: string | null;
  initialFolderId?: string;
}

interface EditorExercise extends Partial<WorkoutExercise> {
  tempId: string;
}

const WorkoutEditor: React.FC<WorkoutEditorProps> = ({ workoutId, initialFolderId }) => {
  const { navigate, goBack, current } = useNavigation();
  const { showError, showSuccess } = useErrorHandler();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState<string>(initialFolderId || current.params?.folderId || '');
  const [folders, setFolders] = useState<WorkoutFolder[]>([]);
  const [exercises, setExercises] = useState<EditorExercise[]>([]);
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  const editorState = useAsyncState<boolean>(true, false);
  const [saving, setSaving] = useState(false);
  const [showExerciseSelector, setShowExerciseSelector] = useState(false);
  
  const nameInputRef = React.useRef<HTMLInputElement>(null);
  const didAutofocusName = React.useRef(false);
  const blockNameFocusRef = React.useRef(false);
  
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showMagicModal, setShowMagicModal] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);
  const [magicParams, setMagicParams] = useState({
    goal: Goal.HYPERTROPHY,
    duration: 60,
    level: ExperienceLevel.BEGINNER,
    focusMuscles: [] as string[]
  });
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [editingSetsIndex, setEditingSetsIndex] = useState<number | null>(null);
  const savingRef = React.useRef(false);
  const nameFocusBlocked = editingSetsIndex !== null || showExerciseSelector || showSaveModal || showMagicModal;
  blockNameFocusRef.current = nameFocusBlocked;

  useEffect(() => {
    if (didAutofocusName.current) return;
    // Abrir o Ajuste Técnico encerra o autofocus. O timer atrasado não pode voltar ao nome.
    if (blockNameFocusRef.current) {
      didAutofocusName.current = true;
      return;
    }
    const tryFocus = () => {
      if (!nameInputRef.current || didAutofocusName.current) return false;
      const active = document.activeElement;
      const activeElementIsForeign = Boolean(
        active && active !== document.body && active !== document.documentElement && active !== nameInputRef.current,
      );
      if (!shouldAutofocusWorkoutName({
        isNewWorkout: !workoutId,
        editorReady: editorState.status === 'success',
        modalOpen: blockNameFocusRef.current,
        alreadyFocused: didAutofocusName.current,
        activeElementIsForeign,
      })) return false;
      nameInputRef.current.focus();
      return true;
    };
    if (tryFocus()) didAutofocusName.current = true;
    const timer = window.setTimeout(() => {
      if (tryFocus()) didAutofocusName.current = true;
    }, 160);
    return () => window.clearTimeout(timer);
  }, [editorState.status, workoutId, nameFocusBlocked]);

  useEffect(() => {
    if (editingSetsIndex === null) return;
    if (document.activeElement === nameInputRef.current) nameInputRef.current?.blur();
  }, [editingSetsIndex]);

  const stats = useMemo(() => {
    const totalSets = exercises.reduce((acc, ex) => acc + (ex.sets_json?.length || 0), 0);
    const estimatedMinutes = estimatedWorkoutMinutes(totalSets) ?? 0;
    const muscles = Array.from(new Set(exercises.map(ex => {
      const available = availableExercises.find(ae => ae.id === ex.exercise_id);
      return available?.muscle_group;
    }).filter(Boolean)));
    
    return { totalSets, estimatedMinutes, muscles };
  }, [exercises, availableExercises]);

  const qualityScore = useMemo(() => {
    if (exercises.length === 0) return null;
    
    // Heurística simples de qualidade
    const hasCompound = exercises.some(ex => ex.type?.toLowerCase().includes('composto'));
    const muscleVariety = stats.muscles.length;
    const volumePerMuscle = exercises.length / (muscleVariety || 1);
    
    let score = 70; // Base
    if (hasCompound) score += 15;
    if (muscleVariety > 1) score += 10;
    if (volumePerMuscle > 2 && volumePerMuscle < 5) score += 5;
    
    return Math.min(score, 100);
  }, [exercises, stats.muscles]);

  const suggestions = useMemo(() => {
    // Only suggest active exercises
    const activeAvailable = availableExercises.filter(ex => ex.is_active !== false);

    if (exercises.length === 0) {
      return [...activeAvailable]
        .sort((a, b) => favoriteIds.has(b.id) ? -1 : 1)
        .slice(0, 5);
    }
    
    const lastEx = exercises[exercises.length - 1];
    const lastMuscle = lastEx.muscle_group;
    
    // Sugerir exercícios do mesmo grupo muscular que ainda não estão no treino, priorizando favoritos
    return activeAvailable
      .filter(ex => ex.muscle_group === lastMuscle && !exercises.some(ee => ee.exercise_id === ex.id))
      .sort((a, b) => favoriteIds.has(b.id) ? -1 : 1)
      .slice(0, 4);
  }, [exercises, availableExercises, favoriteIds]);

  const handleMagicBuild = async () => {
    if (magicParams.focusMuscles.length === 0) {
        showError("Selecione pelo menos um grupo muscular!");
        return;
    }
    setMagicLoading(true);
    try {
        const workout = await ekeService.generateWorkoutPlan(magicParams);
        const editorExercises = workout.map(ex => ({
            ...ex,
            tempId: crypto.randomUUID()
        })) as EditorExercise[];
        setExercises(editorExercises);
        setName(`Magic ${magicParams.goal}: ${magicParams.focusMuscles.join(' & ')}`);
        setShowMagicModal(false);
        const numExercises = workout.length;
        const musclesInvolved = Array.from(new Set(workout.map(ex => ex.muscle_group))).join(', ');
        const estDuration = magicParams.duration;

        showSuccess(
          'Protocolo criado com sucesso',
          `• Número de exercícios: ${numExercises}\n• Grupos musculares: ${musclesInvolved}\n• Duração estimada: ${estDuration} min\n• Origem: Todos os exercícios utilizados foram selecionados da biblioteca ativa KYRON.`
        );
        if ('vibrate' in navigator) navigator.vibrate([20, 100, 20]);
    } catch (err: any) {
        showError(err);
    } finally {
        setMagicLoading(false);
    }
  };

  const handleSmartSort = () => {
    const sorted = [...exercises].sort((a, b) => {
      // Compostos primeiro
      const aComp = a.type?.toLowerCase().includes('composto') ? 0 : 1;
      const bComp = b.type?.toLowerCase().includes('composto') ? 0 : 1;
      if (aComp !== bComp) return aComp - bComp;
      
      // Depois por grupo muscular
      return (a.muscle_group || '').localeCompare(b.muscle_group || '');
    });
    setExercises(sorted);
    if ('vibrate' in navigator) navigator.vibrate([10, 50]);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 20, // Increased distance threshold to avoid accidental dragging on light scrolling
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 300, // Added press and hold requirement (300ms) on mobile to fully avoid accidental dragging
        tolerance: 10,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  useEffect(() => {
    fetchData();
  }, [workoutId]);

  const fetchData = async () => {
    // 1. Try Cache First
    const cacheKey = workoutId ? `editor_init_${workoutId}` : 'editor_init_new';
    const cached = cacheStore.get(cacheKey);
    const hasCachedData = !!cached;
    
    if (cached) {
      console.log(`[EDITOR] Hydrating cached data for ${cacheKey} before revalidation`, cached);
      hydrateEditorState(cached);
      editorState.setData(true);
    }

    // Always revalidate an existing workout against Supabase. Only show the
    // blocking loading state when there is no cached snapshot to render.
    if (!hasCachedData) editorState.setLoading(true);
    try {
      const user = await authApi.getUser();
      if (!user) return;

      console.log(`[EDITOR] Fetching full data for workout: ${workoutId}`);
      const data = await workoutApi.getWorkoutEditorData(user.id, workoutId);
      
      // Save to cache for future transitions
      cacheStore.set(cacheKey, data);
      
      hydrateEditorState(data);
      editorState.setData(true);
    } catch (err) {
      if (hasCachedData) {
        console.warn('[EDITOR] Revalidation failed; keeping cached workout snapshot.', err);
        return;
      }
      editorState.setError(err);
      showError(err);
    }
  };

  const hydrateEditorState = (data: any) => {
    const loadedFolders = data.folders || [];
    setAvailableExercises(data.exercises || []);
    setFolders(loadedFolders);
    setMuscleGroups(data.muscleGroups || []);
    setFavoriteIds(new Set(data.favorites || []));

    if (!workoutId) {
      const targetFolder = loadedFolders.find((f: any) => {
        const nameLower = f.name.toLowerCase();
        return nameLower.includes('iniciante') || 
               nameLower.includes('incitante') || 
               nameLower.includes('inicitante') || 
               nameLower.includes('iniciar');
      });
      if (targetFolder) {
        setFolderId(targetFolder.id);
      } else if (loadedFolders.length > 0) {
        setFolderId(loadedFolders[0].id);
      }
    } else if (data.category) {
      setName(data.category.name);
      setDescription(data.category.description || '');
      setFolderId(data.category.folder_id || '');
    }
    
    if (data.workoutExercises) {
      const mapped = data.workoutExercises.map((item: any) => {
        const finalName = item.exercises?.name || item.exercise_name_snapshot || item.exercise_name || 'Exercício Indisponível';
        
        console.log(`[EDITOR][MAP] Mapping exercise: ${item.exercise_id}`, {
          hasJoin: !!item.exercises,
          joinName: item.exercises?.name,
          snapshot: item.exercise_name_snapshot,
          rowName: item.exercise_name,
          finalName
        });

        return {
          id: item.id,
          tempId: item.id,
          exercise_id: item.exercise_id,
          exercise_name: finalName,
          exercise_image: item.exercises?.image_url || item.exercise_image,
          muscle_group: item.exercises?.muscle_group || item.muscle_group,
          type: item.exercises?.type || item.type,
          sets_json: item.sets_json || [],
          superset_id: item.superset_id
        };
      });
      setExercises(mapped);
    }
  };

  const handleAddOrReplaceExercise = (ex: Exercise | Exercise[]) => {
    if (replacingIndex !== null) {
      if (Array.isArray(ex)) return; // Should not happen in replacing mode
      const tempId = crypto.randomUUID();
      const newEx: EditorExercise = {
        tempId,
        exercise_id: ex.id,
        exercise_name: ex.name,
        exercise_image: ex.image_url,
        muscle_group: ex.muscle_group,
        type: ex.type,
        sets_json: [
          { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL },
          { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL },
          { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL }
        ],
        superset_id: null
      };

      const newExs = [...exercises];
      newExs[replacingIndex] = newEx;
      setExercises(newExs);
      setReplacingIndex(null);
    } else {
      const exerciseArray = Array.isArray(ex) ? ex : [ex];
      const newExercises = exerciseArray.map((exItem) => {
        const tempId = crypto.randomUUID();
        return {
          tempId,
          exercise_id: exItem.id,
          exercise_name: exItem.name,
          exercise_image: exItem.image_url,
          muscle_group: exItem.muscle_group,
          type: exItem.type,
          sets_json: [
            { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL },
            { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL },
            { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL }
          ],
          superset_id: null
        } as EditorExercise;
      });

      setExercises(prev => [...prev, ...newExercises]);
      if (newExercises.length > 0) {
        setLastAddedId(newExercises[newExercises.length - 1].tempId);
        setTimeout(() => setLastAddedId(null), 1000);
      }
    }
    setShowExerciseSelector(false);
    if ('vibrate' in navigator) navigator.vibrate(10);
  };

  const handleDuplicate = (idx: number) => {
    const tempId = crypto.randomUUID();
    const original = exercises[idx];
    const duplicate = {
      ...original,
      tempId,
      id: undefined,
      sets_json: (original.sets_json || []).map((set) => ({ ...set })),
    };
    const newExs = [...exercises];
    newExs.splice(idx + 1, 0, duplicate);
    setExercises(newExs);
    setLastAddedId(tempId);
    setTimeout(() => setLastAddedId(null), 1000);
    if ('vibrate' in navigator) navigator.vibrate([10, 30, 10]);
  };

  const handleUpdateSets = (idx: number, newSets: SetConfig[]) => {
    setExercises((current) => current.map((exercise, exerciseIndex) => (
      exerciseIndex === idx ? { ...exercise, sets_json: newSets.map((set) => ({ ...set })) } : exercise
    )));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setExercises((items) => {
        const oldIndex = items.findIndex((item) => item.tempId === active.id);
        const newIndex = items.findIndex((item) => item.tempId === over.id);
        return arrayMove(items, oldIndex, newIndex);
      });
      if ('vibrate' in navigator) navigator.vibrate(5);
    }
  };

  const handleDeleteWorkout = async () => {
    if (!workoutId) return;
    setShowDeleteConfirm(false);
    setIsDeleting(true);
    try {
      await workoutApi.deleteWorkout(workoutId);
      // Invalidate cache
      cacheStore.clear('dashboard_data');
      cacheStore.clear('guest_dashboard_data');
      cacheStore.clear(`workout_init_${workoutId}`);
      cacheStore.clear(`editor_init_${workoutId}`);
      cacheStore.clear('editor_init_new');
      
      showSuccess("Treino excluído", "O protocolo foi removido com sucesso.");
      navigate('dashboard');
    } catch (err) {
      showError(err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async (isPermanent: boolean) => {
    if (savingRef.current) return;
    if (!name.trim()) {
      showError({ message: 'validation: Dê um nome ao treino!' });
      return;
    }
    
    savingRef.current = true;
    setSaving(true);
    const previousDashboardData = cacheStore.get('dashboard_data') as any;

    try {
      const user = await authApi.getUser();
      if (!user) throw new Error("Não autenticado");

      if (user.id === GUEST_USER_ID) {
        // Sem Supabase para o convidado: a ficha inteira (categoria +
        // exercícios) vive num único objeto local, sem os 4 round-trips do
        // fluxo autenticado abaixo.
        const guestExercises = exercises.map(({ tempId, ...rest }) => rest);
        let currentId = workoutId;
        if (!currentId) {
          const created = createGuestWorkout({
            name,
            description,
            folder_id: folderId || null,
            exercises: guestExercises,
          });
          currentId = created.id;
        } else {
          updateGuestWorkoutMeta(currentId, { name, description, folder_id: folderId || null });
          updateGuestWorkoutExercises(currentId, guestExercises);
        }

        cacheStore.clear('guest_dashboard_data');
        cacheStore.clearPrefix('editor_init');
        cacheStore.clear(`workout_init_${currentId}`);
        clearWorkoutSessionTemp(currentId);

        if (isPermanent) {
          showSuccess('Treino salvo', 'Tudo pronto! Seu treino foi atualizado com sucesso.');
          navigate('dashboard', { folderId });
        } else {
          navigate('workout', { id: currentId });
        }
        return;
      }

      let currentId = workoutId;
      const payload = { user_id: user.id, name, description, folder_id: folderId || null };

      if (isPermanent) {
        if (!currentId) {
          const data = await workoutApi.createCategory(payload);
          currentId = data.id;
        } else {
          await workoutApi.updateCategory(currentId, payload);
          cacheStore.clear(`workout_init_${currentId}`);
          cacheStore.clear(`editor_init_${currentId}`);
        }
        cacheStore.clear('editor_init_new');

        if (exercises.length > 0) {
          const exercisesPayload = workoutEngine.prepareSavePayload(exercises, currentId!);
          await workoutApi.replaceWorkoutExercises(currentId!, exercisesPayload);
        } else {
          await workoutApi.deleteExercisesByCategory(currentId!);
        }

        cacheStore.clear('dashboard_data');
        clearWorkoutSessionTemp(currentId!);
        showSuccess('Treino salvo', 'Tudo pronto! Seu treino foi atualizado com sucesso.');
        navigate('dashboard', { folderId });
      } else {
        // Just starting a workout session
        if (!currentId) {
          const data = await workoutApi.createCategory({ user_id: user.id, name, description, folder_id: folderId || null });
          currentId = data.id;
        }
        
        await workoutApi.upsertPartialWorkoutSession({
          user_id: user.id,
          workout_id: currentId,
          current_index: 0,
          current_set: 1,
          exercises_json: exercises,
          updated_at: new Date().toISOString()
        });
        
        clearWorkoutSessionTemp(currentId);
        navigate('workout', { id: currentId });
      }
    } catch (err) {
      // Rollback dashboard if needed
      if (isPermanent && previousDashboardData) {
        cacheStore.set('dashboard_data', previousDashboardData);
      }
      showError(err);
    } finally {
      savingRef.current = false;
      setSaving(false);
      setShowSaveModal(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col relative text-slate-900 pb-48">
      <header className="px-6 pt-10 pb-4 flex justify-between items-center sticky top-0 bg-white/80 backdrop-blur-xl z-[100]">
        <div className="flex items-center gap-3">
          <button onClick={() => goBack()} className="w-8 h-8 flex items-center justify-center text-slate-400 active:text-slate-900 active:scale-90 transition-all">
            <ChevronLeft size={20} />
          </button>
          <div className="flex flex-col">
            <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase leading-none">
              {name || 'Novo Treino'}
            </h2>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1">
              {folders.find(f => f.id === folderId)?.name || 'Sem Pasta'}
            </p>
            <div className="flex items-center gap-1 mt-0.5 opacity-60">
                <Shield size={8} className="text-blue-500" />
                <span className="text-[7px] font-black uppercase tracking-widest text-slate-400">EKE v1.0 Engaged</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {workoutId && (
            <button 
              onClick={() => setShowDeleteConfirm(true)}
              disabled={isDeleting || saving}
              className="w-10 h-10 flex items-center justify-center text-slate-300 hover:text-red-500 active:scale-90 transition-all disabled:opacity-50"
              title="Excluir Treino"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 size={18} />}
            </button>
          )}
          <button 
            type="button"
            onClick={() => {
              if (savingRef.current || saving) return;
              if (shouldPromptPermanentSave(workoutId)) setShowSaveModal(true);
              else void handleSave(true);
            }}
            disabled={saving || isDeleting}
            aria-busy={saving}
            className="px-5 py-2.5 bg-slate-900 rounded-full text-white font-black text-[9px] uppercase tracking-[0.2em] shadow-lg shadow-slate-900/20 active:scale-90 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 min-w-[5.5rem]"
          >
            {saving ? <><Loader2 className="w-3 h-3 animate-spin" /> Salvando...</> : 'Salvar'}
          </button>
        </div>
      </header>

      <ConfirmModal 
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteWorkout}
        title="Excluir Treino"
        message="Deseja excluir este treino permanentemente? Esta ação não pode ser desfeita."
        confirmText="Sim, Excluir"
        loading={isDeleting}
      />

      <ScreenState
        status={editorState.status}
        skeleton={<WorkoutSkeleton />}
        onRetry={fetchData}
      >
        <div className="flex-1 px-6 py-4 space-y-6 w-full">
          {/* WORKOUT STATS CONTEXT */}
          <div className="flex items-center gap-6 py-0.5 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 shrink-0">
              <Clock size={12} className="text-slate-300" />
              <span className="text-[9px] font-black text-slate-900 uppercase tracking-widest">{stats.estimatedMinutes} min</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Dumbbell size={12} className="text-slate-300" />
              <span className="text-[9px] font-black text-slate-900 uppercase tracking-widest">{exercises.length} Exer.</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex -space-x-2">
                {stats.muscles.slice(0, 3).map((m, i) => (
                  <div key={i} className="w-5 h-5 rounded-full bg-slate-100 border-2 border-white flex items-center justify-center">
                    <span className="text-[6px] font-black text-slate-400 uppercase">{m?.charAt(0)}</span>
                  </div>
                ))}
              </div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                {stats.muscles.length > 0 ? stats.muscles[0] : 'Vazio'}
              </span>
            </div>

            {qualityScore !== null && (
              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <div className="flex flex-col items-end">
                  <span className="text-[7px] font-black text-slate-300 uppercase tracking-widest">Qualidade</span>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${qualityScore > 85 ? 'text-emerald-500' : qualityScore > 70 ? 'text-blue-500' : 'text-amber-500'}`}>
                    {qualityScore}%
                  </span>
                </div>
                <div className="w-8 h-8 rounded-full border-2 border-slate-50 flex items-center justify-center relative">
                  <svg className="w-full h-full -rotate-90">
                    <circle 
                      cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2" 
                      className="text-slate-50"
                    />
                    <circle 
                      cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2" 
                      strokeDasharray={88}
                      strokeDashoffset={88 - (88 * qualityScore) / 100}
                      className={qualityScore > 85 ? 'text-emerald-500' : qualityScore > 70 ? 'text-blue-500' : 'text-amber-500'}
                    />
                  </svg>
                  <Sparkles size={10} className="absolute text-slate-300" />
                </div>
              </div>
            )}
          </div>

          {/* BASIC INFO SECTION */}
          <section className="space-y-4">
            <input 
              ref={nameInputRef}
              type="text"
              name="workout-plan-name"
              autoComplete="off"
              readOnly={editingSetsIndex !== null}
              placeholder="Nome do Treino" 
              value={name} 
              onChange={e => {
                if (editingSetsIndex !== null) return;
                setName(e.target.value);
              }}
              className="w-full py-4 bg-transparent border-b border-slate-100 font-bold text-3xl outline-none focus:border-slate-900 transition-all text-slate-900 tracking-tight placeholder:text-slate-200" 
            />
            
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">Pasta:</span>
              <select 
                value={folderId} onChange={e => setFolderId(e.target.value)} 
                className="flex-1 py-2 bg-transparent font-bold text-[13px] outline-none text-slate-500 appearance-none tracking-tight focus:text-slate-900 transition-all"
              >
                <option value="">Nenhuma</option>
                {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
          </section>

          {/* EXERCISES SECTION */}
          <div className="space-y-0">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Exercícios</h3>
              <div className="flex gap-2">
                <button 
                  onClick={handleSmartSort}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-full text-[9px] font-black text-slate-600 uppercase tracking-widest active:scale-95 transition-all"
                >
                  Smart Sort
                </button>
              </div>
            </div>
            <DndContext 
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext 
                items={exercises.map(ex => ex.tempId)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-5">
                  {exercises.map((ex, idx) => {
                    const prevEx = idx > 0 ? exercises[idx - 1] : null;
                    const showGroupLabel = prevEx?.muscle_group !== ex.muscle_group ? ex.muscle_group : null;
                    
                    return (
                      <SortableExerciseItem 
                        key={ex.tempId}
                        ex={ex}
                        idx={idx}
                        total={exercises.length}
                        activeMenuId={activeMenuId}
                        setActiveMenuId={setActiveMenuId}
                        setEditingSetsIndex={setEditingSetsIndex}
                        setReplacingIndex={setReplacingIndex}
                        setShowExerciseSelector={setShowExerciseSelector}
                        setExercises={setExercises}
                        onDuplicate={handleDuplicate}
                        lastAddedId={lastAddedId}
                        showGroupLabel={showGroupLabel}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>



            <button 
              onClick={() => { setReplacingIndex(null); setShowExerciseSelector(true); }} 
              className="w-full py-6 mt-8 border border-slate-100 rounded-2xl flex items-center justify-center gap-2 text-slate-400 active:text-slate-900 active:bg-slate-50 transition-all bg-white shadow-sm"
            >
               <PlusCircle size={18} />
               <span className="text-[12px] font-bold tracking-tight">Adicionar Exercício</span>
            </button>
            
            {/* Espaçador de segurança final */}
            <div className="h-20 w-full" />
          </div>
        </div>
      </ScreenState>

      {/* MODAL DE EDIÇÃO DE SÉRIES */}
      <AnimatePresence>
        {editingSetsIndex !== null && (
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-[1000] bg-white flex flex-col"
          >
            <header className="px-6 pt-12 pb-8 flex justify-between items-center border-b border-slate-50">
              <div>
                 <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">Ajuste Técnico</h3>
                 <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.2em] mt-1.5">{exercises[editingSetsIndex].exercise_name}</p>
              </div>
              <button onClick={() => setEditingSetsIndex(null)} className="w-12 h-12 flex items-center justify-center text-slate-300 active:text-slate-900 transition-colors">
                <X size={24} />
              </button>
            </header>
            
            <div className="flex-1 overflow-y-auto w-full">
              <div className="px-6 py-6 space-y-10 no-scrollbar pb-12">
                {exercises[editingSetsIndex].sets_json?.map((set, sIdx) => (
                  <div key={sIdx} className="bg-[#F7F8FA] p-8 rounded-3xl space-y-8">
                    <div className="flex justify-between items-center">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Série {sIdx + 1}</span>
                       <button 
                        onClick={() => {
                          const newSets = [...(exercises[editingSetsIndex!].sets_json || [])];
                          newSets.splice(sIdx, 1);
                          handleUpdateSets(editingSetsIndex!, newSets);
                        }}
                        className="text-red-500 text-[10px] font-black uppercase tracking-widest active:opacity-50 transition"
                       >Remover</button>
                    </div>
                    <div className="grid grid-cols-3 gap-6">
                       <div className="space-y-2">
                          <label htmlFor={`set-weight-${sIdx}`} className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Peso (kg)</label>
                          <input 
                            id={`set-weight-${sIdx}`}
                            aria-label="Peso (kg)"
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={set.weight ?? ''} 
                            onChange={(e) => {
                              const parsed = parseLoadDraft(e.target.value);
                              const current = (exercises[editingSetsIndex!].sets_json || []) as SetConfig[];
                              handleUpdateSets(editingSetsIndex!, withSetField<SetConfig>(current, sIdx, { weight: parsed ?? 0 }));
                            }}
                            className="w-full bg-white p-4 rounded-2xl text-center font-black text-slate-900 outline-none border border-transparent focus:border-slate-900 tabular-nums transition-all" 
                          />
                       </div>
                       <div className="space-y-2">
                          <label htmlFor={`set-reps-${sIdx}`} className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Reps</label>
                          <input 
                            id={`set-reps-${sIdx}`}
                            aria-label="Reps"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={set.reps ?? ''} 
                            onChange={(e) => {
                              const current = (exercises[editingSetsIndex!].sets_json || []) as SetConfig[];
                              handleUpdateSets(editingSetsIndex!, withSetField<SetConfig>(current, sIdx, { reps: e.target.value }));
                            }}
                            className="w-full bg-white p-4 rounded-2xl text-center font-black text-slate-900 outline-none border border-transparent focus:border-slate-900 transition-all" 
                          />
                       </div>
                       <div className="space-y-2">
                          <label htmlFor={`set-rest-${sIdx}`} className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1">Rest (s)</label>
                          <input 
                            id={`set-rest-${sIdx}`}
                            aria-label="Descanso (s)"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={set.rest_time ?? ''} 
                            onChange={(e) => {
                              const parsed = parseWholeNumberDraft(e.target.value);
                              const current = (exercises[editingSetsIndex!].sets_json || []) as SetConfig[];
                              handleUpdateSets(editingSetsIndex!, withSetField<SetConfig>(current, sIdx, { rest_time: parsed ?? 0 }));
                            }}
                            className="w-full bg-white p-4 rounded-2xl text-center font-black text-slate-900 outline-none border border-transparent focus:border-slate-900 tabular-nums transition-all" 
                          />
                       </div>
                    </div>
                  </div>
                ))}
              </div>
              <button 
                onClick={() => {
                  const newSets = [...(exercises[editingSetsIndex!].sets_json || [])];
                  const lastSet = newSets[newSets.length - 1] || { reps: '12', weight: 0, rest_time: 60, type: SetType.NORMAL };
                  newSets.push({ ...lastSet });
                  handleUpdateSets(editingSetsIndex!, newSets);
                }}
                className="w-full py-6 border-2 border-dashed border-slate-100 rounded-3xl text-[10px] font-black uppercase tracking-[0.3em] text-slate-300 active:text-slate-900 transition-all"
              >+ Adicionar Série</button>
            </div>
            
            <footer className="px-6 pt-6 pb-10 border-t border-slate-50 bg-white/95 backdrop-blur-md z-50">
              <div className="flex items-center justify-between mb-6 px-2">
                <div className="flex flex-col">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Total de Séries</span>
                  <span className="text-sm font-black text-slate-900">{exercises[editingSetsIndex].sets_json?.length || 0}</span>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Descanso Sugerido</span>
                  <span className="text-sm font-black text-blue-600">{exercises[editingSetsIndex].sets_json?.[0]?.rest_time || 60}s</span>
                </div>
              </div>
              <button 
                onClick={() => setEditingSetsIndex(null)}
                className="w-full py-6 bg-slate-900 rounded-3xl font-black text-white uppercase text-xs tracking-[0.3em] shadow-2xl shadow-slate-900/20 active:scale-95 transition-all"
              >Confirmar Ajustes</button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL DE SALVAMENTO */}
      <AnimatePresence>
        {showMagicModal && (
          <div className="fixed inset-0 z-[1200] flex items-end justify-center">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowMagicModal(false)} className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" />
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} className="w-full bg-white rounded-t-[3rem] p-10 space-y-10 shadow-2xl relative z-10 max-h-[90vh] overflow-y-auto">
               <div className="text-center space-y-4">
                  <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">Configurar Motor EKE</h3>
                  <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest leading-relaxed">Personalize seu treino inteligente</p>
               </div>
               
               <div className="space-y-8">
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Objetivo</label>
                    <div className="grid grid-cols-2 gap-3">
                       {Object.values(Goal).map(g => (
                         <button 
                          key={g} onClick={() => setMagicParams({...magicParams, goal: g})}
                          className={`p-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all ${magicParams.goal === g ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-400'}`}
                         >{g}</button>
                       ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Foco Muscular</label>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
                       {muscleGroups.filter(mg => !mg.parent_id).map(mg => (
                         <button 
                          key={mg.id} 
                          onClick={() => {
                            const current = magicParams.focusMuscles;
                            if (current.includes(mg.name)) setMagicParams({...magicParams, focusMuscles: current.filter(m => m !== mg.name)});
                            else setMagicParams({...magicParams, focusMuscles: [...current, mg.name]});
                          }}
                          className={`px-6 py-3 rounded-full text-[9px] font-black uppercase tracking-widest transition-all shrink-0 ${magicParams.focusMuscles.includes(mg.name) ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'bg-slate-50 text-slate-400'}`}
                         >{mg.name}</button>
                       ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Tempo Disponível: {magicParams.duration} min</label>
                    <input 
                      type="range" min="20" max="120" step="5" value={magicParams.duration} 
                      onChange={e => setMagicParams({...magicParams, duration: parseInt(e.target.value)})}
                      className="w-full accent-slate-900"
                    />
                  </div>
               </div>

               <div className="flex flex-col gap-4">
                  <button 
                    onClick={handleMagicBuild} 
                    disabled={magicLoading}
                    className="w-full py-6 bg-blue-600 rounded-3xl font-black text-white uppercase text-[10px] tracking-[0.2em] shadow-2xl shadow-blue-600/30 active:scale-95 transition-all flex items-center justify-center gap-3"
                  >
                    {magicLoading ? <Loader2 size={16} className="animate-spin" /> : <><Sparkles size={16} /> Montar Treino Mágico</>}
                  </button>
                  <button onClick={() => setShowMagicModal(false)} className="w-full py-2 text-slate-300 font-black uppercase text-[10px] tracking-[0.2em] active:text-slate-900 transition-colors">Cancelar</button>
               </div>
            </motion.div>
          </div>
        )}
        {showSaveModal && (
          <div className="fixed inset-0 z-[1100] flex items-end justify-center">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSaveModal(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="w-full bg-white rounded-t-[3rem] p-10 space-y-10 shadow-2xl relative z-10"
            >
              <div className="text-center space-y-4">
                <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">Salvar Alterações?</h3>
                <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest leading-relaxed max-w-[250px] mx-auto">Deseja tornar essas edições permanentes?</p>
              </div>
              <div className="flex flex-col gap-4">
                <button type="button" onClick={() => handleSave(true)} disabled={saving} className="w-full py-6 bg-slate-900 rounded-3xl font-black text-white uppercase text-[10px] tracking-[0.2em] shadow-2xl shadow-slate-900/20 active:scale-95 transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2">{saving ? <><Loader2 size={14} className="animate-spin" /> Salvando...</> : 'Sim, Permanente'}</button>
                <button type="button" onClick={() => handleSave(false)} disabled={saving} className="w-full py-6 bg-slate-100 rounded-3xl font-black text-slate-600 uppercase text-[10px] tracking-[0.2em] active:bg-slate-200 transition-all disabled:opacity-50">{saving ? 'Salvando...' : 'Não, apenas agora'}</button>
                <button type="button" onClick={() => { if (!saving) setShowSaveModal(false); }} disabled={saving} className="w-full py-4 text-slate-300 font-black uppercase text-[10px] tracking-[0.2em] active:text-slate-900 transition-colors disabled:opacity-50">Cancelar</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SELETOR DE EXERCÍCIOS - PREMIUM BOTTOM SHEET */}
      <ExerciseReplaceScreen 
        isOpen={showExerciseSelector}
        onClose={() => setShowExerciseSelector(false)}
        availableExercises={availableExercises}
        onSelect={handleAddOrReplaceExercise}
        replacingIndex={replacingIndex}
        currentExercise={replacingIndex !== null ? exercises[replacingIndex] : undefined}
        favoriteIds={favoriteIds}
      />
    </div>
  );
};

export default WorkoutEditor;
