import {useSyncExternalStore} from 'react';
export type DashboardStyle='A'|'B'|'C';
export type DashboardTheme='light'|'dark'|'system';
export type DashboardSection='home'|'guided'|'muscle';
const EVENT='kyron:dashboard:appearance-changed';
export const dashboardStyleKey=(owner:string)=>'kyron:dashboard:style:v1:'+encodeURIComponent(owner);
export const dashboardThemeKey=(owner:string)=>'kyron:dashboard:theme:v1:'+encodeURIComponent(owner);
export const dashboardSectionFromPath=(path:unknown):DashboardSection=>path==='guiados'?'guided':path==='musculacao'?'muscle':'home';
export const dashboardSectionPath=(section:unknown)=>section==='guided'?'/dashboard/guiados':section==='muscle'?'/dashboard/musculacao':'/dashboard';
const safeRead=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
export function readDashboardStyle(owner:string|null|undefined):DashboardStyle{const value=owner?safeRead(dashboardStyleKey(owner)):null;return value==='B'||value==='C'?value:'A'}
export function readDashboardTheme(owner:string|null|undefined):DashboardTheme{const value=owner?safeRead(dashboardThemeKey(owner)):null;return value==='dark'||value==='system'?value:'light'}
function store(owner:string|null|undefined,key:(owner:string)=>string,value:string):boolean{
 if(!owner)return false;
 try{localStorage.setItem(key(owner),value);window.dispatchEvent(new CustomEvent(EVENT,{detail:key(owner)}));return true}catch{return false}
}
export const saveDashboardStyle=(owner:string|null|undefined,style:DashboardStyle)=>store(owner,dashboardStyleKey,style);
export const saveDashboardTheme=(owner:string|null|undefined,theme:DashboardTheme)=>store(owner,dashboardThemeKey,theme);
function subscribe(owner:string|null|undefined,onChange:()=>void){
 if(!owner||typeof window==='undefined')return ()=>{};
 const keys=[dashboardStyleKey(owner),dashboardThemeKey(owner)];
 const onStorage=(event:StorageEvent)=>{if(event.key===null||keys.includes(event.key))onChange()};
 const onLocal=(event:Event)=>{if(keys.includes((event as CustomEvent).detail))onChange()};
 const mq=typeof window.matchMedia==='function'?window.matchMedia('(prefers-color-scheme: dark)'):undefined;
 window.addEventListener('storage',onStorage);window.addEventListener(EVENT,onLocal);mq?.addEventListener?.('change',onChange);
 return ()=>{window.removeEventListener('storage',onStorage);window.removeEventListener(EVENT,onLocal);mq?.removeEventListener?.('change',onChange)}
}
export function useDashboardAppearance(owner:string|null|undefined){
 const style=useSyncExternalStore(fn=>subscribe(owner,fn),()=>readDashboardStyle(owner),()=> 'A' as DashboardStyle);
 const theme=useSyncExternalStore(fn=>subscribe(owner,fn),()=>readDashboardTheme(owner),()=> 'light' as DashboardTheme);
 const dark=useSyncExternalStore(fn=>subscribe(owner,fn),()=>theme==='dark'||(theme==='system'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-color-scheme: dark)').matches),()=>false);
 return {style,theme,dark};
}
