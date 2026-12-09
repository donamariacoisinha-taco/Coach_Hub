import { memo } from 'react';
import { Dumbbell, Heart, Plus } from 'lucide-react';

// Keep catalogue rows independent of the player's timer ticks.
export const ExerciseSelectorRow = memo(function ExerciseSelectorRow({ exercise, favorite, busy, favoriteBusy, onFavorite, onSelect, onPreview }: {
  exercise: any; favorite: boolean; busy: boolean;
  favoriteBusy?:boolean;
  onFavorite?: (exerciseId:string) => void;
  onSelect: (exercise: any) => void;
  onPreview: (exercise: any) => void;
}) {
  return (
    <div className="relative bg-slate-50 border border-slate-100 rounded-2xl p-3 flex items-center gap-3"
      style={{ contentVisibility: 'auto', containIntrinsicSize: '66px' }}>
      <button type="button" disabled={!exercise.image_url || busy} aria-label={`Ver imagem de ${exercise.name}`}
        onClick={() => onPreview(exercise)} className="w-[60px] h-10 rounded-xl bg-slate-100 overflow-hidden shrink-0 disabled:opacity-40">
        {exercise.image_url ? <img src={exercise.image_url} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : <Dumbbell size={16} className="mx-auto text-slate-400" />}
      </button>
      <button type="button" disabled={busy} onClick={() => onSelect(exercise)}
        className="flex-1 min-w-0 min-h-11 flex items-center justify-between gap-2 text-left disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-600" aria-label={`Selecionar ${exercise.name}`}>
        <span className={onFavorite?"min-w-0 pr-10":"min-w-0"}>
          <span className="font-bold text-xs text-slate-800 block leading-snug">{exercise.name}</span>
          <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-wide mt-0.5">{exercise.muscle_group} • {exercise.equipment || 'Livre'}</span>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">{!onFavorite && favorite && <Heart size={12} className="text-rose-500 fill-rose-500" />}<Plus size={16} className="text-[#487dce]" aria-hidden="true" /></span>
      </button>
      {onFavorite && <button type="button" aria-label={`Favorito: ${exercise.name}`}
        aria-pressed={favorite} title={favorite?'Remover dos favoritos':'Marcar como favorito'}
        disabled={busy||favoriteBusy} onClick={()=>onFavorite(exercise.id)}
        className={`absolute right-9 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50 ${favorite?'text-rose-600':'text-slate-500'}`}>
        <Heart size={16} className={favorite?'fill-current':''} aria-hidden="true"/>
      </button>}
    </div>
  );
});
