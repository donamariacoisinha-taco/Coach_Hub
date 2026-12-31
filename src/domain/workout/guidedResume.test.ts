import {describe,it,expect} from 'vitest';
import {clearGuidedResume,readGuidedResume,writeGuidedResume,resumePlan,type GuidedResume} from './guidedResume';
import {initialHybridClock} from './hybrid15';
import {garminPlan} from './garmin15';
import {hiitPlan,defaultHiitPreference,HIIT_ALTERNATIVES} from './hiit15';
import {funcionalPlan,defaultFuncionalPreference} from './funcional15';
import {gymplanPlan,defaultGymplanPreference} from './gymplan15';
import {hybridPlan} from './hybrid15';
import {zeroHiitEnergy} from './hiit15Energy';

function memory(){
 const items=new Map<string,string>();
 return {items,getItem:(k:string)=>items.get(k)??null,setItem:(k:string,v:string)=>{items.set(k,v)},removeItem:(k:string)=>{items.delete(k)}};
}
function common(plan:ReturnType<typeof hybridPlan>){
 return {id:'session-1',screen:'player' as const,clock:{...initialHybridClock(plan),endAt:123456,remainingMs:12000,recordedMs:{active:3000,recovery:0}},theme:'dark' as const,effort:null,endedEarly:false};
}
const hiitPreference=defaultHiitPreference();hiitPreference.stations[0]=HIIT_ALTERNATIVES[0];
const functionalPreference=defaultFuncionalPreference(),gymPreference=defaultGymplanPreference();
const samples:GuidedResume[]=[
 {...common(garminPlan()),mode:'garmin15',level:'high',energy:zeroHiitEnergy(),weight:80,height:175,age:40,sex:'male',sound:true},
 {...common(hiitPlan(hiitPreference.level,hiitPreference.stations)),mode:'hiit15',preference:hiitPreference,energy:zeroHiitEnergy(),weight:'75',age:'39',height:'174',sex:'female'},
 {...common(funcionalPlan(functionalPreference.level,functionalPreference.stations)),mode:'funcional15',preference:functionalPreference},
 {...common(gymplanPlan(gymPreference.level,gymPreference.stations)),mode:'gymplan15',preference:gymPreference},
 {...common(hybridPlan(4,true,{0:'bodyweight-glute-bridge'})),mode:'hybrid15',week:4,alternative:true,selection:{0:'bodyweight-glute-bridge'},narration:true,reps:{},notes:'Treino controlado',discomfort:false}
];
describe('guided resume persistence',()=>{
 for(const sample of samples)it('round-trips '+sample.mode+' without a wall clock deadline',()=>{
  const storage=memory();writeGuidedResume(storage,'guest',sample);
  const recovered=readGuidedResume(storage,'guest',sample.mode);
  expect(recovered).toEqual({...sample,clock:{...sample.clock,endAt:null}});
  expect(resumePlan(recovered!)).toEqual(resumePlan(sample));
  expect(readGuidedResume(storage,'other-user',sample.mode)).toBeNull();
  expect(readGuidedResume(storage,'guest',sample.mode==='garmin15'?'hiit15':'garmin15')).toBeNull();
  clearGuidedResume(storage,'guest',sample.mode,'another-id');
  expect(readGuidedResume(storage,'guest',sample.mode)).not.toBeNull();
  clearGuidedResume(storage,'guest',sample.mode,sample.id);
  expect(readGuidedResume(storage,'guest',sample.mode)).toBeNull();
 });
 it('rejects obsolete/corrupt snapshots, invalid phases, totals and cross-account envelopes',()=>{
  const storage=memory();const sample=samples[0];
  writeGuidedResume(storage,'guest',sample);
  const [key,serialized]=[...storage.items.entries()][0];
  for(const mutate of [
   (v:any)=>{v.version=2},(v:any)=>{v.user='other'},(v:any)=>{v.signature='stale'},
   (v:any)=>{v.snapshot.clock.index=100},(v:any)=>{v.snapshot.clock.endAt=100},
   (v:any)=>{v.snapshot.clock.remainingMs=-1},(v:any)=>{v.snapshot.clock.completedWork=['bogus']},
   (v:any)=>{v.snapshot.clock.recordedMs.active=-100},(v:any)=>{v.snapshot.energy.seconds=-10}
  ]){const raw=JSON.parse(serialized);mutate(raw);storage.setItem(key,JSON.stringify(raw));expect(readGuidedResume(storage,'guest',sample.mode)).toBeNull();}
  storage.setItem(key,'{bad');expect(readGuidedResume(storage,'guest',sample.mode)).toBeNull();
 });
 it('preserves a completion ledger and measured energy, including a partial summary',()=>{
  const storage=memory(),sample=samples[0];const phases=resumePlan(sample),work=phases.find(p=>p.kind==='work')!;
  const summary:GuidedResume={...sample,screen:'summary',endedEarly:true,effort:8,clock:{index:1,remainingMs:8000,endAt:null,completedWork:[work.id],recordedMs:{active:60000,recovery:1000}}};
  writeGuidedResume(storage,'guest',summary);expect(readGuidedResume(storage,'guest',sample.mode)).toEqual(summary);
 });
});
