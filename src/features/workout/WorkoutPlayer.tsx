import { resolveSavedSets, canReplaceBeforeFirstSet } from "../../lib/workoutSaveChoices";

import React, { useEffect, useState, useMemo, useRef, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  List,
  Plus,
  Minus,
  X,
  Check,
  CheckCircle2,
  MoreHorizontal,
  Play,
  Loader2,
  WifiOff,
  RefreshCw,
  Zap,
  ArrowRight,
  Target,
  Award,
  Sparkles,
  Dumbbell,
  Search,
  History,
  Filter,
  Trash2,
  Eye,
  MoreVertical,
  GripVertical,
  LayoutList,
  Info,
  StickyNote,
  TrendingUp,
  Sun,
  Moon
} from "lucide-react";
import { exerciseApi } from "../../lib/api/exerciseApi";
import { motion, AnimatePresence, useDragControls } from "motion/react";
import { useExercisePreview } from "../../context/ExercisePreviewContext";
import { supabase } from "../../lib/api/supabase";
import { authApi, GUEST_USER_ID } from "../../lib/api/authApi";
import { workoutApi } from "../../lib/api/workoutApi";
import { useNavigation } from "../../navigation/navigation";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import { ScreenState } from "../../components/ui/ScreenState";
import { useSmartQuery } from "../../hooks/useSmartQuery";
import { WorkoutExercise, SetType, LastSetData } from "../../types";
import { useWorkoutStore } from "../../app/store/workoutStore";
import { useAppStore } from "../../app/store/appStore";
import { saveSet } from "../../lib/saveSet";
import { offlineQueue } from "../../lib/offline/offlineQueue";
import { getNextSetDecision, getPreSetHint } from "../../domain/progression/progressionEngine";
import { getEmotionalFeedback } from "../../domain/feedback/feedbackEngine";
import { VictoryScreen } from "../../components/VictoryScreen";
import type {SavedSetLog} from "./SavedWorkoutSummary";
import { workoutEngine } from "../../domain/workout/workoutEngine";
import { resolveResumeSetNumber, shouldConfirmPartialBeforeTerminalSet, computeSessionExerciseDiff, computeWorkoutCompletionSummary } from "../../domain/workout/workoutReliability";
import { imagePrefetcher } from "../../lib/utils/imagePrefetcher";
import { cacheStore } from "../../lib/cache/cacheStore";
import { calculateStreak } from "../../domain/streak/streakEngine";
import { fetchWithRetry } from "../../lib/utils";
import { athleteMemoryEngine, playSensoryTone, playHapticFeedback } from "../../services/athleteMemoryEngine";
import { createGuestWorkout, claimGuestStorageMigrationNoticeDisplay, consumeGuestStorageMigrationNotice, finishGuestWorkout, getGuestWorkout, getOrCreateGuestWorkoutSession, migrateGuestStorage, readGuestWorkoutTemp, saveGuestWorkoutTemp, updateGuestWorkoutExercises, validateGuestWorkoutSession } from "../../lib/guest/guestPersistence";
import { ExerciseSelectorRow } from "./ExerciseSelectorRow";
import { filterExerciseSelectorCandidates, remapIndexedExerciseState, replaceOrSwapExercise } from "./exerciseSelector";
import { EMPTY_REPLACEMENT_FILTERS, filterReplacementCandidates } from "../../lib/exercises/replacementFilters";
import { useReplacementFilters } from "../../hooks/useReplacementFilters";
import { ReplacementRefinements } from "../../components/ReplacementRefinements";
import { shouldCloseSheetFromDrag } from "../../lib/ui/sheetGestures";
import { buildExerciseFilterGroups, sortExerciseFilterGroupsAlphabetically } from "../../lib/exercises/exerciseFilters";


import { editAndReplicate, replicateCompletedSet } from "../../lib/exercisePrescriptions";
import { REPEAT_UPCOMING_SERIES_KEY, hasSetNote, normalizeSetNote, rememberedRepeatUpcoming, repeatUpcomingForSession, resolveSetNote, writeStoredSetNote } from "../../domain/workout/setNote";
import { canWritePartialSession, createSetIdentityStore } from "../../domain/workout/setPersistence";
import { applyPreventiveReduction, ownPrescriptionSets, prefillExercise, previewExerciseLine, type ExercisePerformanceLog, type PrefillSet } from "../../domain/workout/exercisePrefill";
import { planSetCount } from "../../domain/workout/planColumns";
import { adjustRestSeconds, remainingRestSeconds, restEndAt } from "../../domain/workout/restClock";
import { readPlanSummary } from "../../domain/workout/planColumns";
import { SeriesHistoryDialog } from './SeriesHistoryDialog';
import { useExerciseComparisonHistory } from './ExerciseComparisonCarousel';
import { SessionProgressCarousel } from './SessionProgressCarousel';
import { sessionProgress } from '../../domain/workout/sessionProgress';
import { completedExerciseSets, cumulativeSetVolume, quickAdjustSetIndex } from '../../domain/workout/exerciseComparison';
import { SeriesActions, SeriesLoadComparison } from './SeriesLoadComparison';
import { confirmedSetIndexes, saveChoiceWritesPlan, volumeKg } from "../../domain/workout/sessionRecord";
import {validRecoveryRows,readRecoveryRecord,verifiedRecoverySnapshot,remapRecoveryRecord} from '../../domain/workout/sessionRecovery';
import {isSessionOrderChanged,preserveTemplateOrder} from "../../domain/workout/sessionExerciseOrder";
import {ModernWorkoutMedia} from "./ModernWorkoutMedia";
import "./modernWorkoutPlayer.css";

type UserLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

// Reconfirm the visual preference after restoring the Classic player.
// The old key is intentionally ignored; session and series storage are untouched.
const WORKOUT_PLAYER_VARIANT_KEY = 'kyron:workout-player-variant:v2';

function SeriesRepeatToggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-label="Repetir nas próximas séries" aria-checked={enabled}
      onClick={onToggle}
      className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-1.5 text-[11px] font-bold leading-none text-slate-700 transition-colors hover:border-slate-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
      <span className="min-w-0 text-left">Repetir <span className="mt-0.5 block text-[9px] font-medium text-slate-600">{enabled ? 'Ligado' : 'Desligado'}</span></span>
      <span aria-hidden="true" className={`relative h-[17px] w-[29px] shrink-0 rounded-full p-[2px] motion-safe:transition-colors ${enabled ? 'bg-[#356AB3]' : 'bg-slate-500'}`}>
        <span className={`block size-[13px] rounded-full bg-white shadow-sm motion-safe:transition-transform ${enabled ? 'translate-x-3' : 'translate-x-0'}`} />
      </span>
    </button>
  );
}

// Sub-component for individual set cards to manage local input state
// This prevents re-renders from clearing input focus or jumping values during typing
export const SetCard = ({ 
  idx, 
  setData, 
  isCurrent, 
  isCompleted, 
  isPending, 
  isPast, 
  intensity, 
  showPR, 
  onVolumeDraft,
  updateSetData, 
  rollbackToSet, 
  setFocusedIdx, 
  setIsInputFocused, 
  setIsFooterVisible, 
  setRowRef, 
  setInputRef, 
  focusedIdx,
  userLevel = 'BEGINNER',
  focusMode = false,
  isGuestWorkout = false,
  onOpenHistory,
  onOpenNote,
  hasNote = false,
}: any) => {
  const [localWeight, setLocalWeight] = useState(setData.weight.toString());
  const [localReps, setLocalReps] = useState(setData.reps.toString());
  // Level attributes
  const isBeginner = userLevel === 'BEGINNER';
  const isAdvanced = userLevel === 'ADVANCED';
  
  // Transition timing
  const transitionConfig = isAdvanced 
    ? { type: "tween", duration: 0.15 } 
    : { type: "spring", stiffness: isBeginner ? 200 : 300, damping: isBeginner ? 30 : 25 };
 
  // Use refs to track if user is currently typing to avoid overwriting from global state
  const isEditing = useRef(false);
 
  // Sync local state with global state when global state changes from outside (e.g. auto-progression)
  useEffect(() => {
    if (!isEditing.current) {
      setLocalWeight(setData.weight.toString());
    }
  }, [setData.weight]);
 
  useEffect(() => {
    if (!isEditing.current) {
      setLocalReps(setData.reps.toString());
    }
  }, [setData.reps]);
 
  const commitWeight = () => {
    isEditing.current = false;
    updateSetData(idx, 'weight', localWeight);
    if(isCurrent)onVolumeDraft?.(null);
    setFocusedIdx(null);
    setIsInputFocused(false);
    playSensoryTone('click');
    playHapticFeedback('light');
 
    // Track if load was reduced
    try {
      const parsedVal = parseFloat(localWeight.replace(',', '.'));
      if (!isGuestWorkout && !isNaN(parsedVal) && parsedVal < setData.weight) {
        const uId = localStorage.getItem('coach_rubi_user_id') || 'guest';
        if (uId) {
          athleteMemoryEngine.trackExerciseIntensityReduction(uId, setData.exercise_id);
        }
      }
    } catch (e) {}
  };
 
  const commitReps = () => {
    isEditing.current = false;
    updateSetData(idx, 'reps', localReps);
    if(isCurrent)onVolumeDraft?.(null);
    setFocusedIdx(null);
    setIsInputFocused(false);
    playSensoryTone('click');
    playHapticFeedback('light');
  };
 
 
  const handleKeyDown = (e: React.KeyboardEvent, commitFn: () => void) => {
    if (e.key === 'Enter') {
      commitFn();
      (e.target as HTMLInputElement).blur();
    }
  };
 
  return (
    <motion.div 
      layout
      ref={setRowRef}
      initial={false}
      animate={{
        opacity: isCompleted 
          ? (focusedIdx === idx ? 0.85 : (focusMode ? 0.35 : 0.45)) 
          : (focusMode && !isCurrent ? 0.45 : 1),
        scale: isCurrent 
          ? (showPR ? 1.02 : (intensity === 'LOW' ? [1, 1.01, 1] : (focusedIdx === idx ? 1.02 : 1))) 
          : isPast && !isCurrent ? 0.96 : 0.98,
        height: "auto",
        marginTop: 0,
        borderColor: isPending 
          ? '#cbd5e1' 
          : (isCurrent 
              ? (showPR ? '#A5C8FF' : '#7BA7FF') 
              : (focusedIdx === idx && isCompleted 
                  ? (focusMode ? '#475569' : '#94a3b8') 
                  : (focusMode ? 'rgba(30, 41, 59, 0.4)' : 'rgba(241, 245, 249, 0.5)'))),
        boxShadow: isCurrent && !isPending
          ? (showPR ? '0 20px 40px -5px rgba(123, 167, 255, 0.25)' : (intensity === 'HIGH' ? '0 15px 35px -5px rgba(123, 167, 255, 0.15)' : '0 10px 25px -5px rgba(123, 167, 255, 0.05)')) 
          : (focusedIdx === idx && isCompleted ? '0 4px 12px rgba(15,23,42,0.04)' : '0 0px 0px 0px rgba(0,0,0,0)'),
      }}
      style={{ overflow: "visible" }}
      transition={isCurrent && intensity === 'LOW' ? {
        scale: { duration: 4, repeat: Infinity, ease: "easeInOut" },
        default: transitionConfig
      } : transitionConfig}
      className={`relative flex flex-col items-stretch ${isAdvanced ? 'px-2.5 py-3 sm:p-3' : 'px-2.5 py-4 sm:p-4'} rounded-2xl transition-all duration-300 border-2 ${
        isCompleted ? (focusMode ? "bg-slate-900 border-slate-900/60" : "bg-slate-50") : 
        isPending ? "bg-slate-50 border-dashed animate-pulse cursor-wait" :
        (focusMode ? "bg-slate-900 border-slate-900/60" : "bg-white")
      } ${isCurrent && intensity === 'HIGH' && !isPending ? (focusMode ? 'border-[#7BA7FF] ring-4 ring-[#7BA7FF]/25 shadow-[0_0_30px_rgba(123,167,255,0.2)]' : 'border-[#7BA7FF] ring-4 ring-[#7BA7FF]/10') : ''}`}
    >
      {(onOpenHistory || onOpenNote || (isCompleted && !isCurrent)) && (
        <SeriesActions number={idx+1} dark={focusMode} hasNote={hasNote} actions={[
          ...(onOpenHistory ? [{label:'Ver histórico',run:onOpenHistory}] : []),
          ...(onOpenNote ? [{label:hasNote?'Editar nota':'Adicionar nota',run:onOpenNote}] : []),
          ...(isCompleted && !isCurrent ? [{label:'Voltar para esta série',run:()=>rollbackToSet(idx)}] : []),
        ]}/>
      )}
      <div className={`grid w-full grid-cols-[minmax(0,1fr)_clamp(84px,30%,124px)] items-center gap-1.5 sm:gap-4 ${onOpenHistory || onOpenNote || (isCompleted && !isCurrent) ? 'pr-10 sm:pr-9' : ''}`}>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-5">
          <div className="flex shrink-0 flex-col items-center">
          <motion.div 
            initial={isCompleted ? { scale: 0.8 } : { scale: 1 }}
            animate={isCompleted ? { scale: [0.8, 1.1, 1] } : { scale: 1 }}
            transition={isCompleted ? { type: "keyframes", ease: "easeOut", duration: 0.3 } : { type: "spring", stiffness: 450, damping: 15 }}
            className={`size-[26px] rounded-full flex items-center justify-center text-xs font-black transition-all sm:size-8 ${
              isCompleted 
                ? "bg-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.35)]" 
                : isCurrent 
                  ? "bg-[#7BA7FF] text-white shadow-md shadow-[#7BA7FF]/15 ring-2 ring-[#7BA7FF]/30" 
                  : "bg-slate-200 text-slate-400"
            }`}
          >
            {isCompleted ? <Check size={16} strokeWidth={4} /> : idx + 1}
          </motion.div>
          </div>
          
          <div className="relative grid min-w-0 max-w-[24rem] flex-1 grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] items-start gap-1 sm:grid-cols-2 sm:gap-5" data-series-metrics>
             <div className="min-w-0 text-center group" data-series-metric="weight">
                <motion.input 
                  ref={setInputRef}
                  type="text"
                  inputMode="decimal"
                  value={localWeight}
                  onChange={(e) => {
                    isEditing.current = true;
                    setLocalWeight(e.target.value);
                    if(isCurrent&&!isCompleted&&!isPending)onVolumeDraft?.({weight:e.target.value,reps:localReps});
                  }}
                  onBlur={commitWeight}
                  onKeyDown={(e) => handleKeyDown(e, commitWeight)}
                  whileFocus={{ scale: 1.15, color: "#7BA7FF" }}
                  aria-label={`Carga da série ${idx + 1}, em kg`}
                  className={`h-10 w-full min-w-0 bg-transparent border-none px-0.5 text-center text-lg font-black tabular-nums focus:ring-0 sm:text-xl transition-colors ${
                    isCurrent ? (focusMode ? "text-white" : "text-slate-900") : (focusMode ? "text-slate-500" : "text-slate-400")
                  }`}
                  onFocus={(e) => {
                    e.target.select();
                    setFocusedIdx(idx);
                    setIsInputFocused(true);
                    setIsFooterVisible(true);
                  }}
                />
                <p className={`mt-1 text-[10px] font-semibold leading-tight min-[380px]:text-[11px] ${focusMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  Carga
                </p>
             </div>
             <div className="min-w-0 text-center" data-series-metric="reps">
                <motion.input 
                  type="text"
                  inputMode="numeric"
                  value={localReps}
                  onChange={(e) => {
                    isEditing.current = true;
                    setLocalReps(e.target.value);
                    if(isCurrent&&!isCompleted&&!isPending)onVolumeDraft?.({weight:localWeight,reps:e.target.value});
                  }}
                  onBlur={commitReps}
                  onKeyDown={(e) => handleKeyDown(e, commitReps)}
                  whileFocus={{ scale: 1.15, color: "#7BA7FF" }}
                  aria-label={`Repetições da série ${idx + 1}`}
                  className={`h-10 w-full min-w-0 bg-transparent border-none px-0.5 text-center text-lg font-black tabular-nums focus:ring-0 sm:text-xl transition-colors ${
                    isCurrent ? (focusMode ? "text-white" : "text-slate-900") : (focusMode ? "text-slate-500" : "text-slate-400")
                  }`}
                  onFocus={(e) => {
                    e.target.select();
                    setFocusedIdx(idx);
                    setIsInputFocused(true);
                    setIsFooterVisible(true);
                  }}
                />
                <p className={`mt-1 text-[10px] font-semibold leading-tight min-[380px]:text-[11px] ${focusMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  Repetições
                </p>
                
             </div>
          </div>

        </div>

        <div data-series-effort className={`flex min-w-0 select-none flex-col items-center rounded-[14px] px-1 py-1.5 transition-colors sm:px-1.5 ${
          focusMode 
            ? "bg-slate-900/60 backdrop-blur-md border border-slate-800/80" 
            : "bg-white/65 backdrop-blur-md border border-slate-200/50 shadow-sm"
        }`}>
           <div className="relative w-full flex items-center justify-center">
             <div className="grid w-full grid-cols-3 items-center gap-0.5 sm:gap-1">
                {[8, 9, 10].map(v => {
                  const isSelected = setData.rpe === v;
                  let activeBg = 'bg-[#34D399]';
                  if (v === 9) activeBg = 'bg-[#F59E0B]';
                  if (v === 10) activeBg = 'bg-[#FB7185]';

                  return (
                    <motion.button 
                      key={v}
                      whileTap={{ scale: 0.85 }}
                      whileHover={{ scale: 1.05 }}
                      onClick={() => {
                        updateSetData(idx, 'rpe', v);
                        playSensoryTone('click');
                        if ('vibrate' in navigator) navigator.vibrate(10);
                      }}
                      aria-label={`RPE ${v}${isSelected ? ' (selecionado)' : ''}`}
                      aria-pressed={isSelected}
                      className={`flex min-h-7 min-w-0 items-center justify-center rounded-lg text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 ${
                        isSelected 
                          ? `${activeBg} text-white shadow-sm`
                          : focusMode 
                            ? "text-slate-500 hover:bg-slate-800/40 hover:text-slate-300" 
                            : "text-slate-400 bg-slate-50/60 hover:bg-slate-100 hover:text-slate-600"
                      }`}
                    >
                      {v}
                    </motion.button>
                  );
                })}
             </div>
           </div>
           <p className={`mt-1.5 text-[9px] font-semibold leading-tight ${
             focusMode ? 'text-slate-300' : 'text-slate-600'
           }`}>RPE · Esforço</p>
        </div>
      </div>

    </motion.div>
  );
};

interface SwipeableSetCardProps {
  idx: number;
  onDeleteRequest: (idx: number) => void;
  onCompleteRequest: () => void;
  canComplete: boolean;
  children: React.ReactNode;
}

const SwipeableSetCard: React.FC<SwipeableSetCardProps> = ({ idx, onDeleteRequest, onCompleteRequest, canComplete, children }) => {
  const [action, setAction] = useState<'delete' | 'complete' | null>(null);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  return (
    <div className="relative rounded-2xl overflow-hidden" style={{ touchAction: 'pan-y' }} tabIndex={0}
      aria-label={`Série ${idx + 1}. Deslize para a esquerda para excluir${canComplete ? ' ou para a direita para marcar como feita' : ''}.`}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'ArrowLeft') { event.preventDefault(); setAction('delete'); }
        if (event.key === 'ArrowRight' && canComplete) { event.preventDefault(); setAction('complete'); }
        if (event.key === 'Escape') setAction(null);
      }}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('input, button, [role="checkbox"]')) return;
        origin.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { origin.current = null; }}
      onPointerUp={(event) => {
        if (!origin.current) return;
        const dx = event.clientX - origin.current.x;
        const dy = event.clientY - origin.current.y;
        origin.current = null;
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          swiped.current = true;
          setAction(dx < 0 ? 'delete' : canComplete ? 'complete' : null);
        }
      }}
      onClickCapture={(event) => {
        if (swiped.current && !(event.target as HTMLElement).closest('[data-set-swipe-action]')) {
          event.preventDefault(); event.stopPropagation();
        }
        swiped.current = false;
      }}>
      {action && (
        <button type="button" data-set-swipe-action="true"
          onClick={() => { setAction(null); if (action === 'delete') onDeleteRequest(idx); else if (canComplete) onCompleteRequest(); }}
          aria-label={action === 'delete' ? `Excluir Série ${idx + 1}` : `Marcar Série ${idx + 1} como feita`}
          className={`absolute inset-y-0 w-24 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-semibold ${action === 'delete' ? 'right-0 bg-rose-50 text-rose-600' : 'left-0 bg-emerald-50 text-emerald-700'}`}>
          {action === 'delete' ? <Trash2 size={18} /> : <CheckCircle2 size={18} />}
          {action === 'delete' ? 'Excluir' : 'Marcar como feita'}
        </button>
      )}
      <div className="relative transition-transform duration-150" style={{ transform: `translateX(${action === 'delete' ? -100 : action === 'complete' ? 100 : 0}px)` }}>
        {children}
      </div>
    </div>
  );
};

const PlayerSkeleton = () => (
  <div className="w-full max-w-sm mx-auto h-screen bg-[#F7F8FA] flex flex-col p-4 space-y-5 animate-pulse">
    {/* Header */}
    <div className="flex items-center justify-between py-3 border-b border-slate-100">
      <div className="w-11 h-11 rounded-full bg-slate-200/50" />
      <div className="h-8 w-24 bg-slate-200/30 rounded-2xl" />
      <div className="w-11 h-11 bg-slate-200/50 rounded-full" />
    </div>

    {/* Big Active Exercise Card Shimmer */}
    <div className="flex gap-4 p-4 bg-white rounded-3xl border border-slate-100 shadow-sm">
      <div className="w-16 h-12 bg-slate-200/60 rounded-xl" />
      <div className="space-y-2 flex-1">
        <div className="h-3 w-16 bg-slate-200/40 rounded" />
        <div className="h-4 w-32 bg-slate-200/20 rounded" />
        <div className="h-3 w-24 bg-slate-200/20 rounded" />
      </div>
    </div>

    {/* Set list shimmers */}
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100">
          <div className="flex items-center gap-4">
            <div className="w-8 h-8 rounded-full bg-slate-200/30" />
            <div className="space-y-2">
              <div className="h-3 w-10 bg-slate-200/40 rounded" />
              <div className="h-2.5 w-8 bg-slate-200/20 rounded" />
            </div>
          </div>
          <div className="w-16 h-8 bg-slate-200/30 rounded-lg" />
        </div>
      ))}
    </div>

    {/* Bottom Dock Shimmer */}
    <div className="h-[215px] bg-white rounded-t-[2.2rem] p-4 flex flex-col justify-between border-t border-slate-100 shadow-xl mt-auto">
      <div className="w-12 h-1.5 bg-slate-200/40 rounded-full mx-auto" />
      <div className="h-10 bg-slate-200/30 rounded-2xl w-full" />
    </div>
  </div>
);

export default function WorkoutPlayer({ workoutId }: { workoutId: string }) {
  const isGuestWorkout = workoutId.startsWith('guest-workout-');
  const sessionClosedRef = useRef(false);
  const setIdsRef = useRef(createSetIdentityStore());
  const confirmedSetsRef = useRef<Record<number, number[]>>({});
  const { navigate, goBack } = useNavigation();
  const { openExercisePreview } = useExercisePreview();
  const { showError, showSuccess } = useErrorHandler();
  const workoutRootRef = useRef<HTMLDivElement>(null);
  // Visual preference only: never changes workout session data or progression.
  const [playerVariant, setPlayerVariant] = useState<'classic' | 'new'>(() => {
    try { return localStorage.getItem(WORKOUT_PLAYER_VARIANT_KEY) === 'new' ? 'new' : 'classic'; }
    catch { return 'classic'; }
  });
  const [modernDark,setModernDark]=useState(false);
  const prepOrderOnlyRef=useRef(false);
  const changePlayerVariant = (variant: 'classic' | 'new') => {
    setPlayerVariant(variant);
    try { localStorage.setItem(WORKOUT_PLAYER_VARIANT_KEY, variant); } catch { /* storage unavailable */ }
  };


  // A workout is an editing session: contain overscroll so a downward gesture
  // cannot trigger a browser refresh and discard in-progress inputs.
  useEffect(() => {
    const root = workoutRootRef.current;
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      htmlOverscroll: html.style.overscrollBehavior,
      htmlOverscrollY: html.style.overscrollBehaviorY,
      bodyOverscroll: body.style.overscrollBehavior,
      bodyOverscrollY: body.style.overscrollBehaviorY,
      activeSession: body.dataset.workoutSessionActive,
    };

    html.style.overscrollBehavior = 'none';
    html.style.overscrollBehaviorY = 'none';
    body.style.overscrollBehavior = 'none';
    body.style.overscrollBehaviorY = 'none';
    body.dataset.workoutSessionActive = 'true';
    window.dispatchEvent(new CustomEvent('kyron:workout-session-active', { detail: { active: true } }));

    return () => {
      html.style.overscrollBehavior = previous.htmlOverscroll;
      html.style.overscrollBehaviorY = previous.htmlOverscrollY;
      body.style.overscrollBehavior = previous.bodyOverscroll;
      body.style.overscrollBehaviorY = previous.bodyOverscrollY;
      if (previous.activeSession === undefined) delete body.dataset.workoutSessionActive;
      else body.dataset.workoutSessionActive = previous.activeSession;
      window.dispatchEvent(new CustomEvent('kyron:workout-session-active', { detail: { active: false } }));
    };
  }, []);
  const [user, setUser] = useState<any>(null);
  const migrationResultRef = useRef<ReturnType<typeof migrateGuestStorage> | null>(null);
  if (isGuestWorkout && migrationResultRef.current === null) {
    migrationResultRef.current = migrateGuestStorage();
  }

  useEffect(() => {
    if (isGuestWorkout) {
      setUser({ id: 'guest-user-id' });
    } else {
      authApi.getUser().then(setUser).catch(console.error);
    }
    console.info(
      '[WORKOUT_PLAYER_BUILD]',
      'set-navigation-hotfix-v2'
    );
  }, [isGuestWorkout]);

  useEffect(() => {
    if (!isGuestWorkout) return;
    const notice = consumeGuestStorageMigrationNotice(false);
    if (claimGuestStorageMigrationNoticeDisplay(notice)) {
      showSuccess('Recuperação concluída', 'Estados antigos de treino foram limpos. Suas fichas e histórico foram preservados.');
      window.setTimeout(() => {
        consumeGuestStorageMigrationNotice(true);
      }, 8000);
    }
  }, [isGuestWorkout, showSuccess]);
  
  // Global State
  const { isOnline, pendingSyncCount, isSyncing } = useAppStore();
  const isolatedWorkoutRef = useRef<string | null>(null);
  if (isGuestWorkout && isolatedWorkoutRef.current !== workoutId) {
    const persistedWorkout = useWorkoutStore.getState();
    if (persistedWorkout.currentWorkoutId !== workoutId) persistedWorkout.resetWorkout();
    isolatedWorkoutRef.current = workoutId;
  }
  const { 
    exercises, currentIndex, currentSet, historyId, startTime,
    setWorkout, nextStep, prevStep, setCurrentSet, setCurrentIndex, resetWorkout 
  } = useWorkoutStore();

  // Preload next exercise image
  useEffect(() => {
    if (exercises && currentIndex !== undefined) {
      const nextEx = exercises[currentIndex + 1];
      const nextImg = nextEx?.exercise_image || (nextEx as any)?.image_url;
      if (nextImg) {
        const img = new Image();
        img.src = nextImg;
      }
    }
  }, [currentIndex, exercises]);

  // Local UI State
  const [saving, setSaving] = useState(false);
  const [isResting, setIsResting] = useState(false);
  const [timeLeft, setTimeLeft] = useState(90);
  const [restOvertime, setRestOvertime] = useState(0);
  const [showPR, setShowPR] = useState(false);
  const [setToDelete, setSetToDelete] = useState<number | null>(null);
  const [userLevel, setUserLevel] = useState<UserLevel>('BEGINNER');
  const isBeginner = userLevel === 'BEGINNER';
  const isIntermediate = userLevel === 'INTERMEDIATE';
  const isAdvanced = userLevel === 'ADVANCED';

  type DockState = 'minimized' | 'compact' | 'expanded';
  const [dockState, setDockState] = useState<DockState>('compact');
  const userExpandedRef = useRef<boolean>(false);
  const userDockPreferenceRef = useRef<DockState>('compact');

  useEffect(() => {
    if (isResting) {
      if (userDockPreferenceRef.current !== 'expanded') {
        setDockState('compact');
      } else {
        setDockState('expanded');
      }
    } else {
      setDockState(userDockPreferenceRef.current);
    }
  }, [isResting]);

  const activeDockMode = isResting ? (dockState === 'expanded' ? 'expanded' : 'compact') : dockState;

  const getDockHeight = () => {
    if (activeDockMode === 'minimized') return '96px';
    if (activeDockMode === 'compact') return '215px';
    return '74vh';
  };

  const handleDragEnd = (event: any, info: any) => {
    const isSwipeUp = info.offset.y < -35 || info.velocity.y < -150;
    const isSwipeDown = info.offset.y > 35 || info.velocity.y > 150;

    if (isSwipeUp) {
      if (dockState === 'minimized') {
        setDockState('compact');
        userDockPreferenceRef.current = 'compact';
      } else if (dockState === 'compact') {
        setDockState('expanded');
        userExpandedRef.current = true;
        userDockPreferenceRef.current = 'expanded';
      }
    } else if (isSwipeDown) {
      if (dockState === 'expanded') {
        setDockState('compact');
        userExpandedRef.current = false;
        userDockPreferenceRef.current = 'compact';
      } else if (dockState === 'compact') {
        setDockState('minimized');
        userDockPreferenceRef.current = 'minimized';
      }
    }
  };
  
  // Momentum & Compression
  const momentum = currentSet >= 3 || userLevel === 'ADVANCED';
  
  const [repeatUpcomingSeries, setRepeatUpcomingSeries] = useState(() => {
    try { return rememberedRepeatUpcoming(localStorage.getItem(REPEAT_UPCOMING_SERIES_KEY)); }
    catch { return false; }
  });
  const [noteEditor, setNoteEditor] = useState<{ index: number; text: string } | null>(null);
  const toggleRepeatUpcomingSeries = () => setRepeatUpcomingSeries(enabled => {
    const next = !enabled;
    try { localStorage.setItem(REPEAT_UPCOMING_SERIES_KEY, next ? '1' : '0'); } catch { /* preferência local */ }
    return next;
  });
  const openSetNote = (index: number) => {
    setNoteEditor({ index, text: String(activeSetsData[index]?.note || '') });
  };
  const saveSetNote = async () => {
    if (!noteEditor || !currentEx) return;
    const text = normalizeSetNote(noteEditor.text);
    const index = noteEditor.index;
    const nextSets = activeSetsData.map((set, setIndex) => setIndex === index ? { ...set, note: text } : set);
    setActiveSetsData(nextSets);
    setWorkoutPerformance(previous => ({ ...previous, [currentIndex]: nextSets }));
    if (historyId) {
      try { writeStoredSetNote(localStorage, historyId, currentEx.exercise_id, index + 1, text); } catch { /* aparelho cheio */ }
    }
    const completed = completedSetIndices.has(index) || (completedSetsByExercise[currentIndex] || new Set()).has(index);
    if (!isGuestWorkout && completed && historyId) {
      const set = nextSets[index];
      await saveSet({
        history_id: historyId,
        user_id: user?.id,
        exercise_id: currentEx.exercise_id,
        set_number: index + 1,
        weight_achieved: Number(set?.weight) || 0,
        reps_achieved: Number(set?.reps) || 0,
        rpe: Number(set?.rpe) || 8,
        set_type: (set as any)?.type || SetType.NORMAL,
        client_id: setIdsRef.current.clientId(historyId, currentEx.exercise_id, index + 1),
        notes: text || null,
      });
    }
    setNoteEditor(null);
  };

  // Track all sets for the current exercise
  const [activeSetsData, setActiveSetsData] = useState<{id?: string, weight: number, reps: number, rpe: number}[]>([]);
  
  // Track performance for ALL exercises in the session to guarantee persistence
  const [workoutPerformance, setWorkoutPerformance] = useState<Record<number, {id?: string, weight: number, reps: number, rpe: number}[]>>({});
  
  const [lastSet, setLastSet] = useState<LastSetData | null>(null);
  const logsByExerciseId = useRef(new Map<string, ExercisePerformanceLog | null>());
  const sessionSetsByExerciseId = useRef(new Map<string, ExercisePerformanceLog[]>());
  const prescriptionByExerciseId = useRef(new Map<string, PrefillSet[] | null>());
  const deloadApplied = useRef(new Set<string>());
  const [prefillRevision, setPrefillRevision] = useState(0);
  const appliedPrefillKey = useRef<string | null>(null);
  const noteExerciseLog = (exerciseId: string, log: ExercisePerformanceLog | null) => {
    if (!exerciseId) return;
    logsByExerciseId.current.set(exerciseId, log && log.exercise_id === exerciseId ? log : null);
    setPrefillRevision((value) => value + 1);
  };
  const [previousSet, setPreviousSet] = useState<LastSetData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [memoryLoadSuggestion, setMemoryLoadSuggestion] = useState<any>(null);
  const [hintDismissed, setHintDismissed] = useState(false);

  // Linear sets navigation helpers
  const getSetsCountForExercise = (idx: number) => {
    if (!exercises || !exercises[idx]) return 3;
    if (workoutPerformance[idx] && workoutPerformance[idx].length > 0) {
      return workoutPerformance[idx].length;
    }
    return exercises[idx].sets_json?.length || exercises[idx].sets || 3;
  };

  const canGoToNextSet = () => {
    if (!exercises || exercises.length === 0) return false;
    const maxSets = activeSetsData.length || getSetsCountForExercise(currentIndex);
    if (currentSet < maxSets) return true;
    if (currentIndex < exercises.length - 1) return true;
    return false;
  };

  const canGoToPreviousSet = () => {
    if (!exercises || exercises.length === 0) return false;
    if (currentSet > 1) return true;
    if (currentIndex > 0) return true;
    return false;
  };

  const goToNextSet = () => {
    if (!canGoToNextSet()) return;
    const maxSets = activeSetsData.length || getSetsCountForExercise(currentIndex);
    if (currentSet < maxSets) {
      setCurrentSet(currentSet + 1);
    } else if (currentIndex < exercises.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setCurrentSet(1);
    }
    if ('vibrate' in navigator) navigator.vibrate(12);
  };

  const goToPreviousSet = () => {
    if (!canGoToPreviousSet()) return;
    if (currentSet > 1) {
      setCurrentSet(currentSet - 1);
    } else if (currentIndex > 0) {
      const prevIdx = currentIndex - 1;
      const prevMaxSets = getSetsCountForExercise(prevIdx);
      setCurrentIndex(prevIdx);
      setCurrentSet(prevMaxSets);
    }
    if ('vibrate' in navigator) navigator.vibrate(12);
  };

  useEffect(() => {
    async function fetchSuggestion() {
      if (isGuestWorkout) {
        setMemoryLoadSuggestion(null);
        return;
      }
      try {
        const u = await authApi.getUser();
        const activeEx = exercises && exercises[currentIndex];
        if (u && activeEx?.exercise_id) {
          const sug = await athleteMemoryEngine.predictLoadSuggestion(
            u.id, 
            activeEx.exercise_id, 
            userLevel as any
          );
          if (sug.indicator === 'deload' && !(Number(sug.suggestedWeight) > 0)) {
            setMemoryLoadSuggestion(null);
          } else {
            setMemoryLoadSuggestion(sug.indicator === 'deload' ? { ...sug, exerciseId: activeEx.exercise_id } : sug);
          }
        } else {
          setMemoryLoadSuggestion(null);
        }
      } catch (e) {
        setMemoryLoadSuggestion(null);
      }
    }
    fetchSuggestion();
  }, [exercises, currentIndex, userLevel, isGuestWorkout]);

  useEffect(() => {
    const exerciseId = exercises[currentIndex]?.exercise_id;
    if (!exerciseId || memoryLoadSuggestion?.indicator !== 'deload') return;
    if (memoryLoadSuggestion.exerciseId && memoryLoadSuggestion.exerciseId !== exerciseId) return;
    if (deloadApplied.current.has(exerciseId)) return;
    const reduced = applyPreventiveReduction(activeSetsData);
    if (!reduced.applied) return;
    deloadApplied.current.add(exerciseId);
    setActiveSetsData(reduced.sets as typeof activeSetsData);
  }, [memoryLoadSuggestion, exercises, currentIndex, activeSetsData]);

  const [showExitModal, setShowExitModal] = useState(false);
  const [naturalFinishPending,setNaturalFinishPending]=useState(false);
  const finishDecisionAt=useRef<number|null>(null);
  const [finalSavedLogs,setFinalSavedLogs]=useState<SavedSetLog[]|undefined>();
  const [showEvolutionModal, setShowEvolutionModal] = useState(false);
  const [savePrompt, setSavePrompt] = useState<{
    exObj: any;
    firstSet: any;
    setsJson: any[];
    resolve: (value: boolean) => void;
  } | null>(null);
  const [originalExercises, setOriginalExercises] = useState<WorkoutExercise[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [isSavedSuccessfully, setIsSavedSuccessfully] = useState(false);
  const [workoutDuration, setWorkoutDuration] = useState(0);
  const [finalDurationMinutes, setFinalDurationMinutes] = useState<number | null>(null);
  const [finalWasPartial, setFinalWasPartial] = useState(false);
  const [showExercisesList, setShowExercisesList] = useState(false);
  const protocolSheetDragControls = useDragControls();

  const closeProtocolSheet = () => {
    setExerciseSelectorMode(null);
    setAddDraft(null);
    setReplaceIndex(null);
    setContextMenuIndex(null);
    setShowExercisesList(false);
  };
  
  // Adaptive Protocol Management States
  const [allAvailableExercises, setAllAvailableExercises] = useState<any[]>([]);
  const getProtocolExerciseVideo = (exercise: WorkoutExercise) => allAvailableExercises.find(item => item.id === exercise.exercise_id)?.video_url;
  const getProtocolExerciseImage = (exercise: WorkoutExercise) => {
    const savedImage = exercise.exercise_image || (exercise as WorkoutExercise & { image_url?: string }).image_url;
    if (savedImage) return savedImage;
    const match = allAvailableExercises.find((item) => item.id === exercise.exercise_id)
      || allAvailableExercises.find((item) => item.name?.trim().toLowerCase() === exercise.exercise_name?.trim().toLowerCase());
    return match?.image_url || match?.static_frame_url || "";
  };
  const [loadingExercisesDetail, setLoadingExercisesDetail] = useState(false);
  const [exerciseSelectorMode, setExerciseSelectorMode] = useState<'add' | 'replace' | null>(null);
  const [addDraft,setAddDraft]=useState<{exercise:any;sets:number;reps:number;weight:number;rest:number}|null>(null);
  const openAddExercise=()=>{setAddDraft(null);setReplaceIndex(null);setExerciseSelectorMode('add');setSearchQuery('');setShowExercisesList(true)};
  const [undoBusy,setUndoBusy]=useState(false);
  const undoBusyRef=useRef(false);
  const [lastCompletion,setLastCompletion]=useState<{history:string;row:WorkoutExercise;index:number;setIndex:number;sets:typeof activeSetsData;setsAfter:typeof activeSetsData;completed:number[];previous:LastSetData|null}|null>(null);
  const [newWorkoutName, setNewWorkoutName] = useState("Nova ficha do treino");
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [addSelectedMuscleGroup, setAddSelectedMuscleGroup] = useState<string>('Tudo');
  const replacementOriginal = exerciseSelectorMode === 'replace' && replaceIndex !== null ? exercises[replaceIndex] : undefined;
  const replacement = useReplacementFilters(replacementOriginal, allAvailableExercises, showExercisesList && exerciseSelectorMode === 'replace');
  const selectedMuscleGroup = exerciseSelectorMode === 'replace' ? replacement.filters.muscle || 'Tudo' : addSelectedMuscleGroup;
  const setSelectedMuscleGroup = (group: string) => {
    if (exerciseSelectorMode === 'replace') {
      if (group === 'Tudo') {
        replacement.resetFilters();
        setSearchQuery('');
      } else replacement.setFilters({ ...EMPTY_REPLACEMENT_FILTERS, muscle: group });
    } else setAddSelectedMuscleGroup(group);
  };
  useEffect(() => {
    if (showExercisesList && exerciseSelectorMode) setSearchQuery('');
  }, [showExercisesList, exerciseSelectorMode, replaceIndex]);
  const [selectedEquipment, setSelectedEquipment] = useState<string>('Todos');
  const [favoritesList, setFavoritesList] = useState<string[]>([]);
  const [favoriteOwnerId, setFavoriteOwnerId] = useState<string | null>(null);
  const favoritePendingRef = useRef(new Set<string>());
  const [favoritePending, setFavoritePending] = useState<ReadonlySet<string>>(() => new Set());
  const toggleCatalogueFavorite = useCallback(async (exerciseId: string, favorite: boolean) => {
    if (!favoriteOwnerId || favoritePendingRef.current.has(exerciseId)) return;
    favoritePendingRef.current.add(exerciseId);
    setFavoritePending(new Set(favoritePendingRef.current));
    try {
      await exerciseApi.toggleFavorite(favoriteOwnerId, exerciseId, favorite);
      setFavoritesList(previous => favorite
        ? previous.filter(id => id !== exerciseId)
        : previous.includes(exerciseId) ? previous : [...previous, exerciseId]);
    } catch (error) {
      showError(error);
    } finally {
      favoritePendingRef.current.delete(exerciseId);
      setFavoritePending(new Set(favoritePendingRef.current));
    }
  }, [favoriteOwnerId, showError]);
  const [contextMenuIndex, setContextMenuIndex] = useState<number | null>(null);
  const [editingSeriesLoad, setEditingSeriesLoad] = useState<number>(0);
  const [editingSeriesCount, setEditingSeriesCount] = useState<number>(3);

  // Fetch all exercises and favorites for smart replacement/selector
  useEffect(() => {
    async function loadAllExercisesData() {
      if (isGuestWorkout) {
        setLoadingExercisesDetail(true);
        setFavoriteOwnerId(null);
        try {
          setFavoritesList(await exerciseApi.getFavorites(GUEST_USER_ID));
          setFavoriteOwnerId(GUEST_USER_ID);
          const publicExercises = await exerciseApi.getPublicExercises();
          setAllAvailableExercises(publicExercises || []);
        } catch (err) {
          console.error("Failed to load public exercises for guest replacement", err);
          setAllAvailableExercises([]);
        } finally {
          setLoadingExercisesDetail(false);
        }
        return;
      }
      setLoadingExercisesDetail(true);
      try {
        const list = await exerciseApi.getExercises();
        setAllAvailableExercises(list || []);
        
        const u = await authApi.getUser();
        if (u) {
          const favs = await exerciseApi.getFavorites(u.id);
          setFavoritesList(favs || []);
          setFavoriteOwnerId(u.id);
        }
      } catch (err) {
        console.error("Failed to load exercises for adaptive planner in player", err);
      } finally {
        setLoadingExercisesDetail(false);
      }
    }
    loadAllExercisesData();
  }, [isGuestWorkout]);

  // Close context menu when clicking anywhere else on the screen
  useEffect(() => {
    if (contextMenuIndex === null) return;
    const handleDocumentClick = () => {
      setContextMenuIndex(null);
    };
    document.addEventListener('click', handleDocumentClick);
    return () => {
      document.removeEventListener('click', handleDocumentClick);
    };
  }, [contextMenuIndex]);

  const handleAddExerciseToSession = async (ex: any, config?:{sets:number;reps:number;weight:number;rest:number}) => {
    const latest=useWorkoutStore.getState().exercises;
    if(latest.some(row=>row.exercise_id===ex.id)){showError(new Error('Este exercício já está na sessão. Ajuste as séries nele para evitar registros duplicados.'));return;}
    setRemovedBackup(null);
    let lastPerformance = null;
    if (!isGuestWorkout && !config) {
      try { lastPerformance = await workoutApi.getLastSet(ex.id); }
      catch (error) { showError(error); }
    }
    const addedLog: ExercisePerformanceLog | null = lastPerformance ? {
      exercise_id: ex.id,
      weight: Number(lastPerformance.weight_achieved),
      reps: Number(lastPerformance.reps_achieved),
      rpe: Number(lastPerformance.rpe ?? 8),
      rest_time: lastPerformance.rest_time,
    } : null;
    noteExerciseLog(ex.id, addedLog);
    const prefilledSets = config ? Array.from({length:config.sets},()=>({reps:config.reps,weight:config.weight,rest_time:config.rest,rpe:8,type:SetType.NORMAL})) : prefillExercise({
      exercise_id: ex.id,
      sets_json: Array.from({ length: 3 }).map(() => ({ reps: 10, weight: 0, rest_time: 60, rpe: 8, type: SetType.NORMAL })),
    }, addedLog);
    const newEx: WorkoutExercise = {
      id: "ex-live-" + Math.random().toString(36).substring(2, 9),
      category_id: workoutId,
      exercise_id: ex.id,
      order: latest.length,
      sets: prefilledSets.length,
      reps: "10",
      weight: 0,
      rest_time: 60,
      sets_json: prefilledSets.map((set) => ({
        reps: String(set.reps),
        weight: Number(set.weight),
        rest_time: Number(set.rest_time),
        rpe: Number(set.rpe),
        type: (set.type as SetType) || SetType.NORMAL,
      })),
      exercise_name: ex.name,
      muscle_group: ex.muscle_group || "Outros",
      exercise_image: ex.image_url || undefined,
      exercise_name_snapshot: ex.name
    };

    const configured = {
      ...newEx,
      weight: prefilledSets[0]?.weight ?? 0,
      reps: String(prefilledSets[0]?.reps ?? 10),
      rest_time: Number(prefilledSets[0]?.rest_time ?? 60),
      default_rpe: Number(prefilledSets[0]?.rpe ?? 8),
    };
    const fresh=useWorkoutStore.getState().exercises;
    if(fresh.some(row=>row.exercise_id===ex.id)){showError(new Error('Este exercício já está na sessão.'));return;}
    const updatedExercises = [...fresh, {...configured,order:fresh.length}];
    useWorkoutStore.setState({ exercises: updatedExercises } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    // Auto-update live tracker performance map. Performance data is not completion state.
    const nextIdx = updatedExercises.length - 1;
    setWorkoutPerformance(prev => ({
      ...prev,
      [nextIdx]: configured.sets_json.map((s: any) => ({ ...s, reps: Number(s.reps) }))
    }));

    // A newly added exercise must always start with zero completed sets.
    setCompletedSetsByExercise(prev => ({
      ...prev,
      [nextIdx]: new Set<number>()
    }));

    if(naturalFinishPending){setNaturalFinishPending(false);setShowExitModal(false);finishDecisionAt.current=null;try{if(historyId)localStorage.removeItem('kyron:finish-choice:'+historyId)}catch{};setCurrentIndex(nextIdx);setCurrentSet(1);setCompletedSetIndices(new Set());if(!isGuestWorkout&&historyId)void workoutApi.updatePartialSession(historyId,nextIdx,1).catch(showError);}
    showSuccess(`Adicionado à sessão: ${ex.name}`);
    setAddDraft(null);
    setExerciseSelectorMode(null);
    setShowExercisesList(false);
    setSearchQuery('');
    playSensoryTone('success');
    playHapticFeedback('success');
  };

  const handleReplaceExerciseInSession = async (ex: any) => {
    setRemovedBackup(null);
    if (replaceIndex === null) return;

    const target = exercises[replaceIndex];
    if (!target) return;
    if (!canReplaceBeforeFirstSet(replaceIndex, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício."));
      return;
    }

    let lastPerformance = null;
    if (!isGuestWorkout) {
      try { lastPerformance = await workoutApi.getLastSet(ex.id); }
      catch (error) { showError(error); }
    }
    const { exercises: updatedExercises, swappedWithIndex } = replaceOrSwapExercise(exercises, replaceIndex, ex);
    if (swappedWithIndex === null) {
      const completed = new Set([...(completedSetsByExercise[replaceIndex] || []), ...(replaceIndex === currentIndex ? [...completedSetIndices] : [])]);
      const perf = replaceIndex === currentIndex ? activeSetsData : (workoutPerformance[replaceIndex] || []);
      const performed = perf.map((set: any, setIndex: number) => ({ ...set, set_number: setIndex + 1 })).filter((_: any, setIndex: number) => completed.has(setIndex));
      if (performed.length) removedExecution.current.push({ exercise: target, sets: performed });
      let storedPrescription: PrefillSet[] | null = null;
      if (!isGuestWorkout && user?.id) {
        const stored = await workoutApi.getExercisePrescription(user.id, ex.id);
        if (stored?.length) storedPrescription = stored as PrefillSet[];
      }
      const replacementLog: ExercisePerformanceLog | null = lastPerformance ? {
        exercise_id: ex.id,
        weight: Number(lastPerformance.weight_achieved),
        reps: Number(lastPerformance.reps_achieved),
        rpe: Number(lastPerformance.rpe ?? 8),
        rest_time: lastPerformance.rest_time,
      } : null;
      noteExerciseLog(ex.id, replacementLog);
      const planCount = planSetCount(target, 3);
      const filled = prefillExercise({
        exercise_id: ex.id,
        sets: planCount,
        reps: '12',
        weight: 0,
        rest_time: target.rest_time || 60,
        default_rpe: target.default_rpe || 8,
      }, replacementLog, storedPrescription);
      updatedExercises[replaceIndex] = {
        ...updatedExercises[replaceIndex],
        sets_json: filled.map((set) => ({
          reps: String(set.reps ?? ''),
          weight: Number(set.weight ?? 0),
          rest_time: Number(set.rest_time ?? 60),
          rpe: Number(set.rpe ?? 8),
          type: (set.type as SetType) || SetType.NORMAL,
        })),
        weight: Number(filled[0]?.weight ?? updatedExercises[replaceIndex].weight),
        reps: String(filled[0]?.reps ?? updatedExercises[replaceIndex].reps),
        rest_time: Number(filled[0]?.rest_time ?? updatedExercises[replaceIndex].rest_time ?? 60),
      };
    }
    if (swappedWithIndex === null) delete manuallyEditedFields.current[target.id || target.exercise_id];

    useWorkoutStore.setState({ exercises: updatedExercises } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    remapExecutionRefs(exercises,updatedExercises);
    // New replacements must not inherit the removed exercise's state. A swap,
    // however, moves state with each exercise to its new position.
    setWorkoutPerformance(prev => remapIndexedExerciseState(prev, replaceIndex, swappedWithIndex));
    setCompletedSetsByExercise(prev => remapIndexedExerciseState(prev, replaceIndex, swappedWithIndex));

    // If the active position changed, move its progress with the exercise.
    if (replaceIndex === currentIndex || swappedWithIndex === currentIndex) {
      const activeExercise = updatedExercises[currentIndex];
      const previousSourceIndex = swappedWithIndex === null
        ? currentIndex
        : (currentIndex === replaceIndex ? swappedWithIndex : replaceIndex);
      const savedPerformance = swappedWithIndex === null ? null : workoutPerformance[previousSourceIndex];
      const numSets = activeExercise.sets_json?.length || activeExercise.sets || 3;
      const defaultSets = activeExercise.sets_json?.length
        ? activeExercise.sets_json.map((set: any) => ({
            weight: Number(set.weight ?? activeExercise.weight ?? 0),
            reps: Number(set.reps ?? activeExercise.reps ?? 0),
            rpe: Number(set.rpe ?? 0),
            rest_time: Number(set.rest_time ?? activeExercise.rest_time ?? 60),
          }))
        : Array.from({ length: numSets }).map(() => ({
            weight: activeExercise.weight || 0,
            reps: parseInt(activeExercise.reps) || 10,
            rpe: 8,
          }));
      const nextActiveSets = savedPerformance?.length ? savedPerformance : defaultSets;
      const nextCompleted = swappedWithIndex === null
        ? new Set<number>()
        : new Set(completedSetsByExercise[previousSourceIndex] || []);
      const firstIncomplete = nextActiveSets.findIndex((_, index) => !nextCompleted.has(index));
      setActiveSetsData(nextActiveSets);
      setCurrentSet(firstIncomplete >= 0 ? firstIncomplete + 1 : Math.max(1, nextActiveSets.length));
      setCompletedSetIndices(nextCompleted);
      setIsResting(false);
      setPendingSetToComplete(null);
      // Exercise-scoped derivations must never leak into the newly active item.
      // Its own history/suggestions will be fetched again from the new ID.
      setLastSet(null);
      setPreviousSet(null);
      setHistoricalSets([]);
      setSuggestion(null);
      setFatigueDetected(false);
      setAnomalyDetected(false);
      setFeedback(null);
      setMemoryLoadSuggestion(null);
      setShowPR(false);
      setRestOvertime(0);
    }

    showSuccess(
      swappedWithIndex === null ? `Substituído por: ${ex.name}` : `Ordem ajustada: ${ex.name}`,
      swappedWithIndex === null
        ? 'O exercício foi atualizado nesta sessão.'
        : 'O exercício já estava na ficha e trocou de posição sem duplicar dados.',
    );
    setExerciseSelectorMode(null);
    setShowExercisesList(false);
    setReplaceIndex(null);
    setSearchQuery('');
    playSensoryTone('success');
    playHapticFeedback('success');
  };

  const selectorActionRef = useRef<(exercise: any) => Promise<void>>(async () => {});
  const selectorBusyRef = useRef(false);
  const [selectorBusy, setSelectorBusy] = useState(false);
  selectorActionRef.current = async (exercise) => {
    if (exerciseSelectorMode === 'add') {
      if(useWorkoutStore.getState().exercises.some(row=>row.exercise_id===exercise.id)){showError(new Error('Este exercício já está na sessão.'));return;}
      const last=!isGuestWorkout?await workoutApi.getLastSet(exercise.id).catch(()=>null):null;
      setAddDraft({exercise,sets:3,reps:Math.max(1,Math.min(100,Number(last?.reps_achieved)||10)),weight:Math.max(0,Math.min(500,Number(last?.weight_achieved)||0)),rest:Math.max(0,Math.min(600,Number(last?.rest_time??60)))});
    }
    else if (exerciseSelectorMode === 'replace') await handleReplaceExerciseInSession(exercise);
  };
  const selectCatalogueExercise = useCallback(async (exercise: any) => {
    if (selectorBusyRef.current) return;
    selectorBusyRef.current = true;
    setSelectorBusy(true);
    try { await selectorActionRef.current(exercise); }
    catch (error) { showError(error); }
    finally { selectorBusyRef.current = false; setSelectorBusy(false); }
  }, []);
  const previewCatalogueExercise = useCallback((exercise: any) => {
    openExercisePreview(exercise.name || '', exercise.image_url || '', exercise.muscle_group || '', exercise.video_url);
  }, [openExercisePreview]);

  const removedExecution = useRef<any[]>([]);
  const [removedBackup, setRemovedBackup] = useState<any>(null);
  const [swipeAction, setSwipeAction] = useState<{ index: number; action: 'remove' | 'replace' } | null>(null);
  const touchOrigin = useRef<{x: number; y: number} | null>(null);
  const swipeProps = (index: number) => ({
    onTouchStart: (event: React.TouchEvent) => {
      if ((event.target as HTMLElement).closest('button,input,select,textarea')) { touchOrigin.current = null; return; }
      touchOrigin.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const start = touchOrigin.current;
      touchOrigin.current = null;
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) setSwipeAction({ index, action: dx < 0 ? 'remove' : 'replace' });
    },
  });
  const requestRemoval = (index: number) => {
    const completed = new Set([...(completedSetsByExercise[index] || []), ...(index === currentIndex ? [...completedSetIndices] : [])]);
    if (completed.size && !confirm('Remover as séries restantes? As séries já realizadas serão preservadas no histórico.')) return;
    handleRemoveExerciseFromSession(index);
    setSwipeAction(null);
  };
  const renderSwipeAction = (index: number) => swipeAction?.index === index ? (
    <div className="absolute inset-0 z-30 rounded-2xl bg-white/95 flex items-center justify-end gap-2 p-3">
      <button type="button" className="px-3 py-2 rounded-xl bg-slate-100" onClick={() => setSwipeAction(null)}>Cancelar</button>
      <button type="button" className={`px-3 py-2 rounded-xl text-white ${swipeAction.action === 'remove' ? 'bg-red-600' : 'bg-blue-600'}`} onClick={() => {
        if (swipeAction.action === 'remove') requestRemoval(index);
        else { if (!canReplaceBeforeFirstSet(index, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
                      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício.")); return;
                    }
                    setReplaceIndex(index); setExerciseSelectorMode('replace'); setShowExercisesList(true); setSwipeAction(null); }
      }}>{swipeAction.action === 'remove' ? 'Remover' : 'Substituir'}</button>
    </div>
  ) : null;
  const undoRemoval = () => {
    if (!removedBackup) return;
    const { index, exercise, performance, completed, archived } = removedBackup;
    const updated = [...exercises]; updated.splice(index, 0, exercise);
    const shift = (map: Record<number, any>, value: any) => Object.fromEntries([...Object.entries(map).map(([k,v]) => [Number(k) >= index ? Number(k) + 1 : Number(k), v]), [index, value]]);
    setWorkoutPerformance(prev => shift(prev, performance));
    setCompletedSetsByExercise(prev => shift(prev, completed));
    removedExecution.current = removedExecution.current.filter(item => item !== archived);
    removedExerciseIdsRef.current.delete(exercise.id);
    remapExecutionRefs(exercises,updated);
    confirmedSetsRef.current[index]=[...completed];
    const nextIndex = currentIndex >= index ? currentIndex + 1 : currentIndex;
    useWorkoutStore.setState({ exercises: updated, currentIndex: nextIndex });
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updated);
    setRemovedBackup(null);
    showSuccess('Exercício restaurado.');
  };

  const handleRemoveExerciseFromSession = (index: number) => {
    if (exercises.length <= 1) {
      showError(new Error("O protocolo exige no mínimo 1 exercício ativo."));
      return;
    }

    const exerciseToRemove = exercises[index];
    const exName = exerciseToRemove?.exercise_name || "Exercício";
    const completed = new Set([...(completedSetsByExercise[index] || []), ...(index === currentIndex ? [...completedSetIndices] : [])]);
    const performance = index === currentIndex ? activeSetsData : (workoutPerformance[index] || []);
    const archived = { exercise: exerciseToRemove, sets: performance.map((set: any, setIndex: number) => ({ ...set, set_number: setIndex + 1 })).filter((_: any, setIndex: number) => completed.has(setIndex)) };
    if (archived.sets.length) removedExecution.current.push(archived);
    setRemovedBackup({ index, exercise: exerciseToRemove, performance, completed, archived });
    if (exerciseToRemove?.id && !exerciseToRemove.id.startsWith('ex-live-')) {
      removedExerciseIdsRef.current.add(exerciseToRemove.id);
    }
    const updatedExercises = exercises.filter((_, i) => i !== index).map((ex, order) => ({ ...ex, order }));

    // Dynamic index adjustment
    let newCurrentIdx = currentIndex;
    if (currentIndex === index) {
      newCurrentIdx = Math.min(index, updatedExercises.length - 1);
    } else if (currentIndex > index) {
      newCurrentIdx = currentIndex - 1;
    }

    // Dynamic state logs map shifting to prevent indices misalignment
    setWorkoutPerformance(prev => {
      const next: Record<number, any> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const kInt = parseInt(key);
        if (kInt < index) {
          next[kInt] = val;
        } else if (kInt > index) {
          next[kInt - 1] = val;
        }
      });
      return next;
    });

    setCompletedSetsByExercise(prev => {
      const next: Record<number, any> = {};
      Object.entries(prev).forEach(([key, val]) => {
        const kInt = parseInt(key);
        if (kInt < index) {
          next[kInt] = val;
        } else if (kInt > index) {
          next[kInt - 1] = val;
        }
      });
      return next;
    });

    const sourceIndex = newCurrentIdx >= index ? newCurrentIdx + 1 : newCurrentIdx;
    const remainingCompleted = sourceIndex === currentIndex ? completedSetIndices : (completedSetsByExercise[sourceIndex] || new Set<number>());
    const remainingExercise = updatedExercises[newCurrentIdx];
    const nextPerformance = sourceIndex === currentIndex ? activeSetsData : (workoutPerformance[sourceIndex] || (remainingExercise.sets_json || []).map((set: any) => ({ ...set, reps: Number(set.reps) })));
    remapExecutionRefs(exercises,updatedExercises);
    setActiveSetsData(nextPerformance);
    setCompletedSetIndices(new Set(remainingCompleted));
    setIsResting(false); setPendingSetToComplete(null);
    lastInitializedIdx.current = null;
    useWorkoutStore.setState({ exercises: updatedExercises, currentIndex: newCurrentIdx, currentSet: resolveResumeSetNumber({ completedSetIndices: remainingCompleted, setCount: nextPerformance.length || 1, storedSetNumber: 1 }) } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    showSuccess(`Removido do protocolo: ${exName}`);
    playSensoryTone('warning');
    playHapticFeedback('medium');
    setContextMenuIndex(null);
  };

  const handleAdjustExerciseWeight = (index: number, newWeight: number) => {
    const target = exercises[index];
    if (!target) return;

    const updatedExercises = [...exercises];
    updatedExercises[index] = {
      ...target,
      weight: newWeight
    };
    useWorkoutStore.setState({ exercises: updatedExercises } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    // If adjusting current exercise, synchronize active performance loads state
    if (index === currentIndex) {
      setActiveSetsData(prev => prev.map(s => ({ ...s, weight: newWeight })));
    }

    setWorkoutPerformance(prev => {
      const existing = prev[index] || [];
      const nextSets = existing.map(s => ({ ...s, weight: newWeight }));
      return { ...prev, [index]: nextSets };
    });

    showSuccess(`Carga padrão ajustada para ${newWeight}kg`);
    setContextMenuIndex(null);
    playSensoryTone('click');
  };

  const handleAdjustExerciseSets = (index: number, newSetsCount: number) => {
    if (newSetsCount < 1 || newSetsCount > 10) return;
    const target = exercises[index];
    if (!target) return;

    const updatedExercises = [...exercises];
    const currentSetsCount = target.sets_json?.length || target.sets || 3;
    let nextSetsJson = [...(target.sets_json || [])];

    if (newSetsCount > currentSetsCount) {
      const lastSet = nextSetsJson[nextSetsJson.length - 1] || { reps: "10", weight: target.weight || 0, rest_time: target.rest_time || 60, type: SetType.NORMAL };
      for (let i = currentSetsCount; i < newSetsCount; i++) {
        nextSetsJson.push({ ...lastSet });
      }
    } else {
      nextSetsJson = nextSetsJson.slice(0, newSetsCount);
    }

    updatedExercises[index] = {
      ...target,
      sets: newSetsCount,
      sets_json: nextSetsJson
    };

    useWorkoutStore.setState({ exercises: updatedExercises } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    if (index === currentIndex) {
      let nextActive: any[] = [];
      setActiveSetsData(prev => {
        let next = [...prev];
        if (newSetsCount > prev.length) {
          const last = prev[prev.length - 1] || { weight: target.weight || 0, reps: 10, rpe: 8 };
          for (let i = prev.length; i < newSetsCount; i++) {
            next.push({ ...last, id: `${currentIndex}_${i}_${Math.random().toString(36).substring(2, 7)}` });
          }
        } else {
          next = next.slice(0, newSetsCount);
        }
        nextActive = next;
        return next;
      });

      setWorkoutPerformance(prev => ({
        ...prev,
        [currentIndex]: nextActive
      }));

      if (currentSet > newSetsCount) {
        setCurrentSet(newSetsCount);
      }
    }

    showSuccess(`Total de séries ajustado para ${newSetsCount}`);
    setContextMenuIndex(null);
    playSensoryTone('click');
  };

  const handleDeleteSet = (sIdx: number) => {
    // Commit any other pending deleted first
    if (deleteTimeoutRef.current) {
      clearTimeout(deleteTimeoutRef.current);
      deleteTimeoutRef.current = null;
    }

    const backup = {
      sIdx,
      setData: activeSetsData[sIdx],
      isCompleted: completedSetIndices.has(sIdx),
      activeSetsDataBefore: [...activeSetsData],
      completedSetIndicesBefore: new Set(completedSetIndices),
      currentSetBefore: currentSet,
      exercisesBefore: JSON.parse(JSON.stringify(exercises)) // deep copy
    };
    setLastDeletedBackup(backup);

    // 1. Immediately remove from React state (pure local and performance)
    const updatedSetsData = activeSetsData.filter((_, idx) => idx !== sIdx);
    setActiveSetsData(updatedSetsData);
    activeSetsDataRef.current = updatedSetsData;
    setWorkoutPerformance(prev => ({
      ...prev,
      [currentIndex]: updatedSetsData
    }));

    // 2. Bound check and update currentSet
    const newCurrentSet = Math.min(currentSet, Math.max(1, updatedSetsData.length));
    setCurrentSet(newCurrentSet);

    // 3. Clear or adjust completed set indices
    const updatedCompleted = new Set<number>();
    completedSetIndices.forEach(val => {
      if (val < sIdx) {
        updatedCompleted.add(val);
      } else if (val > sIdx) {
        updatedCompleted.add(val - 1);
      }
    });
    setCompletedSetIndices(updatedCompleted);

    // 4. Update the Zustand exercises store IMMEDIATELY!
    if (currentEx) {
      const updatedExercises = [...exercises];
      const target = updatedExercises[currentIndex];
      if (target) {
        const currentSetsJson = target.sets_json || [];
        const updatedSetsJson = currentSetsJson.filter((_, idx) => idx !== sIdx);
        updatedExercises[currentIndex] = {
          ...target,
          sets: updatedSetsJson.length,
          sets_json: updatedSetsJson
        };
        useWorkoutStore.setState({ exercises: updatedExercises } as any);
      }
    }

    // 5. Start 6-second timer to commit in DB
    deleteTimeoutRef.current = setTimeout(() => {
      commitPendingDeletion(updatedSetsData, sIdx, updatedCompleted);
    }, 6000);

    showSuccess("Série excluída.");
    playSensoryTone?.('click');
    if ('vibrate' in navigator) navigator.vibrate(30);
  };

  const commitPendingDeletion = async (setsToCommit: any[], deletedIdx: number, updatedCompleted: Set<number>) => {
    setLastDeletedBackup(null);
    if (deleteTimeoutRef.current) {
      clearTimeout(deleteTimeoutRef.current);
      deleteTimeoutRef.current = null;
    }

    if (!currentEx) return;

    // Persist changes to DB
    const updatedExercises = [...exercises];
    const target = updatedExercises[currentIndex];
    if (target) {
      const origSets = target.sets_json || [];
      const updatedSetsJson = setsToCommit.map((s, sIdx) => ({
        reps: String(s.reps),
        weight: Number(s.weight),
        rest_time: Number(s.rest_time || target.rest_time || 60),
        rpe: Number(s.rpe || 8),
        type: s.type || origSets[sIdx]?.type || SetType.NORMAL
      }));
      updatedExercises[currentIndex] = {
        ...target,
        sets: updatedSetsJson.length,
        sets_json: updatedSetsJson
      };
      useWorkoutStore.setState({ exercises: updatedExercises } as any);
      if (isGuestWorkout) {
        saveGuestWorkoutTemp(workoutId, updatedExercises);
        return;
      }

      try {
        if (target.id) {
          await supabase.from('workout_exercises').update({
            sets: updatedSetsJson.length,
            sets_json: updatedSetsJson
          }).eq('id', target.id);
        }

        // Persist/Sync logs
        await supabase.from('workout_sets_log')
          .delete()
          .eq('history_id', historyId)
          .eq('exercise_id', currentEx.exercise_id);

        const insertPromises = [];
        const user = await authApi.getUser();
        for (let i = 0; i < setsToCommit.length; i++) {
          if (updatedCompleted.has(i)) {
            const s = setsToCommit[i];
            insertPromises.push(
              supabase.from('workout_sets_log').insert({
                history_id: historyId,
                user_id: user?.id,
                exercise_id: currentEx.exercise_id,
                set_number: i + 1,
                weight_achieved: s.weight,
                reps_achieved: s.reps,
                rpe: s.rpe,
                set_type: s.type || SetType.NORMAL,
                created_at: new Date().toISOString()
              })
            );
          }
        }
        if (insertPromises.length > 0) {
          await Promise.all(insertPromises);
        }
      } catch (err) {
        console.error("Erro ao persistir exclusão da série:", err);
      }
    }
  };

  const handleUndoDeleteSet = () => {
    if (!lastDeletedBackup) return;

    if (deleteTimeoutRef.current) {
      clearTimeout(deleteTimeoutRef.current);
      deleteTimeoutRef.current = null;
    }

    const backup = lastDeletedBackup;
    setActiveSetsData(backup.activeSetsDataBefore);
    setWorkoutPerformance(prev => ({
      ...prev,
      [currentIndex]: backup.activeSetsDataBefore
    }));
    setCurrentSet(backup.currentSetBefore);
    setCompletedSetIndices(backup.completedSetIndicesBefore);
    useWorkoutStore.setState({ exercises: backup.exercisesBefore } as any);

    setLastDeletedBackup(null);
    showSuccess("Série restaurada.");
    playSensoryTone?.('success');
    if ('vibrate' in navigator) navigator.vibrate(50);
  };

  const getSmartSelectorContext = () => {
    const currentEx = exercises[currentIndex];
    const currentMc = currentEx?.muscle_group || "Peito";
    const advices = [];
    if (currentMc === "Peito" || currentMc.includes("Peito") || currentMc.includes("Peito")) {
      advices.push({
        title: "Academia cheia?",
        desc: "Substitua Supino Máquina por Supino Inclinado com Halteres.",
        badge: "Adaptativo",
        searchPreset: "Halteres"
      });
      advices.push({
        title: "Consistência Neuromuscular",
        desc: "Substituir por Cross Over mantém a mesma ativação de polia alta.",
        badge: "Biomecânica",
        searchPreset: "Cross"
      });
    } else if (currentMc.includes("Perna") || currentMc.includes("Quadríceps") || currentMc.includes("Glúteo") || currentMc.includes("Pernas")) {
      advices.push({
        title: "Equipamento ocupado?",
        desc: "Trocar o Leg Press por agachamento búlgaro com halteres mantém alto estímulo tônico.",
        badge: "Halteres",
        searchPreset: "Búlgaro"
      });
    } else {
      advices.push({
        title: "Alternate Inteligente",
        desc: "Substitutos com Polia reduzem o estresse articular tardio nesta série.",
        badge: "Fisiológico",
        searchPreset: "Polia"
      });
    }
    return advices;
  };

  const filteredSelectorExercises = useMemo(() => {
    if (!allAvailableExercises) return [];
    if (exerciseSelectorMode === 'replace') {
      return filterReplacementCandidates(allAvailableExercises, replacementOriginal, searchQuery, replacement.filters, favoritesList).sort((a,b)=>Number(favoritesList.includes(b.id))-Number(favoritesList.includes(a.id)));
    }
    return filterExerciseSelectorCandidates(allAvailableExercises, searchQuery, selectedMuscleGroup);
  }, [allAvailableExercises, searchQuery, selectedMuscleGroup, exerciseSelectorMode, favoritesList, replacementOriginal, replacement.filters]);

  const selectorFilterGroups = useMemo(
    () => sortExerciseFilterGroupsAlphabetically(buildExerciseFilterGroups(allAvailableExercises)),
    [allAvailableExercises],
  );
  const activeSelectorFilterGroup = useMemo(() => (
    selectorFilterGroups.find((group) => (
      group.name === selectedMuscleGroup
      || group.subgroups.some((subgroup) => subgroup.name === selectedMuscleGroup)
    )) || null
  ), [selectorFilterGroups, selectedMuscleGroup]);

  useEffect(() => {
    if (exerciseSelectorMode === 'replace' || addSelectedMuscleGroup === 'Tudo') return;
    const stillAvailable = selectorFilterGroups.some((group) => (
      group.name === addSelectedMuscleGroup
      || group.subgroups.some((subgroup) => subgroup.name === addSelectedMuscleGroup)
    ));
    if (!stillAvailable) setAddSelectedMuscleGroup('Tudo');
  }, [selectorFilterGroups, addSelectedMuscleGroup, exerciseSelectorMode]);

  const [finishing, setFinishing] = useState(false);
  const [pendingSetToComplete, setPendingSetToComplete] = useState<number | null>(null);
  const [completedSetIndices, setCompletedSetIndices] = useState<Set<number>>(new Set());
  const [isHydrating, setIsHydrating] = useState(false);
  const [isSessionReady, setIsSessionReady] = useState(false);
  const [initializedHistory, setInitializedHistory] = useState<string|null>(null);
  const completingSetRef = useRef(false);
  const [completedSetsByExercise, setCompletedSetsByExercise] = useState<Record<number, Set<number>>>({});
  const [lastDeletedBackup, setLastDeletedBackup] = useState<any | null>(null);
  const deleteTimeoutRef = useRef<any>(null);
  const restEndTimestampRef = useRef<number | null>(null);
  const restStartedAtRef = useRef<number | null>(null);
  const restActualBySetRef = useRef<Record<string, number>>({});

  const activeSetsDataRef = useRef(activeSetsData);
  activeSetsDataRef.current = activeSetsData;

  const currentSetRef = useRef(currentSet);
  currentSetRef.current = currentSet;

  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const exercisesRef = useRef(exercises);
  exercisesRef.current = exercises;
  const removedExerciseIdsRef = useRef<Set<string>>(new Set());

  // Sync completedSetIndices with completedSetsByExercise
  useEffect(() => {
    if (!isHydrating&&isSessionReady) {
      setCompletedSetsByExercise(prev => ({
        ...prev,
        [currentIndex]: completedSetIndices
      }));
    }
  }, [completedSetIndices, currentIndex, isHydrating,isSessionReady]);

  // Load completedSetIndices for the new currentIndex
  const lastIndexForCompletionRef = useRef<number | null>(null);
  useEffect(() => {
    if (lastIndexForCompletionRef.current !== currentIndex && !isHydrating&&isSessionReady) {
      const savedCompleted = completedSetsByExercise[currentIndex];
      if (savedCompleted) {
        setCompletedSetIndices(savedCompleted);
      } else {
        // workoutPerformance may contain editable/prefilled targets. It must never imply completion.
        // Completion comes only from completedSetsByExercise or hydrated workout logs.
        setCompletedSetIndices(new Set());
      }
      lastIndexForCompletionRef.current = currentIndex;
    }
  }, [currentIndex, completedSetsByExercise, isHydrating, workoutPerformance,isSessionReady]);

  // These imperative bookkeeping maps must move with the same exercise rows
  // as the rendered performance maps; otherwise a reorder followed by recovery
  // could attribute a confirmed series or rest to the wrong movement.
  const remapExecutionRefs=(before:WorkoutExercise[],after:WorkoutExercise[])=>{
    const find=(index:number)=>{
      const row=before[index];if(!row)return -1;
      const matches=after.reduce<number[]>((ids,item,i)=>item.id===row.id&&item.exercise_id===row.exercise_id?[...ids,i]:ids,[]);
      return matches.length===1?matches[0]:-1;
    };
    confirmedSetsRef.current=Object.fromEntries(Object.entries(confirmedSetsRef.current).flatMap(([key,value])=>{const i=find(Number(key));return i>=0?[[i,value]]:[]}));
    restActualBySetRef.current=Object.fromEntries(Object.entries(restActualBySetRef.current).flatMap(([key,value])=>{const [index,set]=key.split(':');const i=find(Number(index));return i>=0?[[i+':'+set,value]]:[]}));
  };

  const moveExercise = (index: number, direction: 'up' | 'down') => {
    setRemovedBackup(null);
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= exercises.length) return;

    // 1. Swap exercises
    const updatedExercises = [...exercises];
    const tempEx = updatedExercises[index];
    updatedExercises[index] = updatedExercises[newIndex];
    updatedExercises[newIndex] = tempEx;

    // 2. Swap workoutPerformance
    setWorkoutPerformance(prev => {
      const next = { ...prev };
      const valIndex = next[index];
      const valNewIndex = next[newIndex];
      
      if (valIndex !== undefined) {
        next[newIndex] = valIndex;
      } else {
        delete next[newIndex];
      }
      
      if (valNewIndex !== undefined) {
        next[index] = valNewIndex;
      } else {
        delete next[index];
      }
      return next;
    });

    // 3. Swap completedSetsByExercise
    setCompletedSetsByExercise(prev => {
      const next = { ...prev };
      const valIndex = next[index];
      const valNewIndex = next[newIndex];
      
      if (valIndex !== undefined) {
        next[newIndex] = valIndex;
      } else {
        delete next[newIndex];
      }
      
      if (valNewIndex !== undefined) {
        next[index] = valNewIndex;
      } else {
        delete next[index];
      }
      return next;
    });

    // 4. Update currentIndex if we are moving the active exercise
    let newCurrentIdx = currentIndex;
    if (currentIndex === index) {
      newCurrentIdx = newIndex;
    } else if (currentIndex === newIndex) {
      newCurrentIdx = index;
    }

    // 5. Update Zustand store
    remapExecutionRefs(exercises,updatedExercises);
    useWorkoutStore.setState({
      exercises: updatedExercises,
      currentIndex: newCurrentIdx
    } as any);

    playSensoryTone('click');
    playHapticFeedback('light');
  };
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const isAdvancingRef = useRef(false);
  const hasTriggeredRef = useRef(false);
  const [isWorkoutComplete, setIsWorkoutComplete] = useState(false);
  const [streak, setStreak] = useState(0);
  const [fatigueDetected, setFatigueDetected] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [anomalyDetected, setAnomalyDetected] = useState(false);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [isDockInsightVisible, setIsDockInsightVisible] = useState(false);
  const dockInsightTimerRef = useRef<number | null>(null);
  const previousDockInsightKeysRef = useRef<Set<string>>(new Set());
  const [historySetNumber, setHistorySetNumber] = useState<number | null>(null);
  const [threeSessionHistory, setThreeSessionHistory] = useState<Awaited<ReturnType<typeof workoutApi.getLastThreeExerciseSessions>>>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  useEffect(() => { setHistorySetNumber(null); setThreeSessionHistory([]); }, [exercises?.[currentIndex]?.exercise_id]);
  const openSeriesHistory = async (setNumber: number) => {
    setHistorySetNumber(setNumber);
    setHistoryLoading(true);
    setHistoryError(false);
    try {
      const sessions = await workoutApi.getLastThreeExerciseSessions(currentEx.exercise_id, historyId || undefined);
      setThreeSessionHistory(sessions);
    } catch (error) {
      console.error('Could not load series history', error);
      setHistoryError(true);
    } finally { setHistoryLoading(false); }
  };
  const [historicalSets, setHistoricalSets] = useState<{weight_achieved: number, reps_achieved: number, set_number: number}[]>([]);
  const [showRecoveryPrompt, setShowRecoveryPrompt] = useState(false);
  const [recoverySession, setRecoverySession] = useState<any>(null);
  const hasRestOvertimeInsight = isResting && restOvertime > 15;
  const hasActiveDockInsight = Boolean(feedback || suggestion || anomalyDetected || fatigueDetected || hasRestOvertimeInsight);

  const revealDockInsight = () => {
    if (dockInsightTimerRef.current !== null) window.clearTimeout(dockInsightTimerRef.current);
    setIsDockInsightVisible(true);
    dockInsightTimerRef.current = window.setTimeout(() => {
      setIsDockInsightVisible(false);
      dockInsightTimerRef.current = null;
    }, 3600);
  };

  const dismissDockInsight = () => {
    if (dockInsightTimerRef.current !== null) window.clearTimeout(dockInsightTimerRef.current);
    dockInsightTimerRef.current = null;
    setIsDockInsightVisible(false);
  };

  // Keep fatigue/anomaly state available to the progression engine, but present
  // each dock insight briefly so it never becomes a permanent obstruction.
  useEffect(() => {
    const activeKeys = new Set([
      feedback ? `feedback:${feedback}` : '',
      suggestion ? `suggestion:${suggestion}` : '',
      anomalyDetected ? 'anomaly' : '',
      fatigueDetected ? 'fatigue' : '',
      hasRestOvertimeInsight ? 'rest-overtime' : '',
    ].filter(Boolean));
    const hasNewInsight = [...activeKeys].some(key => !previousDockInsightKeysRef.current.has(key));
    previousDockInsightKeysRef.current = activeKeys;

    if (activeKeys.size === 0) {
      if (dockInsightTimerRef.current !== null) window.clearTimeout(dockInsightTimerRef.current);
      dockInsightTimerRef.current = null;
      setIsDockInsightVisible(false);
      return;
    }
    // Removing one message while another persistent state remains must not
    // restart the clock. Only genuinely new insight content opens it again.
    if (!hasNewInsight) return;
    revealDockInsight();
  }, [feedback, suggestion, anomalyDetected, fatigueDetected, hasRestOvertimeInsight]);

  useEffect(() => () => {
    if (dockInsightTimerRef.current !== null) window.clearTimeout(dockInsightTimerRef.current);
  }, []);

  useEffect(() => {
    if (!historyId || historyId !== initializedHistory || !user?.id || exercises.length === 0 || isSessionReady) return;
    let cancelled=false;

    async function coordinatedHydration() {
      log("[HYDRATION] Starting coordinated hydration", { historyId });
      setIsHydrating(true);

      let localState: any = null;
      let remoteLogs: any[] = [];
      removedExecution.current=[];removedExerciseIdsRef.current=new Set();manuallyEditedFields.current={};restActualBySetRef.current={};

      // 1. Read only this account's active session, then align indexed state.
      localState = remapRecoveryRecord(readRecoveryRecord(localStorage,{workoutId,historyId,ownerId:user.id}),exercises,{currentIndex,currentSet});
      if (localState) {
        removedExecution.current = localState.removedExecution || [];
        removedExerciseIdsRef.current = new Set(localState.removedExerciseIds || []);
        manuallyEditedFields.current = Object.fromEntries(Object.entries(localState.manuallyEditedFields || {}).map(([key, fields]) => [key, new Set(fields as string[])]));
        restActualBySetRef.current = localState.restActualBySet || {};
        setIdsRef.current.restore(historyId,localState.setClientIds);
      }

      setRepeatUpcomingSeries(repeatUpcomingForSession(
        localState?.repeatUpcomingSeries,
        rememberedRepeatUpcoming((() => { try { return localStorage.getItem(REPEAT_UPCOMING_SERIES_KEY); } catch { return null; } })()),
      ));

      // 2. Try fetching Remote logs
      if (!isGuestWorkout) {
        try {
          remoteLogs = await workoutApi.getWorkoutLogsSimple(historyId) || [];
          log("[HYDRATION] Fetched remote logs:", remoteLogs.length);
        } catch (err) {
          console.error("[HYDRATION] Failed to fetch remote logs", err);
        }
      }

      if(cancelled)return;
      // 3. Reconcile states
      const reconciledPerf: Record<number, {weight: number, reps: number, rpe: number, type?: SetType, rest_time?: number, rest_time_actual?: number}[]> = {};
      const reconciledCompletedByEx: Record<number, Set<number>> = {};

      // Initialize from localState if available
      if (localState && localState.workoutPerformance) {
        Object.entries(localState.workoutPerformance).forEach(([exIdxStr, sets]: [string, any]) => {
          const exIdx = parseInt(exIdxStr);
          if(!exercises[exIdx]||!Array.isArray(sets))return;
          reconciledPerf[exIdx] = sets.map((s: any) => ({
            ...s,
            weight: Number(s.weight),
            reps: Number(s.reps),
            rpe: Number(s.rpe || 8),
            type: s.type || SetType.NORMAL,
            rest_time: s.rest_time,
            rest_time_actual: s.rest_time_actual
          }));
        });
      }

      if (localState && localState.completedSetsByExercise) {
        Object.entries(localState.completedSetsByExercise).forEach(([exIdxStr, list]: [string, any]) => {
          const exIdx=parseInt(exIdxStr),row=exercises[exIdx];
          if(row&&Array.isArray(list))reconciledCompletedByEx[exIdx] = new Set(confirmedSetIndexes(list,row.sets_json?.length||row.sets||1));
        });
      }

      // Merge remote logs with high precedence for COMPLETED sets
      if (remoteLogs.length > 0) {
        remoteLogs.forEach(l => {
          const exIdx = exercises.findIndex(ex => ex.exercise_id === l.exercise_id);
          if (exIdx === -1) return;

          if (!reconciledPerf[exIdx]) {
            reconciledPerf[exIdx] = [];
          }

          const sIdx = l.set_number - 1;
          if(sIdx<0||sIdx>=(exercises[exIdx].sets_json?.length||exercises[exIdx].sets||1))return;
          setIdsRef.current.remember(historyId,l.exercise_id,l.set_number,l.client_id);
          const hasLocalSet = reconciledPerf[exIdx][sIdx] !== undefined;

          const storedNote = historyId ? (() => { try { return localStorage.getItem(`kyron_set_note:${historyId}:${l.exercise_id}:${l.set_number}`); } catch { return ''; } })() : '';
          const previousNote = (reconciledPerf[exIdx][sIdx] as { note?: string } | undefined)?.note;
          if (!hasLocalSet) {
            reconciledPerf[exIdx][sIdx] = {
              weight: l.weight_achieved,
              reps: l.reps_achieved,
              rpe: l.rpe || 8,
              type: l.set_type || SetType.NORMAL,
              rest_time_actual: l.rest_time_actual ?? undefined,
            };
          } else {
            reconciledPerf[exIdx][sIdx] = {
              ...reconciledPerf[exIdx][sIdx],
              weight: l.weight_achieved,
              reps: l.reps_achieved,
              rpe: l.rpe || 8,
              type: l.set_type || reconciledPerf[exIdx][sIdx].type || SetType.NORMAL,
              rest_time_actual: l.rest_time_actual ?? reconciledPerf[exIdx][sIdx].rest_time_actual,
            };
          }
          (reconciledPerf[exIdx][sIdx] as { note?: string }).note = resolveSetNote(previousNote, l.notes, storedNote);

          if (!reconciledCompletedByEx[exIdx]) {
            reconciledCompletedByEx[exIdx] = new Set();
          }
          reconciledCompletedByEx[exIdx].add(sIdx);
        });
      }

      // 4. Update React States
      const resumeIndex = Number.isInteger(localState?.currentIndex)&&localState.currentIndex>=0&&localState.currentIndex<exercises.length?localState.currentIndex:currentIndex;
      const remoteSets = reconciledPerf[resumeIndex];
      const remoteHasLoad = Array.isArray(remoteSets) && remoteSets.some((set) => Number(set?.weight) > 0 || Number(set?.reps) > 0);

      if (localState) {
        if (localState.currentIndex !== undefined) setCurrentIndex(resumeIndex);
        if (localState.currentSet !== undefined) {
          // As conclusões acima têm precedência dos logs remotos, mas a posição
          // vem só do estado local. Sem reconciliar as duas, a tela pode abrir
          // numa série já concluída e travar.
          // Index is already checked against the recovered list.
          const resumeSetCount = localState.activeSetsData?.length
            || exercises[resumeIndex]?.sets_json?.length
            || Number(exercises[resumeIndex]?.sets)
            || 1;
          const restingSet=localState.isResting && Number.isInteger(localState.pendingSetToComplete) && localState.pendingSetToComplete>=0 && localState.pendingSetToComplete<resumeSetCount ? localState.pendingSetToComplete+1 : null;
          setCurrentSet(restingSet ?? resolveResumeSetNumber({
            completedSetIndices: reconciledCompletedByEx[resumeIndex],
            setCount: resumeSetCount,
            storedSetNumber: localState.currentSet,
          }));
        }
        if (remoteHasLoad) {
          setActiveSetsData(remoteSets);
        } else if (localState.activeSetsData) {
          setActiveSetsData(localState.activeSetsData);
        }
        if (localState.isResting) {
          const elapsed = localState.restSavedAt
            ? Math.floor((Date.now() - Number(localState.restSavedAt)) / 1000)
            : 0;
          const remaining=Math.max(0, Number(localState.timeLeft || 0) - elapsed);
          setTimeLeft(remaining);
          restStartedAtRef.current=Number.isFinite(localState.restStartAt)?localState.restStartAt:null;
          restEndTimestampRef.current=Number.isFinite(localState.restEndAt)?localState.restEndAt:restEndAt(Date.now(),remaining);
          setPendingSetToComplete(localState.pendingSetToComplete ?? null);
          setIsResting(true);
        }
      }

      // Restore exact undo identity only when that series is still confirmed.
      const last=localState?.lastCompletion;
      if(last?.history===historyId){
        const target=exercises.findIndex(row=>row.id===last.row?.id&&row.exercise_id===last.row?.exercise_id);
        if(target>=0&&Array.isArray(last.sets)&&Array.isArray(last.setsAfter)&&reconciledCompletedByEx[target]?.has(last.setIndex)){
          setLastCompletion({...last,index:target});
        }
      }
      if(localState?.previousSet)setPreviousSet(localState.previousSet);
      confirmedSetsRef.current=Object.fromEntries(Object.entries(reconciledCompletedByEx).map(([key,value])=>[key,[...value]]));
      setWorkoutPerformance(reconciledPerf);
      setCompletedSetsByExercise(reconciledCompletedByEx);

      const curIdx = resumeIndex;
      const currentCompleted = reconciledCompletedByEx[curIdx] || new Set<number>();
      setCompletedSetIndices(currentCompleted);

      setIsSessionReady(true);
      setIsHydrating(false);
      log("[HYDRATION] Coordinated hydration completed successfully.");
    }

    coordinatedHydration();
    return()=>{cancelled=true};
  }, [historyId, initializedHistory, user?.id, exercises.length, isGuestWorkout]);

  // Continuity Storage Engine
  useEffect(() => {
    if (!historyId || !user?.id || historyId!==initializedHistory || isHydrating || !isSessionReady || sessionClosedRef.current || useWorkoutStore.getState().currentWorkoutId!==workoutId) return;
    try {
      const stateToSave = {
        recoverySchema:1,historyId,ownerId:user.id,exerciseSnapshot:exercises,
        lastCompletion,previousSet,confirmedSets:confirmedSetsRef.current,setClientIds:setIdsRef.current.snapshot(),
        restStartAt:restStartedAtRef.current,restEndAt:restEndTimestampRef.current,restActualBySet:restActualBySetRef.current,
        repeatUpcomingSeries,
        removedExecution: removedExecution.current,
        removedExerciseIds: [...removedExerciseIdsRef.current],
        manuallyEditedFields: Object.fromEntries(Object.entries(manuallyEditedFields.current).map(([key, fields]) => [key, [...(fields as Set<string>)]])),
        currentIndex,
        currentSet,
        activeSetsData,
        workoutPerformance,
        completedSetIndices: Array.from(completedSetIndices),
        isResting,
        timeLeft,
        restSavedAt: Date.now(),
        pendingSetToComplete,
        completedSetsByExercise: Object.fromEntries(
          Object.entries(completedSetsByExercise).map(([exIdx, setObj]) => [exIdx, Array.from(setObj as Set<number>)])
        ),
        workoutId,
        exerciseIds: exercises.map(exercise => exercise.exercise_id)
      };
      localStorage.setItem(`workout_continuity_state_${historyId}`, JSON.stringify(stateToSave));
    } catch (e) {
      console.warn("Continuity save failed", e);
    }
  }, [repeatUpcomingSeries, currentIndex, currentSet, activeSetsData, workoutPerformance, completedSetIndices, completedSetsByExercise, historyId, isHydrating, isSessionReady, isResting, timeLeft, pendingSetToComplete, workoutId, exercises, lastCompletion, previousSet, initializedHistory, user?.id]);

  useEffect(()=>{
    if(!historyId||!user?.id||historyId!==initializedHistory||!isSessionReady||isHydrating||sessionClosedRef.current||!validRecoveryRows(exercises,workoutId))return;
    try{
      if(isGuestWorkout)saveGuestWorkoutTemp(workoutId,exercises);
      // Authenticated sessions are stored by history + owner in continuity;
      // do not overwrite the unscoped pre-start planning draft.
    }catch(error){console.warn('Session draft persistence failed',error)}
  },[exercises,historyId,initializedHistory,isSessionReady,isHydrating,user?.id,workoutId,isGuestWorkout]);

  useEffect(() => {
    async function checkRecovery() {
      if (isGuestWorkout||!historyId||historyId!==initializedHistory) return;
      const user = await authApi.getUser();
      if (!user) return;
      
      const partial = await workoutApi.getPartialSession(user.id);
      if (partial && partial.history_id && partial.workout_id === workoutId && partial.history_id !== historyId) {
        setRecoverySession(partial);
        setShowRecoveryPrompt(true);
      }
    }
    checkRecovery();
  }, [workoutId, historyId, isGuestWorkout,initializedHistory]);

  useEffect(() => {
    async function loadStreak() {
      if (isGuestWorkout) return;
      try {
        const user = await authApi.getUser();
        if (user) {
          const history = await fetchWithRetry(() => workoutApi.getWorkoutHistory(user.id));
          const currentStreak = calculateStreak(history.map((h: any) => h.completed_at));
          setStreak(currentStreak);
        }
      } catch (e) {
        console.error("Error loading streak", e);
      }
    }
    loadStreak();
  }, [isGuestWorkout]);

  useEffect(() => {
    async function determineLevel() {
      if (isGuestWorkout) return;
      try {
        const u = await authApi.getUser();
        if (u) {
          const history = await fetchWithRetry(() => workoutApi.getWorkoutHistory(u.id));
          const count = history.length;
          if (count < 10) setUserLevel('BEGINNER');
          else if (count < 40) setUserLevel('INTERMEDIATE');
          else setUserLevel('ADVANCED');
          log("[LEVEL_DETECTED]", { count, level: count < 10 ? 'BEGINNER' : count < 40 ? 'INTERMEDIATE' : 'ADVANCED' });
        }
      } catch (e) {
        console.error("Error determining level", e);
      }
    }
    determineLevel();
  }, [isGuestWorkout]);

  const log = (msg: string, data?: any) => {
    if (process.env.NODE_ENV === "development") {
      console.log(`[WorkoutPlayer] ${msg}`, data || "");
    }
  };

  const rollbackToSet = (idx: number) => {
    log("[SET_ROLLBACK] Reverting to set", { idx });
    setCurrentSet(idx + 1);
    setIsResting(false);
    setRestOvertime(0);
    setPendingSetToComplete(null);
    hasTriggeredRef.current = false;
    isAdvancingRef.current = false;
    setIsTransitioning(false);
    
    // Remove completion for this set and all subsequent sets in this exercise
    setCompletedSetIndices(prev => {
      const next = new Set(prev);
      for (let i = idx; i < (currentEx?.sets_json?.length || 0); i++) {
        next.delete(i);
      }
      return next;
    });
  };

  const handleAdjustTimer = (delta: number) => {
    const now = Date.now();
    const visibleSeconds = Math.max(0, timeLeft);
    const adjustedRemaining = adjustRestSeconds(visibleSeconds, delta);
    if (adjustedRemaining > 0) {
      hasTriggeredRef.current = false;
      if (!isResting) setIsResting(true);
      restEndTimestampRef.current = restEndAt(now, adjustedRemaining);
    } else {
      restEndTimestampRef.current = null;
    }
    setTimeLeft(adjustedRemaining);

    const exerciseIndex = currentIndexRef.current;
    const storeExercises = useWorkoutStore.getState().exercises;
    const liveExercise = storeExercises[exerciseIndex] || currentEx;

    if (repeatUpcomingSeries && delta !== 0 && liveExercise) {
      const firstUpcomingSetIndex = Math.max(0, currentSetRef.current);
      const upcomingSet = liveExercise.sets_json?.[firstUpcomingSetIndex] ?? liveExercise.sets_json?.[0];
      const currentBaseRest = Number(upcomingSet?.rest_time ?? liveExercise.rest_time ?? 60);
      const nextBaseRest = Math.max(10, Math.min(600, currentBaseRest + delta));
      const appliedDelta = nextBaseRest - currentBaseRest;

      const protectedSeries = new Set(completedSetIndices);
      if (pendingSetToComplete !== null) protectedSeries.add(pendingSetToComplete);
      const canRepeatRest = (idx: number) => idx >= firstUpcomingSetIndex && !protectedSeries.has(idx);
      if (appliedDelta !== 0 && liveExercise.sets_json?.some((_, idx) => canRepeatRest(idx))) {
        // While resting after set N, currentSet is still N (1-based). Therefore
        // zero-based indexes >= currentSet are upcoming sets.

        setActiveSetsData(prev => prev.map((set, idx) =>
          canRepeatRest(idx) ? { ...set, rest_time: nextBaseRest } : set
        ));

        setWorkoutPerformance(prev => {
          const existing = prev[exerciseIndex];
          if (!existing) return prev;
          return {
            ...prev,
            [exerciseIndex]: existing.map((set: any, idx: number) =>
              canRepeatRest(idx) ? { ...set, rest_time: nextBaseRest } : set
            )
          };
        });

        const updatedExercises = storeExercises.map((exercise, idx) => {
          if (idx !== exerciseIndex) return exercise;
          return {
            ...exercise,
            sets_json: (exercise.sets_json || []).map((set: any, setIdx: number) =>
              canRepeatRest(setIdx) ? { ...set, rest_time: nextBaseRest } : set
            )
          };
        });
        useWorkoutStore.setState({ exercises: updatedExercises } as any);
        if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

        log('[REST_DEFAULT_ADJUSTED]', {
          exerciseId: liveExercise.exercise_id,
          previousRest: currentBaseRest,
          nextRest: nextBaseRest,
          firstUpcomingSetIndex
        });
      }
    }

    if (adjustedRemaining === 0 && visibleSeconds > 0) {
      log('[REST_SKIPPED] Timer adjusted to 0');
    }
  };

  // Smart Footer Logic
  const [isFooterVisible, setIsFooterVisible] = useState(true);
  const [isInputFocused, setIsInputFocused] = useState(false);
  const lastScrollY = useRef(0);
  const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Background Sync / Interrupt Resilience
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Save current timestamp if resting
        if (isResting) {
          localStorage.setItem(`workout_rest_start_${workoutId}`, Date.now().toString());
          localStorage.setItem(`workout_rest_time_left_${workoutId}`, timeLeft.toString());
        }
        // Save overall progress
        if (!isGuestWorkout && user && workoutId && historyId && canWritePartialSession(sessionClosedRef.current)) {
          workoutApi.upsertPartialSession(
            user.id, 
            workoutId, 
            historyId, 
            new Date().toISOString()
          ).catch(console.error);
        }
      } else {
        // Returned to app
        const restStart = localStorage.getItem(`workout_rest_start_${workoutId}`);
        const restTimeLeft = localStorage.getItem(`workout_rest_time_left_${workoutId}`);
        
        if (isResting && restStart && restTimeLeft) {
          const elapsed = Math.floor((Date.now() - parseInt(restStart)) / 1000);
          const newTimeLeft = Math.max(0, parseInt(restTimeLeft) - elapsed);
          setTimeLeft(newTimeLeft);
        }
        
        localStorage.removeItem(`workout_rest_start_${workoutId}`);
        localStorage.removeItem(`workout_rest_time_left_${workoutId}`);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isResting, timeLeft, user, workoutId, historyId, isGuestWorkout]);

  // Debounced Auto-Save of progress
  useEffect(() => {
    const timer = setTimeout(() => {
      // Don't auto-save if we are already finishing the workout to avoid locks
      if (!isGuestWorkout && user && historyId && activeSetsData.length > 0 && !finishing && !isWorkoutComplete && canWritePartialSession(sessionClosedRef.current)) {
        workoutApi.updatePartialSession(historyId, currentIndex, currentSet).catch(err => {
          // Silent log for auto-saves to not interrupt user
          console.warn("[AUTO-SAVE] Failed", err);
        });
      }
    }, 2000); // Increased debounce to 2s
    return () => clearTimeout(timer);
  }, [activeSetsData, currentIndex, currentSet, historyId, user, finishing, isWorkoutComplete, isGuestWorkout]);

  // Intensity Levels
  const getIntensity = () => {
    const currentRPE = activeSetsData[currentSet - 1]?.rpe || 0;
    if (currentRPE >= 8 || currentSet > 2) return 'HIGH';
    if (currentSet === 1 && currentRPE < 6) return 'LOW';
    return 'MEDIUM';
  };
  const intensity = getIntensity();
  
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const currentScrollY = e.currentTarget.scrollTop;
    const maxScroll = e.currentTarget.scrollHeight - e.currentTarget.clientHeight;
    
    // Always show if at top or bottom
    if (currentScrollY < 20 || currentScrollY >= maxScroll - 20) {
      setIsFooterVisible(true);
    } else if (Math.abs(currentScrollY - lastScrollY.current) > 10) {
      if (currentScrollY > lastScrollY.current) {
        setIsFooterVisible(false);
      } else {
        setIsFooterVisible(true);
      }
    }
    
    lastScrollY.current = currentScrollY;

    // Show after stopping
    if (scrollTimeout.current) clearTimeout(scrollTimeout.current);
    scrollTimeout.current = setTimeout(() => {
      setIsFooterVisible(true);
    }, 600);
  };

  // Auto-scroll refs
  const setRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const vibratedAlert5s = useRef(false);
  const footerRef = useRef<HTMLDivElement>(null);
  const [footerHeight, setFooterHeight] = useState(215);

  useEffect(() => {
    // Initialize audio for timer
    audioRef.current = new Audio("https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3");
  }, []);

  // Data Loading
  const playerQuery = useSmartQuery(`workout_init_${workoutId}`, async () => {
    if (isGuestWorkout) {
      const workout = getGuestWorkout(workoutId);
      if (!workout) throw new Error('Ficha local não encontrada.');
      const validation = validateGuestWorkoutSession(workoutId);
      const sessionData = getOrCreateGuestWorkoutSession(workoutId);
      const localExercises = readGuestWorkoutTemp(workoutId);
      const baseExercises = (workout.exercises || []).map((exercise: any) => ({
        ...exercise,
        exercise_name: exercise.exercise_name || exercise.exercise_name_snapshot,
        order: exercise.sort_order,
      }));
      let exercisesToUse = baseExercises;
      if (Array.isArray(localExercises) && localExercises.length > 0) exercisesToUse = localExercises;
      return {
        exercises: exercisesToUse,
        originalExercises: baseExercises,
        ownerId:GUEST_USER_ID,
        recoveryReset: validation.reset,
        resolvedWorkoutId: workout.id,
        resolvedFolderId: workout.folder_id || workout.workout_folder_id,
        ...sessionData,
      };
    }
    const user = await authApi.getUser();
    if (!user) throw new Error("Usuário não autenticado");

    const { category, exercises: loadedExercises, partialSession, offlineFallback } = await workoutApi.getWorkoutInitData(workoutId, user.id);

    let sessionData;
    const activeStore=useWorkoutStore.getState();
    const localId=activeStore.currentWorkoutId===workoutId&&activeStore.historyId?{workoutId,historyId:activeStore.historyId,ownerId:user.id}:null;
    const localRecord=localId?readRecoveryRecord(localStorage,localId):null;
    if (offlineFallback && localId && verifiedRecoverySnapshot(localRecord,localId) && activeStore.startTime) {
      sessionData={historyId:localId.historyId,startTime:activeStore.startTime,currentIndex:activeStore.currentIndex,currentSet:activeStore.currentSet};
    } else if (offlineFallback) {
      throw new Error('Conecte-se para validar a sessão: não há estado local confirmado desta conta.');
    } else if (partialSession && partialSession.history_id) {
      if(partialSession.user_id&&partialSession.user_id!==user.id)throw new Error('Sessão de outra conta indisponível.');
      sessionData = workoutEngine.initializeSession(partialSession, null);
    } else {
      if(offlineFallback || !navigator.onLine)throw new Error('Conecte-se para confirmar a sessão antes de iniciar outra.');
      const newHistory = await workoutApi.startWorkoutHistory(user.id, workoutId, category?.name || 'Treino');
      sessionData = workoutEngine.initializeSession(null, newHistory);
      await workoutApi.upsertPartialSession(user.id, workoutId, sessionData.historyId, new Date(sessionData.startTime).toISOString());
    }

    let exercisesToUse = loadedExercises;
    const tempKey = `workout_session_temp_${workoutId}`;
    const localSaved = localStorage.getItem(tempKey);
    if (localSaved) {
      try {
        const parsed = JSON.parse(localSaved);
        if (parsed && Array.isArray(parsed) && parsed.length > 0) {
          exercisesToUse = parsed;
        }
      } catch (e) {
        console.warn("Failed to load pre-planned exercises", e);
      }
    }

    return {
      exercises: exercisesToUse,
      originalExercises: loadedExercises,
      ownerId:user.id,
      ...sessionData
    };
  }, { revalidateOnFocus: false });

  const { status: queryStatus, isFetching, refresh } = playerQuery;

  useEffect(() => {
    // Consolidated height observer for footer to ensure scroll padding is always accurate
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const height = Math.max(entry.target.clientHeight, entry.target.scrollHeight);
        if (height > 0) {
          setFooterHeight(height);
        }
      }
    });

    const currentFooter = footerRef.current;
    if (currentFooter) {
      observer.observe(currentFooter);
    }

    // Default height if observer hasn't run yet or returned 0
    return () => {
      if (currentFooter) {
        observer.unobserve(currentFooter);
      }
      observer.disconnect();
    };
  }, [playerQuery.status]); // Re-run when status changes as footer might be newly rendered

  // Sync Store with Query Data
  useEffect(() => {
    if (playerQuery.data && playerQuery.data.historyId
      && (!isGuestWorkout || (playerQuery.data as any).resolvedWorkoutId === workoutId)) {
      if ((playerQuery.data as any).recoveryReset) {
        showSuccess('Sessão anterior incompatível foi limpa. Seu plano permanece intacto.');
      }
      if(!user?.id)return;
      if(playerQuery.data.ownerId!==user.id){
        cacheStore.clear('workout_init_'+workoutId);
        void playerQuery.refresh();
        return;
      }
      const currentStore = useWorkoutStore.getState();
      const identity={workoutId,historyId:playerQuery.data.historyId,ownerId:user.id};
      const record=readRecoveryRecord(localStorage,identity);
      // The server returns the original template; row identity is NOT required
      // to match it. The confirmed workout+history identifies this active list.
      const hasActiveSession=currentStore.currentWorkoutId===workoutId
        && currentStore.historyId===identity.historyId
        && validRecoveryRows(currentStore.exercises,workoutId)
        && !(playerQuery.data as any).recoveryReset;
      const snapshot=verifiedRecoverySnapshot(record,identity)?record:null;
      const activeRows=hasActiveSession?currentStore.exercises:snapshot?.exerciseSnapshot||playerQuery.data.exercises;
      setWorkout({
        id:workoutId,exercises:activeRows,historyId:identity.historyId,startTime:playerQuery.data.startTime,
        currentIndex:hasActiveSession?currentStore.currentIndex:snapshot?.currentIndex??playerQuery.data.currentIndex,
        currentSet:hasActiveSession?currentStore.currentSet:snapshot?.currentSet??playerQuery.data.currentSet,
      });
      if(initializedHistory&&initializedHistory!==identity.historyId){
        setIsSessionReady(false);setIsHydrating(true);setLastCompletion(null);setPreviousSet(null);setIsResting(false);setPendingSetToComplete(null);
      }
      setInitializedHistory(identity.historyId);
      if (playerQuery.data.originalExercises) {
        if(isSessionOrderChanged(playerQuery.data.originalExercises,activeRows))prepOrderOnlyRef.current=true;
        setOriginalExercises(playerQuery.data.originalExercises);
      }
    } else if (playerQuery.data && !playerQuery.data.historyId) {
      playerQuery.refresh();
    }
  }, [playerQuery.data, workoutId, setWorkout,user?.id]);

  const currentEx = useMemo(() => initializedHistory===historyId&&isSessionReady&&user?.id ? (exercises && exercises[currentIndex]) || null : null, [exercises, currentIndex, initializedHistory, historyId, isSessionReady, user?.id]);
  const currentLastSet = useMemo(() => {
    if (!currentEx?.exercise_id) return null;
    const cached = logsByExerciseId.current.get(currentEx.exercise_id);
    if (!cached || cached.exercise_id !== currentEx.exercise_id) return null;
    return { weight: Number(cached.weight), reps: Number(cached.reps), rpe: Number(cached.rpe ?? 8), rest_time: cached.rest_time };
  }, [currentEx?.exercise_id, prefillRevision]);
  const nextEx = useMemo(() => (exercises && exercises[currentIndex + 1]) || null, [exercises, currentIndex]);

  const biologicalState = useMemo(() => {
    const currentSetsHighRpe = activeSetsData.some((s: any) => s.rpe >= 9);
    const completedWithLowReps = Array.from(completedSetIndices).some((idx) => {
      const perf = activeSetsData[idx];
      const targetReps = parseInt(currentEx?.sets_json?.[idx]?.reps as string) || 10;
      return perf ? perf.reps < targetReps - 2 : false;
    });

    if (anomalyDetected || completedWithLowReps) {
      return "OVERREACH";
    }
    if (fatigueDetected || currentSetsHighRpe || workoutDuration > 1500) {
      return "FATIGUE";
    }
    return "RECOVERY";
  }, [fatigueDetected, anomalyDetected, activeSetsData, completedSetIndices, currentEx, workoutDuration]);

  const liveTelemetry = useMemo(() => {
    let totalVolume = 0;
    let completedSetsCount = 0;
    let rpeSum = 0;
    let highestWeight = 0;
    const performance = { ...workoutPerformance, [currentIndex]: activeSetsData };
    const confirmed = {
      ...completedSetsByExercise,
      [currentIndex]: confirmedSetIndexes(completedSetIndices, activeSetsData.length),
    };

    Object.entries(performance).forEach(([exIdx, sets]: [string, any]) => {
      if (!Array.isArray(sets)) return;
      const done = new Set(confirmed[Number(exIdx)] || []);
      sets.forEach((set: any, setIndex: number) => {
        if (!done.has(setIndex)) return;
        const weight = Number(set.weight);
        const reps = Number(set.reps);
        if (weight > 0 && reps > 0) {
          totalVolume += weight * reps;
          completedSetsCount++;
          rpeSum += Number(set.rpe) || 8;
          if (weight > highestWeight) highestWeight = weight;
        }
      });
    });

    const averageRpe = completedSetsCount > 0 ? (rpeSum / completedSetsCount).toFixed(1) : "0.0";
    return {
      volume: totalVolume,
      avgRpe: averageRpe,
      completedCount: completedSetsCount,
      overload: highestWeight > 0 ? "+2.5%" : "Estável"
    };
  }, [workoutPerformance, activeSetsData, completedSetIndices, completedSetsByExercise, currentIndex]);

  const sessionDiff = useMemo(
    () => computeSessionExerciseDiff(originalExercises, prepOrderOnlyRef.current?preserveTemplateOrder(exercises,originalExercises.map(ex=>ex.id)):exercises),
    [originalExercises, exercises],
  );

  const incompleteSummary = useMemo(() => {
    const completedMap: Record<number, Set<number>> = { ...completedSetsByExercise, [currentIndex]: completedSetIndices };
    return computeWorkoutCompletionSummary(exercises, completedMap);
  }, [exercises, completedSetsByExercise, currentIndex, completedSetIndices]);

  // Failsafe & Consistency Guard
  useEffect(() => {
    if (!exercises || exercises.length === 0) return;
    
    // Recovery: Ensure current index and set are within valid ranges
    if (currentIndex >= exercises.length) {
      log("[FAILSAFE] Index out of bounds, resetting", { currentIndex });
      setCurrentIndex(exercises.length - 1);
    }
    
    const ex = exercises[currentIndex];
    const maxSets = ex?.sets_json?.length || 1;
    if (currentSet > maxSets) {
       log("[FAILSAFE] Set out of bounds, resetting", { currentSet, maxSets });
       setCurrentSet(maxSets);
    }

    // Integrity: Ensure completed sets don't have gaps (optional but requested)
    // We strictly control this via advanceWorkout and rollbackToSet, 
    // but we can monitor it here if needed.
  }, [currentIndex, currentSet, exercises]);

  // Timers
  useEffect(() => {
    if (!startTime || isFinished || naturalFinishPending) return;
    const interval = setInterval(() => {
      setWorkoutDuration(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime, isFinished,naturalFinishPending]);

  // Subtle Beep Helper
  const playTimerBeep = (isTerminal = false) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(isTerminal ? 880 : 440, audioCtx.currentTime);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) { /* Ignore audio errors */ }
  };

  // STAGE EXERCISE DATA FOR THE NEXT WORKOUT SESSION
  // Database persistence happens only in handleApplyTemplateEvolution so that
  // "manter apenas para hoje" truly leaves the template unchanged.
  const promptAndSaveExerciseData = async (exObj: any, setsData: any[]) => {
    if (!exObj || !setsData || setsData.length === 0) return;

    const firstSet = setsData[0] || {
      weight: exObj.weight || 0,
      reps: parseInt(exObj.reps) || 10,
      rpe: exObj.default_rpe || 8
    };
    const setsJsonList = setsData.map((s) => ({
      reps: String(s.reps),
      weight: Number(s.weight),
      rest_time: Number(s.rest_time || exObj.rest_time || 60),
      type: s.type || SetType.NORMAL,
      rpe: Number(s.rpe || 8)
    }));

    const currentExercises = exercisesRef.current;
    const updatedExercises = currentExercises.map(ex => {
      const sameRow = exObj.id && ex.id === exObj.id;
      const sameTransientExercise = !exObj.id && ex.exercise_id === exObj.exercise_id;
      if (!sameRow && !sameTransientExercise) return ex;
      return {
        ...ex,
        sets: setsData.length,
        weight: Number(firstSet.weight),
        reps: String(firstSet.reps),
        rest_time: Number(setsJsonList[0]?.rest_time ?? exObj.rest_time ?? 60),
        default_rpe: Number(firstSet.rpe || 8),
        sets_json: setsJsonList
      };
    });

    useWorkoutStore.setState({ exercises: updatedExercises } as any);
  };

  // CENTRALIZED PROGRESSION LOGIC
  const advanceWorkout = async (completedIdx: number) => {
    if (!currentEx || !historyId || isTransitioning || isAdvancingRef.current || isWorkoutComplete || undoBusyRef.current) return;
    
    log("[ADVANCE_WORKOUT] Start", { completedIdx });
    const exerciseBeingCompleted = currentIndexRef.current;
    const alreadyConfirmed = confirmedSetsRef.current[exerciseBeingCompleted] || [];
    if (!alreadyConfirmed.includes(completedIdx)) {
      confirmedSetsRef.current = {
        ...confirmedSetsRef.current,
        [exerciseBeingCompleted]: [...alreadyConfirmed, completedIdx],
      };
    }
    isAdvancingRef.current = true;
    setIsTransitioning(true);

    // 1. Mark as completed
    setCompletedSetIndices(prev => {
      const next = new Set(prev);
      next.add(completedIdx);
      return next;
    });
    setCompletedSetsByExercise(prev => {
      const exerciseIndex = currentIndexRef.current;
      const nextCompleted = new Set(prev[exerciseIndex] || []);
      nextCompleted.add(completedIdx);
      return { ...prev, [exerciseIndex]: nextCompleted };
    });
    
    // 2. Sound & Haptic
    playTimerBeep(true);
    if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);

    // 3. Persist actual rest duration before resetting rest state
    const actualRestSeconds = restStartedAtRef.current !== null
      ? Math.max(0, Math.round((Date.now() - restStartedAtRef.current) / 1000))
      : null;

    if (actualRestSeconds !== null) {
      const exerciseIndex = currentIndexRef.current;
      restActualBySetRef.current[`${exerciseIndex}:${completedIdx}`] = actualRestSeconds;
      const sourceSets = workoutPerformance[exerciseIndex] || activeSetsDataRef.current || [];
      setWorkoutPerformance(prev => {
        const latestSets = prev[exerciseIndex] || activeSetsDataRef.current || [];
        if (!latestSets[completedIdx]) return prev;
        const nextSets = [...latestSets];
        nextSets[completedIdx] = { ...nextSets[completedIdx], rest_time_actual: actualRestSeconds } as any;
        return { ...prev, [exerciseIndex]: nextSets };
      });

      const completedSet = sourceSets[completedIdx];
      if (!isGuestWorkout && completedSet) {
        const saved = await saveSet({
          history_id: historyId,
          user_id: user?.id,
          exercise_id: currentEx.exercise_id,
          set_number: completedIdx + 1,
          weight_achieved: Number(completedSet.weight),
          reps_achieved: Number(completedSet.reps),
          rpe: Number(completedSet.rpe ?? 8),
          set_type: (completedSet as any).type || SetType.NORMAL,
          client_id: setIdsRef.current.clientId(historyId, currentEx.exercise_id, completedIdx + 1),
          rest_time: Number((completedSet as any).rest_time ?? currentEx.rest_time ?? 60),
          rest_time_actual: actualRestSeconds,
        });
        if (!saved.success) showError(new Error('Não foi possível guardar o descanso desta série.'));
      }
    }

    restEndTimestampRef.current = null;
    setIsResting(false);
    setRestOvertime(0);
    hasTriggeredRef.current = false; // Prepare for next rest

    // 4. Determine next step using latest non-stale state refs
    const latestActiveSetsData = activeSetsDataRef.current;
    const latestCurrentSet = currentSetRef.current;
    const latestExercises = exercisesRef.current;
    const latestCurrentIndex = currentIndexRef.current;

    const setsTarget = latestActiveSetsData.length;
    const isLastSet = latestCurrentSet >= setsTarget;

    console.info('[SET_COMPLETION_DECISION]', {
      exerciseIndex: latestCurrentIndex,
      exerciseId: currentEx.exercise_id,
      currentSetIndex: latestCurrentSet - 1,
      currentSetNumber: latestCurrentSet,
      activeSetsLength: latestActiveSetsData.length,
      runtimeSetsLength: latestActiveSetsData.length,
      originalSetsLength: currentEx.sets_json?.length ?? 0,
      isLastRuntimeSet: isLastSet,
      decision: isLastSet
        ? 'ADVANCE_EXERCISE'
        : 'ADVANCE_SET'
    });

    let nextIndex = latestCurrentIndex;
    let nextSet = latestCurrentSet;

    if (isLastSet) {
      const latestExercise = exercisesRef.current[latestCurrentIndex] || currentEx;
      const normalizedRestSetsData = latestActiveSetsData.map((set: any) => ({ ...set, rest_time: set.rest_time ?? latestExercise.rest_time ?? 60 }));
      await promptAndSaveExerciseData(latestExercise, normalizedRestSetsData);

      if (latestCurrentIndex < latestExercises.length - 1) {
        log("[ADVANCE_WORKOUT] Next Exercise");
        showSuccess(`Excelente! ${currentEx.exercise_name} concluído.`);
        nextIndex = latestCurrentIndex + 1;
        nextSet = 1;
        setCurrentIndex(nextIndex);
        setCurrentSet(nextSet);
        setCompletedSetIndices(new Set()); 
      } else {
        log("[ADVANCE_WORKOUT] Workout Finished");
        finishDecisionAt.current=Date.now();
        try{localStorage.setItem('kyron:finish-choice:'+historyId,String(finishDecisionAt.current))}catch{/* in-memory choice remains */}
        setNaturalFinishPending(true);
        setShowExitModal(true);
      }
    } else {
      log("[ADVANCE_WORKOUT] Next Set");
      nextSet = latestCurrentSet + 1;
      setCurrentSet(nextSet);
    }

    // 5. Update Remote Session with correct non-stale next values
    if (!isGuestWorkout && canWritePartialSession(sessionClosedRef.current)) {
      workoutApi.updatePartialSession(historyId, nextIndex, nextSet).catch(console.error);
    }
    setPendingSetToComplete(null);

    // 6. Natural Delay for UI stability & Focus
    setTimeout(() => {
      setIsTransitioning(false);
      isAdvancingRef.current = false;
      log("[ADVANCE_WORKOUT] Transition Complete");
    }, isAdvanced ? 150 : 400); 
  };

  // Scroll handler
  useEffect(() => {
    const activeIdx = currentSet - 1;
    const activeRef = setRefs.current[activeIdx];
    
    if (activeRef && !isResting) {
      // Use requestAnimationFrame for a jitter-free scroll after layout paint
      requestAnimationFrame(() => {
        activeRef.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }, [currentSet, currentIndex, isResting]);

  useEffect(() => {
    if (!isResting) {
      vibratedAlert5s.current = false;
      return;
    }
    if (restEndTimestampRef.current == null && timeLeft > 0) {
      restEndTimestampRef.current = restEndAt(Date.now(), timeLeft);
    }
    const tick = () => {
      const remaining = remainingRestSeconds(restEndTimestampRef.current, Date.now());
      if (remaining > 0) hasTriggeredRef.current = false;
      setTimeLeft((current) => (current === remaining ? current : remaining));
    };
    tick();
    const interval = window.setInterval(tick, 200);
    return () => window.clearInterval(interval);
  }, [isResting]);

  useEffect(() => {
    if (!isResting || timeLeft <= 0 || timeLeft > 5) return;
    playTimerBeep(false);
    if ('vibrate' in navigator) navigator.vibrate(50);
  }, [isResting, timeLeft]);

  useEffect(() => {
    if (!isResting || timeLeft > 0) return;
    const advanceTimer = window.setTimeout(() => {
      if (hasTriggeredRef.current) return;
      if (remainingRestSeconds(restEndTimestampRef.current, Date.now()) > 0) return;
      hasTriggeredRef.current = true;
      if (pendingSetToComplete !== null) advanceWorkout(pendingSetToComplete);
    }, 1000);
    return () => window.clearTimeout(advanceTimer);
  }, [isResting, timeLeft, pendingSetToComplete]);

  // 1. Fetch History Effect - Independent of data initialization
  useEffect(() => {
    if (!currentEx?.exercise_id || isGuestWorkout) return;
    const fetchHistory = async () => {
      try {
        const [last, historical] = await Promise.all([
          workoutApi.getLastSet(currentEx.exercise_id),
          workoutApi.getHistoricalSets(currentEx.exercise_id, historyId || undefined)
        ]);

        const formattedLast: ExercisePerformanceLog | null = last ? {
          exercise_id: currentEx.exercise_id,
          weight: Number(last.weight_achieved),
          reps: Number(last.reps_achieved),
          rpe: Number(last.rpe ?? 8),
          rest_time: last.rest_time,
        } : null;
        noteExerciseLog(currentEx.exercise_id, formattedLast);
        const visibleLast = formattedLast
          ? { weight: formattedLast.weight, reps: formattedLast.reps, rpe: Number(formattedLast.rpe ?? 8) }
          : null;
        setLastSet(prev => {
          if (JSON.stringify(prev) === JSON.stringify(visibleLast)) return prev;
          return visibleLast;
        });
        
        setHistoricalSets(historical);
      } catch (err) {
        console.error("Error fetching exercise history:", err);
      }
    };
    fetchHistory();
  }, [currentEx?.exercise_id, historyId, isGuestWorkout]);

  const exercisePrefillIds = exercises.map((exercise) => exercise.exercise_id).filter(Boolean).join('|');
  useEffect(() => {
    if (isGuestWorkout || !exercisePrefillIds) return;
    let cancelled = false;
    const ids = [...new Set(exercisePrefillIds.split('|'))];
    (async () => {
      try {
        const user = await authApi.getUser();
        if (user && !cancelled) {
          const prescriptions = await workoutApi.listExercisePrescriptions(user.id);
          if (!cancelled) {
            for (const row of prescriptions) {
              prescriptionByExerciseId.current.set(row.exercise_id, Array.isArray(row.sets_json) ? row.sets_json as PrefillSet[] : null);
            }
          }
        }
      } catch (error) {
        console.warn('[prefill] prescrições indisponíveis', error);
      }
      await Promise.all(ids.map(async (exerciseId) => {
        if (sessionSetsByExerciseId.current.has(exerciseId)) return;
        try {
          const rows = await workoutApi.getLastSessionSets(exerciseId);
          if (cancelled) return;
          const sets: ExercisePerformanceLog[] = rows.map((row) => ({
            exercise_id: exerciseId,
            history_id: row.history_id,
            set_number: row.set_number,
            weight: Number(row.weight_achieved),
            reps: Number(row.reps_achieved),
            rpe: Number(row.rpe ?? 8),
            rest_time: row.rest_time_actual,
            created_at: row.created_at,
          }));
          sessionSetsByExerciseId.current.set(exerciseId, sets);
          const newest = [...sets].sort((a, b) => Number(b.set_number || 0) - Number(a.set_number || 0))[0] || null;
          logsByExerciseId.current.set(exerciseId, newest);
        } catch {
          if (!cancelled) {
            sessionSetsByExerciseId.current.set(exerciseId, []);
            logsByExerciseId.current.set(exerciseId, null);
          }
        }
      }));
      if (!cancelled) setPrefillRevision((value) => value + 1);
    })();
    return () => { cancelled = true; };
  }, [exercisePrefillIds, isGuestWorkout]);

  // Preloading engine for next exercise: prefetch image and cached data
  useEffect(() => {
    if (!exercises || currentIndex >= exercises.length - 1) return;
    const nextEx = exercises[currentIndex + 1];
    if (nextEx) {
      // 1. Preload image
      const imgSrc = nextEx.exercise_image || (nextEx as any).image_url;
      if (imgSrc) {
        const img = new Image();
        img.src = imgSrc;
      }
      // 2. Preload data
      if (!isGuestWorkout && nextEx.exercise_image) {
        const upcoming = new Image();
        upcoming.src = nextEx.exercise_image;
      }
    }
  }, [currentIndex, exercises, historyId, isGuestWorkout]);

  // 2. Initialize Sets Data Effect - Only run on major context changes (exercise, index, hydration)
  const lastInitializedIdx = useRef<number | null>(null);
  const comparisonHistory = useExerciseComparisonHistory({
    exerciseId:currentEx?.exercise_id, historyId, userId:user?.id, guest:isGuestWorkout,
  }, playerVariant==='classic');
  const comparisonReady = isSessionReady && !isHydrating && lastInitializedIdx.current===currentIndex;
  const todayComparisonSets = comparisonReady ? completedExerciseSets(activeSetsData, completedSetIndices) : [];
  const [volumeDraft,setVolumeDraft]=useState<{key:string;weight:string;reps:string}|null>(null);
  // The rest timer still belongs to the just-completed series. Never include
  // the upcoming set's editable load as completed volume during recovery.
  const volumeKey=historyId+':'+currentEx?.exercise_id+':'+currentIndex+':'+currentSet;
  useEffect(()=>{setVolumeDraft(null)},[volumeKey,playerVariant]);
  const currentVolumeSet=activeSetsData[currentSet-1];
  const currentVolumeConfirmed=completedSetIndices.has(currentSet-1)||pendingSetToComplete===currentSet-1;
  const currentVolumeData=comparisonReady&&currentVolumeSet?cumulativeSetVolume(
    todayComparisonSets,comparisonHistory.sessions[0]?.sets??[],currentSet,
    currentVolumeConfirmed?undefined:volumeDraft?.key===volumeKey?volumeDraft:{weight:String(currentVolumeSet.weight),reps:String(currentVolumeSet.reps)},
  ):null;
  const updateVolumeDraft=(draft:{weight:string;reps:string}|null)=>setVolumeDraft(draft?{key:volumeKey,...draft}:null);


  useEffect(() => {
    if (!currentEx || isHydrating || !isSessionReady) return;

    // PROTECTION: Prevent infinite re-initialization loops
    // Only initialize if we changed index (exercise) or if we have no data at all
    const hasData = activeSetsData && activeSetsData.length > 0;
    const isNewIndex = lastInitializedIdx.current !== currentIndex;

    const exerciseId = currentEx.exercise_id;
    const manualKey = currentEx.id || exerciseId || String(currentIndex);
    const edited = (manuallyEditedFields.current[manualKey]?.size || 0) > 0;
    const completedHere = new Set<number>([
      ...(completedSetsByExercise[currentIndex] || []),
      ...(completedSetIndices || []),
    ]);
    const touched = edited || completedHere.size > 0;
    const logKnown = isGuestWorkout || sessionSetsByExerciseId.current.has(exerciseId);
    const sessionSets = logKnown ? (sessionSetsByExerciseId.current.get(exerciseId) || []) : [];
    const prescription = prescriptionByExerciseId.current.get(exerciseId) || null;
    const token = !logKnown ? 'pending' : sessionSets.length
      ? sessionSets.map((set) => `${set.set_number}:${set.weight}x${set.reps}`).join('|')
      : (prescription ? 'rx' : 'none');
    const applyKey = `${currentIndex}:${exerciseId}:${token}:${touched ? 'kept' : 'prefill'}`;

    let nextSets: { id?: string, weight: number, reps: number, rpe: number, type?: SetType, rest_time?: number }[] = [];

    // Séries já feitas ficam. O resto nasce da prescrição deste exercise_id,
    // com o último log desse mesmo id — nunca o do exercício ao lado.
    if (touched && workoutPerformance[currentIndex] && workoutPerformance[currentIndex].length > 0) {
      nextSets = workoutPerformance[currentIndex].map((s, idx) => {
        const origSet = currentEx.sets_json?.[idx];
        return {
          id: s.id || `${currentIndex}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
          weight: s.weight,
          reps: s.reps,
          rpe: s.rpe,
          type: (s as any).type || origSet?.type || SetType.NORMAL,
          rest_time: (s as any).rest_time || origSet?.rest_time || currentEx.rest_time || 60,
          rest_time_actual: (s as any).rest_time_actual
        };
      });
    } else {
      const filled = prefillExercise(currentEx, sessionSets, prescription);
      nextSets = (filled.length ? filled : ownPrescriptionSets(currentEx)).map((set, idx) => ({
        id: `${currentIndex}_${idx}_${Math.random().toString(36).substring(2, 7)}`,
        weight: Number(set.weight ?? 0),
        reps: Number(set.reps ?? 0),
        rpe: Number(set.rpe ?? currentEx.default_rpe ?? 8),
        type: (set.type as SetType) || SetType.NORMAL,
        rest_time: Number(set.rest_time ?? currentEx.rest_time ?? 60),
      }));
    }

    if (!isNewIndex && hasData && appliedPrefillKey.current === applyKey) {
      log("[INIT] Already initialized for this index, skipping re-init");
      return;
    }
    appliedPrefillKey.current = applyKey;

    // PROTECTIVE CHECK: Only update state if data has actually changed OR we are changing exercises
    setActiveSetsData(prev => {
      if (prev.length === nextSets.length && JSON.stringify(prev) === JSON.stringify(nextSets)) {
        log("[INIT] Data identical, preserving identity");
        lastInitializedIdx.current = currentIndex;
        return prev;
      }
      log("[INIT] Setting active sets for index", { currentIndex, sets: nextSets.length });
      lastInitializedIdx.current = currentIndex;
      return nextSets;
    });
  }, [currentIndex, currentEx?.exercise_id, currentLastSet, prefillRevision, isHydrating, isSessionReady, isGuestWorkout]);

  // Sync activeSetsData to workoutPerformance
  useEffect(() => {
    if (!isHydrating && isSessionReady && activeSetsData.length > 0 && currentEx && !isTransitioning) {
      setWorkoutPerformance(prev => {
        const current = prev[currentIndex];
        // If the data is already identical, don't update to avoid triggering dependent effects
        if (current && JSON.stringify(current) === JSON.stringify(activeSetsData)) {
          return prev;
        }
        return {
          ...prev,
          [currentIndex]: activeSetsData
        };
      });
    }
  }, [activeSetsData, currentIndex, currentEx?.exercise_id, isHydrating, isTransitioning,isSessionReady]);

  // Update a single set's data
  const manuallyEditedFields = useRef<Record<string, Set<string>>>({});
  const updateSetData = (idx: number, field: 'weight' | 'reps' | 'rpe' | 'rest_time' | 'type', value: any) => {
    if (completedSetIndices.has(idx) || pendingSetToComplete === idx || !activeSetsDataRef.current[idx]) return;
    let finalValue = value;
    if (field === 'weight') {
      let numericValue = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
      if (numericValue > 1000) numericValue = 1000;
      finalValue = isNaN(numericValue) ? 0 : numericValue;
    } else if (field === 'reps') {
      let numericValue = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
      if (numericValue > 500) numericValue = 500;
      finalValue = isNaN(numericValue) ? 0 : numericValue;
    } else if (field === 'rpe') {
      let numericValue = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
      if (numericValue < 1 || numericValue > 10) numericValue = 8;
      finalValue = isNaN(numericValue) ? 8 : numericValue;
    } else if (field === 'rest_time') {
      let numericValue = typeof value === 'string' ? parseInt(value) : value;
      finalValue = isNaN(numericValue) ? 60 : numericValue;
    }

    if (Object.is((activeSetsDataRef.current[idx] as Record<string, unknown>)[field], finalValue)) return;

    const key = currentEx?.id || currentEx?.exercise_id || String(currentIndex);
    const manual = manuallyEditedFields.current[key] ||= new Set<string>();
    const updatedActiveSets = editAndReplicate(activeSetsDataRef.current, idx, field, finalValue, manual, new Set([...completedSetIndices, ...(pendingSetToComplete !== null ? [pendingSetToComplete] : [])]), repeatUpcomingSeries);
    activeSetsDataRef.current = updatedActiveSets;
    setActiveSetsData(updatedActiveSets);
    setWorkoutPerformance(prev => ({ ...prev, [currentIndex]: updatedActiveSets }));

    // 3. Update the Zustand exercises store
    if (currentEx) {
      const updatedExercises = [...exercises];
      const target = updatedExercises[currentIndex];
      if (target) {
        const origSets = target.sets_json || [];
        const updatedSetsJson = updatedActiveSets.map((s, sIdx) => ({
          ...origSets[sIdx],
          reps: String(s.reps),
          weight: Number(s.weight),
          rest_time: Number(s.rest_time ?? origSets[sIdx]?.rest_time ?? target.rest_time ?? 60),
          rpe: Number(s.rpe || origSets[sIdx]?.rpe || 8),
          type: s.type || origSets[sIdx]?.type || SetType.NORMAL
        }));

        updatedExercises[currentIndex] = {
          ...target,
          sets: updatedSetsJson.length,
          sets_json: updatedSetsJson
        };
        useWorkoutStore.setState({ exercises: updatedExercises } as any);
        if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);
      }
    }

    // Anomaly detection
    if (field === 'weight' && idx === idx && historicalSets.length > 0) {
      const histSet = historicalSets.find(s => s.set_number === idx + 1) || historicalSets[0];
      const numericVal = Number(finalValue);
      if (numericVal > histSet.weight_achieved * 1.5 && numericVal > histSet.weight_achieved + 20) {
        log("[ANOMALY] Huge weight increase detected", { from: histSet.weight_achieved, to: numericVal });
        setAnomalyDetected(true);
      } else {
        setAnomalyDetected(false);
      }
    }
  };

  const handleAddSet = () => {
    const lastData = activeSetsData[activeSetsData.length - 1] || { weight: currentEx?.weight || 0, reps: parseInt(currentEx?.reps) || 10, rpe: 8, rest_time: currentEx?.rest_time || 60, type: SetType.NORMAL };
    
    const newSetId = `${currentIndex}_${activeSetsData.length}_${Math.random().toString(36).substring(2, 7)}`;
    const newSet = {
      id: newSetId,
      weight: lastData.weight,
      reps: lastData.reps,
      rpe: lastData.rpe || 8,
      rest_time: lastData.rest_time || currentEx?.rest_time || 60,
      type: lastData.type || SetType.NORMAL
    };

    const updatedActiveSets = [...activeSetsData, newSet];
    setActiveSetsData(previous => {
      const updated = [...previous, newSet];
      activeSetsDataRef.current = updated;
      return updated;
    });

    setWorkoutPerformance(prev => ({
      ...prev,
      [currentIndex]: updatedActiveSets
    }));

    if (currentEx) {
      const updatedExercises = [...exercises];
      const target = updatedExercises[currentIndex];
      if (target) {
        const origSets = target.sets_json || [];
        const updatedSetsJson = updatedActiveSets.map((s, sIdx) => ({
          reps: String(s.reps),
          weight: Number(s.weight),
          rest_time: Number(s.rest_time || target.rest_time || 60),
          rpe: Number(s.rpe || 8),
          type: s.type || origSets[sIdx]?.type || SetType.NORMAL
        }));

        updatedExercises[currentIndex] = {
          ...target,
          sets: updatedSetsJson.length,
          sets_json: updatedSetsJson
        };
        useWorkoutStore.setState({ exercises: updatedExercises } as any);
        if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);
      }
    }

    if ('vibrate' in navigator) navigator.vibrate([10, 30, 10]);
    const newSetIndex = updatedActiveSets.length - 1;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setRefs.current[newSetIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
  };

  const handleCompleteSet = async () => {
    if (saving || !currentEx || !historyId || isResting || completingSetRef.current || undoBusyRef.current) return;
    completingSetRef.current = true;
    
    const setIdx = currentSet - 1;
    if (completedSetIndices.has(setIdx)) {
      showError(new Error('Esta série já foi concluída. Avance ou reverta a série para editá-la.'));
      completingSetRef.current = false;
      return;
    }
    const currentSetData = activeSetsData[setIdx];
    if (!currentSetData) {
      completingSetRef.current = false;
      return;
    }

    // Only repeat an executed series into the pending ones when repetition is enabled.
    const replicatedSets = replicateCompletedSet(activeSetsData, setIdx, completedSetIndices, repeatUpcomingSeries);
    setLastCompletion({history:historyId,row:structuredClone(currentEx),index:currentIndex,setIndex:setIdx,sets:structuredClone(activeSetsData),setsAfter:structuredClone(replicatedSets),completed:[...completedSetIndices],previous:previousSet?structuredClone(previousSet):null});
    setActiveSetsData(replicatedSets);
    setWorkoutPerformance(previous => ({ ...previous, [currentIndex]: replicatedSets }));
    const updatedExercises = exercises.map((exercise, index) => index === currentIndex ? {
      ...exercise, sets_json: replicatedSets.map(set => ({ ...set, reps: String(set.reps) })),
    } : exercise);
    useWorkoutStore.setState({ exercises: updatedExercises } as any);
    if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updatedExercises);

    const { weight, reps, rpe } = currentSetData;
    const repsTarget = parseInt(currentEx.sets_json?.[setIdx]?.reps as string) || 10;
    
    const emotional = getEmotionalFeedback({
      current: currentSetData,
      lastSet: currentLastSet || undefined,
      previousSet: previousSet || undefined,
    });

    const decision = getNextSetDecision(
      { weight, repsDone: reps, repsTarget, rpe },
      currentLastSet || undefined
    );

    // ADAPTIVE REST TIMER
    let adaptiveRest = currentSetData.rest_time ?? currentEx.rest_time ?? 90;
    if (rpe >= 9) adaptiveRest += 15;
    if (previousSet && reps < previousSet.reps) adaptiveRest += 10;

    // PR MOMENT DETECTION
    const isPR = currentLastSet ? (weight > currentLastSet.weight || (weight === currentLastSet.weight && reps > currentLastSet.reps)) : false;
    if (isPR) {
      setShowPR(true);
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
      setTimeout(() => setShowPR(false), 2000);
    }

    // FATIGUE DETECTION
    if (previousSet && !isBeginner) {
       if (reps < previousSet.reps || rpe >= 9) {
          setFatigueDetected(true);
       } else {
          setFatigueDetected(false);
       }
    }

    // PREDICTIVE LOAD SUGGESTION (Intermediate & Advanced only)
    if (!isBeginner) {
      if (decision.action === 'increase') {
         setSuggestion(`Próxima: ${decision.nextWeight}kg ↑`);
      } else if (decision.action.startsWith('decrease')) {
         setSuggestion(`Próxima: ${decision.nextWeight}kg ↓`);
      } else {
         setSuggestion(null);
      }
    } else {
      setSuggestion(null);
    }

    // The set is confirmed now. Volume and the partial-finish count must not wait for the rest timer.
    setPendingSetToComplete(setIdx);
    setCompletedSetIndices(prev => {
      const next = new Set(prev);
      next.add(setIdx);
      return next;
    });
    setCompletedSetsByExercise(prev => {
      const nextCompleted = new Set(prev[currentIndex] || []);
      nextCompleted.add(setIdx);
      return { ...prev, [currentIndex]: nextCompleted };
    });
    if (!isAdvanced) {
      setFeedback(emotional);
      setTimeout(() => setFeedback(null), 3000);
    }
    setPreviousSet(currentSetData);

    // INITIATE REST
    const restStartedAt = Date.now();
    restStartedAtRef.current = restStartedAt;
    restEndTimestampRef.current = restStartedAt + adaptiveRest * 1000;
    setTimeLeft(adaptiveRest);
    setRestOvertime(0);
    setIsResting(true);
    
    if ('vibrate' in navigator) navigator.vibrate(30);

    // SAVE DATA (ASYNC)
    setSaving(true);
    try {
      if (!isGuestWorkout) {
        const saved = await saveSet({
          history_id: historyId,
          user_id: user?.id,
          exercise_id: currentEx.exercise_id,
          set_number: currentSet,
          weight_achieved: weight,
          reps_achieved: reps,
          rpe: rpe,
          set_type: SetType.NORMAL,
          client_id: setIdsRef.current.clientId(historyId, currentEx.exercise_id, currentSet),
          rest_time: Number(currentSetData?.rest_time ?? currentEx.rest_time ?? 60),
          notes: normalizeSetNote((currentSetData as any)?.note) || null,
        });
        if (!saved.success) throw new Error('Não foi possível guardar esta série.');
      }

      log("[SET_SAVED] Progress recorded");
    } catch (err) {
      log("[SET_SAVE_ERROR]", err);
      showError(err);
    } finally {
      setSaving(false);
      completingSetRef.current = false;
    }
  };

  const undoLastCompletion=async()=>{
    const last=lastCompletion;
    if(!last||last.history!==historyId||saving||isTransitioning||isAdvancingRef.current||undoBusyRef.current||finishing)return;
    const target=useWorkoutStore.getState().exercises.findIndex(row=>row.id===last.row.id&&row.exercise_id===last.row.exercise_id);
    if(target<0){showError(new Error('O exercício original não está mais na sessão.'));return;}
    const latestRow=useWorkoutStore.getState().exercises[target];
    const latestSets=target===currentIndex?activeSetsDataRef.current:(workoutPerformance[target]||[]);
    if(latestSets.length!==last.sets.length||latestRow.sets_json?.length!==last.sets.length){showError(new Error('As séries deste exercício foram reorganizadas. Não é seguro desfazer a conclusão anterior.'));return;}
    // Restore values changed by completion/replication, not edits the athlete made afterwards.
    const restoredData=latestSets.map((now,index)=>{
      const original=last.sets[index] as Record<string,unknown>, after=last.setsAfter[index] as Record<string,unknown>;
      const result={...now} as Record<string,unknown>;
      for(const key of Object.keys(original))if(Object.is(result[key],after[key]))result[key]=original[key];
      if(index===last.setIndex)delete result.rest_time_actual;
      return result as unknown as typeof last.sets[number];
    });
    undoBusyRef.current=true;setUndoBusy(true);
    try{
      if(!isGuestWorkout){
        if(!user?.id||!navigator.onLine||useAppStore.getState().isSyncing)throw new Error('Aguarde a conexão e a sincronização para desfazer esta série com segurança.');
        const snapshot=await offlineQueue.getSnapshot();
        const match=(item:any)=>item.payload?.history_id===last.history&&item.payload?.exercise_id===last.row.exercise_id&&Number(item.payload?.set_number)===last.setIndex+1;
        if(snapshot.queue.some(match)||snapshot.deadLetters.some(match))throw new Error('Esta série ainda aguarda sincronização. Resolva a pendência e tente desfazer novamente.');
        const result=await workoutApi.undoSetLog(last.history,user.id,last.row.exercise_id,last.setIndex+1);
        if(result.error)throw result.error;
      }
      const next=useWorkoutStore.getState().exercises.map((row,index)=>index===target?{...row,weight:restoredData[0]?.weight??last.row.weight,reps:String(restoredData[0]?.reps??last.row.reps),default_rpe:restoredData[0]?.rpe??last.row.default_rpe,sets_json:restoredData.map((set,i)=>({...last.row.sets_json?.[i],...set,reps:String(set.reps)}))}:row);
      useWorkoutStore.setState({exercises:next} as any);exercisesRef.current=next;
      if(isGuestWorkout)saveGuestWorkoutTemp(workoutId,next);
      const restored=new Set(last.completed);
      setWorkoutPerformance(prev=>({...prev,[target]:restoredData}));
      setCompletedSetsByExercise(prev=>({...prev,[target]:restored}));
      confirmedSetsRef.current={...confirmedSetsRef.current,[target]:(confirmedSetsRef.current[target]||[]).filter(i=>i!==last.setIndex)};
      delete restActualBySetRef.current[`${target}:${last.setIndex}`];
      activeSetsDataRef.current=restoredData;setActiveSetsData(restoredData);
      currentIndexRef.current=target;setCurrentIndex(target);
      currentSetRef.current=last.setIndex+1;setCurrentSet(last.setIndex+1);setCompletedSetIndices(restored);
      setPreviousSet(last.previous);setFeedback(null);setSuggestion(null);setShowPR(false);setFatigueDetected(false);
      restStartedAtRef.current=null;restEndTimestampRef.current=null;setTimeLeft(0);setRestOvertime(0);setIsResting(false);setPendingSetToComplete(null);
      hasTriggeredRef.current=false;isAdvancingRef.current=false;setIsTransitioning(false);
      setNaturalFinishPending(false);setShowExitModal(false);finishDecisionAt.current=null;
      try{localStorage.removeItem('kyron:finish-choice:'+last.history)}catch{}
      if(!isGuestWorkout&&canWritePartialSession(sessionClosedRef.current))await workoutApi.updatePartialSession(last.history,target,last.setIndex+1).catch(showError);
      setLastCompletion(null);showSuccess('Série desfeita. Você pode concluir novamente.');
    }catch(error){hasTriggeredRef.current=false;showError(error);}finally{undoBusyRef.current=false;setUndoBusy(false);}
  };

  const saveWorkoutExecution = async (histId: string, userId: string) => {
    log("[SAVE_WORKOUT_START]");
    
    // 1. Preparelogs for all completed exercises/sets
    const logs: any[] = [];
    const progressions: {exerciseId: string, weight: number, reps: number, rpe: number}[] = [];

    // Ensure we have the latest activeSetsData for the current exercise merged into the map
    const finalPerformance = {
      ...workoutPerformance,
      [currentIndex]: activeSetsData
    };

    Object.entries(finalPerformance).forEach(([exIdxStr, setsUntyped]) => {
      const exIdx = parseInt(exIdxStr);
      const ex = exercises[exIdx];
      if (!ex) return;
      
      const sets = setsUntyped as {weight: number, reps: number, rpe: number}[];
      const completedForExercise = new Set(confirmedSetIndexes([
        ...(confirmedSetsRef.current[exIdx] || []),
        ...Array.from<number>(completedSetsByExercise[exIdx] || new Set<number>()),
        ...(exIdx === currentIndex ? Array.from<number>(completedSetIndices) : []),
      ], sets.length));

      const completedPerformance: { set: {weight: number, reps: number, rpe: number}, setIdx: number }[] = [];
      sets.forEach((set, setIdx) => {
        if (!completedForExercise.has(setIdx)) return;
        if (set.reps > 0 || set.weight > 0) {
          logs.push({
            history_id: histId,
            user_id: userId,
            exercise_id: ex.exercise_id,
            set_number: setIdx + 1,
            weight_achieved: typeof set.weight === 'string' ? parseFloat(set.weight) : set.weight,
            reps_achieved: typeof set.reps === 'string' ? parseInt(set.reps) : set.reps,
            rpe: set.rpe,
            rest_time: Number((set as any).rest_time ?? ex.rest_time ?? 60),
            rest_time_actual: Number((set as any).rest_time_actual ?? restActualBySetRef.current[`${exIdx}:${setIdx}`] ?? 0) || null,
            set_type: (set as any).type || SetType.NORMAL,
            notes: normalizeSetNote((set as any).note) || null,
          });
          completedPerformance.push({ set, setIdx });
        }
      });

      if (completedPerformance.length > 0) {
        const lastSetVal = completedPerformance[completedPerformance.length - 1].set;
        if (lastSetVal.reps > 0) {
          progressions.push({
            exerciseId: ex.exercise_id,
            weight: typeof lastSetVal.weight === 'string' ? parseFloat(lastSetVal.weight) : lastSetVal.weight,
            reps: typeof lastSetVal.reps === 'string' ? parseInt(lastSetVal.reps) : lastSetVal.reps,
            rpe: lastSetVal.rpe
          });
        }
      }
    });

    removedExecution.current.forEach(({ exercise, sets }) => sets.forEach((set: any) => logs.push({ history_id: histId, user_id: userId, exercise_id: exercise.exercise_id, set_number: set.set_number, weight_achieved: Number(set.weight), reps_achieved: Number(set.reps), rpe: set.rpe, rest_time: set.rest_time || null, rest_time_actual: set.rest_time_actual || null, set_type: set.type || SetType.NORMAL })));
    if (logs.length === 0) {
      log("[SAVE_WORKOUT_EMPTY] No sets to save");
      return logs;
    }

    // 2. Database Write (Batch)
    try {
      for (const log of logs) {
        const client_id = setIdsRef.current.clientId(log.history_id, log.exercise_id, log.set_number);
        const { error } = await workoutApi.saveSetLog({ ...log, client_id, user_id: userId });
        if (error) throw error;
      }

      // 4. Save to Last Valid State Cache
      localStorage.setItem('last_valid_workout', JSON.stringify({
        historyId: histId,
        logs,
        timestamp: Date.now()
      }));

      setIsSavedSuccessfully(true);
      setTimeout(() => setIsSavedSuccessfully(false), 3000);

      // 5. Update global progressions (Critical)
      try {
        await workoutApi.updateProgressionFromLogs(userId, histId);
        log("[PROGRESSIONS_UPDATE_SUCCESS]");
      } catch (err) {
        log("[PROGRESSIONS_UPDATE_FAIL]", err);
      }

      log("[SAVE_WORKOUT_SUCCESS]");
      return logs;
    } catch (err) {
      log("[SAVE_WORKOUT_ERROR]", err);
      throw err;
    }
  };

  useEffect(()=>{
    if(!historyId||!isSessionReady||isHydrating||isFinished||showEvolutionModal||sessionClosedRef.current)return;
    try{
      const pending=Number(localStorage.getItem('kyron:finish-choice:'+historyId));
      if(Number.isFinite(pending)&&pending>0){finishDecisionAt.current=pending;setNaturalFinishPending(true);setShowExitModal(true)}
    }catch{/* no recovery marker */}
  },[historyId,isSessionReady,isHydrating,isFinished,showEvolutionModal]);

  const finishWorkout = async (isSuccess: boolean, completedNaturally = false, forcePartial = false) => {
    sessionClosedRef.current = true;

    const currentStore = useWorkoutStore.getState();
    const currentHistoryId = currentStore.historyId;
    const currentStartTime = currentStore.startTime;

    if (!currentHistoryId) {
      sessionClosedRef.current=false;
      showError(new Error("Sessão não encontrada."));
      return;
    }
    
    const endedAt=finishDecisionAt.current??Date.now();
    let resolved=false;
    setFinishing(true);
    try {
      if (isGuestWorkout) {
        const finalDuration = Math.round((endedAt - (currentStartTime || endedAt)) / 60000);
        if (isSuccess) {
          const completionMap = { ...completedSetsByExercise, [currentIndex]: completedSetIndices };
          const localPerformance = Object.fromEntries(Object.entries({
            ...workoutPerformance,
            [currentIndex]: activeSetsData,
          }).map(([exerciseIndex, sets]: [string, any]) => {
            const completed = completionMap[Number(exerciseIndex)] || new Set<number>();
            const confirmed=new Set([...(confirmedSetsRef.current[Number(exerciseIndex)]||[]),...Array.from<number>(completed)]);
            return [exerciseIndex,(sets || []).filter((_: any, setIndex: number) => confirmed.has(setIndex))];
          }).filter(([, sets]: [string, any]) => sets.length > 0));
          if (Object.keys(localPerformance).length === 0 && !removedExecution.current.length) {
            throw new Error('Conclua ao menos uma série antes de salvar esta sessão.');
          }
          const savedDashboard=finishGuestWorkout(workoutId, {
            duration_seconds: Math.max(0, Math.round((endedAt - (currentStartTime || endedAt)) / 1000)),
            exercises,
            removedExecution: removedExecution.current,
            performance: localPerformance,
            partial: forcePartial || !incompleteSummary.complete,
          });
          setFinalSavedLogs((savedDashboard.history?.[0]?.workout_sets_logs||[]).map((log:any)=>({...log,exercise_name:log.exercise_name||exercises.find(ex=>ex.exercise_id===log.exercise_id)?.exercise_name})));
          setFinalWasPartial(forcePartial || !incompleteSummary.complete);
          setWorkoutDuration(finalDuration);
          setFinalDurationMinutes(finalDuration);
          if (exercises.length) setShowEvolutionModal(true);
          else {
            setIsWorkoutComplete(true);
            setIsFinished(true);
            showSuccess('Treino salvo localmente!');
          }
        } else {
          localStorage.removeItem(`workout_continuity_state_${currentHistoryId}`);
          localStorage.removeItem(`guest_workout_session_${workoutId}`);
          resetWorkout();
          navigate('dashboard');
        }
        localStorage.removeItem(`workout_continuity_state_${currentHistoryId}`);
        localStorage.removeItem(`workout_rest_start_${workoutId}`);
        localStorage.removeItem(`workout_rest_time_left_${workoutId}`);
        resolved=true;
        return;
      }
      const u = await authApi.getUser();
      if (!u) throw new Error("Usuário não autenticado");

      const finalDuration = Math.round((endedAt - (currentStartTime || endedAt)) / 60000);

      if (isSuccess) {
        // GUARANTEE PERSISTENCE BEFORE COMPLETING
        const savedLogs=await saveWorkoutExecution(currentHistoryId,u.id);
        setFinalSavedLogs((savedLogs||[]).map(log=>({...log,exercise_name:exercises.find(ex=>ex.exercise_id===log.exercise_id)?.exercise_name||removedExecution.current.find(item=>item.exercise.exercise_id===log.exercise_id)?.exercise.exercise_name})));
        const finalExCount = new Set((savedLogs||[]).map(log=>log.exercise_id)).size;
        
        // Only mark as finished if there are actually exercises recorded
        if (finalExCount > 0) {
          const wasPartial = forcePartial || !incompleteSummary.complete;
          await workoutApi.finishWorkout(currentHistoryId, finalDuration, finalExCount, wasPartial);
          setFinalWasPartial(wasPartial);
          
          // Learn from Completed Session in Athlete Memory
          try {
            const mappedLogs = Object.entries(workoutPerformance).map(([exIdxStr, setsUntyped]) => {
              const exIdx = parseInt(exIdxStr);
              const ex = exercises[exIdx];
              return {
                exercise_id: ex?.exercise_id,
                exercise_name: ex?.exercise_name_snapshot || ex?.exercise_name,
                muscle_group: ex?.muscle_group,
                sets: setsUntyped
              };
            }).filter(item => item.exercise_id);

            await athleteMemoryEngine.learnFromWorkoutSession(
              u.id,
              currentHistoryId,
              playerQuery?.data?.category?.name || "Treino Rubi",
              finalDuration,
              mappedLogs
            );
          } catch (memErr) {
            console.error("[AthleteMemory] learning failed", memErr);
          }

          // Play pristine success bells and heavy haptics
          playSensoryTone('success');
          playHapticFeedback('success');
          
          // UPDATE PROGRESSION FROM LOGS (Source of Truth)
          await workoutApi.updateProgressionFromLogs(u.id, currentHistoryId);
          
          // Background Sync / Cache Invalidation
          cacheStore.clear(`exercise_progression_${u.id}`);
          exercises.forEach(ex => cacheStore.clear(`exercise_stats_${ex.exercise_id}`));

          await workoutApi.clearPartialSession(u.id);
          
          cacheStore.clear(`workout_init_${workoutId}`);
          setWorkoutDuration(finalDuration);
          setFinalDurationMinutes(finalDuration);
          if (exercises.length) {
            setShowEvolutionModal(true);
          } else {
            setIsWorkoutComplete(true);
            setIsFinished(true);
            showSuccess("Treino salvo com sucesso!");
          }
        } else {
          // If no exercises recorded, just abandon it to keep history clean
          await athleteMemoryEngine.trackWorkoutAbandonment(u.id);
          await workoutApi.abandonWorkout(currentHistoryId);
          if (user) await workoutApi.clearPartialSession(user.id);
          cacheStore.clear(`workout_init_${workoutId}`);
          resetWorkout();
          navigate('dashboard');
          showSuccess("Sessão vazia descartada.");
        }
      } else {
        // Track abandonment
        try {
          await athleteMemoryEngine.trackWorkoutAbandonment(u.id);
          playSensoryTone('warning');
        } catch (e) {}
        await workoutApi.abandonWorkout(currentHistoryId);
        if (user) await workoutApi.clearPartialSession(user.id);
        cacheStore.clear(`workout_init_${workoutId}`);
        resetWorkout();
        navigate('dashboard');
      }
      resolved=true;
    } catch (err) {
      sessionClosedRef.current = false;
      showError(err);
    } finally {
      setFinishing(false);
      if(resolved){try{localStorage.removeItem(`workout_session_temp_${workoutId}`)}catch{/* storage unavailable */}setShowExitModal(false);setNaturalFinishPending(false);finishDecisionAt.current=null;try{localStorage.removeItem('kyron:finish-choice:'+currentHistoryId)}catch{/* storage unavailable */}}
    }
  };

  const resolveFinalExercises = () => exercises.map((exercise, index) => {
    const completed = new Set<number>([
      ...Array.from<number>(completedSetsByExercise[index] || new Set<number>()),
      ...(index === currentIndex ? Array.from<number>(completedSetIndices) : []),
    ]);
    const sets = resolveSavedSets(exercise, workoutPerformance[index] || [], completed);
    return { ...exercise, sets_json: sets, sets: sets.length,
      reps: sets[0]?.reps, weight: sets[0]?.weight,
      rest_time: sets[0]?.rest_time, default_rpe: sets[0]?.rpe };
  });

  const handleSaveSeparateDestination = async (destination: 'new' | 'data') => {
    setSaving(true);
    try {
      const finalExercises = resolveFinalExercises();
      if (destination === 'new') {
        const name = newWorkoutName.trim();
        if (!name) throw new Error('Informe o nome da nova ficha.');
        if (!finalExercises.length) throw new Error('A nova ficha precisa de um exercício.');
        if (isGuestWorkout) {
          const original = getGuestWorkout(workoutId);
          createGuestWorkout({ name, folder_id: original?.folder_id,
            exercises: finalExercises.map(({ id, ...exercise }) => exercise) });
        } else {
          const u = await authApi.getUser();
          if (!u) throw new Error('Usuário não autenticado');
          const { data: original, error: readError } = await supabase.from('workout_categories')
            .select('folder_id').eq('id', workoutId).eq('user_id', u.id).single();
          if (readError) throw readError;
          const category = await workoutApi.createCategory({ user_id: u.id, name, folder_id: original.folder_id });
          const rows = finalExercises.map((exercise, index) => ({
            category_id: category.id, exercise_id: exercise.exercise_id, sort_order: index,
            exercise_name_snapshot: exercise.exercise_name || exercise.exercise_name_snapshot || 'Exercício',
            sets: exercise.sets, reps: exercise.reps, weight: exercise.weight,
            rest_time: exercise.rest_time, default_rpe: exercise.default_rpe,
            sets_json: exercise.sets_json, superset_id: exercise.superset_id || null,
          }));
          const { error } = await supabase.from('workout_exercises').insert(rows);
          if (error) {
            await supabase.from('workout_categories').delete().eq('id', category.id).eq('user_id', u.id);
            throw error;
          }
        }
      } else if (saveChoiceWritesPlan(destination)) {
        throw new Error('Esta opção não altera a ficha.');
      }
      cacheStore.clearPrefix('workout_init_');
      cacheStore.clearPrefix('dashboard_');
      cacheStore.clear('guest_dashboard_data');
      if (!isGuestWorkout) {
        if (user?.id) localStorage.removeItem(`rubi_dashboard_cache_${user.id}`);
      }
      localStorage.removeItem(`workout_session_temp_${workoutId}`);
      setShowEvolutionModal(false);
      setIsWorkoutComplete(true);
      setIsFinished(true);
      showSuccess(destination === 'new' ? 'Nova ficha criada. A original foi preservada.' : 'Histórico salvo. A ficha continua igual.');
    } catch (error) { showError(error); }
    finally { setSaving(false); }
  };

  const handleApplyTemplateEvolution = async () => {
    setSaving(true);
    try {
      if (!sessionDiff.isConsistent) {
        if (!exercises.length) throw new Error('A ficha precisa de pelo menos um exercício.');
      }
      if (isGuestWorkout) {
        cacheStore.clearPrefix("workout_init_");
        const finalized=resolveFinalExercises();
        updateGuestWorkoutExercises(workoutId,prepOrderOnlyRef.current?preserveTemplateOrder(finalized,originalExercises.map(ex=>ex.id)):finalized);
        cacheStore.clear('guest_dashboard_data');
        localStorage.removeItem(`workout_session_temp_${workoutId}`);
        setShowEvolutionModal(false);
        setIsWorkoutComplete(true);
        setIsFinished(true);
        showSuccess('Alterações mantidas no plano local.');
        return;
      }
      const u = await authApi.getUser();
      if (!u) throw new Error("Usuário não autenticado");

      const prescriptionRows: { exercise_id: string; sets_json: any[] }[] = [];
      const templateSequence=prepOrderOnlyRef.current?preserveTemplateOrder(exercises,originalExercises.map(ex=>ex.id)):exercises;
      const templatePosition=new Map(templateSequence.map((ex,index)=>[ex.id,index]));
      // Keep session-indexed performance while writing original template order.
      for (let index = 0; index < exercises.length; index++) {
        const ex = exercises[index];
        const templateIndex=templatePosition.get(ex.id)??index;
        const planSummary = readPlanSummary(ex);
        const numSets = planSummary.sets || ex.sets || 3;
        const targetReps = planSummary.reps || "10";
        const targetWeight = planSummary.weight || 0;
        const targetRest = planSummary.rest_time ?? 60;

        // Resolve individual, non-uniform sets_json. Executed data wins only
        // for sets that were actually completed; untouched sets keep their target.
        const perfSets = workoutPerformance[index] || [];
        const completedForExercise = new Set<number>([
          ...Array.from<number>(completedSetsByExercise[index] || new Set<number>()),
          ...(index === currentIndex ? Array.from<number>(completedSetIndices) : [])
        ]);
        const finalSetsJson = resolveSavedSets(ex, perfSets, completedForExercise);

        if (completedForExercise.size) prescriptionRows.push({ exercise_id: ex.exercise_id, sets_json: finalSetsJson });
        const firstSetReps = finalSetsJson[0]?.reps || targetReps;
        const firstSetWeight = finalSetsJson[0]?.weight !== undefined ? Number(finalSetsJson[0].weight) : targetWeight;
        const firstSetRpe = Number(finalSetsJson[0]?.rpe || ex.default_rpe || 8);

        const isNewExercise = !ex.id || ex.id.startsWith('ex-live-');
        if (!isNewExercise) {
          // Existed in original template -> Update granularly
          const orig = originalExercises.find(o => o.id === ex.id);
          const patch: any = {};
          if (orig) {
            if (orig.exercise_id !== ex.exercise_id) {
              patch.exercise_id = ex.exercise_id;
              patch.exercise_name_snapshot = ex.exercise_name;
            }
            if (orig.sort_order !== templateIndex) {
              patch.sort_order = templateIndex;
            }
            if (orig.sets !== numSets) {
              patch.sets = numSets;
            }
            if (orig.reps !== firstSetReps) {
              patch.reps = firstSetReps;
            }
            if (orig.weight !== firstSetWeight) {
              patch.weight = firstSetWeight;
            }
            if (orig.rest_time !== targetRest) {
              patch.rest_time = targetRest;
            }
            if (Number(orig.default_rpe ?? 8) !== firstSetRpe) {
              patch.default_rpe = firstSetRpe;
            }

            if (JSON.stringify(orig.sets_json) !== JSON.stringify(finalSetsJson)) {
              patch.sets_json = finalSetsJson;
            }

            if (Object.keys(patch).length > 0) {
              const { error } = await supabase.from('workout_exercises').update(patch).eq('id', ex.id);
              if (error) throw error;
            }
          }
        } else {
          // Newly added exercise -> Create row
          const newRow = {
            category_id: workoutId,
            exercise_id: ex.exercise_id,
            sort_order: templateIndex,
            sets: numSets,
            reps: firstSetReps,
            weight: firstSetWeight,
            rest_time: targetRest,
            default_rpe: firstSetRpe,
            sets_json: finalSetsJson,
            exercise_name_snapshot: ex.exercise_name || 'Exercício'
          };
          const { error } = await supabase.from('workout_exercises').insert([newRow]);
          if (error) throw error;
        }
      }

      removedExecution.current.forEach(({ exercise, sets }) => prescriptionRows.push({ exercise_id: exercise.exercise_id, sets_json: sets.map(({ set_number, ...set }: any) => ({ ...set, reps: String(set.reps), rest_time: set.rest_time ?? exercise.rest_time ?? 60 })) }));
      if (prescriptionRows.length) {
        await workoutApi.savePlanExerciseTargets(workoutId, prescriptionRows);
      }
      cacheStore.clearPrefix("workout_init_");
      // 2. Remove only exercises explicitly deleted by the user.
      // Missing/transient ids can occur during hydration and must never trigger mass deletion.
      const explicitRemovedIds = Array.from(removedExerciseIdsRef.current);
      for (const removedId of explicitRemovedIds) {
        const { error } = await supabase.from('workout_exercises')
          .delete()
          .eq('id', removedId)
          .eq('category_id', workoutId);
        if (error) throw error;
      }
      removedExerciseIdsRef.current.clear();

      showSuccess("Ficha de treino atualizada com sucesso!");
      cacheStore.clear(`workout_init_${workoutId}`);
      
      setShowEvolutionModal(false);
      setIsWorkoutComplete(true);
      setIsFinished(true);
    } catch (err) {
      log("[TEMPLATE_EVOLUTION_ERROR]", err);
      showError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardTemplateEvolution = () => {
    setShowEvolutionModal(false);
    setIsWorkoutComplete(true);
    setIsFinished(true);
    localStorage.removeItem(`workout_session_temp_${workoutId}`);
    showSuccess("Treino registrado no histórico, sem alterar fichas ou configurações pessoais.");
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const isFinalSetOfExercise = currentEx && currentSet >= (activeSetsData.length || currentEx.sets_json?.length || 0);
  const quickAdjustIndex = quickAdjustSetIndex(currentSet - 1, isResting, activeSetsData.length, completedSetIndices, pendingSetToComplete);
  const quickAdjustData = quickAdjustIndex === null ? null : activeSetsData[quickAdjustIndex];
  const changeQuickSet = (field: 'weight' | 'reps' | 'rpe', value: number) => {
    if (quickAdjustIndex !== null) updateSetData(quickAdjustIndex, field, value);
  };

  const isFinalExercise = exercises && currentIndex >= exercises.length - 1;
  const isWorkoutTerminal = isFinalSetOfExercise && isFinalExercise;
  const handlePrimarySetAction = () => {
    if (isWorkoutTerminal) {
      const completedMap: Record<number, Set<number>> = {
        ...completedSetsByExercise,
        [currentIndex]: completedSetIndices,
      };
      const mustConfirmPartial = shouldConfirmPartialBeforeTerminalSet({
        requiredSetCounts: exercises.map(exercise => exercise.sets_json?.length || exercise.sets || 0),
        completedSetsByExercise: completedMap,
        currentIndex,
        currentSetIndex: currentSet - 1,
      });
      if (mustConfirmPartial) {
        setShowExitModal(true);
        return;
      }
    }
    handleCompleteSet();
  };

  const preHint = useMemo(() => {
    if (!currentEx || isAdvanced) return null;
    return getPreSetHint({
      lastSet: currentLastSet,
      targetReps: parseInt(currentEx.sets_json?.[currentSet - 1]?.reps as string) || 10
    });
  }, [currentEx, currentSet, currentLastSet, isAdvanced]);

  // Dispensar a dica vale só para a série atual — a próxima série ou
  // exercício deve poder mostrar a sua própria dica normalmente.
  useEffect(() => {
    setHintDismissed(false);
  }, [currentIndex, currentSet]);

  const dockClearance = footerHeight + 48;
  // A secondary metric belongs in the existing details, not between the controls.
  const selectedHistorySet = historySetNumber === null ? undefined : activeSetsData[historySetNumber - 1];
  const selectedSeriesVolume = selectedHistorySet ? volumeKg([selectedHistorySet]) : 0;

  return (
    <div
      ref={workoutRootRef}
      data-workout-player="true"
      data-player-variant={playerVariant}
      className="h-[100dvh] min-h-0 bg-[#F7F8FA] text-slate-900 flex flex-col font-sans overflow-hidden"
    >
      {noteEditor && (
        <div className="fixed inset-0 z-[2100] flex items-end justify-center sm:items-center">
          <button type="button" aria-label="Fechar nota" className="absolute inset-0 bg-slate-900/50" onClick={() => setNoteEditor(null)} />
          <form className="relative z-10 w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl" onSubmit={(event) => { event.preventDefault(); void saveSetNote(); }}>
            <h3 className="text-lg font-black text-slate-900">Nota da série {noteEditor.index + 1}</h3>
            <p className="mt-1 text-sm text-slate-500">Vale só para esta série deste treino.</p>
            <textarea
              autoFocus
              value={noteEditor.text}
              onChange={(event) => setNoteEditor({ ...noteEditor, text: event.target.value })}
              rows={4}
              maxLength={500}
              className="mt-4 w-full rounded-2xl border border-slate-200 px-4 py-3 text-base text-slate-900"
              aria-label="Texto da nota"
            />
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setNoteEditor(null)} className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-600">Cancelar</button>
              <button type="submit" className="flex-1 rounded-xl bg-[#245F9E] py-3 text-sm font-black text-white">Salvar nota</button>
            </div>
          </form>
        </div>
      )}
      {historySetNumber !== null && playerVariant === 'classic' && (
        <SeriesHistoryDialog setNumber={historySetNumber} exerciseName={currentEx?.exercise_name}
          volume={selectedSeriesVolume} sessions={threeSessionHistory} loading={historyLoading}
          error={historyError} onClose={() => setHistorySetNumber(null)} />
      )}
      {playerVariant === 'new' && !currentEx && <ScreenState status={queryStatus==='error'?'error':'loading'} isFetching={isFetching} onRetry={()=>refresh()} skeleton={<PlayerSkeleton/>} constrainHeight/>}
      {playerVariant === 'new' && currentEx && (() => {
        const editIndex=quickAdjustIndex;
        const canEdit=editIndex!==null&&!saving&&!undoBusy&&!isTransitioning;
        const series = (editIndex!==null?activeSetsData[editIndex]:undefined) || activeSetsData[currentSet - 1];
        const currentWeight = Number(series?.weight || 0);
        const currentReps = Number(series?.reps || 0);
        const nextExercise = exercises[currentIndex + 1]?.exercise_name;
        const nextStepName=currentSet<activeSetsData.length?'Série '+(currentSet+1)+' · '+currentEx.exercise_name:nextExercise||'Registro da sessão';
        const catalogueMatch=allAvailableExercises.find(item=>item.id===currentEx.exercise_id);
        const video=catalogueMatch?.video_url;
        const image=currentEx.exercise_image||(currentEx as WorkoutExercise & {image_url?:string}).image_url||catalogueMatch?.image_url||catalogueMatch?.static_frame_url;
        const progress = Math.min(Math.max(0, currentSet - 1), activeSetsData.length);
        const stepperClass = 'modern-glass-control grid min-h-11 w-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700';
        const secondaryClass = 'modern-glass-control inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-40';
        return (
          <section aria-label="Resumo do exercício atual" className="modern-workout-shell" data-modern-theme={modernDark?'dark':'light'}>
            <header className="modern-workout-header">
              <div className="modern-workout-toolbar">
                <button type="button" onClick={()=>changePlayerVariant('classic')} aria-label="Alternar para o player Clássico" className={secondaryClass}><ChevronLeft size={17} aria-hidden="true"/>Clássico</button>
                <SeriesRepeatToggle enabled={repeatUpcomingSeries} onToggle={toggleRepeatUpcomingSeries}/>
                <button type="button" className={stepperClass} aria-label={modernDark?'Ativar tema claro':'Ativar tema escuro'} aria-pressed={modernDark} onClick={()=>setModernDark(value=>!value)}>{modernDark?<Sun size={19}/>:<Moon size={19}/>}</button>
                <button type="button" aria-label="Sair ou encerrar treino" onClick={()=>setShowExitModal(true)} className="modern-end-button">Encerrar</button>
              </div>
              <div className="modern-workout-phase">
                <div><p className="modern-kicker">Exercício {currentIndex+1} de {exercises.length}</p><h2>{currentEx.exercise_name}</h2></div>
                <div className="modern-workout-timer"><strong>{formatTime(isResting?Math.max(0,timeLeft):workoutDuration)}</strong><small>{isResting?'Descanso restante':'Tempo de treino'}</small>{isResting&&<div role="group" aria-label="Ajustar descanso" className="flex justify-end gap-1 mt-1"><button type="button" aria-label="Reduzir descanso em 15 segundos" onClick={()=>handleAdjustTimer(-15)} disabled={timeLeft<=0||undoBusy||isTransitioning} className={secondaryClass}><Minus size={14}/>15s</button><button type="button" aria-label="Aumentar descanso em 15 segundos" onClick={()=>handleAdjustTimer(15)} disabled={undoBusy||isTransitioning} className={secondaryClass}><Plus size={14}/>15s</button></div>}</div>
              </div>
            </header>
            <div className="modern-workout-content" data-testid="modern-workout-content">
              <section key={currentEx.id} aria-label="Demonstração e execução" className="modern-media-stage"><ModernWorkoutMedia name={currentEx.exercise_name} video={video} image={image} running={!isResting} onPreview={()=>openExercisePreview(currentEx.exercise_name||'',image||'',currentEx.muscle_group||'',video)}/></section>
                <section aria-label="Série atual" className="modern-series-panel">
                  <div className="modern-series-header">
                    <h3 className="text-base font-bold">{isResting&&editIndex!==null?`Ajustar próxima série ${editIndex+1}`:`Série ${currentSet} de ${activeSetsData.length}`}</h3>
                    <button type="button" onClick={() => openSetNote(currentSet - 1)}
                      aria-label={hasSetNote(series?.note) ? `Editar nota da série ${currentSet}` : `Adicionar nota da série ${currentSet}`}
                      title={hasSetNote(series?.note) ? 'Editar nota' : 'Adicionar nota'}
                      className="modern-glass-control relative grid size-11 shrink-0 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-blue-700">
                      <StickyNote size={18} aria-hidden="true" />
                      {hasSetNote(series?.note) && <span className="absolute right-2 top-2 size-2 rounded-full bg-[#245F9E]" aria-hidden="true" />}
                    </button>
                    <nav aria-label="Navegação das séries e exercícios" className="flex shrink-0 gap-1.5">
                      <button type="button" aria-label="Série anterior" disabled={!canGoToPreviousSet()} onClick={goToPreviousSet} className={secondaryClass + ' w-11 px-0'}>
                        <ChevronLeft size={20} aria-hidden="true" />
                      </button>
                      <button type="button" aria-label="Próxima série" disabled={!canGoToNextSet()} onClick={goToNextSet} className={secondaryClass + ' w-11 px-0'}>
                        <ChevronRight size={20} aria-hidden="true" />
                      </button>
                    </nav>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar"
                    aria-label="Progresso das séries do exercício" aria-valuemin={0} aria-valuemax={activeSetsData.length || 1} aria-valuenow={progress}>
                    <div className="h-full rounded-full bg-[#2863A5] motion-safe:transition-all" style={{ width: `${activeSetsData.length ? (progress / activeSetsData.length) * 100 : 0}%` }} />
                  </div>
                  <div className="modern-metric-grid grid grid-cols-2" aria-label="Controles rápidos da série atual" data-series-metrics>
                    <div className="min-w-0 text-center" data-series-metric="weight">
                      <p className="min-h-7 break-words text-2xl font-bold leading-7 tabular-nums">{currentWeight}<span className="ml-1 text-xs font-medium text-slate-600">kg</span></p>
                      <p className="mt-0.5 text-sm text-slate-600">Carga</p>
                      <div className="mt-1 flex justify-center gap-1.5">
                        <button type="button" aria-label="Reduzir carga em 2 kg" disabled={!canEdit} onClick={() => editIndex!==null&&updateSetData(editIndex, 'weight', Math.max(0, currentWeight - 2))} className={stepperClass}><Minus size={18} aria-hidden="true" /></button>
                        <button type="button" aria-label="Aumentar carga em 2 kg" disabled={!canEdit} onClick={() => editIndex!==null&&updateSetData(editIndex, 'weight', currentWeight + 2)} className={stepperClass}><Plus size={18} aria-hidden="true" /></button>
                      </div>
                    </div>
                    <div className="min-w-0 text-center" data-series-metric="reps">
                      <p className="min-h-7 break-words text-2xl font-bold leading-7 tabular-nums">{series?.reps || 0}</p>
                      <p className="mt-0.5 text-sm text-slate-600">Repetições</p>
                      <div className="mt-1 flex justify-center gap-1.5">
                        <button type="button" aria-label="Reduzir repetições" disabled={!canEdit} onClick={() => editIndex!==null&&updateSetData(editIndex, 'reps', Math.max(0, currentReps - 1))} className={stepperClass}><Minus size={18} aria-hidden="true" /></button>
                        <button type="button" aria-label="Aumentar repetições" disabled={!canEdit} onClick={() => editIndex!==null&&updateSetData(editIndex, 'reps', currentReps + 1)} className={stepperClass}><Plus size={18} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </div>
                  <div className="modern-effort-row" role="group" aria-label="Esforço da série atual">
                    <p className="modern-effort-label">Esforço percebido <span className="font-normal text-slate-600">· RPE</span></p>
                    <div className="modern-rpe-grid">
                      {[8, 9, 10].map(value => {
                        const selected = Number(series?.rpe || 8) === value;
                        return <button key={value} type="button" aria-label={`RPE ${value}`} aria-pressed={selected}
                          disabled={!canEdit} onClick={() => editIndex!==null&&updateSetData(editIndex, 'rpe', value)}
                          className="modern-rpe-option">{value}</button>;
                      })}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-1"><input type="range" min="1" max="10" step="1" value={Number(series?.rpe||8)} aria-label="Esforço percebido de 1 a 10" disabled={!canEdit} onChange={event=>{if(editIndex!==null)updateSetData(editIndex,'rpe',Number(event.currentTarget.value))}} className="min-h-11 w-full accent-blue-600"/><output className="text-sm font-semibold tabular-nums">{Number(series?.rpe||8)}/10</output></div>
                  {!canEdit&&isResting&&editIndex===null&&<p className="text-xs text-slate-600">Série concluída. Ajuste o próximo exercício quando começar ou desfaça esta série.</p>}
                </section>
              <section aria-label="Próxima etapa" className="modern-next-row"><span>A seguir</span><strong>{nextStepName}</strong></section>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ações da sessão">
              <button type="button" aria-label="Adicionar exercício" onClick={openAddExercise} disabled={saving||undoBusy||naturalFinishPending||isTransitioning} className={secondaryClass+' flex-1'}><Plus size={16} aria-hidden="true"/> Adicionar</button>
              <button type="button" aria-label="Substituir exercício" onClick={()=>{if(!canReplaceBeforeFirstSet(currentIndex,currentIndex,completedSetsByExercise,completedSetIndices,pendingSetToComplete)){showError(new Error('Este exercício já tem séries concluídas. Elas serão preservadas; adicione outro exercício à sessão ou desfaça a última série se ela foi marcada por engano.'));return;}setReplaceIndex(currentIndex);setExerciseSelectorMode('replace');setSearchQuery('');setShowExercisesList(true)}} disabled={saving||undoBusy||naturalFinishPending||isTransitioning} className={secondaryClass+' flex-1'}><RefreshCw size={15} aria-hidden="true"/> Substituir</button>
              {lastCompletion&&!naturalFinishPending&&<button type="button" aria-label="Desfazer última série" onClick={()=>void undoLastCompletion()} disabled={saving||undoBusy||isTransitioning} className={secondaryClass+' flex-1'}>Desfazer</button>}
              </div>
            </div>
            <footer className="modern-workout-dock" data-testid="modern-workout-dock">
              <div className="mx-auto max-w-[34rem]">
                <button type="button" disabled={!historyId || saving || isTransitioning || undoBusy}
                  onClick={isResting ? () => { if (pendingSetToComplete !== null) advanceWorkout(pendingSetToComplete); } : handlePrimarySetAction}
                  className="modern-primary-action">
                  {saving ? 'Salvando…' : isResting ? (timeLeft <= 0 ? 'Próxima série' : 'Pular descanso') : isWorkoutTerminal ? 'Finalizar treino' : 'Concluir série'}
                  {!saving && <ArrowRight size={17} aria-hidden="true" />}
                </button>

              </div>
            </footer>
          </section>
        );
      })()}
      {showRecoveryPrompt && recoverySession && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-6">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }} 
            animate={{ scale: 1, opacity: 1 }} 
            className="w-full max-w-sm bg-white rounded-[2.5rem] p-8 shadow-2xl relative z-10 text-center"
          >
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <RefreshCw size={32} className="text-blue-500" />
            </div>
            <h3 className="text-xl font-[1000] text-slate-900 uppercase tracking-tighter mb-2">Recuperar Treino?</h3>
            <p className="text-sm text-slate-500 mb-8">Detectamos um treino não finalizado. Deseja continuar de onde parou?</p>
            <div className="space-y-3">
              <button 
                onClick={() => {
                  setShowRecoveryPrompt(false);
                  cacheStore.clear('workout_init_'+workoutId);
                  void playerQuery.refresh();
                }}
                className="w-full py-4 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase"
              >
                Sim, recuperar
              </button>
              <button 
                onClick={() => setShowRecoveryPrompt(false)}
                className="w-full py-4 bg-white border border-slate-100 text-slate-400 rounded-2xl font-black text-xs uppercase"
              >
                Não, começar novo
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {isFinished && (
        <VictoryScreen 
          historyId={historyId!} 
          duration={finalDurationMinutes ?? Math.max(1, Math.round(workoutDuration / 60))}
          exercisesCount={exercises.length}
          knownVolume={liveTelemetry.volume}
          savedLogs={finalSavedLogs}
          partial={finalWasPartial}
          onDone={() => { resetWorkout(); navigate('dashboard'); }}
          onReturn={() => setIsFinished(false)}
        />
      )}


      {playerVariant === 'classic' && (
      <ScreenState
        status={queryStatus}
        isFetching={isFetching}
        onRetry={() => refresh()}
        skeleton={<PlayerSkeleton />}
        constrainHeight
      >
        {!isAdvanced && (
          <div className={`shrink-0 transition-all duration-500 overflow-hidden ${isResting ? 'h-0' : 'h-auto border-b border-slate-50 bg-[#F8FAFC]'}`}>
            <div className="px-4 py-1.5 flex items-center justify-center gap-2">
              <p className="text-[8px] font-[1000] text-slate-400 uppercase tracking-[0.2em]">
                {isBeginner ? "Modo Iniciante • Guiado" : "Modo Intermediário • Adaptativo"}
              </p>
            </div>
          </div>
        )}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex-1 min-h-0 w-full overflow-hidden flex flex-col items-center"
        >
          <div className="w-full max-w-md flex-1 min-h-0 overflow-hidden flex flex-col bg-white relative">
            
            {/* 1. HEADER & PROGRESS */}
            <motion.header 
              initial={false}
              animate={{ 
                y: 0,
                opacity: 1
              }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={`sticky top-0 z-50 shrink-0 bg-white transition-all duration-500 overflow-hidden ${
              momentum ? "h-14 border-b-0 shadow-sm" : "h-16 border-b border-slate-100"
            } px-4 flex items-center justify-between`}>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setShowExitModal(true)}
                  className="w-11 h-11 -ml-2 text-slate-400 hover:text-slate-900 bg-slate-50/50 hover:bg-slate-100/80 active:scale-95 transition-all rounded-full flex items-center justify-center shrink-0 border border-slate-200/20"
                >
                  <X size={20} strokeWidth={3} />
                </button>

                {/* VOLUME DYNAMIC TELEMETRY BADGE */}
                <div 
                  className="flex items-center gap-2 px-2.5 py-1 bg-slate-50 border border-slate-100 rounded-2xl shadow-sm shrink-0 select-none cursor-help transition-all duration-300"
                  title="Volume de carga acumulado ativo neste exercício"
                  id="header-volume-telemetry-badge"
                >
                  <div className="w-5 h-5 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 shadow-inner">
                    <TrendingUp size={12} className="stroke-[2.5]" />
                  </div>
                  <div className="flex flex-col text-left justify-center">
                    <span className="text-[6px] font-[1000] text-slate-400 uppercase tracking-widest leading-none mb-0.5 animate-pulse">VOLUME</span>
                    <span className="text-[11px] font-black tabular-nums text-slate-800 leading-none">
                      {liveTelemetry.volume}<span className="text-[8px] font-extrabold text-slate-400 ml-0.5">kg</span>
                    </span>
                  </div>
                </div>

                <AnimatePresence>
                  {isSavedSuccessfully && (
                    <motion.span 
                      initial={{ opacity: 0, x: -10 }} 
                      animate={{ opacity: 1, x: 0 }} 
                      exit={{ opacity: 0 }}
                      className="text-[10px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-1.5 shrink-0"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Salvo
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex gap-2 items-center">
                <div className="flex flex-col items-end text-right shrink-0 select-none" aria-label={`Série ${currentSet} de ${activeSetsData.length}`}>
                  <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Série</p>
                  <p className="text-xs font-black tabular-nums text-slate-800 leading-none">{currentSet}<span className="text-[9px] text-slate-400 font-bold">/{activeSetsData.length}</span></p>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="flex flex-col items-end text-right shrink-0 select-none">
                     <p className="text-[7.5px] font-black text-[#7BA7FF] uppercase tracking-widest leading-none mb-0.5 animate-pulse">Treino</p>
                     <p className="text-xs font-black tabular-nums text-slate-800 leading-none">{currentIndex + 1}<span className="text-[9px] text-slate-400 font-bold">/{exercises.length}</span></p>
                  </div>

                  <div className="flex flex-col items-end text-right shrink-0 select-none border-l border-slate-100 pl-3">
                     <p className="text-[7.5px] font-black text-slate-400 uppercase tracking-widest leading-none mb-0.5">Tempo</p>
                     <p className="text-xs font-black tabular-nums text-slate-800 leading-none">{formatTime(workoutDuration)}</p>
                  </div>
                </div>

                <motion.button 
                  onClick={() => setShowExercisesList(true)}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 450, damping: 25 }}
                  className="w-11 h-11 bg-slate-900 border border-slate-800 rounded-full shadow-[0_4px_12px_rgba(15,23,42,0.15)] flex items-center justify-center text-white hover:bg-slate-800 shrink-0 select-none outline-none focus:outline-none"
                  title="Painel de Protocolo Adaptativo"
                  id="header-ficha-list-btn"
                >
                  <LayoutList size={21} strokeWidth={2.3} />
                </motion.button>
              </div>
            </motion.header>

            {/* 2. CONTEÚDO SCROLLABLE */}
            <div 
              data-workout-scrollable="true"
              data-workout-main-scroll="true"
              className={`flex-1 min-h-0 overflow-y-auto transition-all duration-500 ${
                focusMode ? "bg-slate-950 text-slate-100" : "bg-[#F8FAFC] text-slate-900"
              }`}
              onScroll={handleScroll}
              onClick={() => setIsFooterVisible(true)}
              style={{
                paddingBottom: `calc(${dockClearance}px + env(safe-area-inset-bottom))`,
                scrollPaddingBottom: `calc(${dockClearance}px + env(safe-area-inset-bottom))`,
                scrollPaddingTop: momentum ? 0 : 120,
                overscrollBehaviorY: 'contain',
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-y',
              }}
            >
              
              {/* COMPACT EXERCISE HEADER (DYNAMIC COMPRESSION) */}
              <AnimatePresence>
                {!momentum && (
                  <motion.div 
                    initial={{ height: "auto", opacity: 1 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0, marginTop: 0, marginBottom: 0, padding: 0 }}
                    className={`sticky top-0 z-30 p-4 flex gap-3 items-center mb-2 overflow-hidden transition-all duration-500 ${
                      focusMode 
                        ? 'bg-slate-900 border-y border-slate-900/30 text-white'
                        : 'bg-white text-slate-900 border-b border-slate-100'
                    }`}
                  >
                    {/* PREMIUM EXERCISE SWITCHER LEFT */}
                    <button
                      disabled={currentIndex === 0}
                      onClick={() => {
                        if (currentIndex > 0) {
                          setCurrentIndex(currentIndex - 1);
                          if ('vibrate' in navigator) navigator.vibrate(12);
                        }
                      }}
                      className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all duration-150 shrink-0 active:scale-95 hover:bg-slate-50/80 ${
                        focusMode 
                          ? 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white disabled:opacity-10' 
                          : 'border-slate-200/60 bg-slate-50/60 text-slate-500 disabled:opacity-30 p-0'
                      }`}
                    >
                      <ChevronLeft size={16} strokeWidth={3.5} />
                    </button>

                    <div 
                      onClick={() => {
                        if (currentEx?.exercise_image || currentEx?.image_url || (currentEx && getProtocolExerciseVideo(currentEx))) {
                          openExercisePreview(
                            currentEx.exercise_name || "",
                            currentEx.exercise_image || currentEx.image_url || "",
                            currentEx.muscle_group || "", getProtocolExerciseVideo(currentEx)
                          );
                        }
                      }}
                      className="w-16 h-12 bg-slate-100 rounded-xl overflow-hidden shadow-sm flex-shrink-0 border border-slate-50 cursor-pointer hover:scale-[1.03] transition-all active:scale-95 z-20"
                    >
                      {(currentEx?.exercise_image || currentEx?.image_url) ? (
                        <img 
                          src={currentEx.exercise_image || currentEx.image_url} 
                          alt="" 
                          className="w-full h-full object-cover" 
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                           <Play className="text-slate-300 fill-slate-300" size={18} />
                        </div>
                      )}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-[9px] font-black text-[#7BA7FF] uppercase tracking-widest leading-none mb-1">
                            EX {currentIndex + 1} DE {exercises.length}
                          </span>
                          <h1 className="text-sm font-bold leading-tight truncate">
                            {currentEx?.exercise_name}
                          </h1>
                        </div>

                      </div>
                      <p className="text-[9px] text-slate-400 font-medium uppercase tracking-wider mt-1 line-clamp-1">
                        {currentEx?.muscle_group} • {currentEx?.equipment || 'Sem equipamento'}
                      </p>
                      {!isAdvanced && (
                        <p className={`text-[10px] line-clamp-1 mt-0.5 ${focusMode ? 'text-slate-500' : 'text-slate-400'}`}>
                          Amplitude completa.
                        </p>
                      )}
                    </div>

                    {/* PREMIUM EXERCISE SWITCHER RIGHT */}
                    <button
                      disabled={currentIndex === exercises.length - 1}
                      onClick={() => {
                        if (currentIndex < exercises.length - 1) {
                          setCurrentIndex(currentIndex + 1);
                          if ('vibrate' in navigator) navigator.vibrate(12);
                        }
                      }}
                      className={`w-11 h-11 rounded-full border flex items-center justify-center transition-all duration-150 shrink-0 active:scale-95 hover:bg-slate-50/80 ${
                        focusMode 
                          ? 'border-slate-800 bg-slate-900/80 text-slate-400 hover:text-white disabled:opacity-10' 
                          : 'border-slate-200/60 bg-slate-50/60 text-slate-500 disabled:opacity-30 p-0'
                      }`}
                    >
                      <ChevronRight size={16} strokeWidth={3.5} />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* AÇÕES QUICK */}
              <div className={`grid grid-cols-3 gap-1.5 px-4 transition-all duration-500 ${momentum ? "mb-2 mt-2" : "mb-4"}`}>
                <button 
                  onClick={() => {
                    if (!canReplaceBeforeFirstSet(currentIndex, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
                      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício.")); return;
                    }
                    setReplaceIndex(currentIndex);
                    setExerciseSelectorMode('replace');
                    setSearchQuery('');
                    setShowExercisesList(true);
                  }}
                  className={`flex-1 rounded-xl py-2.5 shadow-sm text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all h-[44px] ${
                    focusMode ? 'bg-slate-900 text-slate-300 border border-slate-800' : 'bg-white border border-slate-100 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <RefreshCw size={12} className="hidden shrink-0 sm:block" aria-hidden="true" /> Substituir
                </button>
                <button type="button" onClick={() => changePlayerVariant('new')} aria-label="Alternar para o player Moderno" className="flex-1 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-600 transition-colors hover:bg-slate-100 h-[44px]">
                  Moderno
                </button>
                <SeriesRepeatToggle enabled={repeatUpcomingSeries} onToggle={toggleRepeatUpcomingSeries} />
              </div>

              <div className="flex flex-wrap gap-2 px-4 mb-3"><button type="button" onClick={openAddExercise} disabled={saving||undoBusy||naturalFinishPending} className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-blue-700"><Plus size={16} className="inline" aria-hidden="true"/> Adicionar exercício</button>{lastCompletion&&!naturalFinishPending&&<button type="button" onClick={()=>void undoLastCompletion()} disabled={saving||undoBusy||isTransitioning} className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-blue-700">Desfazer última série</button>}</div>
              {/* RETORNAR AO ANTERIOR JÁ EXECUTADO */}
              {currentIndex > 0 && (
                <div className="px-4 mb-3 animate-in fade-in slide-in-from-top-1 duration-200">
                  <button 
                    onClick={() => {
                      setCurrentIndex(currentIndex - 1);
                      setCurrentSet(1);
                    }}
                    className="w-full bg-slate-50 hover:bg-slate-100 active:scale-95 transition-all border border-slate-200/50 rounded-xl py-2 px-3 text-[10px] font-black tracking-[0.05em] text-slate-500 hover:text-slate-800 uppercase flex items-center justify-center gap-1.5 h-[44px] shadow-sm duration-100"
                  >
                    <ChevronLeft size={14} strokeWidth={4} /> Voltar ao anterior: {exercises[currentIndex - 1]?.exercise_name}
                  </button>
                </div>
              )}

              {/* SERIES LIST (CORE) */}
              <div className="px-4 space-y-2 pb-8">
                <SeriesLoadComparison data={currentVolumeData} seriesNumber={currentSet} dark={focusMode}
                  pending={comparisonHistory.available&&!comparisonHistory.ready} failed={comparisonHistory.failed}/>
                {activeSetsData.map((setData, idx) => {
                  const isCurrent = idx === currentSet - 1;
                  const isCompleted = completedSetIndices.has(idx);
                  const isPending = pendingSetToComplete === idx;
                  const isPast = idx < currentSet - 1; // Used for animation

                  
                  return (
                    <div key={setData.id || `${currentIndex}_${idx}`} className="relative">
                    <SwipeableSetCard
                      key={setData.id || `${currentIndex}_${idx}`}
                      idx={idx}
                      onDeleteRequest={(index) => { setSetToDelete(index); }}
                      canComplete={isCurrent && !isCompleted && !isPending && !isResting && !saving && !isTransitioning}
                      onCompleteRequest={handlePrimarySetAction}
                    >
                      <SetCard 
                        isGuestWorkout={isGuestWorkout}
                        onOpenHistory={!isGuestWorkout ? () => openSeriesHistory(idx + 1) : undefined}
                        onOpenNote={() => openSetNote(idx)}
                        hasNote={hasSetNote(setData?.note)}
                        idx={idx}
                        setData={setData}
                        isCurrent={isCurrent}
                        isCompleted={isCompleted}
                        isPending={isPending}
                        isPast={isPast}
                        intensity={intensity}
                        showPR={showPR}
                        onVolumeDraft={isCurrent?updateVolumeDraft:undefined}
                        updateSetData={updateSetData}
                        rollbackToSet={rollbackToSet}
                        setFocusedIdx={setFocusedIdx}
                        setIsInputFocused={setIsInputFocused}
                        setIsFooterVisible={setIsFooterVisible}
                        setRowRef={(el: any) => (setRefs.current[idx] = el)}
                        setInputRef={(el: any) => (inputRefs.current[idx] = el)}
                        focusedIdx={focusedIdx}
                        userLevel={userLevel}
                        focusMode={focusMode}
                      />
                    </SwipeableSetCard>
                    </div>
                  );
                })}

                {/* BOTÃO ADICIONAR SÉRIE (ERGO) */}
                <button 
                  onClick={handleAddSet}
                  className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-[10px] font-black text-slate-400 uppercase tracking-widest hover:border-[#7BA7FF]/30 hover:text-[#7BA7FF] transition-all flex items-center justify-center gap-2 mt-4 hover:bg-[#7BA7FF]/5 h-[56px]"
                >
                  <Plus size={14} /> Adicionar Série
                </button>

                {nextEx && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 0.8, y: 0 }}
                    whileHover={{ opacity: 1 }}
                    className="mt-10 px-2 transition-all duration-300"
                  >
                    <p className="text-[12px] font-black text-slate-600 uppercase tracking-wide mb-3 text-center">Prepare-se: Próximo Exercício</p>
                    <div className="flex items-center gap-4 bg-white/40 backdrop-blur-sm rounded-[2rem] p-4 border border-slate-100 shadow-sm">
                      <div 
                        onClick={() => {
                          if (nextEx?.exercise_image || nextEx?.image_url || getProtocolExerciseVideo(nextEx)) {
                            openExercisePreview(
                              nextEx.exercise_name || "",
                              nextEx.exercise_image || nextEx.image_url || "",
                              nextEx.muscle_group || "", getProtocolExerciseVideo(nextEx)
                            );
                          }
                        }}
                        className="w-[72px] h-12 bg-slate-100 rounded-2xl overflow-hidden flex-shrink-0 border border-white shadow-inner cursor-pointer hover:scale-[1.03] transition-all active:scale-95"
                      >
                        {(nextEx?.exercise_image || nextEx?.image_url) ? (
                          <img src={nextEx.exercise_image || nextEx.image_url} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-slate-50">
                            <Play size={18} className="text-slate-200 fill-slate-200" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-black text-slate-900 truncate uppercase tracking-tighter">{nextEx.exercise_name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                           <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                            {(() => {
                              const line = previewExerciseLine(
                                nextEx,
                                sessionSetsByExerciseId.current.get(nextEx.exercise_id) || [],
                                prescriptionByExerciseId.current.get(nextEx.exercise_id) || null,
                              );
                              void prefillRevision;
                              return `${line.weight}kg × ${line.reps}`;
                            })()}
                           </span>
                           <div className="w-1 h-1 rounded-full bg-slate-200" />
                           <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                            {planSetCount(nextEx, nextEx.sets || 0)} séries
                           </span>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300">
                        <ArrowRight size={14} strokeWidth={3} />
                      </div>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* FEEDBACK INTELIGENTE (IA) */}
              <AnimatePresence mode="wait">
                {(feedback || memoryLoadSuggestion?.message || preHint) && !isAdvanced && !hintDismissed && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="px-4 mb-4"
                  >
                    <div className="bg-slate-50 border border-slate-100 px-4 py-3 rounded-2xl flex items-center gap-2.5 shadow-sm">
                      <Zap size={14} className="text-[#7BA7FF] flex-shrink-0" />
                      <p className="text-xs font-semibold text-slate-500 leading-snug flex-1">
                        {feedback || (memoryLoadSuggestion?.indicator === 'deload' && !deloadApplied.current.has(currentEx?.exercise_id) ? null : memoryLoadSuggestion?.message) || preHint}
                      </p>
                      <button
                        onClick={() => setHintDismissed(true)}
                        className="text-slate-300 hover:text-slate-500 transition-colors p-1 -m-1 flex-shrink-0"
                        aria-label="Dispensar dica"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>


              {/* NAVIGATION BETWEEN EXERCISES */}
              <div className="flex justify-between px-8 mt-12 mb-8">
                <button 
                  disabled={currentIndex === 0}
                  onClick={() => {
                    if (currentIndex > 0) {
                      setCurrentIndex(currentIndex - 1);
                      if ('vibrate' in navigator) navigator.vibrate(10);
                    }
                  }}
                  className="text-[10px] font-black uppercase text-slate-400 hover:text-slate-900 bg-white/70 backdrop-blur-xl border border-white/40 px-4 py-2 rounded-full tracking-[0.2em] transition-all duration-200 active:scale-95 flex items-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} strokeWidth={4} /> Anterior
                </button>
                <button 
                  disabled={currentIndex === exercises.length - 1}
                  onClick={() => {
                    if (currentIndex < exercises.length - 1) {
                      setCurrentIndex(currentIndex + 1);
                      if ('vibrate' in navigator) navigator.vibrate(10);
                    }
                  }}
                  className="text-[10px] font-black uppercase text-slate-400 hover:text-slate-900 bg-white/70 backdrop-blur-xl border border-white/40 px-4 py-2 rounded-full tracking-[0.2em] transition-all duration-200 active:scale-95 flex items-center gap-2 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Próximo <ChevronRight size={14} strokeWidth={4} />
                </button>
              </div>

              {/* Small visual breathing room; dock clearance is handled by scroll padding. */}
              <div className="h-6 shrink-0" aria-hidden="true" />

            </div>

            {/* 3. ADAPTIVE GESTURE-DRIVEN WORKOUT DOCK */}
            <motion.div 
              ref={footerRef}
              data-workout-dock="true"
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.16}
              onDragEnd={handleDragEnd}
              style={{
                height: getDockHeight(),
              }}
              animate={{ 
                y: (isFooterVisible || isResting || isInputFocused) ? 0 : '100%',
                opacity: (isFooterVisible || isResting || isInputFocused) ? 1 : 0,
              }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className={`fixed bottom-0 left-0 right-0 z-50 ${activeDockMode === 'expanded' ? 'bg-white/95 backdrop-blur-3xl' : 'bg-white/85 backdrop-blur-xl'} shadow-[0_-12px_45px_rgba(15,23,42,0.12)] border-t border-white/50 px-5 pt-2 pb-8 max-w-md mx-auto rounded-t-[2.2rem] transition-colors duration-300 ${
                isResting && timeLeft <= 5 && timeLeft > 0 ? 'ring-2 ring-[#7BA7FF]/30' : ''
              }`}
            >
              {/* Apple style drag handle block */}
              <div 
                onClick={() => {
                  playSensoryTone?.('click');
                  playHapticFeedback?.('light');
                  setDockState(current => {
                    const next = current === 'minimized' ? 'compact' : 
                                 current === 'compact' ? 'expanded' : 'minimized';
                    userDockPreferenceRef.current = next;
                    userExpandedRef.current = next === 'expanded';
                    return next;
                  });
                }}
                className="w-full py-1.5 flex items-center justify-center cursor-pointer group shrink-0"
              >
                <div className="w-12 h-1.5 rounded-full bg-slate-300 group-hover:bg-slate-400 group-active:scale-x-110 transition-all shadow-inner" />
              </div>

              {!isDockInsightVisible && hasActiveDockInsight && activeDockMode !== 'expanded' && (
                <button
                  type="button"
                  onClick={revealDockInsight}
                  aria-label="Reabrir orientação do treino"
                  title="Ver orientação"
                  className="absolute right-4 top-2 z-[60] w-8 h-8 rounded-full bg-slate-100/90 border border-slate-200/70 text-slate-500 flex items-center justify-center shadow-sm active:scale-90 transition-transform"
                >
                  <Info size={14} strokeWidth={2.5} />
                </button>
              )}

              {/* PR / FEEDBACK / SUGGESTION OVERLAY */}
              <AnimatePresence>
                {isDockInsightVisible && (feedback || suggestion || anomalyDetected || fatigueDetected || hasRestOvertimeInsight) && activeDockMode !== 'expanded' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-[85%] max-w-[280px] pointer-events-none z-55"
                  >
                    <div className="relative bg-slate-800/95 text-white pl-3 pr-7 py-2 rounded-2xl shadow-lg flex flex-col gap-1 border border-slate-700/60 backdrop-blur-md items-center text-center">
                      <button
                        onClick={dismissDockInsight}
                        aria-label="Dispensar orientação"
                        className="pointer-events-auto absolute right-1.5 top-1.5 text-slate-400 hover:text-slate-200 transition-colors p-1"
                      >
                        <X size={11} />
                      </button>

                      {suggestion && (
                         <div className="flex items-center gap-1.5 text-[#7BA7FF] font-bold text-[9px] uppercase tracking-wider">
                           <Target size={10} /> {suggestion}
                         </div>
                      )}

                      {feedback && (
                        <p className="text-[11px] font-bold uppercase tracking-tight leading-snug text-slate-100">
                          {feedback}
                        </p>
                      )}

                      {anomalyDetected && (
                         <div className="flex items-center gap-1.5 text-yellow-400/90 font-semibold text-[9px] uppercase tracking-wider">
                           Progressão incomum detectada
                         </div>
                      )}

                      {hasRestOvertimeInsight && (
                         <div className="flex items-center gap-1.5 text-[#7BA7FF] animate-pulse font-semibold text-[9px] uppercase tracking-wider">
                           Vamos para a próxima?
                         </div>
                      )}

                      {fatigueDetected && (
                         <div className="flex items-center gap-1.5 text-slate-400 font-semibold text-[9px] uppercase tracking-wider">
                           Fadiga detectada
                         </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* STATE 1 — MINIMIZED */}
              {activeDockMode === 'minimized' && (
                <div className="flex flex-col gap-2">
                  {/* NEXT EXERCISE PREVIEW (if resting and final set) */}
                  {isResting && isFinalSetOfExercise && exercises[currentIndex + 1] && (
                    <div className="bg-[#7BA7FF]/5 border border-[#7BA7FF]/15 rounded-xl p-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="w-10 h-8 bg-white rounded-lg overflow-hidden shrink-0 shadow-sm border border-slate-100/60">
                        {exercises[currentIndex + 1].exercise_image || (exercises[currentIndex + 1] as any).image_url ? (
                          <img src={exercises[currentIndex + 1].exercise_image || (exercises[currentIndex + 1] as any).image_url} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Dumbbell size={12} className="text-slate-300" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-[9.5px] font-[1000] uppercase text-[#7BA7FF] tracking-wide leading-none mb-0.5">A SEGUIR</p>
                        <p className="text-[11px] font-black text-slate-800 truncate leading-tight">{exercises[currentIndex + 1].exercise_name}</p>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">{exercises[currentIndex + 1].sets || exercises[currentIndex + 1].sets_json?.length || 3} Séries • {exercises[currentIndex + 1].muscle_group}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between h-[64px] px-1 gap-4">
                    <div className="flex flex-col items-start shrink-0">
                      <span className="text-[9.5px] font-black uppercase tracking-[0.2em] text-slate-400">SÉRIE</span>
                      <span className="text-xs font-black text-slate-700 tracking-tighter">
                        {currentSet} DE {activeSetsData.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-1">
                      <button
                        disabled={!canGoToPreviousSet()}
                        onClick={goToPreviousSet}
                        className="w-11 h-11 bg-slate-50 border border-slate-100/70 hover:bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 transition-all duration-100 active:scale-[0.93]"
                      >
                        <ChevronLeft size={16} strokeWidth={4} />
                      </button>

                      <button
                        onClick={isResting ? () => { 
                          log("[REST_SKIPPED] Manual skip");
                          if (pendingSetToComplete !== null) advanceWorkout(pendingSetToComplete);
                        } : handlePrimarySetAction}
                        disabled={!historyId || saving || isTransitioning || undoBusy}
                        className="flex-1 h-11 bg-[#7BA7FF] hover:bg-[#6b97ee] hover:scale-[1.01] active:scale-[0.96] text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-100 flex items-center justify-center gap-2 shadow-md shadow-[#7BA7FF]/20"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            {isResting 
                              ? (timeLeft <= 0 ? "PRÓXIMA SÉRIE" : "PULAR") 
                              : (isWorkoutTerminal ? "FINALIZAR" : "CONCLUIR")}
                            {!isResting && (isWorkoutTerminal ? <CheckCircle2 size={12} strokeWidth={4} /> : <ArrowRight size={12} strokeWidth={4} />)}
                          </>
                        )}
                      </button>

                      <button
                        disabled={!canGoToNextSet()}
                        onClick={goToNextSet}
                        className="w-11 h-11 bg-slate-50 border border-slate-100/70 hover:bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 transition-all duration-100 active:scale-[0.93]"
                      >
                        <ChevronRight size={16} strokeWidth={4} />
                      </button>
                    </div>

                    <div 
                      className="flex flex-col items-end shrink-0 cursor-pointer" 
                      onClick={() => {
                        setDockState('compact');
                        userDockPreferenceRef.current = 'compact';
                      }}
                    >
                      <span className="text-[9.5px] font-black uppercase tracking-[0.2em] text-slate-400 font-sans">DESCANSO</span>
                      <span className={`text-xs font-black tracking-tight font-mono ${isResting ? 'text-[#7BA7FF] animate-pulse' : 'text-slate-400'}`}>
                        {formatTime(Math.max(0, timeLeft))}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* STATE 2 — COMPACT */}
              {activeDockMode === 'compact' && (
                <div className="flex flex-col gap-3.5 pt-1.5 pb-4">
                  {/* NEXT EXERCISE PREVIEW (if resting and final set) */}
                  {isResting && isFinalSetOfExercise && exercises[currentIndex + 1] && (
                    <div className="bg-[#7BA7FF]/5 border border-[#7BA7FF]/15 rounded-xl p-2.5 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="w-11 h-9 bg-white rounded-lg overflow-hidden shrink-0 shadow-sm border border-slate-100/60">
                        {exercises[currentIndex + 1].exercise_image || (exercises[currentIndex + 1] as any).image_url ? (
                          <img src={exercises[currentIndex + 1].exercise_image || (exercises[currentIndex + 1] as any).image_url} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Dumbbell size={14} className="text-slate-350" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 text-left">
                        <p className="text-[9.5px] font-black uppercase text-[#7BA7FF] tracking-wide leading-none mb-0.5">A SEGUIR</p>
                        <p className="text-xs font-black text-slate-800 truncate leading-tight">{exercises[currentIndex + 1].exercise_name}</p>
                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">{exercises[currentIndex + 1].sets || exercises[currentIndex + 1].sets_json?.length || 3} Séries • {exercises[currentIndex + 1].muscle_group}</p>
                      </div>
                    </div>
                  )}

                  {/* 1. Timer Block */}
                  <div className="flex items-center justify-between bg-slate-50 border border-slate-100 rounded-xl p-1 shadow-sm">
                    <button 
                      aria-label="Reduzir descanso em 10 segundos" onClick={() => handleAdjustTimer(-10)}
                      className="w-12 h-8 bg-white hover:bg-slate-50 text-slate-400 font-extrabold text-[9px] tracking-widest rounded-lg border border-slate-100 shadow-sm active:scale-95 transition-all flex items-center justify-center"
                    >
                      -10S
                    </button>

                    <div className="flex flex-col items-center">
                      <span className={`text-xl font-black tracking-tight font-mono leading-none ${isResting ? 'text-[#7BA7FF]' : 'text-slate-500'}`}>
                        {formatTime(Math.max(0, timeLeft))}
                      </span>
                      <span className="text-[9px] font-[1000] text-slate-400 uppercase tracking-[0.15em] mt-0.5">DESCANSO</span>
                    </div>

                    <button 
                      aria-label="Aumentar descanso em 10 segundos" onClick={() => handleAdjustTimer(10)}
                      className="w-12 h-8 bg-white hover:bg-slate-50 text-slate-400 font-extrabold text-[9px] tracking-widest rounded-lg border border-slate-100 shadow-sm active:scale-95 transition-all flex items-center justify-center"
                    >
                      +10S
                    </button>
                  </div>

                  {/* 2. PESO | REPS | RPE quick adjusting rows */}
                  {quickAdjustData && <>
                  {isResting && quickAdjustIndex !== null && <p className="text-center text-xs font-semibold text-slate-600">Ajustar próxima série · {quickAdjustIndex + 1}</p>}
                  <div className="grid grid-cols-3 gap-2 items-center text-center">
                    {/* PESO */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-400 mb-0.5">Peso</span>
                      <div className="flex items-center gap-1 bg-slate-50/80 py-0.5 px-1 rounded-xl border border-slate-100">
                        <button 
                          onClick={() => {
                            const currentVal = quickAdjustData?.weight || 0;
                            changeQuickSet('weight', Math.max(0, currentVal - 2));
                          }}
                          aria-label="Diminuir peso em 2 kg"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-100 shadow-sm font-black text-slate-600 flex items-center justify-center hover:bg-slate-50 active:scale-90 active:bg-slate-100 transition-all"
                        >
                          -
                        </button>
                        <span className="w-10 text-xs font-black text-slate-700 tracking-tight font-mono text-center">
                          {quickAdjustData?.weight || 0}k
                        </span>
                        <button 
                          onClick={() => {
                            const currentVal = quickAdjustData?.weight || 0;
                            changeQuickSet('weight', currentVal + 2);
                          }}
                          aria-label="Aumentar peso em 2 kg"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-100 shadow-sm font-black text-slate-600 flex items-center justify-center hover:bg-slate-50 active:scale-90 active:bg-slate-100 transition-all"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* REPS */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-400 mb-0.5">Reps</span>
                      <div className="flex items-center gap-1 bg-slate-50/80 py-0.5 px-1 rounded-xl border border-slate-100">
                        <button 
                          onClick={() => {
                            const currentVal = quickAdjustData?.reps || 10;
                            changeQuickSet('reps', Math.max(1, currentVal - 1));
                          }}
                          aria-label="Diminuir uma repetição"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-100 shadow-sm font-black text-slate-600 flex items-center justify-center hover:bg-slate-50 active:scale-90 active:bg-slate-100 transition-all"
                        >
                          -
                        </button>
                        <span className="w-8 text-xs font-black text-slate-700 tracking-tight font-mono text-center">
                          {quickAdjustData?.reps || 10}
                        </span>
                        <button 
                          onClick={() => {
                            const currentVal = quickAdjustData?.reps || 10;
                            changeQuickSet('reps', currentVal + 1);
                          }}
                          aria-label="Aumentar uma repetição"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-100 shadow-sm font-black text-slate-600 flex items-center justify-center hover:bg-slate-50 active:scale-90 active:bg-slate-100 transition-all"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* RPE */}
                    <div className="flex flex-col items-center">
                      <span className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-400 mb-0.5">Esforço RPE</span>
                      <div className="flex gap-0.5 bg-slate-50 p-0.5 rounded-xl border border-slate-100">
                        {[8, 9, 10].map(rpeVal => {
                          const active = (quickAdjustData?.rpe || 8) === rpeVal;
                          return (
                            <button
                              key={rpeVal}
                              onClick={() => {
                                changeQuickSet('rpe', rpeVal);
                                playSensoryTone?.('click');
                                playHapticFeedback?.('light');
                              }}
                              aria-label={`RPE ${rpeVal}${active ? ' (selecionado)' : ''}`}
                              aria-pressed={active}
                              className={`w-6 h-6 rounded-md text-[9px] font-black leading-none transition-all ${
                                active 
                                  ? "bg-[#7BA7FF] text-white shadow-sm" 
                                  : "text-slate-400 hover:text-slate-600"
                              }`}
                            >
                              {rpeVal}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  </>}

                  {/* 3. Navigation & Complete button row */}
                  <div className="flex items-center gap-2 w-full">
                    <button
                      disabled={!canGoToPreviousSet()}
                      onClick={goToPreviousSet}
                      className="w-11 h-11 bg-slate-50 border border-slate-100/70 hover:bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 transition-all active:scale-90"
                    >
                      <ChevronLeft size={16} strokeWidth={4} />
                    </button>

                    <button
                      onClick={isResting ? () => { 
                        log("[REST_SKIPPED] Manual skip");
                        if (pendingSetToComplete !== null) advanceWorkout(pendingSetToComplete);
                      } : handlePrimarySetAction}
                      disabled={!historyId || saving || isTransitioning || undoBusy}
                      className="flex-1 h-11 bg-[#7BA7FF] hover:bg-[#6b97ee] text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-md shadow-[#7BA7FF]/25"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          {isResting 
                            ? (timeLeft <= 0 ? "PRÓXIMA SÉRIE" : "PULAR DESCANSO") 
                            : (isWorkoutTerminal ? "FINALIZAR TREINO" : "CONCLUIR SÉRIE")}
                          {!isResting && (isWorkoutTerminal ? <CheckCircle2 size={12} strokeWidth={4} /> : <ArrowRight size={12} strokeWidth={4} />)}
                        </>
                      )}
                    </button>

                    <button
                      disabled={!canGoToNextSet()}
                      onClick={goToNextSet}
                      className="w-11 h-11 bg-slate-50 border border-slate-100/70 hover:bg-slate-100 rounded-xl flex items-center justify-center text-slate-500 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 transition-all active:scale-90"
                    >
                      <ChevronRight size={16} strokeWidth={4} />
                    </button>
                  </div>
                </div>
              )}

              {/* STATE 3 — EXPANDED */}
              {activeDockMode === 'expanded' && (
                <div className="flex flex-col gap-4 overflow-y-auto max-h-[calc(72vh-50px)] pb-12 pr-1 pt-1 scrollbar-none">
                  
                  <div key={JSON.stringify([user?.id, workoutId, historyId])}>
                    <SessionProgressCarousel
                      progress={isSessionReady && !isHydrating ? sessionProgress({
                        exercises, savedSets: workoutPerformance, savedCompleted: completedSetsByExercise,
                        active: comparisonReady ? {index: currentIndex, sets: activeSetsData, completed: completedSetIndices} : undefined,
                      }) : null}
                    />
                  </div>

                  {/* 2. Current Set Controls */}
                  {quickAdjustData && (
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3">
                    <div className="flex justify-between items-center mb-2.5">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{isResting ? "AJUSTE DA PRÓXIMA SÉRIE" : "AJUSTE DA SÉRIE ATUAL"}</span>
                      <span className="text-[10px] font-bold text-slate-500 font-mono">Série {(quickAdjustIndex ?? 0) + 1}/{activeSetsData.length}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {/* PESO */}
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Peso</span>
                        <div className="flex items-center gap-1 bg-white py-0.5 px-1 rounded-xl border border-slate-100 shadow-sm">
                          <button 
                            onClick={() => {
                              const currentVal = quickAdjustData?.weight || 0;
                              changeQuickSet('weight', Math.max(0, currentVal - 2));
                            }}
                            className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 font-bold text-slate-500 flex items-center justify-center hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="w-12 text-xs font-black text-slate-700 tracking-tight font-mono text-center">
                            {quickAdjustData?.weight || 0}kg
                          </span>
                          <button 
                            onClick={() => {
                              const currentVal = quickAdjustData?.weight || 0;
                              changeQuickSet('weight', currentVal + 2);
                            }}
                            className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 font-bold text-slate-500 flex items-center justify-center hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* REPS */}
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Reps</span>
                        <div className="flex items-center gap-1 bg-white py-0.5 px-1 rounded-xl border border-slate-100 shadow-sm">
                          <button 
                            onClick={() => {
                              const currentVal = quickAdjustData?.reps || 10;
                              changeQuickSet('reps', Math.max(1, currentVal - 1));
                            }}
                            className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 font-bold text-slate-400 flex items-center justify-center hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="w-8 text-xs font-black text-slate-700 tracking-tight font-mono text-center">
                            {quickAdjustData?.reps || 10}
                          </span>
                          <button 
                            onClick={() => {
                              const currentVal = quickAdjustData?.reps || 10;
                              changeQuickSet('reps', currentVal + 1);
                            }}
                            className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-100 font-bold text-slate-400 flex items-center justify-center hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      {/* RPE */}
                      <div className="flex flex-col items-center">
                        <span className="text-[8px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">Esforço RPE</span>
                        <div className="flex gap-0.5 bg-white p-0.5 rounded-xl border border-slate-100 shadow-sm">
                          {[8, 9, 10].map(rpeVal => {
                            const active = (quickAdjustData?.rpe || 8) === rpeVal;
                            return (
                              <button
                                key={rpeVal}
                                onClick={() => {
                                  changeQuickSet('rpe', rpeVal);
                                  playSensoryTone?.('click');
                                  playHapticFeedback?.('light');
                                }}
                                className={`w-7 h-7 rounded-lg text-xs font-black leading-none transition-all ${
                                  active 
                                    ? "bg-[#7BA7FF] text-white shadow-sm" 
                                    : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                {rpeVal}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                  )}

                  {/* 3. Rest Timer panel */}
                  <div className="flex items-center justify-between bg-white border border-slate-100 rounded-2xl p-2 shadow-sm">
                    <button 
                      aria-label="Reduzir descanso em 10 segundos" onClick={() => handleAdjustTimer(-10)}
                      className="w-12 h-9 bg-slate-50 hover:bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center active:scale-95 transition-all font-black text-[9px] tracking-widest shadow-sm border border-slate-100"
                    >
                      -10S
                    </button>

                    <div className="flex flex-col items-center">
                      <span className={`text-2xl font-black font-mono leading-none tracking-tighter ${isResting ? 'text-[#7BA7FF]' : 'text-slate-700'}`}>
                        {formatTime(Math.max(0, timeLeft))}
                      </span>
                      <span className="text-[9px] font-[1000] text-slate-400/85 uppercase tracking-wide mt-0.5">DESCANSO ADAPTATIVO</span>
                    </div>

                    <button 
                      aria-label="Aumentar descanso em 10 segundos" onClick={() => handleAdjustTimer(10)}
                      className="w-12 h-9 bg-slate-50 hover:bg-slate-100 text-slate-400 rounded-xl flex items-center justify-center active:scale-95 transition-all font-black text-[9px] tracking-widest shadow-sm border border-slate-100"
                    >
                      +10S
                    </button>
                  </div>

                  {/* 4. Complete button */}
                  <button
                    onClick={isResting ? () => { 
                      log("[REST_SKIPPED] Manual skip");
                      if (pendingSetToComplete !== null) advanceWorkout(pendingSetToComplete);
                    } : handlePrimarySetAction}
                    disabled={!historyId || saving || isTransitioning || undoBusy}
                    className="w-full h-12 bg-[#7BA7FF] hover:bg-[#6b97ee] text-white rounded-xl text-xs font-[1000] uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-[#7BA7FF]/25 shrink-0"
                  >
                    {saving ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        {isResting 
                          ? (timeLeft <= 0 ? "PRÓXIMA SÉRIE" : "PULAR DESCANSO") 
                          : (isWorkoutTerminal ? "FINALIZAR TREINO" : "CONCLUIR SÉRIE")}
                        {!isResting && (isWorkoutTerminal ? <CheckCircle2 size={13} strokeWidth={4} /> : <ArrowRight size={13} strokeWidth={4} />)}
                      </>
                    )}
                  </button>

                  {/* 7. Extra Premium Upcoming Queue */}
                  <div className="bg-slate-50 border border-slate-100 rounded-3xl p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <List size={14} className="text-slate-400" />
                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-500">Mudar Fila ou Reordenar</h4>
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase font-mono">{exercises.length} no total</span>
                    </div>

                    <div className="space-y-2">
                      {exercises.map((ex, idx) => {
                        if (idx < currentIndex) return null;
                        
                        const isCurrent = idx === currentIndex;
                        const isNext = idx === currentIndex + 1;
                        const label = isCurrent ? "ATUAL" : isNext ? "PRÓXIMO" : "DEPOIS";
                        
                        return (
                          <div 
                            key={idx}
                            {...swipeProps(idx)}
                            style={{ position: "relative", touchAction: "pan-y" }}
                            className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all ${
                              isCurrent 
                                ? 'bg-white border-[#7BA7FF]/30 shadow-md ring-2 ring-[#7BA7FF]/5' 
                                : 'bg-white/40 border-slate-100'
                            }`}
                          >
                            {renderSwipeAction(idx)}
                            <div className="flex items-center gap-3 min-w-0">
                              <div 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openExercisePreview(
                                    ex.exercise_name || "",
                                    ex.exercise_image || (ex as any).image_url || "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=150&h=150&auto=format&fit=crop",
                                    ex.muscle_group || "", getProtocolExerciseVideo(ex)
                                  );
                                }}
                                className="w-16 h-12 bg-slate-100 rounded-xl overflow-hidden shrink-0 border border-slate-50 relative cursor-pointer hover:scale-[1.05] active:scale-95 transition-all z-10"
                              >
                                <img 
                                  src={ex.exercise_image || (ex as any).image_url || "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=150&h=150&auto=format&fit=crop"} 
                                  alt="" 
                                  className="w-full h-full object-cover" 
                                  referrerPolicy="no-referrer" 
                                />
                              </div>
                              <div className="min-w-0">
                                <span className={`text-[9px] font-extrabold tracking-wide uppercase block ${
                                  isCurrent ? 'text-[#7BA7FF]' : 'text-slate-400'
                                }`}>
                                  {label}
                                </span>
                                <h5 className="text-[11px] font-black text-slate-800 uppercase tracking-tighter truncate leading-[1.1] mt-0.5">
                                  {ex.exercise_name}
                                </h5>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 relative">
                              {/* Reorder actions */}
                              {idx > currentIndex && (
                                <div className="flex items-center gap-0.5 mr-0.5">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (idx > currentIndex + 1) {
                                        const updated = [...exercises];
                                        const temp = updated[idx];
                                        updated[idx] = updated[idx - 1];
                                        updated[idx - 1] = temp;
                                        useWorkoutStore.setState({ exercises: updated } as any);
                                        if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updated);
                                        playSensoryTone?.('click');
                                        playHapticFeedback?.('light');
                                      }
                                    }}
                                    disabled={idx === currentIndex + 1}
                                    className={`w-6 h-6 rounded-md flex items-center justify-center border text-slate-450 hover:bg-slate-50 active:scale-95 transition-all ${
                                      idx === currentIndex + 1 ? 'opacity-30 cursor-not-allowed border-slate-50 text-slate-200' : 'border-slate-100 bg-white'
                                    }`}
                                    title="Mover para cima"
                                  >
                                    <ChevronUp size={12} strokeWidth={3} />
                                  </button>
                                  
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (idx < exercises.length - 1) {
                                        const updated = [...exercises];
                                        const temp = updated[idx];
                                        updated[idx] = updated[idx + 1];
                                        updated[idx + 1] = temp;
                                        useWorkoutStore.setState({ exercises: updated } as any);
                                        if (isGuestWorkout) saveGuestWorkoutTemp(workoutId, updated);
                                        playSensoryTone?.('click');
                                        playHapticFeedback?.('light');
                                      }
                                    }}
                                    disabled={idx === exercises.length - 1}
                                    className={`w-6 h-6 rounded-md flex items-center justify-center border text-slate-450 hover:bg-slate-50 active:scale-95 transition-all ${
                                      idx === exercises.length - 1 ? 'opacity-30 cursor-not-allowed border-slate-50 text-slate-200' : 'border-slate-100 bg-white'
                                    }`}
                                    title="Mover para baixo"
                                  >
                                    <ChevronDown size={12} strokeWidth={3} />
                                  </button>
                                </div>
                              )}

                              {/* Three Dots Button for alterations */}
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContextMenuIndex(contextMenuIndex === idx ? null : idx);
                                  playHapticFeedback('light');
                                }}
                                className={`p-1.5 rounded-lg transition-all ${
                                  contextMenuIndex === idx 
                                    ? "bg-slate-900 text-white" 
                                    : "bg-slate-100 text-slate-500 hover:text-slate-800"
                                }`}
                                title="Alterações de Exercício"
                              >
                                <MoreVertical size={12} strokeWidth={2.5} />
                              </button>

                              {/* Dropdown Menu */}
                              <AnimatePresence>
                                {contextMenuIndex === idx && (
                                  <motion.div 
                                    initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                    transition={{ duration: 0.12 }}
                                    className="absolute right-0 top-8 z-[200] bg-white/95 backdrop-blur-xl border border-slate-200/50 rounded-2xl shadow-[0_12px_30px_rgba(15,23,42,0.12)] p-1.5 min-w-[200px] flex flex-col gap-0.5"
                                  >
                                    {idx !== currentIndex ? (
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          playHapticFeedback('success');
                                          setContextMenuIndex(null);
                                          if (confirm(`Começar a executar "${ex.exercise_name}" agora em substituição ao atual?`)) {
                                            setCurrentIndex(idx);
                                            setCurrentSet(1);
                                            setIsResting(false);
                                            const savedCompleted = completedSetsByExercise[idx] || new Set();
                                            setCompletedSetIndices(savedCompleted);
                                            setLastSet(null);
                                            playSensoryTone('success');
                                            showSuccess(`Iniciando execução de: ${ex.exercise_name}`);
                                          }
                                        }}
                                        className="w-full px-3 py-2 bg-indigo-50/50 hover:bg-indigo-50 text-left text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                      >
                                        <Play size={13} className="text-indigo-500 fill-indigo-500/20" /> Executar Agora
                                      </button>
                                    ) : (
                                      <button 
                                        disabled
                                        className="w-full px-3 py-2 bg-slate-50 text-slate-400 border border-slate-100 text-left text-[11px] font-extrabold uppercase tracking-wider rounded-xl flex items-center gap-2 transition-all cursor-not-allowed opacity-60"
                                      >
                                        <Play size={13} className="text-slate-400" /> Já em Execução
                                      </button>
                                    )}
                                    
                                    {/* Substituir */}
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playHapticFeedback('light');
                                        if (!canReplaceBeforeFirstSet(idx, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
                      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício.")); return;
                    }
                    setReplaceIndex(idx);
                                        setExerciseSelectorMode('replace');
                                        setShowExercisesList(true);
                                        setContextMenuIndex(null);
                                      }}
                                      className="w-full px-3 py-2 hover:bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-700 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                    >
                                      <RefreshCw size={13} className="text-slate-400" /> Substituir Exercício
                                    </button>

                                    {/* Excluir Exercício */}
                                    {exercises.length > 1 && (
                                      <button 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          playHapticFeedback('light');
                                          setContextMenuIndex(null);
                                          requestRemoval(idx);
                                        }}
                                        className="w-full px-3 py-2 hover:bg-rose-50 text-left text-[11px] font-black uppercase tracking-wider text-rose-500 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                      >
                                        <Trash2 size={13} className="text-rose-500" /> Excluir Exercício
                                      </button>
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                </div>
              )}
            </motion.div>
          </div>
        </motion.div>
      </ScreenState>
      )}

      {/* OVERLAY DE LISTA DE EXERCÍCIOS / PAINEL DE PROTOCOLO ADAPTATIVO */}
      <AnimatePresence>
        {showExercisesList && (
          <div className="fixed inset-0 z-[200] flex flex-col justify-end">
            {/* Background Blur Overlay */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, pointerEvents: "none" }}
              onClick={() => {
                if (exerciseSelectorMode) {
                  setExerciseSelectorMode(null);
                } else {
                  setShowExercisesList(false);
                  setContextMenuIndex(null);
                }
              }}
              className="absolute inset-0 bg-slate-900/60"
            />

            {/* Float Full-Height Sheet */}
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%", pointerEvents: "none" }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              drag="y"
              dragControls={protocolSheetDragControls}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.22 }}
              dragMomentum={false}
              onDragEnd={(_, info) => {
                if (shouldCloseSheetFromDrag(info.offset.y, info.velocity.y)) closeProtocolSheet();
              }}
              className="mt-auto bg-white rounded-t-[1.5rem] p-6 shadow-2xl relative z-10 max-w-md mx-auto w-full max-h-[92vh] overflow-hidden flex flex-col border border-white/40"
            >
              {/* Drag Handle Indicator */}
              <div
                data-workout-sheet-handle="true"
                onPointerDown={(event) => protocolSheetDragControls.start(event)}
                className="w-full -mt-2 pt-2 pb-4 flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none"
                aria-label="Deslize para baixo para fechar"
              >
                <div className="w-12 h-1 bg-slate-200/80 rounded-full" />
              </div>

              {exerciseSelectorMode !== null ? (
                /* ================= PREMIUM EXERCISE SELECTOR ================= */
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Selector Header */}
                  <div className="flex items-center gap-3 mb-2 shrink-0">
                    <button 
                      onClick={() => setExerciseSelectorMode(null)}
                      className="p-2 -ml-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-50 transition-colors"
                    >
                      <ChevronLeft size={20} strokeWidth={3} />
                    </button>
                    <div>
                      <h3 className="text-sm font-black uppercase tracking-[0.1em] text-slate-800 leading-none">
                        {exerciseSelectorMode === 'add' ? "Adicionar Exercício" : "Substituir Exercício"}
                      </h3>
                      <p className="text-[10px] font-bold text-slate-404 mt-1 uppercase tracking-wider">
                        {exerciseSelectorMode === 'replace' && replaceIndex !== null && exercises[replaceIndex]
                          ? `Substituindo: ${exercises[replaceIndex].exercise_name}` 
                          : "Explore a Biblioteca KYRON"}
                      </p>
                    </div>
                  </div>

                  {/* Selector Search Input */}
                  <div className="relative mb-2 shrink-0">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      type="text"
                      placeholder="Pesquisar por nome, equipamento, músculo..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-11 pr-10 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-semibold placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7BA7FF]/30 focus:border-[#7BA7FF] transition-all"
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 bg-slate-200/50 hover:bg-slate-200 rounded-full transition-colors"
                      >
                        <X size={12} strokeWidth={3} />
                      </button>
                    )}
                  </div>

                  {/* Canonical category/subcategory filters derived from available exercises. */}
                  <div className="space-y-1.5 pb-1 mb-1 shrink-0">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                      {['Tudo', ...selectorFilterGroups.map((group) => group.name)].map((cat) => {
                        const isActive = cat === 'Tudo'
                          ? selectedMuscleGroup === 'Tudo'
                          : activeSelectorFilterGroup?.name === cat;
                        return (
                          <button
                            key={cat}
                            onClick={() => {
                              setSelectedMuscleGroup(cat);
                              playHapticFeedback('light');
                            }}
                            className={`px-3 py-2 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                              isActive
                                ? "bg-slate-900 text-white border-slate-950"
                                : "bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100"
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>

                    {activeSelectorFilterGroup && activeSelectorFilterGroup.subgroups.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1" aria-label={`Subcategorias de ${activeSelectorFilterGroup.name}`}>
                        {activeSelectorFilterGroup.subgroups.map((subgroup) => (
                          <button
                            key={subgroup.name}
                            onClick={() => {
                              setSelectedMuscleGroup(subgroup.name);
                              playHapticFeedback('light');
                            }}
                            className={`px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-wider transition-all whitespace-nowrap border ${
                              selectedMuscleGroup === subgroup.name
                                ? "bg-indigo-600 text-white border-indigo-600"
                                : "bg-indigo-50/60 text-indigo-500 border-indigo-100 hover:bg-indigo-50"
                            }`}
                          >
                            {subgroup.name} · {subgroup.count}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {exerciseSelectorMode === 'replace' && (
                    <div className="shrink-0 mb-2">
                      <ReplacementRefinements filters={replacement.filters} options={replacement.options}
                        onChange={replacement.setFilters}
                        onReset={() => { replacement.resetFilters(); setSearchQuery(''); }} />
                    </div>
                  )}

                  {/* Keep suggestions in the add flow, not in the replacement sheet. */}
                  {exerciseSelectorMode === 'add' && <div className="space-y-2 mb-4 shrink-0">
                    {getSmartSelectorContext().map((adv, idx) => (
                      <motion.div 
                        key={idx}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setSearchQuery(adv.searchPreset);
                          playHapticFeedback('light');
                        }}
                        className="bg-blue-50/50 border border-blue-100/55 rounded-2xl p-3 flex items-start gap-3 cursor-pointer hover:bg-blue-50 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-xl bg-blue-100/60 flex items-center justify-center text-blue-500 shrink-0">
                          <Sparkles size={14} className="fill-blue-500/20" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-center">
                            <span className="text-[8px] font-black uppercase tracking-widest text-blue-500">{adv.badge}</span>
                            <span className="text-[7px] font-black text-slate-300 uppercase tracking-widest leading-none bg-white px-1.5 py-0.5 rounded border">Auto</span>
                          </div>
                          <p className="text-[10px] font-bold text-slate-800 leading-tight mt-0.5">{adv.title}</p>
                          <p className="text-[9px] text-slate-500 leading-snug mt-0.2">{adv.desc}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>}

                  {/* Exercises Selector Results View */}
                  <div data-workout-scrollable="true" style={{ touchAction: "pan-y" }} className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-2 select-none no-scrollbar overscroll-contain">
                    {loadingExercisesDetail ? (
                      <div className="flex flex-col items-center justify-center py-10 gap-3">
                        <Loader2 className="w-8 h-8 text-[#7BA7FF] animate-spin" />
                        <p className="text-xs font-bold text-slate-400 tracking-wider uppercase">KYRON OS sintonizando...</p>
                      </div>
                    ) : filteredSelectorExercises.length === 0 ? (
                      <div className="text-center py-10">
                        <p className="text-xs font-semibold text-slate-400">Nenhum exercício correspondente a estes filtros.</p>
                        {exerciseSelectorMode === 'replace' && <button type="button"
                          onClick={() => { replacement.resetFilters(); setSearchQuery(''); }}
                          className="min-h-[44px] font-semibold text-xs text-indigo-600">Limpar filtros e pesquisar na biblioteca</button>}
                      </div>
                    ) : (
                      filteredSelectorExercises.map((ex) => (
                        <ExerciseSelectorRow key={ex.id} exercise={ex} favorite={favoritesList.includes(ex.id)}
                          busy={selectorBusy} onSelect={selectCatalogueExercise} onPreview={previewCatalogueExercise}
                          favoriteBusy={!favoriteOwnerId || favoritePending.has(ex.id)}
                          onToggleFavorite={exerciseSelectorMode === 'replace' ? toggleCatalogueFavorite : undefined} />
                      ))
                    )}
                  </div>
                </div>
              ) : (
                /* ================= ADAPTIVE LAYER MANAGER PANEL ================= */
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Panel Header */}
                  <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100 shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-slate-50 text-slate-500 flex items-center justify-center">
                        <Zap size={18} className="fill-current stroke-current" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900 leading-tight">Protocolo Adaptativo</h3>
                        <p className="text-xs font-medium text-slate-500 mt-0.5">
                          {exercises.length} exercícios na sessão
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setShowExercisesList(false);
                        setContextMenuIndex(null);
                      }}
                      className="h-9 px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all cursor-pointer"
                      title="Fechar painel" aria-label="Fechar protocolo adaptativo"
                    >
                      Fechar <X size={12} strokeWidth={3} />
                    </button>
                  </div>

                  {/* Exercises Segment Tracker */}
                  <div data-workout-scrollable="true" style={{ touchAction: "pan-y" }} className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5 no-scrollbar overscroll-contain">
                    
                    {/* 1. COMPLETED BLOCK */}
                    {exercises.filter((_, idx) => idx < currentIndex).length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2 px-1">
                          <CheckCircle2 size={12} className="text-emerald-500" strokeWidth={3} />
                          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Exercícios anteriores</h4>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {exercises.map((ex, idx) => {
                            if (idx >= currentIndex) return null;
                            return (
                              <div 
                                key={ex.exercise_id || idx}
                                className="py-3 flex items-center justify-between gap-2 select-none"
                              >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <span className="text-[10px] font-black w-6 h-6 shrink-0 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center border border-slate-150">
                                    {idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{ex.muscle_group || 'Geral'}</p>
                                    <span className="font-medium text-sm text-slate-500 block leading-snug break-words mt-0.5">{ex.exercise_name}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Check className="text-emerald-500" size={18} strokeWidth={3} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 2. ACTIVE EXERCISE (Pulse / Biological glow) */}
                    {exercises[currentIndex] && (
                      <div className="space-y-3 animate-fadeIn">
                        <h4 className="text-[10px] font-bold text-blue-500 uppercase tracking-[0.15em] px-1 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                          Em execução
                        </h4>
                        <div 
                          className="bg-blue-50/50 rounded-xl border-l-2 border-[#7BA7FF] px-3 py-3 relative overflow-visible"
                        >
                          
                          <div className="flex items-center justify-between relative z-10">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span className="text-[10px] font-black w-6 h-6 shrink-0 rounded-full bg-[#7BA7FF] text-white flex items-center justify-center ">
                                {currentIndex + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] uppercase tracking-wide text-slate-400 font-medium leading-none mb-1">
                                  {(exercises[currentIndex]?.muscle_group || 'Geral').toUpperCase()}
                                </p>
                                <span className="font-semibold text-sm text-slate-900 block leading-snug break-words">{exercises[currentIndex]?.exercise_name}</span>
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-xs text-slate-500 font-medium">
                                  <span>{exercises[currentIndex]?.sets_json?.length || exercises[currentIndex]?.sets || 3} {(exercises[currentIndex]?.sets_json?.length || exercises[currentIndex]?.sets || 3) === 1 ? 'série' : 'séries'}</span>
                                  <span className="text-slate-300 font-normal">•</span>
                                  <span>{exercises[currentIndex]?.weight || 0}kg</span>
                                </div>
                              </div>
                            </div>
                            
                            {/* Actions Group */}
                            <div className="flex items-center gap-1 shrink-0 ml-2 relative z-50">
                              <button
                                type="button"
                                disabled={!(getProtocolExerciseImage(exercises[currentIndex]) || getProtocolExerciseVideo(exercises[currentIndex]))}
                                aria-label={`Ver imagem de ${exercises[currentIndex].exercise_name}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openExercisePreview(exercises[currentIndex].exercise_name || "", getProtocolExerciseImage(exercises[currentIndex]) || "", exercises[currentIndex].muscle_group || "", getProtocolExerciseVideo(exercises[currentIndex]));
                                }}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-25 disabled:cursor-not-allowed"
                              >
                                <Eye size={16} />
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContextMenuIndex(contextMenuIndex === currentIndex ? null : currentIndex);
                                  playHapticFeedback('light');
                                }}
                                aria-label={`Opções de ${exercises[currentIndex].exercise_name}`}
                                className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${
                                  contextMenuIndex === currentIndex 
                                    ? "bg-slate-900 text-white" 
                                    : "bg-slate-100 text-slate-500 hover:text-slate-850"
                                }`}
                              >
                                <MoreVertical size={14} strokeWidth={2.5} />
                              </button>

                              {/* FLOATING CONTEXT MENU WITH GLASSMORPHISM */}
                              <AnimatePresence>
                                {contextMenuIndex === currentIndex && (
                                  <motion.div 
                                    initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                    transition={{ duration: 0.12 }}
                                    className="absolute right-0 top-11 z-[200] bg-white/95 backdrop-blur-xl border border-slate-200/50 rounded-2xl shadow-[0_12px_30px_rgba(15,23,42,0.12)] p-1.5 min-w-[200px] flex flex-col gap-0.5"
                                  >
                                    {/* Substituir */}
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playHapticFeedback('light');
                                        if (!canReplaceBeforeFirstSet(currentIndex, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
                      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício.")); return;
                    }
                    setReplaceIndex(currentIndex);
                                        setExerciseSelectorMode('replace');
                                        setContextMenuIndex(null);
                                      }}
                                      className="w-full px-3 py-2 hover:bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-705 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                    >
                                      <RefreshCw size={13} className="text-slate-400" /> Substituir Exercício
                                    </button>

                                    {/* Excluir Exercício */}
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        playHapticFeedback('light');
                                        setContextMenuIndex(null);
                                        requestRemoval(currentIndex);
                                      }}
                                      className="w-full px-3 py-2 hover:bg-rose-50 text-left text-[11px] font-black uppercase tracking-wider text-rose-500 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                    >
                                      <Trash2 size={13} className="text-rose-455" /> Excluir Exercício
                                    </button>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. FUTURE/UPCOMING BLOCK */}
                    {exercises.filter((_, idx) => idx > currentIndex).length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] px-1">Próximos exercícios</h4>
                        <div className="divide-y divide-slate-100">
                          {exercises.map((ex, idx) => {
                            if (idx <= currentIndex) return null;
                            const isMenuOpened = contextMenuIndex === idx;
                            return (
                              <motion.div 
                                key={ex.exercise_id || idx}
                                {...swipeProps(idx)}
                                style={{ position: "relative", touchAction: "pan-y" }}
                                layout
                                className="py-3 flex flex-col transition-colors"
                              >
                                {renderSwipeAction(idx)}
                                <div className="flex items-center justify-between w-full">
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <span className="text-[10px] font-black w-6 h-6 shrink-0 rounded-full bg-slate-150 text-slate-500 flex items-center justify-center border border-slate-200">
                                      {idx + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <span className="text-[10px] uppercase tracking-wide text-slate-400 font-medium leading-none block mb-1">
                                        {(ex.muscle_group || 'Geral').toUpperCase()}
                                      </span>
                                      <span className="text-sm font-semibold text-slate-900 block leading-snug break-words">{ex.exercise_name}</span>
                                      
                                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-xs text-slate-500 font-medium">
                                        <span>{ex.sets_json?.length || ex.sets || 3} {(ex.sets_json?.length || ex.sets || 3) === 1 ? 'série' : 'séries'}</span>
                                        <span className="text-slate-300 font-normal">•</span>
                                        <span>{ex.weight || 0}kg</span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0 ml-2 relative z-50">
                                    <button
                                      type="button"
                                      disabled={!(getProtocolExerciseImage(ex) || getProtocolExerciseVideo(ex))}
                                      aria-label={`Ver imagem de ${ex.exercise_name}`}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        openExercisePreview(ex.exercise_name || "", getProtocolExerciseImage(ex) || "", ex.muscle_group || "", getProtocolExerciseVideo(ex));
                                      }}
                                      className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-25 disabled:cursor-not-allowed"
                                    >
                                      <Eye size={16} />
                                    </button>
                                    {/* Action trigger menu */}
                                    <button 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setContextMenuIndex(isMenuOpened ? null : idx);
                                        playHapticFeedback('light');
                                      }}
                                      aria-label={`Opções de ${ex.exercise_name}`}
                                      className={`w-8 h-8 flex items-center justify-center rounded-lg transition-all ${
                                        isMenuOpened 
                                          ? "bg-slate-900 text-white" 
                                          : "bg-slate-200/50 text-slate-500 hover:text-slate-800"
                                      }`}
                                    >
                                      <MoreVertical size={12} strokeWidth={2.5} />
                                    </button>

                                    {/* FLOATING CONTEXT MENU WITH GLASSMORPHISM */}
                                    <AnimatePresence>
                                      {isMenuOpened && (
                                        <motion.div 
                                          initial={{ opacity: 0, scale: 0.95, y: -5 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.95, y: -5 }}
                                          transition={{ duration: 0.12 }}
                                          className="absolute right-0 top-9 z-[200] bg-white/95 backdrop-blur-xl border border-slate-200/50 rounded-2xl shadow-[0_12px_30px_rgba(15,23,42,0.12)] p-1.5 min-w-[200px] flex flex-col gap-0.5"
                                        >
                                          {/* Executar Agora */}
                                          <button 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playHapticFeedback('success');
                                              setContextMenuIndex(null);
                                              if (confirm(`Começar a executar "${ex.exercise_name}" agora em substituição ao atual?`)) {
                                                setCurrentIndex(idx);
                                                setCurrentSet(1);
                                                setIsResting(false);
                                                const savedCompleted = completedSetsByExercise[idx] || new Set();
                                                setCompletedSetIndices(savedCompleted);
                                                setLastSet(null);
                                                setShowExercisesList(false);
                                                playSensoryTone('success');
                                                showSuccess(`Iniciando execução de: ${ex.exercise_name}`);
                                              }
                                            }}
                                            className="w-full px-3 py-2 bg-indigo-50/50 hover:bg-indigo-50 text-left text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                          >
                                            <Play size={13} className="text-indigo-500 fill-indigo-500/20" /> Executar Agora
                                          </button>

                                          {/* Substituir */}
                                          <button 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playHapticFeedback('light');
                                              if (!canReplaceBeforeFirstSet(idx, currentIndex, completedSetsByExercise, completedSetIndices, pendingSetToComplete)) {
                      showError(new Error("Só é possível substituir antes de concluir a primeira série do exercício.")); return;
                    }
                    setReplaceIndex(idx);
                                              setExerciseSelectorMode('replace');
                                              setContextMenuIndex(null);
                                            }}
                                            className="w-full px-3 py-2 hover:bg-slate-50 text-left text-[11px] font-black uppercase tracking-wider text-slate-707 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                          >
                                            <RefreshCw size={13} className="text-slate-400" /> Substituir Exercício
                                          </button>
                                          


                                          {/* Excluir Exercício */}
                                          <button 
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              playHapticFeedback('light');
                                              setContextMenuIndex(null);
                                              requestRemoval(idx);
                                            }}
                                            className="w-full px-3 py-2 hover:bg-rose-50 text-left text-[11px] font-black uppercase tracking-wider text-rose-500 rounded-xl flex items-center gap-2 transition-all cursor-pointer"
                                          >
                                            <Trash2 size={13} className="text-rose-455" /> Excluir Exercício
                                          </button>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>

                                    {/* Reorder Buttons */}
                                    <div className="flex flex-col items-center gap-0.5 ml-0.5 pl-1 border-l border-slate-100">
                                      <button
                                        disabled={idx === currentIndex + 1}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          moveExercise(idx, 'up');
                                        }}
                                        className={`w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 transition-colors ${
                                          idx === currentIndex + 1 ? "opacity-20 cursor-not-allowed" : ""
                                        }`}
                                        title="Subir na fila"
                                      >
                                        <ChevronUp size={14} strokeWidth={3} />
                                      </button>
                                      <button
                                        disabled={idx === exercises.length - 1}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          moveExercise(idx, 'down');
                                        }}
                                        className={`w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 transition-colors ${
                                          idx === exercises.length - 1 ? "opacity-20 cursor-not-allowed" : ""
                                        }`}
                                        title="Descer na fila"
                                      >
                                        <ChevronDown size={14} strokeWidth={3} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* BOTTOM FLOATING ACTIONS WORKOUT AREA */}
                  <div className="pt-4 border-t border-slate-100 shrink-0">
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setExerciseSelectorMode('add');
                        playHapticFeedback('light');
                      }}
                      className="w-full h-11 rounded-xl bg-[#7BA7FF] hover:bg-[#6c9bf0] text-white font-semibold text-sm flex items-center justify-center gap-2 border-none transition-all active:translate-y-0.5 shrink-0"
                    >
                      <Plus size={16} strokeWidth={3} />
                      Adicionar exercício
                    </motion.button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {addDraft&&<div role="dialog" aria-modal="true" aria-label="Configurar exercício para esta sessão" className="fixed inset-0 z-[2200] flex items-end sm:items-center justify-center bg-slate-900/50 p-3"><form className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl text-slate-900" onSubmit={event=>{event.preventDefault();if(selectorBusyRef.current)return;selectorBusyRef.current=true;setSelectorBusy(true);void handleAddExerciseToSession(addDraft.exercise,addDraft).catch(showError).finally(()=>{selectorBusyRef.current=false;setSelectorBusy(false)})}}>
      <h3 className="text-lg font-bold">{addDraft.exercise.name}</h3><p className="text-sm text-slate-500 mt-1">Adicione ao final desta sessão. A ficha original permanece igual.</p>
      <div className="grid grid-cols-2 gap-3 mt-4">{([{key:'sets',label:'Séries',min:1,max:20,step:1},{key:'reps',label:'Repetições',min:1,max:100,step:1},{key:'weight',label:'Carga (kg)',min:0,max:500,step:'any'},{key:'rest',label:'Descanso (s)',min:0,max:600,step:1}] as const).map(field=><label key={field.key} className="text-xs font-semibold">{field.label}<input aria-label={field.label} type="number" required min={field.min} max={field.max} step={field.step} value={addDraft[field.key]} onChange={event=>setAddDraft(previous=>previous?{...previous,[field.key]:Number(event.target.value)}:null)} className="mt-1 block w-full min-h-11 rounded-xl border border-slate-200 px-3 text-base"/></label>)}</div>
      <div className="flex gap-2 mt-5"><button type="button" onClick={()=>setAddDraft(null)} className="min-h-11 flex-1 rounded-xl border border-slate-200 font-semibold">Cancelar</button><button type="submit" disabled={selectorBusy} className="min-h-11 flex-1 rounded-xl bg-blue-700 text-white font-semibold">Adicionar à sessão</button></div></form></div>}
      {/* MODAL DE SAÍDA */}
      <AnimatePresence>
        {showExitModal && (
          <div className="fixed inset-0 z-[1300] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => {if(!naturalFinishPending)setShowExitModal(false)}} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
            />
            <motion.div role="dialog" aria-modal="true" aria-label={naturalFinishPending?"Escolha de finalização":"Interromper treino"}
              initial={{ scale: 0.9, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.9, opacity: 0, y: 20 }} 
              className="w-full max-w-sm bg-white rounded-[2.5rem] p-8 shadow-2xl relative z-10 border border-slate-50 overflow-hidden"
            >
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-[#7BA7FF]/10 rounded-full flex items-center justify-center mb-6">
                  <Target size={32} className="text-[#7BA7FF]" />
                </div>
                <h3 className="text-xl font-[1000] text-slate-900 uppercase tracking-tighter mb-2">{naturalFinishPending?"Treino encerrado":"Interromper Treino?"}</h3>
                <p className="text-sm text-slate-500 font-medium leading-relaxed mb-8">
                  {incompleteSummary.complete
                    ? 'Todas as séries foram concluídas. Deseja salvar e encerrar esta sessão?'
                    : `Sessão parcial: faltam ${incompleteSummary.remainingSets} séries em ${incompleteSummary.incompleteExercises} exercícios. Somente séries concluídas serão salvas.`}
                </p>
                {!incompleteSummary.complete && (
                  <ul className="w-full mb-6 text-left space-y-2 max-h-40 overflow-y-auto" aria-label="Séries pendentes">
                    {incompleteSummary.details.map((item) => (
                      <li key={item.name} className="text-xs font-bold text-slate-600 flex justify-between gap-4">
                        <span>{item.name}</span>
                        <span className="text-amber-600 whitespace-nowrap">{item.remainingSets} pendente{item.remainingSets === 1 ? '' : 's'}</span>
                      </li>
                    ))}
                  </ul>
                )}
                
                <div className="w-full space-y-3">
                  <button 
                    onClick={() => finishWorkout(true, naturalFinishPending&&incompleteSummary.complete, !incompleteSummary.complete)}
                    disabled={finishing || undoBusy || incompleteSummary.completedSets === 0}
                    className="w-full py-4 bg-[#7BA7FF] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-[#7BA7FF]/25 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    {finishing
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : incompleteSummary.complete ? 'Salvar e Sair' : 'Finalizar sessão parcial'}
                  </button>
                  <button 
                    onClick={() => finishWorkout(false)} 
                    disabled={finishing||undoBusy}
                    className="w-full py-4 bg-white border border-slate-100 text-slate-400 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center"
                  >
                    Descartar
                  </button>
                  {lastCompletion&&<button type="button" onClick={()=>void undoLastCompletion()} disabled={saving||undoBusy||isTransitioning||finishing} className="w-full min-h-11 rounded-2xl border border-blue-200 text-blue-700 font-semibold">Desfazer última série</button>}
                  {!naturalFinishPending&&<button 
                    onClick={() => setShowExitModal(false)}
                    className="w-full py-2 text-slate-300 font-black text-[10px] uppercase tracking-widest hover:text-slate-500 transition-colors"
                  >
                    Cancelar
                  </button>}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL DE EVOLUÇÃO DA FICHA */}
      <AnimatePresence>
        {showEvolutionModal && (
          <div className="fixed inset-0 z-[1400] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.9, opacity: 0, y: 20 }} 
              className="w-full max-w-sm bg-white rounded-[2.5rem] p-6 shadow-2xl relative z-10 border border-slate-100/50 max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex flex-col items-center text-center">
                <div className="w-16 h-16 bg-violet-50 border border-violet-100 rounded-full flex items-center justify-center mb-6 shadow-inner relative">
                  <Sparkles size={28} className="text-violet-600 animate-pulse" />
                  <span className="absolute -top-1 -right-1 bg-violet-600 text-[8px] font-black uppercase text-white px-2 py-0.5 rounded-full tracking-wider animate-bounce">
                    Novo
                  </span>
                </div>
                
                <h3 className="text-xl font-[1000] text-slate-800 tracking-tight leading-6 mb-2">
                  Como deseja salvar as alterações?
                </h3>
                
                <p className="text-xs text-slate-500 font-semibold leading-relaxed mb-6">
                  O treino já foi registrado no histórico. Escolha o que deseja manter para os próximos treinos.
                </p>

                {/* Box de Resumo de Mudanças */}
                <div className="w-full bg-slate-50 border border-slate-200/50 rounded-3xl p-4 mb-8 text-left space-y-2.5 max-h-[160px] overflow-y-auto custom-scrollbar">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    <Dumbbell size={11} className="text-violet-500" strokeWidth={3} /> Alterações detectadas:
                  </p>
                  {sessionDiff.diffs.map((diff, dIdx) => (
                    <motion.div 
                      key={dIdx} 
                      initial={{ opacity: 0, x: -10 }} 
                      animate={{ opacity: 1, x: 0 }} 
                      transition={{ delay: dIdx * 0.08 }}
                      className="flex items-start gap-2 text-slate-700 text-xs font-bold animate-fadeIn"
                    >
                      <Check size={14} className="text-violet-500 shrink-0 mt-0.5" strokeWidth={3} />
                      <span className="leading-tight text-slate-655">{diff}</span>
                    </motion.div>
                  ))}
                </div>
                
                <div className="w-full space-y-3">
                  <button 
                    onClick={() => handleApplyTemplateEvolution()} 
                    disabled={saving}
                    className="w-full py-4 bg-violet-600 hover:bg-violet-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-violet-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 border border-violet-700/10"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Atualizar ficha"}
                  </button>
                  <label className="block text-left text-xs font-semibold text-slate-600">
                    Nome da nova ficha
                    <input value={newWorkoutName} onChange={event => setNewWorkoutName(event.target.value)} disabled={saving}
                      maxLength={100} className="mt-1 w-full rounded-xl border border-slate-200 p-3" />
                  </label>
                  <button onClick={() => handleSaveSeparateDestination('new')} disabled={saving || !newWorkoutName.trim()}
                    className="w-full py-3 rounded-2xl bg-violet-50 text-violet-700 font-bold text-xs">Salvar como nova ficha</button>
                  <button onClick={() => handleSaveSeparateDestination('data')} disabled={saving}
                    className="w-full py-3 rounded-2xl bg-slate-100 text-slate-700 font-bold text-xs">Só o histórico, sem mudar a ficha</button>
                  <p className="text-[11px] text-slate-500">Essa opção não altera a ficha. As séries que você concluiu já estão no histórico. Atualizar ficha muda o plano. Nova ficha cria outra e mantém esta.</p>
                  <button onClick={() => handleDiscardTemplateEvolution()}
                    disabled={saving}
                    className="w-full py-4 bg-white border border-slate-100 hover:bg-slate-50 text-slate-400 hover:text-slate-500 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center"
                  >
                    Não salvar alterações
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL PARA SALVAR PADRÕES DE EXERCÍCIO */}
      {removedBackup && !isFinished && !showEvolutionModal && <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-[250] bg-white shadow-lg rounded-xl p-3 flex gap-3 items-center"><span>Exercício removido</span><button className="text-blue-600 font-bold" onClick={undoRemoval}>Desfazer</button><button aria-label="Fechar aviso" onClick={() => setRemovedBackup(null)}>×</button></div>}
      <AnimatePresence>
        {savePrompt && (
          <div className="fixed inset-0 z-[1500] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => savePrompt.resolve(false)} 
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.9, opacity: 0, y: 20 }} 
              className="w-full max-w-sm bg-white rounded-[2.5rem] p-8 shadow-2xl relative z-10 border border-slate-100/50 overflow-hidden text-center"
            >
              <div className="flex flex-col items-center">
                <div className="w-16 h-16 bg-blue-50 border border-blue-100 rounded-full flex items-center justify-center mb-6 shadow-inner relative">
                  <Dumbbell size={28} className="text-blue-600" strokeWidth={3} />
                  <span className="absolute -top-1 -right-1 bg-amber-500 text-[8px] font-black uppercase text-white px-2 py-0.5 rounded-full tracking-wider animate-bounce">
                    Salvar
                  </span>
                </div>
                
                <h3 className="text-xl font-[1000] text-slate-800 tracking-tight leading-6 mb-2">
                  Salvar novo padrão?
                </h3>
                
                <p className="text-xs text-slate-505 font-medium leading-relaxed mb-6">
                  Deseja atualizar as informações padrão de <span className="text-blue-600 font-extrabold">"{savePrompt.exObj?.exercise_name}"</span> para as suas próximas sessões?
                </p>

                {/* Box de Resumo de Mudanças */}
                <div className="w-full bg-slate-50 border border-slate-200/55 rounded-3xl p-5 mb-8 text-left space-y-3.5 max-h-[220px] overflow-y-auto no-scrollbar">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 justify-start">
                    <CheckCircle2 size={12} className="text-blue-600" strokeWidth={3} /> Novos dados sugeridos:
                  </p>
                  
                  <div className="grid grid-cols-2 gap-3 text-xs font-bold text-slate-700">
                    <div className="bg-white p-3 rounded-2xl border border-slate-100">
                      <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1">Séries</p>
                      <p className="text-sm font-black text-slate-800">{savePrompt.setsJson.length} séries</p>
                    </div>
                    
                    <div className="bg-white p-3 rounded-2xl border border-slate-100">
                      <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-1">Descanso</p>
                      <p className="text-sm font-black text-slate-800">{savePrompt.exObj?.rest_time || 60}s</p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
                    <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wide mb-2">Detalhamento por Série:</p>
                    {savePrompt.setsJson.map((s, sIdx) => (
                      <div key={sIdx} className="flex justify-between items-center text-xs font-bold text-slate-755 bg-white/60 px-3 py-1.5 rounded-xl border border-slate-100/30">
                        <span className="text-slate-400 text-[10px] font-extrabold font-mono">SÉRIE {sIdx + 1}</span>
                        <span className="text-slate-800 font-extrabold">{s.weight}kg × {s.reps}</span>
                        <span className="text-amber-600 font-extrabold text-[10px]">RPE {s.rpe}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="w-full space-y-3">
                  <button 
                    onClick={() => {
                      savePrompt.resolve(true);
                      setSavePrompt(null);
                    }} 
                    className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 border border-blue-700/10"
                  >
                    Sim, Atualizar Padrão
                  </button>
                  <button 
                    onClick={() => {
                      savePrompt.resolve(false);
                      setSavePrompt(null);
                    }} 
                    className="w-full py-4 bg-white border border-slate-100 hover:bg-slate-50 text-slate-400 hover:text-slate-500 rounded-2xl font-black text-xs uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center"
                  >
                    Não, Próximo Exercício
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL DE DELEÇÃO DE SÉRIE POR SWIPE */}
      <AnimatePresence>
        {setToDelete !== null && (
          <div className="fixed inset-0 z-[2500] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              onClick={() => setSetToDelete(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-md" 
            />
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 15 }} 
              animate={{ scale: 1, opacity: 1, y: 0 }} 
              exit={{ scale: 0.95, opacity: 0, y: 15 }} 
              className="relative bg-white border border-slate-100 rounded-[2rem] p-6 w-full max-w-sm shadow-2xl flex flex-col items-center text-center gap-4 z-10"
            >
              <div className="w-12 h-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500 shadow-inner">
                <Trash2 size={24} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-sm font-[1000] text-slate-800 uppercase tracking-wider mb-1">Excluir esta série?</h3>
                <p className="text-xs text-slate-500 font-bold leading-relaxed">Esta ação removerá a Série {setToDelete + 1} do seu treino e atualizará as estatísticas de volume e carga.</p>
              </div>
              
              <div className="flex gap-3 w-full mt-2">
                <button
                  onClick={() => setSetToDelete(null)}
                  className="flex-1 py-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[#475569] font-black text-[10px] uppercase tracking-widest rounded-xl transition active:scale-95 duration-150"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    handleDeleteSet(setToDelete!);
                    setSetToDelete(null);
                  }}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-black text-[10px] uppercase tracking-widest rounded-xl shadow-lg shadow-rose-200 transition active:scale-95 duration-150"
                >
                  Excluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FLOATING UNDO BANNER */}
      <AnimatePresence>
        {lastDeletedBackup && (
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            className="fixed bottom-24 left-4 right-4 z-[9999] max-w-sm mx-auto"
          >
            <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4 backdrop-blur-md bg-opacity-95">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                  <Trash2 size={18} strokeWidth={2.5} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-black text-slate-100 leading-tight">Série excluída</p>
                  <p className="text-[10px] font-bold text-slate-400 leading-none mt-1 font-sans">
                    Toque para desfazer antes que expire
                  </p>
                </div>
              </div>

              <button
                onClick={handleUndoDeleteSet}
                className="bg-[#7BA7FF] hover:bg-[#6b97ee] text-white px-4 py-2 rounded-xl text-[10px] font-[1000] uppercase tracking-wider transition active:scale-95 duration-100 shadow-lg shadow-[#7BA7FF]/20"
              >
                Desfazer
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
