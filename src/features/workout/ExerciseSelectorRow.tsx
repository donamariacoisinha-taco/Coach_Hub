import React from "react";
import { useCatalogExerciseMedia } from "../../lib/exercises/catalogMedia";
import { Dumbbell, Heart, Plus, Play } from "lucide-react";

// Keep catalogue rows independent of the player's timer ticks.
export const ExerciseSelectorRow = React.memo(function ExerciseSelectorRow({ exercise, favorite, busy, favoriteBusy, onToggleFavorite, onSelect, onPreview }: {
  exercise: any; favorite: boolean; busy: boolean;
  favoriteBusy?: boolean;
  onToggleFavorite?: (exerciseId: string, favorite: boolean) => void;
  onSelect: (exercise: any) => void;
  onPreview: (exercise: any, media?: { image: string; video?: string }) => void;
}) {
  const media = useCatalogExerciseMedia(exercise);
  return (
    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 flex items-center gap-3"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '66px' }}>
      <button type="button" disabled={!media.available || busy} aria-label={`${media.available ? "Ver demonstração de" : "Demonstração indisponível:"} ${exercise.name}`}
        onClick={() => onPreview(exercise, { image: media.image, video: media.video })} className="w-[60px] h-11 rounded-xl bg-slate-100 overflow-hidden shrink-0 disabled:opacity-40">
        {media.image ? <img src={media.image} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" referrerPolicy="no-referrer" onError={media.onImageError} /> : media.video ? <Play className="mx-auto text-blue-700" size={18} aria-hidden="true" /> : <span className="flex flex-col items-center text-slate-500 gap-0.5"><Dumbbell size={16} aria-hidden="true"/><span className="text-[8px] leading-none">Sem mídia</span></span>}
      </button>
      <button type="button" disabled={busy} onClick={() => onSelect(exercise)}
        className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left disabled:opacity-50" aria-label={`Selecionar ${exercise.name}`}>
        <span className="min-w-0">
          <span className="font-bold text-xs text-slate-800 block leading-snug">{exercise.name}</span>
          <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wide mt-0.5">{exercise.muscle_group} • {exercise.equipment || 'Não informado'}</span>
        </span>
        {!onToggleFavorite && <span className="flex items-center gap-1.5 shrink-0">{favorite && <Heart size={12} className="text-rose-500 fill-rose-500" />}<Plus size={16} className="text-[#7BA7FF]" /></span>}
      </button>
      {onToggleFavorite && (
        <div className="flex shrink-0 items-center">
          <button type="button" disabled={busy || favoriteBusy} aria-pressed={favorite}
            aria-label={`Favorito: ${exercise.name}`}
            title={favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            onClick={() => onToggleFavorite(exercise.id, favorite)}
            className="grid size-11 place-items-center rounded-xl hover:bg-slate-200/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:opacity-50">
            <Heart size={17} aria-hidden="true" className={favorite ? 'fill-rose-500 text-rose-500' : 'text-slate-500'} />
          </button>
          <button type="button" disabled={busy} onClick={() => onSelect(exercise)}
            className="grid size-11 place-items-center rounded-xl text-[#7BA7FF] hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 disabled:opacity-50"
            aria-label={`Substituir por ${exercise.name}`}>
            <Plus size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
});
