import {afterEach, describe, expect, it, vi} from 'vitest';
const mock=vi.hoisted(()=>({from:vi.fn()}));
vi.mock('./supabase',()=>({supabase:{from:mock.from}}));
vi.mock('./workoutApi',()=>({workoutApi:{}}));
import {premiumProtocolsApi, type PremiumProtocol} from './premiumProtocolsApi';
afterEach(()=>{vi.restoreAllMocks();mock.from.mockReset()});
function setup(ids:string[],catalog:{id:string;name:string}[],existing:Record<string,string>={},failId?:string) {
 const p={id:'fixture',workouts:[{id:'legacy',exercises:Object.entries(existing).map(([exercise_id,exercise_name])=>({exercise_id,exercise_name}))}]} as unknown as PremiumProtocol;
 vi.spyOn(premiumProtocolsApi,'getProtocols').mockResolvedValue([p]);
 const requested:string[][]=[];
 mock.from.mockImplementation((table:string)=>{
   if(table==='premium_protocol_days')return {select:()=>({eq:()=>({order:async()=>({data:[{id:'day',day_number:1,title:'Dia'}]})})})};
   if(table==='premium_protocol_exercises')return {select:()=>({in:()=>({order:async()=>({data:ids.map((exercise_id,i)=>({exercise_id,day_id:'day',exercise_order:i+1,sets:3,reps:'10'}))})})})};
   if(table==='exercises')return {select:()=>({in:async(_field:string,batch:string[])=>{
     requested.push(batch);
     if(failId&&batch.includes(failId))return {error:{message:'read denied'}};
     return {data:catalog.filter(x=>batch.includes(x.id))};
   }})};
   throw new Error('Unexpected table: '+table);
 });
 return requested;
}
describe('protocol names across large exercise catalog',()=>{
 it('resolves referenced rows beyond the first 1000 without a global select, preserving order and duplicates',async()=>{
  const catalog=Array.from({length:1150},(_,i)=>({id:'ex'+i,name:'Nome '+i}));
  const ids=[...Array.from({length:55},(_,i)=>'ex'+(1090+i)),'ex1140'];
  const requests=setup(ids,catalog);
  const result=await premiumProtocolsApi.getProtocolById('fixture');
  expect(requests.map(r=>r.length)).toEqual([50,5]);
  expect(result?.workouts[0].exercises.map(x=>x.exercise_name)).toEqual(ids.map(x=>'Nome '+x.slice(2)));
 });
 it('retains previously recorded actual names; distinguishes unknown/unavailable from failed read',async()=>{
  setup(['ex1','saved','missing'],[{id:'ex1',name:'Nome real'}],{saved:'Nome antigo'});
  let result=await premiumProtocolsApi.getProtocolById('fixture');
  expect(result?.workouts[0].exercises.map(x=>x.exercise_name)).toEqual(['Nome real','Nome antigo','Exercício indisponível']);
  vi.restoreAllMocks();
  setup(['saved','denied'],[],{saved:'Nome antigo'},'denied');
  result=await premiumProtocolsApi.getProtocolById('fixture');
  expect(result?.workouts[0].exercises.map(x=>x.exercise_name)).toEqual(['Nome antigo','Nome não carregado']);
 });
});
