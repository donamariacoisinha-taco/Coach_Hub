
import React from 'react';
import { motion, AnimatePresence, useDragControls } from 'motion/react';
import { X, Search, Sparkles, Check } from 'lucide-react';
import { Exercise } from '../types';
import { useExerciseFilters } from '../hooks/useExerciseFilters';
import { useFavoriteExercises } from '../hooks/useFavoriteExercises';
import { FilterChips } from './FilterChips';
import { SubFilterChips } from './SubFilterChips';
import { ExerciseListItem } from './ExerciseListItem';
import { FavoriteExerciseButton } from './FavoriteExerciseButton';
import { useExercisePreview } from '../context/ExercisePreviewContext';
import { shouldCloseSheetFromDrag } from '../lib/ui/sheetGestures';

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
  const liveFavorites = useFavoriteExercises();
  const activeFavoriteIds = liveFavorites.ready ? liveFavorites.favoriteIds : favoriteIds;
  const { openExercisePreview } = useExercisePreview();
  const sheetDragControls = useDragControls();
  const {
    search,
    setSearch,
    selectedMuscle,
    handleMuscleSelect,
    selectedCut,
    setSelectedCut,
    filteredExercises,
    suggestions,
    availableMuscles,
    availableCuts
  } = useExerciseFilters(availableExercises, currentExercise, activeFavoriteIds);

  const [selectedItems, setSelectedItems] = React.useState<Exercise[]>([]);

  React.useEffect(() => {
    if (isOpen) {
      setSelectedItems([]);
    }
  }, [isOpen]);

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
            
            <header className="px-8 pt-4 pb-4 flex justify-between items-center bg-[#F7F8FA]">
              <div className="flex flex-col">
                <h3 className="text-2xl font-black tracking-tighter text-slate-900 uppercase">
                  {replacingIndex !== null ? 'Substituir' : 'Biblioteca'}
                </h3>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                  {filteredExercises.length} opções disponíveis {replacingIndex === null && selectedItems.length > 0 && `• ${selectedItems.length} selecionados`}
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
            <div className="bg-[#F7F8FA] z-20 space-y-4 pb-4">
              <div className="px-8">
                <div className="relative">
                  <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300" />
                  <input 
                    type="text" 
                    autoFocus
                    autoComplete="off"
                    name="exercise-library-search"
                    placeholder="BUSCAR EXERCÍCIO..." 
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="w-full pl-14 pr-6 h-14 bg-white border border-slate-100 rounded-full text-slate-900 font-bold text-sm outline-none focus:border-slate-900 transition-all uppercase tracking-widest placeholder:text-slate-200 shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <FilterChips 
                   muscles={availableMuscles}
                   selectedMuscle={selectedMuscle} 
                   onSelect={handleMuscleSelect} 
                />
                <SubFilterChips 
                  cuts={availableCuts} 
                  selectedCut={selectedCut} 
                  onSelect={setSelectedCut} 
                />
              </div>
            </div>

            {/* CONTENT AREA */}
            <div
              className="flex-1 overflow-y-auto overscroll-contain no-scrollbar bg-white rounded-t-[2.5rem] shadow-inner relative"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              
              {/* SUGGESTIONS SECTION */}
              {suggestions.length > 0 && !search && !selectedMuscle && (
                <div className="px-8 pt-8 pb-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles size={14} className="text-blue-500" />
                    <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Sugeridos para você</span>
                  </div>
                  <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
                    {suggestions.map((ex) => {
                      const isSelected = selectedItems.some(item => item.id === ex.id);
                      return (
                        <div key={ex.id} className="relative shrink-0 w-44">
                        <button 
                          type="button"
                          onClick={() => handleItemClick(ex)}
                          className={`w-full rounded-3xl p-5 text-left space-y-4 active:scale-95 transition-all border-2 shadow-sm relative ${
                            isSelected 
                              ? 'border-[#7BA7FF]/65 bg-[#F4F8FF]' 
                              : 'bg-slate-50 border-transparent hover:border-blue-100'
                          }`}
                        >
                          <div 
                            onClick={(e) => {
                              e.stopPropagation();
                              openExercisePreview(
                                ex.name || "",
                                ex.image_url || 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=100&h=100&auto=format&fit=crop',
                                ex.muscle_group || ""
                              );
                            }}
                            className="w-[72px] h-12 bg-white rounded-2xl flex items-center justify-center p-2 shadow-sm cursor-zoom-in hover:scale-[1.05] active:scale-95 transition-all"
                          >
                            <img src={ex.image_url} className="w-full h-full object-contain mix-blend-multiply" referrerPolicy="no-referrer" />
                          </div>
                          <div>
                            <h5 className="text-[12px] font-bold text-slate-900 leading-tight line-clamp-2">{ex.name}</h5>
                            <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mt-1">{ex.muscle_group}</p>
                          </div>

                          {replacingIndex === null && isSelected && (
                            <div className="absolute top-3 right-3 bg-[#7BA7FF] text-white w-5 h-5 rounded-full flex items-center justify-center shadow-md">
                              <Check size={11} strokeWidth={3} />
                            </div>
                          )}
                        </button>
                        <div className="absolute bottom-3 right-3 z-10">
                          <FavoriteExerciseButton
                            exerciseId={ex.id}
                            exerciseName={ex.name || 'exercício'}
                            isFavorite={activeFavoriteIds.has(ex.id)}
                            disabled={!liveFavorites.canToggle}
                            onToggle={liveFavorites.toggleFavorite}
                            className="bg-white"
                          />
                        </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MAIN LIST */}
              <div className="pt-4">
                {filteredExercises.length > 0 ? (
                  filteredExercises.map((ex) => {
                    const isSelected = selectedItems.some(item => item.id === ex.id);
                    return (
                      <ExerciseListItem 
                        key={ex.id} 
                        exercise={ex} 
                        onSelect={handleItemClick} 
                        isReplacing={replacingIndex !== null}
                        isFavorite={activeFavoriteIds.has(ex.id)}
                        isSelected={isSelected}
                        showCheckbox={replacingIndex === null}
                        favoriteDisabled={!liveFavorites.canToggle}
                        onToggleFavorite={liveFavorites.toggleFavorite}
                      />
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 px-8 text-center space-y-4">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center text-slate-200">
                      <Search size={32} />
                    </div>
                    <p className="text-slate-400 text-sm font-medium">Nenhum exercício encontrado para esses filtros.</p>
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
