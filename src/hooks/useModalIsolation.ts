import {useLayoutEffect,useRef,type RefObject} from 'react';

const selector='button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,video[controls],[tabindex]:not([tabindex="-1"])';
type ModalEntry={element:HTMLElement;opener:HTMLElement|null};
const stack:ModalEntry[]=[];
const inertBefore=new Map<HTMLElement,boolean>();
const top=()=>stack[stack.length-1];

// Isolate the whole tree outside the topmost dialog, preserving existing inert
// attributes. A nested confirmation replaces the parent's isolation temporarily.
function applyIsolation(){
 for(const [el,wasInert] of inertBefore)if(!wasInert)el.removeAttribute('inert');
 inertBefore.clear();
 let node:HTMLElement|undefined=top()?.element;
 while(node?.parentElement){
  const parent=node.parentElement;
  for(const sibling of Array.from(parent.children))if(sibling!==node&&sibling instanceof HTMLElement){
   if(!inertBefore.has(sibling))inertBefore.set(sibling,sibling.hasAttribute('inert'));
   sibling.setAttribute('inert','');
  }
  if(parent===document.body)break;
  node=parent;
 }
}
function available(el:HTMLElement){
 if(el.tabIndex<0||el.closest('[hidden],[inert],[aria-hidden="true"]'))return false;
 for(let node:HTMLElement|null=el;node;node=node.parentElement){
  const style=window.getComputedStyle(node);
  if(style.display==='none'||style.visibility==='hidden')return false;
  if(node.tagName==='DETAILS'&&!node.hasAttribute('open')){
   const clickable=node.querySelector(':scope > summary');
   if(!clickable?.contains(el))return false;
  }
 }
 return true;
}
const tabbables=(el:HTMLElement)=>Array.from(el.querySelectorAll<HTMLElement>(selector)).filter(available);
const moveFocus=(el:HTMLElement,back=false)=>{
 const all=tabbables(el);
 const preferred=el.querySelector<HTMLElement>('[data-modal-initial-focus]');
 (preferred&&available(preferred)&&!back?preferred:(back?all[all.length-1]:all[0])||el).focus({preventScroll:true});
};

export function useModalIsolation<T extends HTMLElement>(ref:RefObject<T|null>,open:boolean,onEscape?:()=>void){
 const escape=useRef(onEscape);escape.current=onEscape;
 useLayoutEffect(()=>{
  const element=ref.current;
  if(!open||!element)return;
  const current=document.activeElement;
  const opener=current instanceof HTMLElement&&current!==document.body&&!element.contains(current)?current:null;
  const entry={element,opener};
  stack.push(entry);
  applyIsolation();
  // Avoid autoFocus because it may obscure the element that opened the dialog.
  moveFocus(element);
  const guardFocus=(event:FocusEvent)=>{
   if(top()!==entry||element.contains(event.target as Node))return;
   moveFocus(element);
  };
  const guardKey=(event:KeyboardEvent)=>{
   if(top()!==entry)return;
   const active=document.activeElement;
   if(event.key==='Escape'){
    event.preventDefault();event.stopImmediatePropagation();
    escape.current?.();
    return;
   }
   if(!element.contains(active)){
    event.preventDefault();event.stopImmediatePropagation();
    moveFocus(element,event.shiftKey);
    return;
   }
   if(event.key!=='Tab')return;
   const focusable=tabbables(element), first=focusable[0],last=focusable[focusable.length-1];
   if(!first||!last){event.preventDefault();element.focus({preventScroll:true});}
   else if(event.shiftKey&&(active===first||active===element)){event.preventDefault();last.focus({preventScroll:true});}
   else if(!event.shiftKey&&(active===last||active===element)){event.preventDefault();first.focus({preventScroll:true});}
  };
  document.addEventListener('focusin',guardFocus,true);
  document.addEventListener('keydown',guardKey,true);
  return ()=>{
   document.removeEventListener('focusin',guardFocus,true);
   document.removeEventListener('keydown',guardKey,true);
   const index=stack.indexOf(entry);
   if(index!==-1)stack.splice(index,1);
   applyIsolation();
   // During a screen transition another modal may mount before this callback.
   // Never move focus out of an active modal or to an inert/removed opener.
   queueMicrotask(()=>{
    const activeModal=top()?.element;
    if(opener?.isConnected&&(!activeModal||activeModal.contains(opener))&&!opener.closest('[inert]')){
     opener.focus({preventScroll:true});
    }else if(activeModal&&!activeModal.contains(document.activeElement))moveFocus(activeModal);
   });
  };
 },[open,ref]);
}
