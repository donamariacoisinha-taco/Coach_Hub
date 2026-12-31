import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>{
  type Query={table:string;operation:string;columns?:string;filters:[string,unknown][];limit?:number;payload?:unknown};
  const result=vi.fn<(query:Query)=>any>();
  const calls:Query[]=[];
  const from=vi.fn((table:string)=>{
    const query:Query={table,operation:'select',filters:[]};
    const builder:any={
      select(columns:string){query.columns=columns;return builder;},
      eq(field:string,value:unknown){query.filters.push([field,value]);return builder;},
      order(){return builder;},limit(value:number){query.limit=value;return builder;},
      delete(){query.operation='delete';return builder;},
      insert(payload:unknown){query.operation='insert';query.payload=payload;return builder;},
      update(payload:unknown){query.operation='update';query.payload=payload;return builder;},
      then(resolve:any,reject:any){calls.push(structuredClone(query));return Promise.resolve(result(query)).then(resolve,reject);},
    };return builder;
  });
  return {result,calls,from,owner:vi.fn(),clear:vi.fn()};
});
vi.mock('./supabase',()=>({supabase:{from:m.from}}));
vi.mock('./authApi',()=>({authApi:{getUser:m.owner},GUEST_USER_ID:'guest-user-id'}));
vi.mock('./exerciseApi',()=>({exerciseApi:{}}));
vi.mock('../offline/offlineQueue',()=>({offlineQueue:{clearByHistoryId:m.clear}}));
import { workoutApi } from './workoutApi';
const payload={user_id:'alice',history_id:'h',exercise_id:'e',set_number:2,client_id:'client',weight_achieved:22,reps_achieved:10,rpe:8,rest_time_actual:35,notes:'corrigida',set_type:'Trabalho',rest_time:90};
const expected={...payload,weight_achieved:'22.0',reps_achieved:'10',set_number:'2',rpe:'8',rest_time_actual:'35'};
const good=()=>m.result.mockImplementation(q=>({error:null,data:q.operation==='delete'?[{id:'h'}]:[]}));
beforeEach(()=>{vi.stubGlobal('navigator',{onLine:true});vi.resetAllMocks();m.calls.splice(0);m.owner.mockResolvedValue({id:'alice'});m.clear.mockResolvedValue(undefined);good();});

afterEach(()=>vi.unstubAllGlobals());

describe('cloud discard confirmation',()=>{
  it('blocks offline discard without touching the queue or remote API',async()=>{
    vi.stubGlobal('navigator',{onLine:false});await expect(workoutApi.abandonWorkout('h')).rejects.toThrow('Aguarde a conexão');expect(m.from).not.toHaveBeenCalled();expect(m.clear).not.toHaveBeenCalled();
  });
  it('uses the owned parent cascade and clears local queue only after all readbacks confirm absence',async()=>{
    m.clear.mockImplementation(async()=>expect(m.calls.map(q=>q.operation)).toEqual(['delete','select','select','select']));
    await workoutApi.abandonWorkout('h');
    expect(m.calls[0]).toMatchObject({table:'workout_history',operation:'delete',filters:[['id','h'],['user_id','alice']],columns:'id'});
    expect(m.calls.slice(1).map(q=>q.table).sort()).toEqual(['partial_workout_sessions','workout_history','workout_sets_log']);
    for(const q of m.calls.slice(1))expect(q.filters).toContainEqual(['user_id','alice']);
    expect(m.clear).toHaveBeenCalledWith('h','alice');
  });
  it('preserves the local queue if the server returns a Supabase error rather than throwing',async()=>{
    m.result.mockResolvedValue({data:null,error:{message:'network unavailable'}});
    await expect(workoutApi.abandonWorkout('h')).rejects.toMatchObject({message:'network unavailable'});
    expect(m.clear).not.toHaveBeenCalled();expect(m.calls).toHaveLength(1);
  });
  it('preserves local data on deletion with missing confirmation or residual child records',async()=>{
    m.result.mockResolvedValueOnce({error:null,data:null});await expect(workoutApi.abandonWorkout('h')).rejects.toThrow('confirmar');expect(m.clear).not.toHaveBeenCalled();
    m.result.mockImplementation(q=>({error:null,data:q.operation==='delete'?[{id:'h'}]:q.table==='workout_sets_log'?[{id:'still-present'}]:[]}));
    await expect(workoutApi.abandonWorkout('h')).rejects.toThrow('não está confirmado');expect(m.clear).not.toHaveBeenCalled();
  });
  it('permits a retry after an already-confirmed remote disappearance but never on owner switch',async()=>{
    m.result.mockResolvedValue({error:null,data:[]});await workoutApi.abandonWorkout('h');expect(m.clear).toHaveBeenCalledWith('h','alice');
    m.clear.mockClear();m.owner.mockResolvedValueOnce({id:'alice'}).mockResolvedValueOnce({id:'bob'});
    await expect(workoutApi.abandonWorkout('h')).rejects.toThrow('conta mudou');expect(m.clear).not.toHaveBeenCalled();
  });
  it('does not dispatch cloud deletes without an authenticated owner',async()=>{
    m.owner.mockResolvedValue(null);await expect(workoutApi.abandonWorkout('h')).rejects.toThrow('Conecte-se');expect(m.from).not.toHaveBeenCalled();expect(m.clear).not.toHaveBeenCalled();
  });
});

describe('exact idempotent set readback',()=>{
  it('accepts only one row with identical owned identity, client ID and submitted writable values',async()=>{
    m.result.mockResolvedValue({error:null,data:[expected]});expect(await workoutApi.verifySetLog(payload)).toBe(true);
    expect(m.calls[0].filters).toEqual([['user_id','alice'],['history_id','h'],['exercise_id','e'],['set_number',2]]);
    expect(m.calls[0].columns).not.toMatch(/(?:^|,)rest_time(?:$|,)/);
    for(const patch of [{user_id:'bob'},{client_id:'other'},{exercise_id:'wrong'},{set_number:3},{weight_achieved:20},{reps_achieved:9},{rpe:7},{notes:'old'},{rest_time_actual:30},{set_type:'Outro'}]){
      m.result.mockResolvedValue({error:null,data:[{...expected,...patch}]});expect(await workoutApi.verifySetLog(payload)).toBe(false);
    }
  });
  it('rejects absent, duplicate, wrong or inaccessible readback and invalid identity',async()=>{
    for(const data of [[],[expected,expected],null]){m.result.mockResolvedValue({error:null,data});expect(await workoutApi.verifySetLog(payload)).toBe(false);}
    m.result.mockResolvedValue({error:{message:'network'},data:null});expect(await workoutApi.verifySetLog(payload)).toBe(false);
    expect(await workoutApi.verifySetLog({...payload,client_id:''})).toBe(false);
  });
  it('requires a positively returned row when inserting or updating; an empty success is not an acknowledgement',async()=>{
    m.result.mockImplementation(q=>({error:null,data:q.operation==='insert'?[{id:'owned-log'}]:[]}));expect(await workoutApi.saveSetLog(payload)).toEqual({error:null});
    expect(m.calls.find(q=>q.operation==='insert')?.columns).toBe('id');
    m.result.mockResolvedValue({error:null,data:[]});expect((await workoutApi.saveSetLog(payload)).error).toBeTruthy();
    m.result.mockImplementation(q=>({error:null,data:q.operation==='select'?[{id:'existing'}]:q.operation==='update'?[{id:'existing'}]:[]}));
    expect(await workoutApi.saveSetLog(payload)).toEqual({error:null});
    expect(m.calls.find(q=>q.operation==='update')?.filters).toEqual([['id','existing'],['user_id','alice'],['history_id','h']]);
    m.result.mockImplementation(q=>({error:null,data:q.operation==='select'?[{id:'existing'}]:[]}));expect((await workoutApi.saveSetLog(payload)).error).toBeTruthy();
  });
});
