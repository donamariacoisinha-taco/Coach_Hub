
import React from 'react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { X, Search } from 'lucide-react';
import { Exercise } from '../types';
import { useExerciseFilters } from '../hooks/useExerciseFilters';
import { FilterChips } from './FilterChips';
import { SubFilterChips } from './SubFilterChips';
import { ExerciseListItem } from './ExerciseListItem';
import { shouldCloseSheetFromDrag } from '../lib/ui/sheetGestures';
import { ReplacementRefinements } from './ReplacementRefinements';
import { isApprovedGymPlanVideo } from '../lib/exercises/gymPlanMedia';

interface ExerciseReplaceScreenProps {
  isOpen: boolean;
  onClose: () => void;
  availableExercises: Exercise[];
  onSelect: (exercise: any) => void;
  replacingIndex: number | null;
  currentExercise?: any;
  favoriteIds?: Set<string>;
}

export const ExerciseReplaceScreen: React.FC<ExerciseReplaceScreenProps> = ({
  isOpen,
  onClose,
  availableExercises,
  onSelect,
  replacingIndex,
  currentExercise,
  favoriteIds = new Set<string>()
}) => {
  const sheetDragControls = useDragControls();
  const {
    search,
    setSearch,
    selectedMuscle,
    handleMuscleSelect,
    selectedCut,
    setSelectedCut,
    filteredExercises,
    availableMuscles,
    availableCuts,
    replacement,
    resetAll,
  } = useExerciseFilters(availableExercises, replacingIndex !== null ? currentExercise : undefined, favoriteIds, isOpen);

  const [selectedItems, setSelectedItems] = React.useState<Exercise[]>([]);
  const [gymPlanOnly, setGymPlanOnly] = React.useState(false);
  const gymPlanCount = React.useMemo(() => availableExercises.filter(ex => ex.is_active !== false && isApprovedGymPlanVideo(ex.video_url)).length, [availableExercises]);
  const visibleExercises = gymPlanOnly ? filteredExercises.filter(ex => isApprovedGymPlanVideo(ex.video_url)) : filteredExercises;
  const resetLibrary = () => { setGymPlanOnly(false); resetAll(); };
  const toggleGymPlan = () => {
    // Explicitly requested broader source view; no automatic relaxation of replacement filters.
    if (!gymPlanOnly) resetAll();
    setGymPlanOnly(v => !v);
  };

  React.useEffect(() => {
    if (isOpen) {
      setSelectedItems([]);
      setGymPlanOnly(false);
    }
  }, [isOpen, currentExercise?.exercise_id, currentExercise?.id]);

  const toggleSelection = React.useCallback((exercise: Exercise) => {
    setSelectedItems(prev => {
      const exists = prev.some(item => item.id === exercise.id);
      if (exists) {
        return prev.filter(item => item.id !== exercise.id);
      } else {
        return [...prev, exercise];
      }
    });
  }, []);

  const handleItemClick = React.useCallback((ex: Exercise) => {
    if (replacingIndex !== null) {
      onSelect(ex);
    } else {
      toggleSelection(ex);
    }
  }, [replacingIndex, onSelect, toggleSelection]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1200] flex items-end justify-center">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
          />
          <motion.div 
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            drag="y"
            dragControls={sheetDragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.22 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (shouldCloseSheetFromDrag(info.offset.y, info.velocity.y)) onClose();
            }}
            className="w-full h-[94vh] bg-[#F7F8FA] rounded-t-[3rem] flex flex-col relative z-10 overflow-hidden shadow-2xl"
          >
            <div
              onPointerDown={(event) => sheetDragControls.start(event)}
              className="w-full pt-4 pb-3 flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing touch-none"
              aria-label="Deslize para baixo para fechar"
            >
              <div className="w-12 h-1.5 bg-slate-200 rounded-full" />
            </div>
            
            <header className="px-6 pt-1 pb-2 flex justify-between items-center bg-[#F7F8FA] shrink-0">
              <div className="flex flex-col min-w-0 pr-3">
                <h3 className="text-xl font-black tracking-tighter text-slate-900 uppercase">
                  {replacingIndex !== null ? 'Substituir' : 'Biblioteca'}
                </h3>
                {replacingIndex !== null && currentExercise && <p className="text-xs text-slate-600 truncate mt-1">Substituindo: {currentExercise.exercise_name || currentExercise.name}</p>}
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {visibleExercises.length} opções disponíveis {replacingIndex === null && selectedItems.length > 0 && `• ${selectedItems.length} selecionados`}
                </p>
              </div>
              <button 
                onClick={onClose} 
                className="w-12 h-12 flex items-center justify-center bg-white rounded-2xl text-slate-400 active:text-slate-900 shadow-sm transition-all"
              >
                <X size={24} />
              </button>
            </header>

            {/* SEARCH & FILTERS STICKY AREA */}
            <div className="bg-[#F7F8FA] z-20 space-y-2 pb-3 shrink-0">
              <div className="px-8">
                <div className="relative">
                  <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input 
                    type="text" 
                    autoFocus={replacingIndex === null}
                    autoComplete="off"
                    name="exercise-library-search"
                    placeholder="BUSCAR EXERCÍCIO..." 
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full pl-14 pr-6 h-12 bg-white border border-slate-100 rounded-full text-slate-900 font-bold text-sm outline-none focus:border-slate-900 transition-all uppercase tracking-widest placeholder:text-slate-200 shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <FilterChips 
                   muscles={availableMuscles}
                   selectedMuscle={selectedMuscle || 'Tudo'} 
                   onSelect={handleMuscleSelect} 
                />
                <SubFilterChips 
                  cuts={availableCuts} 
                  selectedCut={selectedCut} 
                  onSelect={setSelectedCut} 
                />
              </div>
              {gymPlanCount > 0 && (
                <div className="px-6">
                  <button type="button" aria-pressed={gymPlanOnly} onClick={toggleGymPlan} className={'min-h-11 rounded-full border px-4 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600 ' + (gymPlanOnly ? 'border-blue-400 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700')}>Vídeos GymPlan · {gymPlanCount}</button>
                  {gymPlanOnly && <p className="mt-1 text-xs text-slate-600">Todos os exercícios revisados desta fonte. Confira o equipamento e a técnica antes de escolher.</p>}
                </div>
              )}
              {replacingIndex !== null && (
                <div className="px-6">
                  <ReplacementRefinements filters={replacement.filters} options={replacement.options}
                    onChange={replacement.setFilters} onReset={resetLibrary} />
                </div>
              )}
            </div>

            {/* CONTENT AREA */}
            <div
              className="flex-1 overflow-y-auto overscroll-contain no-scrollbar bg-white rounded-t-[2.5rem] shadow-inner relative"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              
              {/* MAIN LIST */}
              <div className="pt-4">
                {visibleExercises.length > 0 ? (
                  visibleExercises.map((ex) => {
                    const isSelected = selectedItems.some(item => item.id === ex.id);
                    return (
                      <ExerciseListItem 
                        key={ex.id} 
                        exercise={ex} 
                        onSelect={handleItemClick} 
                        isReplacing={replacingIndex !== null}
                        isFavorite={favoriteIds.has(ex.id)}
                        isSelected={isSelected}
                        showCheckbox={replacingIndex === null}
                      />
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 px-8 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                      <Search size={32} />
                    </div>
                    <p className="text-slate-400 text-sm font-medium">Nenhum exercício encontrado para esses filtros.</p>
                    <button type="button" onClick={resetLibrary} className="min-h-[44px] rounded-xl px-3 text-indigo-600 font-semibold text-sm">Limpar filtros e pesquisar na biblioteca</button>
                  </div>
                )}
              </div>
              
              <div style={{ height: selectedItems.length > 0 ? '110px' : '70px' }} className="transition-all duration-300" />
            </div>

            {/* STICKY ACTION BUTTON WHEN ADDING PROCESS & ACTIVE SELECTION */}
            <AnimatePresence>
              {replacingIndex === null && selectedItems.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 30 }}
                  className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-white via-white/95 to-transparent flex justify-center z-50 pointer-events-none"
                >
                  <button
                    onClick={() => {
                      if (selectedItems.length > 0) {
                        onSelect(selectedItems);
                        onClose();
                      }
                    }}
                    className="w-full max-w-sm h-14 bg-[#7BA7FF] hover:bg-[#6494EC] text-white rounded-2xl font-black text-[11px] uppercase tracking-[0.2em] shadow-xl shadow-blue-500/10 active:scale-95 transition-all flex items-center justify-center gap-2.5 pointer-events-auto cursor-pointer"
                  >
                    <span>Adicionar {selectedItems.length} Exercício{selectedItems.length > 1 ? 's' : ''}</span>
                    <span className="bg-white/25 px-2 py-0.5 rounded-full text-[9px] font-black">Pronto</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
