import React from 'react';
import type { ReplacementFilterOptions, ReplacementFilters } from '../lib/exercises/replacementFilters';

interface Props {
  filters: ReplacementFilters;
  options: ReplacementFilterOptions;
  onChange: (filters: ReplacementFilters) => void;
  onReset: () => void;
  showMuscle?: boolean;
}

/** Native controls stay compact and accessible on phone and desktop. */
export const ReplacementRefinements: React.FC<Props> = ({ filters, options, onChange, onReset, showMuscle = false }) => {
  const active = Object.values(filters).some(Boolean);
  const isCardio = filters.muscle === 'Cardio' || filters.pattern === 'Cardio' || !filters.muscle || !!filters.intensity || !!filters.impact;
  const fields: Array<{ key: keyof ReplacementFilters; label: string; values: string[] }> = [
    ...(showMuscle ? [{ key: 'muscle' as const, label: 'Grupo muscular', values: options.muscles }] : []),
    { key: 'pattern', label: 'Movimento', values: options.patterns },
    { key: 'goal', label: 'Objetivo', values: options.goals },
    ...(isCardio ? [
      { key: 'intensity' as const, label: 'Intensidade', values: options.intensities },
      { key: 'impact' as const, label: 'Impacto', values: options.impacts },
    ] : []),
  ];
  return (
    <div className="space-y-1.5" aria-label="Filtros de substituição">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-slate-500">
          {active ? 'Filtros editáveis · alternativas mais próximas primeiro' : 'Biblioteca completa · alternativas mais próximas primeiro'}
        </p>
        <button type="button" onClick={onReset}
          className="min-h-[44px] shrink-0 text-[10px] font-bold text-indigo-600 underline underline-offset-2">
          Ver toda a biblioteca
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {fields.map(({ key, label, values }) => (
          <label key={key} className="relative min-w-[112px] max-w-[180px] shrink-0 flex-1">
            <span className="absolute top-1.5 left-3 text-[9px] font-semibold text-slate-500 pointer-events-none">{label}</span>
            <select aria-label={label} value={filters[key]}
              onChange={(event) => onChange({ ...filters, [key]: event.target.value })}
              className={`w-full min-h-[46px] rounded-xl border bg-white pt-4 pb-1.5 pl-2.5 pr-1 text-[11px] font-semibold text-slate-700 focus:ring-2 focus:ring-indigo-200 ${filters[key] ? 'border-indigo-300 bg-indigo-50/50' : 'border-slate-200'}`}>
              <option value="">Todos</option>
              {[...new Set([filters[key], ...values].filter(Boolean))].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
};
