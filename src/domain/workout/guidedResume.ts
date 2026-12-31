import type { Exercise } from '../../types';
import type { HybridClock, HybridPhase, HybridWeek, HybridGymPlanSelection } from './hybrid15';
import { hybridPlan, hybridGymPlanOption } from './hybrid15';
import { garminPlan } from './garmin15';
import { hiitPlan, HIIT_LEVELS, type HiitPreference, type HiitLevel } from './hiit15';
import { funcionalPlan, type FuncionalPreference } from './funcional15';
import { gymplanPlan, gymplanStation } from './gymplan15';
import type { HiitEnergy } from './hiit15Energy';

export type GuidedMode = 'garmin15' | 'hiit15' | 'funcional15' | 'gymplan15' | 'hybrid15';
type Common = {
 id: string;
 screen: 'player' | 'summary';
 clock: HybridClock;
 theme: 'light' | 'dark';
 effort: number | null;
 endedEarly: boolean;
};
export type GarminResume = Common & { mode:'garmin15'; level: HiitLevel; energy: HiitEnergy; weight?: number; height?: number; age?:number; sex?:'male'|'female'; sound: boolean };
export type HiitResume = Common & { mode:'hiit15'; preference:HiitPreference; energy:HiitEnergy; weight:string; age:string; height:string; sex?:'male'|'female' };
export type FunctionalResume = Common & { mode:'funcional15'|'gymplan15'; preference:FuncionalPreference };
export type HybridResume = Common & { mode:'hybrid15'; week:HybridWeek; alternative:boolean; selection:HybridGymPlanSelection; narration:boolean; reps:Record<string,number>; notes:string; discomfort:boolean };
export type GuidedResume = GarminResume | HiitResume | FunctionalResume | HybridResume;
type StoragePort = Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const key = (user:string, mode:GuidedMode)=>'kyron:guided-resume:v1:'+mode+':'+encodeURIComponent(user);
const object = (value:unknown):value is Record<string,unknown> => !!value && typeof value==='object' && !Array.isArray(value);
const text = (value:unknown,max=5000):value is string=>typeof value==='string'&&value.length<=max;
const finite = (value:unknown,min=0,max=Number.MAX_SAFE_INTEGER):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
const level = (value:unknown):value is HiitLevel=>HIIT_LEVELS.some(l=>l.id===value);
const bool = (v:unknown):v is boolean=>typeof v==='boolean';
const list = (value:unknown):value is string[]=>Array.isArray(value)&&value.length<=100&&value.every(item=>text(item));
function exercise(value:unknown):value is Exercise {
 if(!object(value)||!text(value.id,256)||!value.id||!text(value.name,500)||!value.name||!text(value.muscle_group,500)||value.is_active===false)return false;
 // Fields consumed by the player/catalog must remain strings (or optional nulls) and arrays of strings.
 const fields=['instructions','description','technical_tips','equipment','movement_pattern','training_goal','type','muscle_group_id','difficulty_level','subgroup','image_url','video_url','thumbnail_url','alt_name','intensity','impact'];
 if(fields.some(field=>value[field]!=null&&!text(value[field])))return false;
 return ['tags','secondary_muscles'].every(field=>value[field]==null||list(value[field]));
}
function preference(value:unknown,gymplan=false):value is FuncionalPreference {
 return object(value)&&level(value.level)&&Array.isArray(value.stations)&&value.stations.length===5&&value.stations.every(item=>exercise(item)&&(!gymplan||!!gymplanStation(item)));
}
function energy(value:unknown):value is HiitEnergy {
 return object(value)&&finite(value.seconds)&&finite(value.lowMetSeconds)&&finite(value.highMetSeconds)&&value.lowMetSeconds<=value.highMetSeconds;
}
function selection(value:unknown):value is HybridGymPlanSelection {
 return object(value)&&Object.entries(value).every(([index,id])=>/^[0-4]$/.test(index)&&text(id,256)&&!!hybridGymPlanOption(Number(index),id));
}
export function resumePlan(s:GuidedResume):HybridPhase[] {
 switch(s.mode){
 case 'garmin15':return garminPlan();
 case 'hiit15':return hiitPlan(s.preference.level,s.preference.stations);
 case 'funcional15':return funcionalPlan(s.preference.level,s.preference.stations);
 case 'gymplan15':return gymplanPlan(s.preference.level,s.preference.stations);
 case 'hybrid15':return hybridPlan(s.week,s.alternative,s.selection);
 }
}
function signature(phases:readonly HybridPhase[]):string {
 return JSON.stringify(phases.map(p=>[p.id,p.kind,p.seconds,p.name,('movement' in p&&object(p.movement)?p.movement.id:undefined)??p.gymPlanOption?.id]));
}
function clock(value:unknown,phases:readonly HybridPhase[]):value is HybridClock {
 if(!object(value)||!finite(value.index,0,phases.length)||!Number.isInteger(value.index)||value.endAt!==null||!finite(value.remainingMs,0,(phases[value.index]?.seconds??0)*1000)||!list(value.completedWork))return false;
 const index=value.index;
 if(new Set(value.completedWork).size!==value.completedWork.length||!value.completedWork.every(id=>phases.findIndex(p=>p.id===id&&p.kind==='work')>=0&&phases.findIndex(p=>p.id===id)<index))return false;
 return value.recordedMs===undefined||(object(value.recordedMs)&&finite(value.recordedMs.active)&&finite(value.recordedMs.recovery));
}
function decode(raw:unknown,user:string,mode:GuidedMode):GuidedResume|null {
 if(!object(raw)||raw.version!==1||raw.user!==user||!object(raw.snapshot))return null;
 const s=raw.snapshot;
 if(s.mode!==mode||!text(s.id,128)||!s.id||(s.screen!=='player'&&s.screen!=='summary')||(s.theme!=='light'&&s.theme!=='dark')||!bool(s.endedEarly)||!(s.effort===null||(finite(s.effort,1,10)&&Number.isInteger(s.effort))))return null;
 switch(mode){
 case 'garmin15':
  if(!level(s.level)||!energy(s.energy)||!bool(s.sound)||(s.weight!==undefined&&!finite(s.weight,30,300))||(s.height!==undefined&&!finite(s.height,120,230))||(s.age!==undefined&&!finite(s.age,19,78))||(s.sex!==undefined&&s.sex!=='male'&&s.sex!=='female'))return null;
  break;
 case 'hiit15':
  if(!preference(s.preference)||!energy(s.energy)||![s.weight,s.height,s.age].every(v=>text(v,128))||!(s.sex===undefined||s.sex==='male'||s.sex==='female'))return null;
  break;
 case 'funcional15':case 'gymplan15':
  if(!preference(s.preference,mode==='gymplan15'))return null;
  break;
 case 'hybrid15':
  if(![1,2,3,4].includes(s.week as number)||!bool(s.alternative)||!selection(s.selection)||!bool(s.narration)||!object(s.reps)||!Object.entries(s.reps).every(([id,n])=>/^r[12]-s[1-5]-work$/.test(id)&&finite(n,0,999)&&Number.isInteger(n))||!text(s.notes,1000)||!bool(s.discomfort))return null;
  break;
 }
 const result=s as unknown as GuidedResume;
 const plan=resumePlan(result);
 if(raw.signature!==signature(plan)||!clock(result.clock,plan))return null;
 if(result.screen==='player'&&result.clock.index>=plan.length)return {...result,screen:'summary'};
 return result;
}
export function readGuidedResume(storage:StoragePort,user:string,mode:GuidedMode):GuidedResume|null {
 try {const raw=storage.getItem(key(user,mode));if(!raw)return null;return decode(JSON.parse(raw),user,mode);} catch{return null;}
}
/** Persist only the measured clock state. performance.now() is process-local:
 * never serialize its deadline or infer time elapsed while away. */
export function writeGuidedResume(storage:StoragePort,user:string,snapshot:GuidedResume):void {
 if(!user||!snapshot.id)return;
 const paused={...snapshot,clock:{...snapshot.clock,endAt:null}};
 storage.setItem(key(user,snapshot.mode),JSON.stringify({version:1,user,snapshot:paused,signature:signature(resumePlan(snapshot))}));
}
/** Do not clear another session accidentally (for instance, a separate tab). */
export function clearGuidedResume(storage:StoragePort,user:string,mode:GuidedMode,id:string):void {
 const current=storage.getItem(key(user,mode));
 if(!current)return;
 try {const raw=JSON.parse(current);if(raw?.snapshot?.id!==id)return;} catch{return;}
 storage.removeItem(key(user,mode));
}
