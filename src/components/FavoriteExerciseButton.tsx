import React from 'react';
import { Heart } from 'lucide-react';
import { FavoriteToggleEvent } from '../hooks/useFavoriteExercises';

interface FavoriteExerciseButtonProps {
  exerciseId: string;
  exerciseName: string;
  isFavorite: boolean;
  onToggle: (event: FavoriteToggleEvent, exerciseId: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Alvo de toque de 44px. O toque para na estrela e não seleciona nem substitui o exercício.
 */
export const FavoriteExerciseButton: React.FC<FavoriteExerciseButtonProps> = ({
  exerciseId,
  exerciseName,
  isFavorite,
  onToggle,
  disabled = false,
  className = '',
}) => {
  const name = exerciseName.trim() || 'exercício';
  const label = isFavorite ? `Remover ${name} dos favoritos` : `Favoritar ${name}`;

  const stop = (event: React.SyntheticEvent) => {
    event.stopPropagation();
  };

  return (
    <button
      type="button"
      aria-pressed={isFavorite}
      aria-disabled={disabled}
      aria-label={label}
      title={isFavorite ? 'Remover dos favoritos' : 'Favoritar'}
      onPointerDown={stop}
      onMouseDown={stop}
      onClick={(event) => {
        event.preventDefault();
        stop(event);
        if (disabled) return;
        onToggle(event, exerciseId);
      }}
      className={`min-w-11 min-h-11 w-11 h-11 rounded-2xl border inline-flex items-center justify-center shrink-0 touch-manipulation transition-all active:scale-90 ${
        isFavorite
          ? 'text-amber-500 bg-amber-50 border-amber-100'
          : 'text-slate-300 bg-slate-50 border-slate-100 hover:bg-slate-100'
      } ${className}`}
    >
      <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
};
