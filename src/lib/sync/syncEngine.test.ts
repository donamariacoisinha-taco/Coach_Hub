import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueueItem } from '../offline/offlineQueue';
const m=vi.hoisted(()=>({
  session:vi.fn(),getQueue:vi.fn(),getDeadLetters:vi.fn(),getSnapshot:vi.fn(),remove:vi.fn(),update:vi.fn(),deadLetter:vi.fn(),
  save:vi.fn(),verify:vi.fn(),pending:vi.fn(),syncing:vi.fn(),record:vi.fn(),
}));
vi.mock('../api/authApi',()=>({authApi:{getSession:m.session}}));
vi.mock('../api/workoutApi',()=>({workoutApi:{saveSetLog:m.save,verifySetLog:m.verify}}));
vi.mock('../offline/offlineQueue',()=>({offlineQueue:{getQueue:m.getQueue,getDeadLetters:m.getDeadLetters,getSnapshot:m.getSnapshot,removeFromQueue:m.remove,updateItem:m.update,moveToDeadLetter:m.deadLetter}}));
vi.mock('../../app/store/appStore',()=>({useAppStore:{getState:()=>({setSyncing:m.syncing,setPendingCount:m.pending})}}));
vi.mock('../telemetry/operationalTelemetry',()=>({bucketOperationalCount:String,recordOperationalEvent:m.record}));
import { syncEngine } from './syncEngine';
const item=(owner:string,id='set1',retryCount=0):QueueItem=>({id,type:'SAVE_SET',timestamp:1,retryCount,revision:'rev-'+id,payload:{user_id:owner,client_id:id,history_id:'h',exercise_id:'ex',set_number:1,weight_achieved:20,reps_achieved:10}});
const alice=item('alice'),bob=item('bob','set2');
const account=(id:string|null)=>m.session.mockResolvedValue(id?{user:{id},access_token:'synthetic'}:null);
const run=()=>syncEngine.processQueue({force:true});
beforeEach(()=>{
  vi.resetAllMocks();vi.stubGlobal('navigator',{onLine:true});account('alice');m.getQueue.mockResolvedValue([alice]);m.getDeadLetters.mockResolvedValue([]);m.getSnapshot.mockResolvedValue({queue:[],deadLetters:[]});m.remove.mockResolvedValue(true);m.update.mockResolvedValue(true);m.deadLetter.mockResolvedValue(true);m.save.mockResolvedValue({error:null});m.verify.mockResolvedValue(false);
});
afterEach(()=>vi.unstubAllGlobals());

describe('offline sync ownership, locking and idempotency',()=>{
  it('does not process offline or as a guest; reconnect processes a confirmed owned record',async()=>{
    vi.stubGlobal('navigator',{onLine:false});await run();expect(m.save).not.toHaveBeenCalled();
    vi.stubGlobal('navigator',{onLine:true});account('guest-user-id');await run();expect(m.save).not.toHaveBeenCalled();
    account('alice');await run();expect(m.save).toHaveBeenCalledWith(alice.payload);expect(m.remove).toHaveBeenCalledWith(alice);
  });
  it('does not process or mutate Alice records while Bob is signed in, even if the queue returns both',async()=>{
    account('bob');m.getQueue.mockResolvedValue([alice,bob]);await run();expect(m.getQueue).toHaveBeenCalledWith('bob');expect(m.save.mock.calls).toEqual([[bob.payload]]);expect(m.remove.mock.calls).toEqual([[bob]]);expect(m.pending).toHaveBeenCalledWith(1);
  });
  it('interrupts without acknowledgement or retry penalty on owner change while a save is in flight',async()=>{
    let release!:()=>void;let entered!:()=>void;
    const ready=new Promise<void>(r=>entered=r);const barrier=new Promise<void>(r=>release=r);
    m.save.mockImplementation(async()=>{entered();await barrier;return {error:{code:'42501',message:'RLS denied'}}});
    const cycle=run();await ready;account('bob');release();await cycle;
    expect(m.remove).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();expect(m.deadLetter).not.toHaveBeenCalled();expect(m.getSnapshot).toHaveBeenCalledWith('bob');
  });
  it('claims the cycle before awaiting the queue: two simultaneous requests perform one save',async()=>{
    await Promise.all([run(),run()]);expect(m.save).toHaveBeenCalledTimes(1);expect(m.getQueue).toHaveBeenCalledTimes(1);
  });
  it('does not process when another tab holds the optional browser lock',async()=>{
    const request=vi.fn(async(_name:string,_opts:unknown,callback:(lock:null)=>Promise<void>)=>callback(null));
    vi.stubGlobal('navigator',{onLine:true,locks:{request}});await run();expect(request).toHaveBeenCalledTimes(1);expect(m.save).not.toHaveBeenCalled();
  });
  it('only acknowledges 23505 after exact readback; otherwise retries or preserves the failure',async()=>{
    m.save.mockResolvedValue({error:{code:'23505',message:'unique conflict'}});await run();expect(m.verify).toHaveBeenCalledWith(alice.payload);expect(m.remove).not.toHaveBeenCalled();expect(m.update).toHaveBeenCalledWith(alice,expect.objectContaining({retryCount:1}));
    m.verify.mockResolvedValue(true);await run();expect(m.remove).toHaveBeenCalledWith(alice);
    const finalRetry=item('alice','last',2);m.getQueue.mockResolvedValue([finalRetry]);m.verify.mockResolvedValue(false);await run();expect(m.deadLetter).toHaveBeenCalledWith(finalRetry,expect.objectContaining({retryCount:3}),expect.stringContaining('Retry limit'));
  });
  it('preserves foreign key failures and unsupported operation types',async()=>{
    m.save.mockResolvedValue({error:{code:'23503',message:'FK'}});await run();expect(m.deadLetter).toHaveBeenCalledWith(alice,expect.objectContaining({retryCount:1}),expect.stringContaining('Terminal'));
    const unknown={...alice,type:'unknown'};m.getQueue.mockResolvedValue([unknown]);await run();expect(m.deadLetter).toHaveBeenCalledWith(unknown,expect.objectContaining({retryCount:1}),expect.stringContaining('não reconhecido'));
  });
  it('releases lock and syncing flag after transient final storage read failure',async()=>{
    m.getSnapshot.mockRejectedValueOnce(new Error('transient storage read'));await expect(run()).rejects.toThrow('transient');expect(m.syncing).toHaveBeenLastCalledWith(false);
    await run();expect(m.save).toHaveBeenCalledTimes(2);expect(m.syncing).toHaveBeenLastCalledWith(false);
  });
  it('passes the exact in-flight revision to CAS and leaves the new revision pending',async()=>{
    const newer={...alice,revision:'newer',payload:{...alice.payload,notes:'correction'}};
    m.remove.mockResolvedValue(false);m.getSnapshot.mockResolvedValue({queue:[newer],deadLetters:[]});
    await run();expect(m.remove).toHaveBeenCalledWith(alice);expect(m.pending).toHaveBeenLastCalledWith(1);expect(m.update).not.toHaveBeenCalled();
  });
});
