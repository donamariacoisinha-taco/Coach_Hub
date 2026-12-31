import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetType } from '../types';
const m=vi.hoisted(()=>({write:vi.fn(),read:vi.fn(),queue:vi.fn(),user:vi.fn()}));
vi.mock('./api/workoutApi',()=>({workoutApi:{saveSetLog:m.write}}));
vi.mock('./offline/offlineQueue',()=>({offlineQueue:{getSnapshot:m.read,addToQueue:m.queue}}));
vi.mock('./api/authApi',()=>({authApi:{getUser:m.user}}));
import { saveSet } from './saveSet';
const payload={user_id:'alice',history_id:'h',exercise_id:'ex',set_number:1,client_id:'a1',weight_achieved:20,reps_achieved:10,rpe:8,set_type:SetType.NORMAL};
beforeEach(()=>{vi.resetAllMocks();m.read.mockResolvedValue({queue:[],deadLetters:[]});m.write.mockResolvedValue({error:null});m.queue.mockResolvedValue('a1');m.user.mockResolvedValue({id:'alice'});});
describe('saveSet and previously queued revisions',()=>{
  it('updates an older pending or failed same-ID revision without writing a newer remote value around it',async()=>{
    for(const location of ['queue','deadLetters']){
      m.read.mockResolvedValue({queue:[],deadLetters:[],[location]:[{id:'a1',payload}]});
      expect(await saveSet({...payload,notes:'corrected'})).toEqual({success:false,client_id:'a1'});
      expect(m.queue).toHaveBeenLastCalledWith('SAVE_SET',expect.objectContaining({client_id:'a1',notes:'corrected'}));
    }
    expect(m.write).not.toHaveBeenCalled();expect(m.read).toHaveBeenCalledWith('alice');
  });
  it('does not queue a confirmed remote save, queues a remote error once, and preserves consistent client ID',async()=>{
    expect(await saveSet(payload)).toEqual({success:true,client_id:'a1'});expect(m.queue).not.toHaveBeenCalled();
    m.write.mockResolvedValue({error:{message:'offline'}});expect(await saveSet(payload)).toEqual({success:false,client_id:'a1'});expect(m.queue).toHaveBeenCalledTimes(1);
    m.queue.mockRejectedValue(new Error('storage full'));await expect(saveSet(payload)).rejects.toThrow('storage full');expect(m.queue).toHaveBeenCalledTimes(2);
  });
  it('fails closed when storage cannot confirm whether an older revision is pending',async()=>{
    m.read.mockRejectedValue(new Error('storage unavailable'));await expect(saveSet(payload)).rejects.toThrow('verificar a fila');expect(m.write).not.toHaveBeenCalled();expect(m.queue).not.toHaveBeenCalled();
  });
  it('uses authenticated ownership fallback or fails without dispatching ownerless records',async()=>{
    expect(await saveSet({...payload,user_id:undefined})).toEqual({success:true,client_id:'a1'});expect(m.write).toHaveBeenCalledWith(expect.objectContaining({user_id:'alice'}));
    m.write.mockClear();m.user.mockResolvedValue(null);await expect(saveSet({...payload,user_id:undefined})).rejects.toThrow('conta válida');expect(m.write).not.toHaveBeenCalled();expect(m.queue).not.toHaveBeenCalled();
  });
});
