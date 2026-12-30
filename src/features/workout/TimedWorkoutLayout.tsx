import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {ChevronRight,Info,X} from 'lucide-react';
import './timedWorkoutLayout.css';

/** Garmin-style list: the entire row is the accessible tap target. */
export function TimedSetupRow({name,detail,children,onClick}:{key?:string;name:string;detail:string;children:React.ReactNode;onClick:(e:React.MouseEvent<HTMLButtonElement>)=>void}){
  return <li className="timed-setup-row"><button type="button" aria-label={'Ver demonstração e técnica de '+name} aria-haspopup="dialog" onClick={onClick}><span className="timed-setup-thumb">{children}</span><span className="timed-setup-row-name"><strong>{name}</strong><small>{detail}</small></span><ChevronRight aria-hidden="true" className="size-4 shrink-0"/></button></li>;
}
export function TimedInfoButton({open,disabled,onClick}:{open:boolean;disabled?:boolean;onClick:(e:React.MouseEvent<HTMLButtonElement>)=>void}){
 return <button type="button" className="timed-player-info" aria-label="Orientações de segurança" title="Orientações de segurança, técnica e fontes" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={onClick}><Info aria-hidden="true" className="size-6"/></button>;
}
/** Keep metadata from the actual media (including fallback) accessible while preserving the player. */
export function TimedMediaCaption({compact,host,className,children}:{compact?:boolean;host?:HTMLElement|null;className?:string;children:React.ReactNode}){
 if(compact)return host?createPortal(<div className="timed-guide-attribution">{children}</div>,host):null;
 return <figcaption className={className}>{children}</figcaption>;
}
export function TimedWorkoutGuide({dark,name,onClose,children,mediaHost}:{dark:boolean;name:string;onClose:()=>void;children:React.ReactNode;mediaHost?:(el:HTMLDivElement|null)=>void}){
 const panel=useRef<HTMLElement>(null);const close=useRef<HTMLButtonElement>(null);
 useEffect(()=>{close.current?.focus();},[]);
 const keyDown=(e:React.KeyboardEvent<HTMLElement>)=>{if(e.key==='Escape'){e.preventDefault();onClose();return;}if(e.key!=='Tab')return;const items=Array.from<HTMLElement>(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),summary,[tabindex="0"]')||[]);if(!items.length)return;if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items[items.length-1].focus();}else if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0].focus();}};
 return <div className="timed-guide-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <section ref={panel} role="dialog" aria-modal="true" aria-label="Guia do exercício" data-theme={dark?'dark':'light'} className="timed-guide" onKeyDown={keyDown}>
 <header><div><h2>Guia do exercício</h2><p>{name} · treino pausado</p></div><button ref={close} type="button" aria-label="Fechar guia do exercício" onClick={onClose}><X aria-hidden="true"/></button></header>
 <div className="timed-guide-body">{children}{mediaHost&&<section><h3>Fonte da demonstração</h3><div ref={mediaHost}/></section>}<p>Ao fechar o guia, o treino permanece pausado. Toque em Retomar quando estiver pronto.</p></div>
 <footer><button type="button" onClick={onClose}>Concluir</button></footer></section></div>;
}
