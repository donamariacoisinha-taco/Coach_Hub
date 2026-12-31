import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  DndContext, 
  closestCenter, 
  useSensor, 
  useSensors, 
  PointerSensor, 
  KeyboardSensor, 
  TouchSensor,
  DragOverlay,
  DragEndEvent 
} from '@dnd-kit/core';
import { playHapticFeedback } from '../services/athleteMemoryEngine';
import { 
  SortableContext, 
  sortableKeyboardCoordinates, 
  verticalListSortingStrategy, 
  useSortable 
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  MoreVertical, 
  GripVertical, 
  FileText, 
  SlidersHorizontal, 
  Replace, 
  Trash2, 
  Plus, 
  Play, 
  Check, 
  X, 
  Clock, 
  Dumbbell, 
  Zap,
  Edit2,
  Award,
  Copy,
  ChevronUp,
  ChevronDown,
  Star,
  Eye
} from 'lucide-react';
import { useNavigation } from '../navigation/navigation';
import { useExercisePreview } from '../context/ExercisePreviewContext';
import { workoutApi } from '../lib/api/workoutApi';
import { workoutEngine } from '../domain/workout/workoutEngine';
import { readPlanSummary } from '../domain/workout/planColumns';
import { previewExerciseLine, sessionLogsFromHistory, type ExercisePerformanceLog, type PrefillSet } from '../domain/workout/exercisePrefill';
import { exerciseApi } from '../lib/api/exerciseApi';
import { authApi } from '../lib/api/authApi';
import { cacheStore } from '../lib/cache/cacheStore';
import { invalidateDashboardCache } from '../lib/cache/dashboardCache';
import { ExerciseReplaceScreen } from './ExerciseReplaceScreen';
import { useErrorHandler } from '../hooks/useErrorHandler';
import { WorkoutExercise, Exercise, SetType, SetConfig, WorkoutCategory } from '../types';
import { useWorkoutStore } from '../app/store/workoutStore';
import {readRecoveryRecord,verifiedRecoverySnapshot,validRecoveryRows} from '../domain/workout/sessionRecovery';
import {moveSessionExercise,preserveTemplateOrder} from '../domain/workout/sessionExerciseOrder';
import { ScreenState } from './ui/ScreenState';
import { getGuestDashboard, getGuestWorkout, readGuestWorkoutTemp, saveGuestWorkoutTemp, updateGuestWorkoutExercises } from '../lib/guest/guestPersistence';

// Sortable item wrapper for an exercise card in the preparation screen
// Sortable muscle mappings and insights helpers
const getMuscleFocus = (muscleGroup: string, exerciseName: string) => {
  const clean = (muscleGroup || '').toLowerCase().trim();
  const name = (exerciseName || '').toLowerCase();
  
  if (clean.includes('costas') || clean.includes('back')) {
    if (name.includes('curvada') || name.includes('remada')) return 'Costas • Espessura Dorsal';
    if (name.includes('puxada') || name.includes('barra')) return 'Costas • Largura do Latíssimo';
    return 'Costas • Cadeia Posterior';
  }
  if (clean.includes('peito') || clean.includes('chest')) {
    if (name.includes('inclinado')) return 'Peitoral • Porção Superior';
    if (name.includes('declinado')) return 'Peitoral • Porção Inferior';
    return 'Peitoral • Porção Esternocostal';
  }
  if (clean.includes('bíceps') || clean.includes('biceps') || clean.includes('braço') || clean.includes('arm')) {
    if (name.includes('rosca direta') || name.includes('barra')) return 'Bíceps • Cabeça Longa';
    if (name.includes('martelo')) return 'Braquiorradial • Largura do Antebraço';
    return 'Bíceps • Cabeça Curta';
  }
  if (clean.includes('tríceps') || clean.includes('triceps')) {
    if (name.includes('testa') || name.includes('francês')) return 'Tríceps • Cabeça Longa';
    return 'Tríceps • Cabeça Lateral';
  }
  if (clean.includes('perna') || clean.includes('leg') || clean.includes('quadriceps') || clean.includes('quadríceps') || clean.includes('coxa')) {
    if (name.includes('extensora') || name.includes('agachamento')) return 'Quadríceps • Foco Reto Femoral';
    if (name.includes('flexora') || name.includes('stiff')) return 'Isquiotibiais • Posteriores de Coxa';
    return 'Membros Inferiores • Cadeia Cinética';
  }
  if (clean.includes('ombro') || clean.includes('shoulder') || clean.includes('deltoide') || clean.includes('deltoides')) {
    if (name.includes('lateral')) return 'Deltoide • Porção Lateral';
    if (name.includes('frontal') || name.includes('desenvolvimento')) return 'Deltoide • Porção Anterior';
    return 'Deltoide • Cabeça Posterior';
  }
  return `${muscleGroup || 'Geral'} • Foco Biomecânico`;
};

const getKyronInsight = (idx: number, exerciseName: string) => {
  const name = (exerciseName || '').toLowerCase();
  if (idx === 0) return 'Exercício de ativação neural e aquecimento articular.';
  if (idx === 1) return 'Foco em recrutamento máximo de unidades motoras.';
  if (name.includes('agachamento') || name.includes('terra') || name.includes('press')) {
    return 'Exercício pilar para desenvolvimento de força e sobrecarga progressiva.';
  }
  if (name.includes('rosca') || name.includes('elevacao') || name.includes('extensora') || name.includes('flexora')) {
    return 'Movimento isolador ideal para exaustão metabólica direcionada.';
  }
  
  const mod = idx % 3;
  if (mod === 0) return 'Principal movimento para aumento de densidade muscular.';
  if (mod === 1) return 'Exercício chave para simetria biomecânica e estabilidade muscular.';
  return 'Posicionamento estratégico para pico de contração sob fadiga acumulada.';
};

// Sortable item wrapper for an exercise card in the preparation screen
interface SortablePrepExerciseCardProps {
  ex: WorkoutExercise;
  idx: number;
  total: number;
  activeMenuId: string | null;
  setActiveMenuId: (id: string | null) => void;
  onUpdateWeight: (idx: number, weight: number) => void;
  onUpdateReps: (idx: number, reps: string) => void;
  onEditSetsReps: (idx: number) => void;
  onAddNote: (idx: number) => void;
  onUpdateNote: (idx: number, note: string) => void;
  onRemoveNote: (idx: number) => void;
  onReplace: (idx: number) => void;
  onRemove: (idx: number) => void;
  onDuplicate: (idx: number) => void;
  onAddBelow: (idx: number) => void;
  onToggleOptional: (idx: number) => void;
  onMoveUp: (idx: number) => void;
  onMoveDown: (idx: number) => void;
  preview?: { sets: number; reps: string; weight: number } | null;
  isOverlay?: boolean;
  reorderLocked?: boolean;
  exerciseVideo?: string | null;
}

const SortablePrepExerciseCard: React.FC<SortablePrepExerciseCardProps> = ({
  ex,
  idx,
  total,
  activeMenuId,
  setActiveMenuId,
  onUpdateWeight,
  onUpdateReps,
  onEditSetsReps,
  onAddNote,
  onUpdateNote,
  onRemoveNote,
  onReplace,
  onRemove,
  onDuplicate,
  onAddBelow,
  onToggleOptional,
  onMoveUp,
  onMoveDown,
  preview = null,
  isOverlay = false,
  reorderLocked = false,
  exerciseVideo,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: ex.id, disabled: isOverlay || reorderLocked });

  const [isNotesExpanded, setIsNotesExpanded] = useState<boolean>(false);
  const { openExercisePreview } = useExercisePreview();

  // Auto-expand notes dynamically when they are first initialized inside this session
  const isMounted = React.useRef(false);
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    if (ex.notes === '') {
      setIsNotesExpanded(true);
    }
  }, [ex.notes]);

  const isCurrent = idx === 0;
  const isNext = idx === 1;

  // Single line metrics row configuration
  const summary = readPlanSummary(ex);
  const setsCount = preview?.sets || summary.sets || ex.sets || 3;
  const repsPattern = preview?.reps || summary.reps;
  const shownWeight = preview ? preview.weight : summary.weight;
  const weightPattern = shownWeight ? `${shownWeight} kg` : '0 kg';
  const metricsText = `${setsCount} ${setsCount === 1 ? 'série' : 'séries'} • ${repsPattern} reps • ${weightPattern}`;

  // Smart placeholder when dragging the original element
  if (isDragging && !isOverlay) {
    return (
      <div 
        ref={setNodeRef}
        style={{
          transform: CSS.Transform.toString(transform),
          transition,
        }}
        className="border border-dashed border-slate-300 bg-slate-50/70 rounded-lg min-h-[88px] flex flex-col items-center justify-center text-xs font-bold text-slate-400 select-none shadow-[inset_0_2px_8px_rgba(15,23,42,0.02)] gap-1.5 transition-all outline-none"
      >
        <span className="text-[10px] uppercase tracking-[0.25em] text-slate-400 font-black">Mover para esta posição</span>
        <span className="text-[9px] text-slate-350 tracking-wider font-extrabold uppercase">{ex.exercise_name} (Posição {idx + 1})</span>
      </div>
    );
  }

  const style = isOverlay ? {
    transform: 'scale(1.03)',
    border: '1px solid #CBD5E1',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
  } : {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 200 : (activeMenuId === ex.id ? 150 : 1),
  };

  return (
    <motion.div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      layoutId={isOverlay ? undefined : `prep-row-${ex.id}`}
      initial={isOverlay ? undefined : { opacity: 0, y: 10 }}
      animate={isOverlay ? { scale: 1.03 } : {
        opacity: 1,
        y: 0,
        scale: isDragging ? 1.015 : 1,
      }}
      transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.7 }}
      className={`relative px-2 py-2 transition-colors flex flex-col gap-2 ${
        isOverlay ? 'bg-white rounded-xl shadow-lg ring-1 ring-slate-200' : 'bg-transparent hover:bg-slate-50/70'
      }`}
    >
      <div className="flex items-center gap-3 w-full min-h-[96px]">
        <button type="button" ref={isOverlay?undefined:setActivatorNodeRef}
          {...(isOverlay||reorderLocked?{}:attributes)} {...(isOverlay||reorderLocked?{}:listeners)}
          aria-label={`Arrastar ${ex.exercise_name} para reordenar`} disabled={isOverlay||reorderLocked}
          title="Arraste ou use o teclado para reordenar nesta sessão" style={{touchAction:'none'}}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-500 cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-30">
          <GripVertical size={22} aria-hidden="true"/>
        </button>

        {/* Center column: Exercise Information column */}
        <div 
          className="flex-1 min-w-0 pr-1 cursor-pointer select-none group flex flex-col justify-center py-1"
          onClick={() => {
            if (ex.notes !== undefined) {
              setIsNotesExpanded(!isNotesExpanded);
            }
          }}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <h4 
              className="text-base font-semibold text-slate-900 tracking-tight group-hover:text-[#7BA7FF] transition-colors leading-tight w-full"

            >
              {ex.exercise_name}
            </h4>
            {ex.is_optional && (
              <span className="px-1.5 py-0.5 bg-amber-50 rounded text-[8px] font-black text-amber-600 uppercase tracking-widest shrink-0">
                Bônus
              </span>
            )}
          </div>

          {/* Metadata: subtle separation without heavy badges */}
          <div className="flex flex-row flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-slate-600 font-semibold">
            <span className="whitespace-nowrap">{setsCount} {setsCount === 1 ? 'série' : 'séries'}</span>
            <span className="text-slate-300 font-normal">•</span>
            <span className="whitespace-nowrap">{repsPattern} reps</span>
            <span className="text-slate-300 font-normal">•</span>
            <span className="whitespace-nowrap">{weightPattern}</span>
          </div>
          <div className="mt-1 flex items-center gap-1" aria-label={`Reordenar ${ex.exercise_name}`}>
            <button type="button" aria-label={`Mover ${ex.exercise_name} para cima`} disabled={idx===0||reorderLocked||isOverlay}
              onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onMoveUp(idx)}}
              className="grid h-11 w-11 place-items-center rounded-xl text-slate-500 border border-slate-200 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-blue-600">
              <ChevronUp size={18} aria-hidden="true"/>
            </button>
            <button type="button" aria-label={`Mover ${ex.exercise_name} para baixo`} disabled={idx===total-1||reorderLocked||isOverlay}
              onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();onMoveDown(idx)}}
              className="grid h-11 w-11 place-items-center rounded-xl text-slate-500 border border-slate-200 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-blue-600">
              <ChevronDown size={18} aria-hidden="true"/>
            </button>
          </div>
        </div>

        {/* Right column: Context menu trigger vertically centered with opacity rules */}
        <div className="shrink-0 self-center flex flex-col items-center justify-center gap-1">
          <button
            type="button"
            aria-label={`Ver demonstração de ${ex.exercise_name}`}
            title={ex.exercise_image || exerciseVideo ? 'Ver demonstração do exercício' : 'Demonstração indisponível'}
            disabled={isOverlay || (!ex.exercise_image && !exerciseVideo)}
            onPointerDown={event => event.stopPropagation()}
            onClick={event => {
              event.stopPropagation();
              openExercisePreview(ex.exercise_name || 'Exercício', ex.exercise_image || '', ex.muscle_group || '', exerciseVideo);
            }}
            className="w-11 h-11 flex items-center justify-center rounded-xl overflow-hidden border border-slate-200 bg-slate-100 text-slate-500 hover:text-[#7BA7FF] focus-visible:outline-2 focus-visible:outline-blue-600 transition-colors disabled:opacity-30 disabled:cursor-default"
          >
            {ex.exercise_image?<img src={ex.exercise_image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer"/>:<Eye size={18} aria-hidden="true"/>}
          </button>
          <button
            aria-label={`Opções de ${ex.exercise_name}`}
            onClick={() => setActiveMenuId(activeMenuId === ex.id ? null : ex.id)}
            className={`w-11 h-11 flex items-center justify-center rounded-full transition-all focus-visible:outline-2 focus-visible:outline-blue-600 opacity-55 hover:opacity-100 ${
              activeMenuId === ex.id 
                ? 'bg-slate-900 text-white shadow-md opacity-100' 
                : 'text-slate-400 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <MoreVertical size={14} />
          </button>
        </div>
      </div>

      {/* Note Component - collapsable manual expansion */}
      <AnimatePresence>
        {isNotesExpanded && ex.notes !== undefined && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="overflow-hidden w-full px-1"
          >
            <div className="px-3.5 py-2.5 bg-amber-50/40 border border-amber-100 rounded-xl flex items-start gap-2 focus-within:border-amber-200 focus-within:bg-white transition-all mt-1">
              <FileText size={11} className="text-amber-500 mt-1 shrink-0" />
              <textarea
                value={ex.notes || ''}
                onChange={(e) => onUpdateNote(idx, e.target.value)}
                placeholder="Ex: Focar na descida controlada..."
                className="flex-1 text-xs font-semibold text-slate-750 bg-transparent border-none focus:outline-none focus:ring-0 p-0 resize-none h-11 no-scrollbar leading-relaxed"
              />
              <button
                onClick={() => onRemoveNote(idx)}
                className="text-slate-350 hover:text-slate-500 shrink-0 p-0.5 mt-0.5"
                title="Remover anotação"
              >
                <X size={12} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dropdown context menu popup */}
      <AnimatePresence>
        {activeMenuId === ex.id && (
          <>
            {/* Backdrop target */}
            <div 
              className="fixed inset-0 z-[100]" 
              onClick={() => setActiveMenuId(null)}
            />
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ duration: 0.12 }}
              className="absolute right-4 top-14 z-[105] bg-white rounded-2xl shadow-[0_12px_32px_rgba(15,23,42,0.12)] border border-slate-100 p-1.5 min-w-[170px] space-y-0.5"
            >
              <button
                onClick={() => {
                  onEditSetsReps(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <SlidersHorizontal size={13} className="text-amber-500" /> Ajustar Séries
              </button>

              <button
                onClick={() => {
                  onReplace(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <Replace size={13} className="text-[#7BA7FF]" /> Substituir
              </button>

              <button
                onClick={() => {
                  onAddBelow(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <Plus size={13} className="text-[#34D399]" /> Adicionar abaixo
              </button>

              <button
                onClick={() => {
                  onDuplicate(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <Copy size={13} className="text-slate-500" /> Duplicar
              </button>

              <button
                onClick={() => {
                  onToggleOptional(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <Star size={13} className="text-amber-500" /> {ex.is_optional ? 'Remover marcação de bônus' : 'Marcar como bônus'}
              </button>

              <button
                onClick={() => {
                  if (ex.notes === undefined) {
                    onAddNote(idx);
                  } else {
                    setIsNotesExpanded(!isNotesExpanded);
                  }
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition"
              >
                <FileText size={13} className="text-purple-400" /> 
                {ex.notes === undefined ? 'Nota / Dica' : isNotesExpanded ? 'Ocultar Nota' : 'Mostrar Nota'}
              </button>

              <div className="h-px bg-slate-100 mx-1.5 my-1" />

              <button
                onClick={() => {
                  onRemove(idx);
                  setActiveMenuId(null);
                }}
                className="w-full flex items-center gap-2.5 p-2 text-[11px] font-bold text-rose-500 hover:bg-rose-50 rounded-lg transition"
              >
                <Trash2 size={13} /> Remover
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

// Main WorkoutPreparation Screen Component
interface WorkoutPreparationProps {
  workoutId: string;
}

export const WorkoutPreparation: React.FC<WorkoutPreparationProps> = ({ workoutId }) => {
  const isGuestWorkout = workoutId.startsWith('guest-workout-');
  const { navigate, goBack } = useNavigation();
  const { showError, showSuccess } = useErrorHandler();

  const [loading, setLoading] = useState(true);
  const [savingToDb, setSavingToDb] = useState(false);
  const [workoutName, setWorkoutName] = useState('Preparando Treino');
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const exercisesRef=useRef<WorkoutExercise[]>([]);
  const originalTemplateOrder=useRef<string[]>([]);
  const setRows=useCallback((rows:WorkoutExercise[])=>{exercisesRef.current=rows;setExercises(rows)},[]);
  const [recoveredActive,setRecoveredActive]=useState(false);
  const inProgress=useWorkoutStore(state=>state.currentWorkoutId===workoutId&&!!state.historyId)||recoveredActive;
  const reorderLocked=inProgress||savingToDb;
  const sessionLogsRef = useRef(new Map<string, ExercisePerformanceLog[]>());
  const prescriptionRef = useRef(new Map<string, PrefillSet[] | null>());
  const [prefillReady, setPrefillReady] = useState(0);
  const exerciseIds = [...new Set(exercises.map((exercise) => exercise.exercise_id).filter(Boolean))].sort().join('|');

  useEffect(() => {
    if (!exerciseIds) return;
    let cancelled = false;
    const ids = [...new Set(exerciseIds.split('|'))] as string[];
    (async () => {
      if (isGuestWorkout) {
        const history = getGuestDashboard().history || [];
        for (const id of ids) sessionLogsRef.current.set(id, sessionLogsFromHistory(history, id));
        if (!cancelled) setPrefillReady((value) => value + 1);
        return;
      }
      try {
        const user = await authApi.getUser();
        if (user && !cancelled) {
          const rows = await workoutApi.listExercisePrescriptions(user.id);
          for (const row of rows) {
            prescriptionRef.current.set(
              row.exercise_id,
              Array.isArray(row.sets_json) ? row.sets_json as PrefillSet[] : null,
            );
          }
        }
      } catch (error) {
        console.warn('[preparation] prescrições indisponíveis', error);
      }
      await Promise.all(ids.map(async (id) => {
        if (sessionLogsRef.current.has(id)) return;
        try {
          const rows = await workoutApi.getLastSessionSets(id);
          if (cancelled) return;
          sessionLogsRef.current.set(id, rows.map((row) => ({
            exercise_id: id,
            history_id: row.history_id,
            set_number: row.set_number,
            weight: Number(row.weight_achieved),
            reps: Number(row.reps_achieved),
            rpe: Number(row.rpe ?? 8),
            created_at: row.created_at,
          })));
        } catch {
          if (!cancelled) sessionLogsRef.current.set(id, []);
        }
      }));
      if (!cancelled) setPrefillReady((value) => value + 1);
    })();
    return () => { cancelled = true; };
  }, [exerciseIds, isGuestWorkout]);

  const previews = useMemo(() => {
    const map = new Map<string, { sets: number; reps: string; weight: number }>();
    for (const exercise of exercises) {
      map.set(exercise.id, previewExerciseLine(
        exercise,
        sessionLogsRef.current.get(exercise.exercise_id) || [],
        prescriptionRef.current.get(exercise.exercise_id) || null,
      ));
    }
    return map;
  }, [exercises, prefillReady]);
  const [category, setCategory] = useState<WorkoutCategory | null>(null);

  // Bottom sheets
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [showExerciseSelector, setShowExerciseSelector] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [addAfterIndex, setAddAfterIndex] = useState<number | null>(null);

  // Modal settings
  const [editingSetsIndex, setEditingSetsIndex] = useState<number | null>(null);
  const [editingSetsCount, setEditingSetsCount] = useState(3);
  const [editingRepsPattern, setEditingRepsPattern] = useState('10');
  const [editingWeight, setEditingWeight] = useState(0);
  const [editingRestTime, setEditingRestTime] = useState(60);

  // Supabase lists for Replace
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const [activeId, setActiveId] = useState<string | null>(null);
  const lastOverIdRef = React.useRef<string | null>(null);

  // Setup sensors for dragging with tap-prevent criteria (adjusted sensitivity to prevent accidental reordering)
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

  const persistSessionRows=useCallback((rows:WorkoutExercise[])=>{
    if(isGuestWorkout)saveGuestWorkoutTemp(workoutId,rows);
    else localStorage.setItem(`workout_session_temp_${workoutId}`,JSON.stringify(rows));
  },[isGuestWorkout,workoutId]);

  // Reordering belongs only to the current session. Never write the plan here.
  const reorderSession=useCallback((from:number,to:number)=>{
    if(reorderLocked)return;
    const old=exercisesRef.current;
    if(from===to||from<0||to<0||from>=old.length||to>=old.length)return;
    const next=moveSessionExercise(old,from,to);
    try{persistSessionRows(next);setRows(next);playHapticFeedback('medium')}catch(err){showError(err)}
  },[reorderLocked,persistSessionRows,setRows,showError]);

  // Other existing template edits retain their original save semantics, but
  // cannot leak the temporary ordering into the original workout.
  const updateAndSaveExercises = useCallback(async (getNewExercises: (prev: WorkoutExercise[]) => WorkoutExercise[]) => {
    const prevList=exercisesRef.current;
    const nextList=getNewExercises(prevList);
    const templateList=preserveTemplateOrder(nextList,originalTemplateOrder.current);
    setSavingToDb(true);
    try {
      persistSessionRows(nextList);setRows(nextList);
      if (isGuestWorkout) {
        updateGuestWorkoutExercises(workoutId, templateList);
        originalTemplateOrder.current=templateList.map(ex=>ex.id);
        return;
      }
      if (templateList.length > 0) {
        const normalized = templateList.map((ex) => ({
          ...ex,
          sets_json: ex.sets_json?.length
            ? ex.sets_json
            : Array.from({ length: ex.sets || 3 }).map(() => ({
              reps: ex.reps || '10',
              weight: ex.weight || 0,
              rest_time: ex.rest_time || 60,
              type: SetType.NORMAL,
            })),
        }));
        await workoutApi.replaceWorkoutExercises(workoutId, workoutEngine.prepareSavePayload(normalized, workoutId));
      } else {
        await workoutApi.deleteExercisesByCategory(workoutId);
      }
      originalTemplateOrder.current=templateList.map(ex=>ex.id);
      cacheStore.clear(`workout_init_${workoutId}`);
      cacheStore.clear(`editor_init_${workoutId}`);
      invalidateDashboardCache();
    } catch (err) {
      console.error('[WorkoutPreparation] Error persisting exercises to database:', err);
      setRows(prevList);
      try{persistSessionRows(prevList)}catch{/* retain prior in-memory list */}
      showError(err);
    } finally {
      setSavingToDb(false);
    }
  }, [workoutId,isGuestWorkout,showError,persistSessionRows,setRows]);

  // Load database workout & favorites
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        if (isGuestWorkout) {
          const guestWorkout = getGuestWorkout(workoutId);
          if (!guestWorkout) throw new Error('Ficha local não encontrada.');
          const parsed = readGuestWorkoutTemp(workoutId);
          const baseExercises = (guestWorkout.exercises || []).map((exercise: any) => ({
            ...exercise,
            exercise_name: exercise.exercise_name || exercise.exercise_name_snapshot,
            order: exercise.sort_order,
          }));
          const catalogue = await exerciseApi.getExercises().catch(() => [] as Exercise[]);
          const sessionExercises = Array.isArray(parsed) && parsed.length > 0 ? parsed : baseExercises;
          originalTemplateOrder.current=baseExercises.map((row:WorkoutExercise)=>row.id);
          setRows(sessionExercises.map((exercise: any) => {
            const match = catalogue.find(item => item.id === exercise.exercise_id);
            return { ...exercise, exercise_image: exercise.exercise_image || match?.image_url || match?.static_frame_url };
          }));
          setWorkoutName(guestWorkout.name || 'Treino local');
          setCategory({ id: workoutId, name: guestWorkout.name || 'Treino local' } as WorkoutCategory);
          setAvailableExercises(catalogue.length?catalogue:baseExercises.map((exercise: any) => ({
            id: exercise.exercise_id,
            name: exercise.exercise_name,
            muscle_group: exercise.muscle_group || 'Outros',
            video_url: catalogue.find(item => item.id === exercise.exercise_id)?.video_url,
          })) as Exercise[]);
          return;
        }
        const user = await authApi.getUser();
        if (!user) throw new Error('Usuário não autenticado');

        // Look for existing temporary session for today, to have continuous planning mode!
        const localKey = `workout_session_temp_${workoutId}`;
        const savedSession = localStorage.getItem(localKey);

        const { category: loadedCategory, exercises: loadedExercises, partialSession } = await workoutApi.getWorkoutInitData(workoutId, user.id);
        const store=useWorkoutStore.getState();
        const activeId=partialSession?.history_id && (!partialSession.user_id||partialSession.user_id===user.id)?partialSession.history_id:null;
        const identity=activeId?{workoutId,historyId:activeId,ownerId:user.id}:null;
        const record=identity?readRecoveryRecord(localStorage,identity):null;
        const activeRows=identity&&store.currentWorkoutId===workoutId&&store.historyId===activeId&&validRecoveryRows(store.exercises,workoutId)?store.exercises
          : identity&&verifiedRecoverySnapshot(record,identity)?record.exerciseSnapshot:null;
        setRecoveredActive(Boolean(activeId));
        
        originalTemplateOrder.current=loadedExercises.map(ex=>ex.id);
        setCategory(loadedCategory);
        setWorkoutName(loadedCategory?.name || 'Treino');

        if (activeRows) {
          setRows(activeRows);
        } else if (savedSession) {
          const parsed = JSON.parse(savedSession);
          if (parsed && Array.isArray(parsed) && parsed.length > 0) {
            setRows(parsed);
          } else {
            setRows(loadedExercises);
          }
        } else {
          setRows(loadedExercises);
        }

        // Fetch exercise pool for substitution
        const [exercs, favList] = await Promise.all([
          exerciseApi.getExercises(),
          exerciseApi.getFavorites(user.id)
        ]);

        setAvailableExercises(exercs);
        setFavoriteIds(new Set(favList));

      } catch (err) {
        showError(err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [workoutId, showError, isGuestWorkout,setRows]);

  // Drag start handler to initialize active dragging states
  const handleDragStart = useCallback((event: any) => {
    setActiveId(event.active.id);
    setActiveMenuId(null);
    playHapticFeedback('light');
  }, []);

  // Drag over handler to provide haptic feedback when order has changed
  const handleDragOver = useCallback((event: any) => {
    const { over } = event;
    if (over && over.id !== lastOverIdRef.current) {
      lastOverIdRef.current = over.id;
      playHapticFeedback('light');
    }
  }, []);

  // DnD, keyboard and accessible step controls use the same session-only move.
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const {active,over}=event;setActiveId(null);lastOverIdRef.current=null;
    if(over&&active.id!==over.id){
      const rows=exercisesRef.current;
      reorderSession(rows.findIndex(row=>row.id===active.id),rows.findIndex(row=>row.id===over.id));
    }
  },[reorderSession]);
  const handleMoveUp=useCallback((idx:number)=>reorderSession(idx,idx-1),[reorderSession]);
  const handleMoveDown=useCallback((idx:number)=>reorderSession(idx,idx+1),[reorderSession]);
  const handleUpdateWeight = useCallback((idx: number, weight: number) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        weight,
        sets_json: next[idx].sets_json?.map(s => ({ ...s, weight })) || 
          Array.from({ length: next[idx].sets || 3 }).map(() => ({
            reps: next[idx].reps || '10',
            weight,
            rest_time: next[idx].rest_time || 60,
            type: SetType.NORMAL
          }))
      };
      return next;
    });
    if ('vibrate' in navigator) navigator.vibrate(10);
  }, [updateAndSaveExercises]);

  // Update reps of index
  const handleUpdateReps = useCallback((idx: number, reps: string) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        reps,
        sets_json: next[idx].sets_json?.map(s => ({ ...s, reps })) ||
          Array.from({ length: next[idx].sets || 3 }).map(() => ({
            reps,
            weight: next[idx].weight || 0,
            rest_time: next[idx].rest_time || 60,
            type: SetType.NORMAL
          }))
      };
      return next;
    });
  }, [updateAndSaveExercises]);

  // Enable note editor
  const handleAddNote = useCallback((idx: number) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        notes: ''
      };
      return next;
    });
  }, [updateAndSaveExercises]);

  // Write Note
  const handleUpdateNote = useCallback((idx: number, notes: string) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        notes
      };
      return next;
    });
  }, [updateAndSaveExercises]);

  // Undo note
  const handleRemoveNote = useCallback((idx: number) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      const target = { ...next[idx] };
      delete target.notes;
      next[idx] = target;
      return next;
    });
  }, [updateAndSaveExercises]);

  // Substitute/Replace Exercise Selector open
  const handleOpenReplace = useCallback((idx: number) => {
    setReplacingIndex(idx);
    setAddAfterIndex(null);
    setShowExerciseSelector(true);
  }, []);

  // Add Exercise Below Target Index
  const handleOpenAddBelow = useCallback((idx: number) => {
    setAddAfterIndex(idx);
    setReplacingIndex(null);
    setShowExerciseSelector(true);
  }, []);

  // Duplicate target exercise
  const handleDuplicateExercise = useCallback((idx: number) => {
    updateAndSaveExercises(prev => {
      const next = [...prev];
      const source = next[idx];
      const tempId = `dup-ex-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

      const duplicated: WorkoutExercise = {
        ...source,
        id: tempId,
        order: idx + 2
      };

      next.splice(idx + 1, 0, duplicated);
      const reordered = next.map((item, i) => ({ ...item, order: i + 1 }));
      return reordered;
    });
    showSuccess('Exercício duplicado', 'O exercício foi duplicado com sucesso.');
  }, [updateAndSaveExercises, showSuccess]);

  const handleToggleOptional = useCallback((idx: number) => {
    updateAndSaveExercises(prev => prev.map((item, i) => (
      i === idx ? { ...item, is_optional: !item.is_optional } : item
    )));
    if ('vibrate' in navigator) navigator.vibrate(5);
  }, [updateAndSaveExercises]);

  // Substitute finalized selection or append/insert new exercise
  const handleSelectSubstitute = useCallback((exercise: Exercise | Exercise[]) => {
    if (replacingIndex !== null) {
      if (Array.isArray(exercise)) return; // Should not happen in replacing mode
      updateAndSaveExercises(prev => {
        const next = [...prev];
        const target = next[replacingIndex];

        next[replacingIndex] = {
          ...target,
          exercise_id: exercise.id,
          exercise_name: exercise.name,
          exercise_image: exercise.image_url || exercise.static_frame_url,
          muscle_group: exercise.muscle_group,
          type: exercise.type,
        };

        return next;
      });
      setShowExerciseSelector(false);
      setReplacingIndex(null);
      showSuccess('Exercício substituído', `Alterado para ${exercise.name} hoje.`);
    } else {
      // Adding/Inserting a new exercise to the workout session
      const exerciseArray = Array.isArray(exercise) ? exercise : [exercise];

      updateAndSaveExercises(prev => {
        let next = [...prev];

        exerciseArray.forEach((exItem, itemIdx) => {
          const tempId = `new-ex-${Date.now()}-${itemIdx}-${Math.random().toString(36).substr(2, 9)}`;

          const numSets = 3;
          const targetReps = '12';
          const targetWeight = 10;
          const targetRest = 60;

          const defaultSetsJson = Array.from({ length: numSets }).map(() => ({
            reps: targetReps,
            weight: targetWeight,
            rest_time: targetRest,
            type: SetType.NORMAL
          }));

          const newWorkoutEx: WorkoutExercise = {
            id: tempId,
            category_id: workoutId,
            exercise_id: exItem.id,
            exercise_name: exItem.name,
            exercise_image: exItem.image_url || exItem.static_frame_url,
            muscle_group: exItem.muscle_group,
            type: exItem.type,
            sets: numSets,
            reps: targetReps,
            weight: targetWeight,
            rest_time: targetRest,
            sets_json: defaultSetsJson,
            order: next.length + 1
          };

          if (addAfterIndex !== null) {
            // Insert in sequence
            next.splice(addAfterIndex + 1 + itemIdx, 0, newWorkoutEx);
          } else {
            next.push(newWorkoutEx);
          }
        });

        const reordered = next.map((item, i) => ({ ...item, order: i + 1 }));
        return reordered;
      });

      setShowExerciseSelector(false);
      setAddAfterIndex(null);

      const successTitle = exerciseArray.length > 1 ? 'Exercícios adicionados' : 'Exercício adicionado';
      const successDesc = exerciseArray.length > 1 
        ? `${exerciseArray.length} exercícios adicionados com sucesso ao treino de hoje.` 
        : `${exerciseArray[0].name} adicionado ao treino de hoje.`;
      showSuccess(successTitle, successDesc);
    }
  }, [replacingIndex, addAfterIndex, updateAndSaveExercises, showSuccess, workoutId]);

  // Delete exercise
  const handleRemoveExercise = useCallback((idx: number) => {
    updateAndSaveExercises(prev => {
      const next = prev.filter((_, i) => i !== idx).map((ex, i) => ({
        ...ex,
        order: i + 1
      }));
      return next;
    });
    if ('vibrate' in navigator) navigator.vibrate([10, 20]);
  }, [updateAndSaveExercises]);

  // Sets count click modal open
  const handleEditSetsReps = useCallback((idx: number) => {
    const ex = exercises[idx];
    setEditingSetsIndex(idx);
    const summary = readPlanSummary(ex);
    setEditingSetsCount(summary.sets || ex.sets || 3);
    setEditingRepsPattern(summary.reps || '10');
    setEditingWeight(summary.weight || 0);
    setEditingRestTime(summary.rest_time ?? 60);
  }, [exercises]);

  // Save detailed sets configuration
  const handleSaveSetsRepsModal = () => {
    if (editingSetsIndex === null) return;
    updateAndSaveExercises(prev => {
      const next = [...prev];
      const ex = next[editingSetsIndex];
      const currentSets = ex.sets_json || [];

      let nextSets = [...currentSets];
      if (editingSetsCount > currentSets.length) {
        // Grow set pool
        const lastSet = currentSets[currentSets.length - 1] || {
          reps: editingRepsPattern,
          weight: editingWeight,
          rest_time: editingRestTime,
          type: SetType.NORMAL
        };
        for (let i = currentSets.length; i < editingSetsCount; i++) {
          nextSets.push({ ...lastSet, reps: editingRepsPattern, weight: editingWeight, rest_time: editingRestTime });
        }
      } else if (editingSetsCount < currentSets.length) {
        // Cut sets
        nextSets = nextSets.slice(0, editingSetsCount);
      } else {
        // Update repetitions content
        nextSets = nextSets.map(s => ({ ...s, reps: editingRepsPattern }));
      }

      // Sync updated common values across the set details array
      nextSets = nextSets.map(s => ({
        ...s,
        reps: editingRepsPattern,
        weight: editingWeight,
        rest_time: editingRestTime
      }));

      next[editingSetsIndex] = {
        ...ex,
        sets: editingSetsCount,
        reps: editingRepsPattern,
        weight: editingWeight,
        rest_time: editingRestTime,
        sets_json: nextSets
      };

      return next;
    });
    setEditingSetsIndex(null);
    if ('vibrate' in navigator) navigator.vibrate(10);
  };

  // Compute stats of session
  const totalExercises = exercises.length;
  const uniqueMuscleGroups = useMemo(() => {
    const groups = exercises.map(ex => ex.muscle_group).filter(Boolean) as string[];
    return Array.from(new Set(groups));
  }, [exercises]);

  const totalSetsCount = useMemo(() => {
    return exercises.reduce((acc, ex) => acc + (ex.sets_json?.length || ex.sets || 3), 0);
  }, [exercises]);

  // 12 exercises ~75min formula
  const estimatedWorkoutMinutes = useMemo(() => {
    return Math.max(15, Math.round(totalExercises * 5 + totalSetsCount * 1.5));
  }, [totalExercises, totalSetsCount]);

  // Start executing the session with these custom steps
  const handleStartWorkout = async () => {
    setLoading(true);
    try {
      // 1. Clear stale sessions from a DIFFERENT workout only. Resetting
      // unconditionally here wiped historyId/currentWorkoutId every time this
      // screen was reopened for the SAME workout — including right after
      // closing and reopening the app mid-session — which made WorkoutPlayer
      // treat an in-progress session as brand new and lose all progress.
      if (useWorkoutStore.getState().currentWorkoutId !== workoutId) {
        useWorkoutStore.getState().resetWorkout();
      }

      // The player consumes the session-only list. Never overwrite an active session's position.
      if(!inProgress)persistSessionRows(exercisesRef.current);
      // Clear cached data so the player reads the current local session order
      cacheStore.clear(`workout_init_${workoutId}`);
      cacheStore.clear(`editor_init_${workoutId}`);

      // 2. Clear old caches and trigger the session starting on workout view route
      // We explicitly leave `workout_session_temp_${workoutId}` persisted in localStorage.
      // WorkoutPlayer will fetch and read it!
      navigate('workout', { id: workoutId });
    } catch (err) {
      showError(err);
      setLoading(false);
    }
  };

  if (loading && exercises.length === 0) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
        <ScreenState 
          loading={true} 
          title="Preparando Painel" 
          description="Iniciando motor de treino e configurando sua sessão..."
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-slate-900 pb-40 relative">
      {/* HEADER SECTION IN BLOCK FOR SCROLL */}
      <div className="max-w-md mx-auto px-6 pt-8 pb-4 relative z-10">
        <header className="space-y-6">
          {/* Sleek Light Top Navbar */}
          <div className="flex items-center justify-between">
            <button
              onClick={goBack}
              aria-label="Voltar"
              className="w-11 h-11 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-slate-600 hover:text-slate-900 shadow-sm active:scale-95 transition-all"
            >
              <ChevronLeft size={20} />
            </button>
            
            <div className="flex flex-col items-center max-w-[200px]">
              <span className="text-[9px] font-extrabold text-blue-600 uppercase tracking-[0.25em]">
                WORKSPACE KYRON
              </span>
            </div>

            <button
              onClick={() => navigate('editor', { id: workoutId })}
              className="w-11 h-11 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-slate-600 hover:text-slate-900 shadow-sm active:scale-95 transition-all"
              title="Editar ficha"
              aria-label="Editar ficha"
            >
              <Edit2 size={16} className="text-blue-500" />
            </button>
          </div>

          {/* Premium Hero Section */}
          <div className="space-y-1 pt-1">
            <span className="text-[10px] font-black tracking-widest text-blue-700 uppercase">
              {category?.name || 'Protocolo de Alta Performance'}
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] leading-tight">
              {workoutName}
            </h1>
            <p className="text-xs font-medium text-slate-600 leading-relaxed">
              Confira exercícios, séries, repetições, cargas e descansos planejados para esta sessão.
            </p>
          </div>

          {/* Minimal Editorial Metrics Strip */}
          <div className="bg-white border border-slate-100 rounded-2xl p-4 flex items-center justify-around text-center shadow-[0_4px_16px_rgba(15,23,42,0.015)] divide-x divide-slate-100">
            <div className="flex-1">
              <span className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">Tempo Est.</span>
              <span className="text-sm font-bold text-slate-800 font-mono mt-0.5 block">{estimatedWorkoutMinutes} Min</span>
            </div>
            <div className="flex-1">
              <span className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">Séries previstas</span>
              <span className="text-sm font-bold text-slate-800 font-mono mt-0.5 block">{totalSetsCount} Séries</span>
            </div>
            <div className="flex-1" title="Sem dados suficientes para uma estimativa de calorias.">
              <span className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider">Est. Gasto</span>
              <output className="text-sm font-bold text-slate-800 font-mono mt-0.5 block" aria-label="Estimativa de calorias indisponível">— kcal</output>
            </div>
          </div>


        </header>

        {/* Exercises List utilizing dnd-kit */}
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[10px] font-black text-slate-600 uppercase tracking-widest">
              Exercícios da Sessão ({exercises.length})
            </h3>
            <span className="text-[8.5px] font-extrabold text-slate-600 uppercase tracking-widest bg-slate-100/80 py-1 px-2.5 rounded-full">
              {inProgress?'Treino em andamento':'Ordem só desta sessão'}
            </span>
          </div>

          {exercises.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-200 rounded-[2rem] p-10 text-center space-y-4">
              <Dumbbell size={32} className="text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h4 className="font-extrabold text-sm text-slate-800 uppercase">Lista Vazia</h4>
                <p className="text-xs font-semibold text-slate-600">Insira exercícios para iniciar hoje.</p>
              </div>
              <button 
                onClick={() => handleOpenReplace(0)}
                className="mx-auto flex items-center gap-2 py-3 px-5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-black uppercase text-[9px] tracking-widest transition"
              >
                <Plus size={12} /> Adicionar
              </button>
            </div>
          ) : (
            <>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragOver={handleDragOver}
                onDragEnd={handleDragEnd}
                onDragCancel={()=>{setActiveId(null);lastOverIdRef.current=null}}
                autoScroll={{
                  threshold: {
                    top: 0.15,
                    bottom: 0.15,
                  },
                  acceleration: 2,
                }}
              >
                <SortableContext
                  items={exercises.map(ex => ex.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="divide-y divide-slate-200/70 border-y border-slate-200/70">
                    {exercises.map((ex, idx) => (
                      <SortablePrepExerciseCard
                        key={ex.id}
                        ex={ex}
                        exerciseVideo={availableExercises.find(item => item.id === ex.exercise_id)?.video_url}
                        idx={idx}
                        total={exercises.length}
                        activeMenuId={activeMenuId}
                        setActiveMenuId={setActiveMenuId}
                        onUpdateWeight={handleUpdateWeight}
                        onUpdateReps={handleUpdateReps}
                        onEditSetsReps={handleEditSetsReps}
                        onAddNote={handleAddNote}
                        onUpdateNote={handleUpdateNote}
                        onRemoveNote={handleRemoveNote}
                        onReplace={handleOpenReplace}
                        onRemove={handleRemoveExercise}
                        onDuplicate={handleDuplicateExercise}
                        onToggleOptional={handleToggleOptional}
                        onAddBelow={handleOpenAddBelow}
                        reorderLocked={reorderLocked}
                        onMoveUp={handleMoveUp}
                        onMoveDown={handleMoveDown}
                        preview={previews.get(ex.id) || null}
                      />
                    ))}
                  </div>
                </SortableContext>

                <DragOverlay adjustScale={true}>
                  {activeId ? (() => {
                    const activeEx = exercises.find(ex => ex.id === activeId);
                    if (!activeEx) return null;
                    const activeIdx = exercises.findIndex(ex => ex.id === activeId);
                    return (
                      <div className="opacity-95 pointer-events-none select-none">
                        <SortablePrepExerciseCard
                          ex={activeEx}
                          idx={activeIdx}
                          total={exercises.length}
                          activeMenuId={null}
                          setActiveMenuId={() => {}}
                          onUpdateWeight={() => {}}
                          onUpdateReps={() => {}}
                          onEditSetsReps={() => {}}
                          onAddNote={() => {}}
                          onUpdateNote={() => {}}
                          onRemoveNote={() => {}}
                          onReplace={() => {}}
                          onRemove={() => {}}
                          onDuplicate={() => {}}
                          onToggleOptional={() => {}}
                          onAddBelow={() => {}}
                          onMoveUp={() => {}}
                          onMoveDown={() => {}}
                          preview={previews.get(activeEx.id) || null}
                          isOverlay={true}
                        />
                      </div>
                    );
                  })() : null}
                </DragOverlay>
              </DndContext>

              {/* Float capsule indicating position under Active Dragging */}
              <AnimatePresence>
                {activeId && (
                  <motion.div
                    initial={{ opacity: 0, y: 50, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 50, scale: 0.9 }}
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900/95 backdrop-blur-xl text-white px-4 py-2 rounded-full shadow-[0_8px_24px_rgba(15,23,42,0.25)] flex items-center gap-2 border border-slate-800 text-[11px] font-bold uppercase tracking-wider"
                  >
                    <span className="w-1.5 h-1.5 bg-[#7BA7FF] rounded-full animate-pulse" />
                    <span>
                      Movendo exercício &bull; Posição {exercises.findIndex(e => e.id === activeId) + 1} de {exercises.length}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                onClick={() => {
                  setReplacingIndex(null);
                  setShowExerciseSelector(true);
                }}
                className="w-full py-4 border-2 border-dashed border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-800 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 mt-4 shadow-sm"
              >
                <Plus size={14} strokeWidth={3} /> Adicionar Exercício
              </button>
            </>
          )}
        </div>

        {/* ELEGANT LIGHTWEIGHT SUMMARY SECTION */}
        {exercises.length > 0 && (
          <div className="mt-8 bg-white/70 backdrop-blur-xl border border-slate-100 rounded-2xl p-5 shadow-[0_8px_30px_rgba(15,23,42,0.02)] text-center space-y-2.5">
            <div className="space-y-0.5">
              <h2 className="text-xs font-black text-slate-600 uppercase tracking-widest">
                {workoutName}
              </h2>
              <p className="text-[11.5px] font-medium text-slate-600">
                {totalExercises} {totalExercises === 1 ? 'exercício' : 'exercícios'} &bull; ~{estimatedWorkoutMinutes} min &bull; {uniqueMuscleGroups.length > 0 ? uniqueMuscleGroups.join(', ') : 'Treino'}
              </p>
            </div>
            <div className="h-px bg-slate-100/60 w-8 mx-auto" />
            <p className="text-[10px] text-slate-600 font-semibold uppercase tracking-wider">
              Reordenar os exercícios afeta somente esta sessão.
            </p>
          </div>
        )}
          {/* Rubi Intelligence Editorial Block */}
          {exercises.length > 0 && (
            <div className="mt-6 bg-[#7BA7FF]/5 border-l-2 border-[#7BA7FF]/60 rounded-r-xl p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-blue-700">
                <Zap size={11} className="fill-current" />
                <span className="text-[9px] font-black uppercase tracking-wider">Rubi Intelligence</span>
              </div>
              <p className="text-[11px] font-medium text-slate-600 leading-relaxed">
                {totalExercises} {totalExercises === 1 ? 'exercício' : 'exercícios'} e {totalSetsCount} {totalSetsCount === 1 ? 'série prevista' : 'séries previstas'}. {uniqueMuscleGroups.length > 0 ? 'Grupos musculares: ' + uniqueMuscleGroups.join(', ') + '.' : ''} Ajuste a ordem para esta sessão antes de iniciar.
              </p>
            </div>
          )}
      </div>

      {/* FOOTER ACTION BUTTONS PANEL */}
      <footer 
        className="fixed bottom-0 left-0 right-0 z-50 bg-white/90 backdrop-blur-2xl border-t border-slate-100 py-4 px-6 pb-8 shadow-[0_-10px_35px_rgba(30,41,59,0.04)]"
        style={{ height: '110.097px' }}
      >
        <div className="max-w-md mx-auto flex items-center justify-center">

          <button
            onClick={handleStartWorkout}
            disabled={exercises.length === 0}
            className="flex-1 h-[60px] bg-gradient-to-r from-[#7BA7FF] to-[#4D85FF] hover:opacity-95 disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-600 text-white rounded-full font-black uppercase text-xs tracking-[0.25em] active:scale-[0.98] transition-all shadow-[0_8px_30px_rgba(123,167,255,0.35)] disabled:shadow-none flex items-center justify-center gap-3"
          >
            <Play size={14} fill="currentColor" strokeWidth={0} />
            INICIAR PROTOCOLO
          </button>
        </div>
      </footer>

      {/* DETAILED SETS/REPS SLIDE-UP MODAL PANEL */}
      <AnimatePresence>
        {editingSetsIndex !== null && (
          <div className="fixed inset-0 z-[1100] flex items-end justify-center">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingSetsIndex(null)}
              className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            />
            {/* Panel */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="w-full max-w-md bg-white rounded-t-[3rem] p-8 pb-10 space-y-8 relative z-10 shadow-[0_-15px_45px_rgba(0,0,0,0.15)] border-t border-slate-50"
            >
              <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto" />
              
              <div className="text-center space-y-2">
                <span className="text-[9px] font-black text-blue-600 uppercase tracking-[0.25em]">Configuração de Series</span>
                <h3 className="text-2xl font-extrabold tracking-tight text-slate-900 uppercase truncate">
                  {exercises[editingSetsIndex]?.exercise_name}
                </h3>
              </div>

              <div className="space-y-6">
                {/* Stepper for selection of Sets Count */}
                <div className="flex items-center justify-between bg-slate-50 p-4 border border-slate-100 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-slate-800 uppercase text-left">Quantidade de Séries</span>
                    <span className="text-[9px] font-bold text-slate-600 mt-1 uppercase text-left">Sets para executar</span>
                  </div>
                  <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-1.5 shadow-sm">
                    <button
                      onClick={() => setEditingSetsCount(Math.max(1, editingSetsCount - 1))}
                      className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-850 font-black flex items-center justify-center transition-all"
                    >
                      -
                    </button>
                    <span className="text-base font-black w-7 text-center tabular-nums">{editingSetsCount}</span>
                    <button
                      onClick={() => setEditingSetsCount(editingSetsCount + 1)}
                      className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-850 font-black flex items-center justify-center transition-all"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Input for target repetitions pattern */}
                <div className="flex items-center justify-between bg-slate-50 p-4 border border-slate-100 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-slate-800 uppercase text-left">Repetições</span>
                    <span className="text-[9px] font-bold text-slate-600 mt-1 uppercase text-left">Meta por série</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-1.5 shadow-sm">
                    <input
                      type="text"
                      value={editingRepsPattern}
                      onChange={(e) => setEditingRepsPattern(e.target.value)}
                      className="w-14 text-center font-black text-slate-800 bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-base"
                      placeholder="e.g. 10"
                    />
                    <span className="text-[10px] font-black text-slate-600 uppercase">reps</span>
                  </div>
                </div>

                {/* Input for Target Carga/Weight */}
                <div className="flex items-center justify-between bg-slate-50 p-4 border border-slate-100 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-slate-800 uppercase text-left">Carga Target</span>
                    <span className="text-[9px] font-bold text-slate-600 mt-1 uppercase text-left">Peso hoje em kg</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-1.5 shadow-sm">
                    <input
                      type="number"
                      value={editingWeight}
                      onChange={(e) => setEditingWeight(parseFloat(e.target.value) || 0)}
                      className="w-14 text-center font-black text-slate-800 bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-base"
                      placeholder="0"
                    />
                    <span className="text-[10px] font-black text-slate-600 uppercase">kg</span>
                  </div>
                </div>

                {/* Input for Target Rest Time */}
                <div className="flex items-center justify-between bg-slate-50 p-4 border border-slate-100 rounded-2xl">
                  <div className="flex flex-col">
                    <span className="text-sm font-extrabold text-slate-800 uppercase text-left">Tempo de Descanso</span>
                    <span className="text-[9px] font-bold text-slate-600 mt-1 uppercase text-left">Intervalo pós-série</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-1.5 shadow-sm">
                    <input
                      type="number"
                      value={editingRestTime}
                      onChange={(e) => setEditingRestTime(parseInt(e.target.value) || 0)}
                      className="w-14 text-center font-black text-slate-800 bg-transparent border-none focus:outline-none focus:ring-0 p-0 text-base"
                      placeholder="60"
                    />
                    <span className="text-[10px] font-black text-slate-600 uppercase">s</span>
                  </div>
                </div>
              </div>

              {/* Confirm button */}
              <div className="flex gap-4">
                <button
                  onClick={() => setEditingSetsIndex(null)}
                  className="flex-1 py-5 bg-slate-100 rounded-2xl font-black text-slate-600 uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveSetsRepsModal}
                  className="flex-1 py-5 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest shadow-lg shadow-slate-900/10 transition-all"
                >
                  Confirmar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUBSTITUTION SCREEN SELECTOR BOTTOM SHEET */}
      <ExerciseReplaceScreen 
        isOpen={showExerciseSelector}
        onClose={() => setShowExerciseSelector(false)}
        availableExercises={availableExercises}
        onSelect={handleSelectSubstitute}
        replacingIndex={replacingIndex}
        currentExercise={replacingIndex !== null ? exercises[replacingIndex] : undefined}
        favoriteIds={favoriteIds}
      />

      {/* QUICK ADD floating action button with glassmorphism */}
      {exercises.length > 0 && (
        <button
          onClick={() => {
            setReplacingIndex(null);
            setAddAfterIndex(null);
            setShowExerciseSelector(true);
          }}
          className="fixed right-6 bottom-32 z-40 w-14 h-14 bg-white/70 backdrop-blur-md border border-slate-200/60 rounded-full flex items-center justify-center text-blue-700 hover:text-[#4D85FF] hover:bg-white shadow-[0_8px_24px_rgba(15,23,42,0.08)] active:scale-95 transition-all"
          title="Adicionar exercício rapidamente"
        >
          <Plus size={24} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
};
