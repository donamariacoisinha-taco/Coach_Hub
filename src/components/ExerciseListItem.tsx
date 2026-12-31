
import React from 'react';
import { Exercise } from '../types';
import { motion } from 'motion/react';
import { useExercisePreview } from '../context/ExercisePreviewContext';
import { Replace, Info, Heart, Check, Play, Dumbbell } from 'lucide-react';
import { isApprovedGymPlanVideo } from '../lib/exercises/gymPlanMedia';
import { useCatalogExerciseMedia } from '../lib/exercises/catalogMedia';

interface ExerciseListItemProps {
  exercise: Exercise;
  onSelect: (exercise: Exercise) => void;
  isReplacing: boolean;
  isFavorite?: boolean;
  isSelected?: boolean;
  showCheckbox?: boolean;
}

export const ExerciseListItem: React.FC<ExerciseListItemProps> = ({ 
  exercise, 
  onSelect, 
  isReplacing, 
  isFavorite,
  isSelected = false,
  showCheckbox = false
}) => {
  const { openExercisePreview } = useExercisePreview();
  const approvedGymPlan = isApprovedGymPlanVideo(exercise.video_url);
  const media = useCatalogExerciseMedia(exercise);

  return (
    <motion.div
      whileTap={{ backgroundColor: 'rgba(241, 245, 249, 1)' }}
      onClick={() => {
        if ('vibrate' in navigator) navigator.vibrate(10);
        onSelect(exercise);
      }}
      className={`flex items-center gap-4 py-4 px-6 border-b border-slate-100 cursor-pointer active:bg-slate-50 transition-colors group ${
        isSelected ? 'bg-slate-50' : ''
      }`}
    >
      <button type="button" disabled={!media.available} aria-label={(media.available ? 'Ver demonstração: ' : 'Demonstração indisponível: ') + exercise.name}
        onClick={(e) => {
          e.stopPropagation();
          openExercisePreview(
            exercise.name || "",
            media.image,
            exercise.muscle_group || "", media.video
          );
        }}
        className="relative w-[84px] h-14 bg-slate-50 rounded-xl overflow-hidden flex items-center justify-center p-2 shrink-0 hover:scale-[1.05] active:scale-95 transition-all cursor-zoom-in z-10"
      >
        {media.image ? <img src={media.image} alt="" className="w-full h-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={media.onImageError} />
          : media.video ? <Play aria-hidden="true" className="size-6 text-blue-700" />
          : <span className="text-slate-500 flex flex-col items-center gap-0.5"><Dumbbell aria-hidden="true" className="size-5" /><span className="text-[8px] leading-none font-semibold">Sem mídia</span></span>}
        {isFavorite && (
          <div className="absolute top-1 right-1 text-amber-500">
            <Heart size={10} fill="currentColor" />
          </div>
        )}
      </button>
      
      <div className="flex-1 min-w-0">
        <h4 className="text-[15px] font-bold text-slate-900 leading-tight line-clamp-2">
          <button type="button" aria-label={`Selecionar ${exercise.name}`} onClick={e=>{ e.stopPropagation(); if ('vibrate' in navigator) navigator.vibrate(10); onSelect(exercise); }} className="text-left rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700">{exercise.name}</button>
        </h4>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest">
            {exercise.muscle_group}
          </span>
          {exercise.anatomical_cut && (
            <>
              <div className="w-1 h-1 rounded-full bg-slate-200" />
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                {exercise.anatomical_cut}
              </span>
            </>
          )}
        </div>
        {approvedGymPlan && <p className="mt-1 text-[10px] font-medium leading-tight text-blue-800">Vídeo GymPlan · {exercise.equipment || 'Confira o equipamento'}</p>}
      </div>

      <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
        showCheckbox
          ? isSelected
            ? 'bg-[#7BA7FF] text-white shadow-md scale-105'
            : 'bg-white text-slate-300 border border-slate-200 hover:border-slate-400'
          : 'bg-slate-50 text-slate-300 group-active:bg-slate-900 group-active:text-white'
      }`}>
        {showCheckbox ? (
          isSelected ? (
            <Check size={18} strokeWidth={3} />
          ) : (
            <div className="w-4 h-4 rounded-full border border-slate-300" />
          )
        ) : isReplacing ? (
          <Replace size={16} />
        ) : (
          <Info size={16} />
        )}
      </div>
    </motion.div>
  );
};
