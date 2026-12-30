import {describe,it,expect,vi} from 'vitest';
const mock=vi.hoisted(()=>{const eq=vi.fn();const chain={eq,then:(resolve:any)=>Promise.resolve({error:null}).then(resolve)};eq.mockReturnValue(chain);return {eq,del:vi.fn(()=>chain),from:vi.fn()}});
vi.mock('./supabase',()=>({supabase:{from:mock.from}}));
vi.mock('./exerciseApi',()=>({exerciseApi:{}}));
vi.mock('./authApi',()=>({authApi:{},GUEST_USER_ID:'guest'}));
import {workoutApi} from './workoutApi';
describe('undoSetLog authenticated provisional set',()=>{it('deletes only the exact owned history/exercise/set number',async()=>{mock.from.mockReturnValue({delete:mock.del});const result=await workoutApi.undoSetLog('history-a','user-a','exercise-a',2);expect(result.error).toBeNull();expect(mock.from).toHaveBeenCalledWith('workout_sets_log');expect(mock.del).toHaveBeenCalledTimes(1);expect(mock.eq.mock.calls).toEqual([['history_id','history-a'],['user_id','user-a'],['exercise_id','exercise-a'],['set_number',2]]);})});
