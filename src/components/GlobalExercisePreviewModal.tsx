import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import ExerciseMediaPreview from './ExerciseMediaPreview';
import { useExercisePreview } from '../context/ExercisePreviewContext';

function ZoomablePreviewImage({name, image}:{key?:string;name:string;image:string}) {
  const [failed, setFailed] = useState(false);
  if (!image || failed) return <p role="status" className="text-sm text-white">Demonstração indisponível.</p>;
  return (
    <TransformWrapper initialScale={1} minScale={1} maxScale={4} centerOnInit={true}>
      <TransformComponent
        wrapperStyle={{width:"100%",height:"100%"}}
        contentStyle={{width:"100%",height:"100%",display:"flex",alignItems:"center",justifyContent:"center"}}
      >
        <img src={image} alt={name}
          className="max-w-[90vw] max-h-[60vh] md:max-h-[65vh] rounded-[2rem] object-contain shadow-[0_12px_44px_rgba(0,0,0,0.4)] pointer-events-auto select-none"
          referrerPolicy="no-referrer" onError={() => setFailed(true)}/>
      </TransformComponent>
    </TransformWrapper>
  );
}

export function GlobalExercisePreviewModal() {
  const { previewExercise, closeExercisePreview } = useExercisePreview();
  const labelId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onClose = useRef(closeExercisePreview);
  const openerRef = useRef<HTMLElement|null>(null);
  const open = !!previewExercise;
  const openRef = useRef(open);

  // Capture the original focus before moving it into the modal.
  onClose.current = closeExercisePreview;
  openRef.current = open;
  useLayoutEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (opener && opener !== document.body && !dialogRef.current?.contains(opener)) openerRef.current = opener;
    closeRef.current?.focus({ preventScroll: true });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose.current();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll(
        'button:not([disabled]), a[href], video[controls], [tabindex]:not([tabindex="-1"])'
      ) as NodeListOf<HTMLElement>).filter(element => !element.hasAttribute('hidden') && element.tabIndex >= 0);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (!first || !last) {
        event.preventDefault();
        dialogRef.current.focus({ preventScroll: true });
      } else if (!dialogRef.current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  // The exiting preview can remain mounted briefly because of Motion. Restore
  // focus once its dismissal is complete, rather than while it still exists.
  const restoreFocus = () => requestAnimationFrame(() => {
    if (openRef.current) return;
    if (openerRef.current?.isConnected) openerRef.current.focus({ preventScroll: true });
    openerRef.current = null;
  });

  return (
    <AnimatePresence onExitComplete={restoreFocus}>
      {previewExercise && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={labelId} tabIndex={-1} className="fixed inset-0 z-[9999] flex flex-col items-center justify-between py-6 px-4 select-none">
          {/* Background Blur Overlay with Fade Animation */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={closeExercisePreview}
            aria-hidden="true"
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-xl cursor-zoom-out"
          />

          {/* Header: Discreto no Canto Superior Direito */}
          <div className="w-full flex justify-end px-4 z-10 shrink-0">
            <motion.button
              ref={closeRef}
              type="button"
              aria-label="Fechar demonstração"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.2 }}
              onClick={closeExercisePreview}
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/35 backdrop-blur-2xl border border-white/10 text-white flex items-center justify-center shadow-[0_4px_24px_rgba(0,0,0,0.3)] transition active:scale-90"
            >
              <X size={18} strokeWidth={2.5} aria-hidden="true"/>
            </motion.button>
          </div>

          {/* Centralized Expanded Zoom Window with Drag Down Dismiss Gesture */}
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 30 }}
            transition={{ type: "spring", damping: 26, stiffness: 320 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.85 }}
            onDragEnd={(event, info) => {
              if (info.offset.y > 100) {
                closeExercisePreview();
              }
            }}
            className="relative w-full max-w-[90vw] h-[60vh] md:h-[65vh] flex items-center justify-center z-10 cursor-grab active:cursor-grabbing"
          >
            <div 
              onClick={(e) => e.stopPropagation()} 
              className="w-full h-full flex items-center justify-center rounded-[2rem] overflow-hidden"
            >
              {previewExercise.video
                ? <div className="w-full h-full text-white"><ExerciseMediaPreview name={previewExercise.name} image={previewExercise.image} video={previewExercise.video}/></div>
                : <ZoomablePreviewImage key={JSON.stringify([previewExercise.name, previewExercise.image])} name={previewExercise.name} image={previewExercise.image}/>}
            </div>
          </motion.div>

          {/* Auxiliar Information Footer */}
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ delay: 0.08, duration: 0.22 }}
            className="text-center z-10 max-w-[420px] px-6 select-text shrink-0 pb-4 mt-2"
          >
            <h2 id={labelId} className="text-white text-lg font-black tracking-tight leading-snug drop-shadow-sm uppercase">
              {previewExercise.name}
            </h2>
            {previewExercise.muscleGroup && (
              <p className="text-slate-400 text-xs font-bold tracking-widest mt-1.5 uppercase opacity-85">
                {previewExercise.muscleGroup}
              </p>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
