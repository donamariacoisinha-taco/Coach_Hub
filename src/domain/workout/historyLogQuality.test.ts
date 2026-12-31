import {describe,it,expect} from 'vitest';
import {classifyHistoryLogs,historyProtocolSignature,historySetKind} from './historyLogQuality';
const row={history_id:'h',exercise_id:'e',set_number:1,weight_achieved:20,reps_achieved:10,set_type:'Trabalho'};
describe('history identity',()=>{
 it('only deduplicates an exact repeated stable identity',()=>{const a={...row,id:'a'};expect(classifyHistoryLogs([a,{...a}]).usable).toEqual([a]);const q=classifyHistoryLogs([a,{...a,weight_achieved:40}]);expect(q.ambiguous.size).toBe(2);expect(q.usable).toHaveLength(0);});
 it('blocks ambiguous id-less duplicates but leaves distinct identities and occurrences intact',()=>{expect(classifyHistoryLogs([row,{...row}]).usable).toEqual([]);expect(classifyHistoryLogs([{...row,id:'a'},{...row,id:'b'}]).usable).toHaveLength(2);expect(classifyHistoryLogs([{...row,workout_exercise_id:'slot-a'},{...row,workout_exercise_id:'slot-b'}]).usable).toHaveLength(2);});
 it('only aligns known set types and valid unique protocol occurrences',()=>{expect(historySetKind({...row,set_type:'Aquecimento'})).toBe('warmup');expect(historySetKind({...row,set_type:'warm up'})).toBe('warmup');expect(historySetKind({...row,is_warmup:true})).toBe('warmup');expect(historySetKind({...row,set_type:undefined})).toBeNull();expect(historyProtocolSignature([row,{...row}])).toBeNull();expect(historyProtocolSignature([row])).toEqual(historyProtocolSignature([{...row,set_type:'normal'}]));expect(historyProtocolSignature([row])).not.toEqual(historyProtocolSignature([{...row,is_warmup:true}]));});
});
