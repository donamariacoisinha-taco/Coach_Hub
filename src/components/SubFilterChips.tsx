
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface SubFilterChipsProps {
  cuts: string[];
  selectedCut: string | null;
  onSelect: (cut: string | null) => void;
  label?: string;
  className?: string;
}

export const SubFilterChips: React.FC<SubFilterChipsProps> = ({ cuts, selectedCut, onSelect, label, className }) => {
  return (
    <AnimatePresence mode="wait">
      {cuts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          aria-label={label}
          className={`flex gap-2 overflow-x-auto no-scrollbar py-1 ${className ?? 'px-6'}`}
        >
          {cuts.map((cut) => (
            <button
              key={cut}
              type="button"
              onClick={() => onSelect(selectedCut === cut ? null : cut)}
              aria-pressed={selectedCut === cut}
              className={`shrink-0 inline-flex items-center min-h-11 px-4 rounded-2xl text-[9px] font-black uppercase tracking-widest transition-all border ${
                selectedCut === cut
                  ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                  : 'bg-white text-slate-500 border-slate-100 active:bg-slate-50'
              }`}
            >
              {cut}
            </button>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
