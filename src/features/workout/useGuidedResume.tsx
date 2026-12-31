import { useEffect, useRef, useState } from 'react';
import {clearGuidedResume,readGuidedResume,writeGuidedResume,type GuidedMode,type GuidedResume} from '../../domain/workout/guidedResume';

type Options = {
 user?:string;
 mode:GuidedMode;
 snapshot:GuidedResume|null;
 restore:(snapshot:GuidedResume)=>void;
 alreadySaved:(id:string)=>boolean;
};

/** Restore only this user's modality on mount/account change, then write active
 * state, never the default setup. The clock is serialized paused. */
export function useGuidedResume(options:Options) {
 const latest=useRef(options);
 latest.current=options;
 const [recovered,setRecovered]=useState(false);
 const [unavailable,setUnavailable]=useState(false);
 const persisted=useRef<{user:string;mode:GuidedMode;id:string}|null>(null);
 const last=useRef('');
 const recoveryId=useRef<string|null>(null);
 const clearedId=useRef<string|null>(null);
 useEffect(()=>{
  const {user,mode,restore,alreadySaved}=latest.current;
  setRecovered(false);setUnavailable(false);last.current='';recoveryId.current=null;clearedId.current=null;persisted.current=null;
  if(!user)return;
  let snapshot:GuidedResume|null;
  try{snapshot=readGuidedResume(localStorage,user,mode);}catch{setUnavailable(true);return;}
  if(!snapshot)return;
  let saved=false;
  try {saved=alreadySaved(snapshot.id);} catch {/* History can be unavailable or invalid; keep the active draft. */}
  if(saved){
   try {clearGuidedResume(localStorage,user,mode,snapshot.id);} catch {setUnavailable(true);}
   return; // Never resurrect a committed history row, even if storage removal fails.
  }
  recoveryId.current=snapshot.id;
  persisted.current={user,mode,id:snapshot.id};
  restore(snapshot);
  setRecovered(true);
 },[options.user,options.mode]);
 const flush=(value:Options)=>{
  const {user,mode,snapshot}=value;
  if(!user||!snapshot||snapshot.mode!==mode||snapshot.id===clearedId.current)return;
  if(recoveryId.current&&snapshot.id!==recoveryId.current)return;
  // The snapshot is built only when the render's owner matches the account.
  // Identical paused renders need no writes.
  const serialized=JSON.stringify({...snapshot,clock:{...snapshot.clock,endAt:null}});
  if(last.current===serialized)return;
  try {
   writeGuidedResume(localStorage,user,snapshot);
   persisted.current={user,mode,id:snapshot.id};
   last.current=serialized;
   setUnavailable(false);
  } catch {setUnavailable(true);}
 };
 useEffect(()=>{flush(options);});
 // Capture the last rendered measured state if a browser exits before effects run.
 useEffect(()=>{
  const unload=()=>flush(latest.current);
  window.addEventListener('pagehide',unload);
  return()=>window.removeEventListener('pagehide',unload);
 },[]);
 const clear=(id:string,discard=false)=>{
  const {user,mode}=latest.current;
  if(!user||!id)return true;
  try {clearGuidedResume(localStorage,user,mode,id);}
  catch {
   setUnavailable(true);
   // If a recoverable draft has been written, don't pretend a failed discard erased it.
   if(discard&&persisted.current?.id===id&&persisted.current.user===user)return false;
  }
  clearedId.current=id;persisted.current=null;last.current='';recoveryId.current=null;setRecovered(false);return true;
 };
 return {recovered,unavailable,clear};
}
export function GuidedResumeNotice({recovered,unavailable,summary=false,dark=false}:{recovered:boolean;unavailable:boolean;summary?:boolean;dark?:boolean}){
 if(!recovered&&!unavailable)return null;
 if(recovered&&!summary&&!unavailable)return <p role="status" className="sr-only">Sessão recuperada e pausada. Retome quando estiver pronto.</p>;
 return <p role="status" className={'shrink-0 px-4 py-1 text-xs font-semibold leading-tight '+(dark?'text-[#FFD37C]':'text-[#80500E]')}>{unavailable?'Não foi possível guardar a sessão para retomar neste aparelho.':summary?'Sessão recuperada. Revise antes de salvar.':'Sessão recuperada e pausada. Retome quando estiver pronto.'}</p>;
}
