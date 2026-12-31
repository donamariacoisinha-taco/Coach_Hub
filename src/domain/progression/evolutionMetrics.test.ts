import { describe, expect, it } from 'vitest';
import { buildEvolution, evolutionChange, evolutionRecord, periodPoints } from './evolutionMetrics';
import type { WorkoutHistory } from '../../types';
const now = Date.parse('2026-10-09T15:00:00Z');
const session = (id: string, date: string, partial = false) => ({ id, completed_at: date, partial } as WorkoutHistory);
const log = (history_id: string, weight: unknown, reps: unknown, extra = {}) => ({ history_id, exercise_id: 'supino', weight_achieved: weight, reps_achieved: reps, ...extra });
describe('Evolution metrics', () => {
  it('includes the 90-day boundary, all distinct same-day sessions, and excludes older/future records',()=>{
    const iso=(delta:number)=>new Date(now+delta).toISOString();
    const h=[session('boundary',iso(-90*86400000)),session('older',iso(-90*86400000-1)),session('a',iso(-86400000)),session('b',iso(-86400000)),session('future',iso(1))];
    const result=buildEvolution(h,h.map(entry=>log(entry.id,50,10)))[0];
    expect(periodPoints(result,90,now).map(p=>p.historyId)).toEqual(['boundary','a','b']);
    expect(periodPoints(result,30,now).map(p=>p.historyId)).toEqual(['a','b']);
    expect(periodPoints(result,'all',now).map(p=>p.historyId)).toEqual(['older','boundary','a','b']);
  });
  it('does not relabel lifetime gains as gains in the last 30 days', () => {
    const result = buildEvolution([session('a', '2026-01-01'), session('b', '2026-02-01')], [log('a', 40, 10), log('b', 60, 10)])[0];
    expect(periodPoints(result, 30, now)).toEqual([]);
    expect(evolutionChange(periodPoints(result, 30, now), 'load')).toBeNull();
  });
  it('never invents repetitions and preserves bodyweight records', () => {
    const result = buildEvolution([session('a', '2026-10-01', true)], [log('a', 80, 0), log('a', 80, null), log('a', 0, 12)])[0].points[0];
    expect(result).toMatchObject({ load: null, reps: 12, volume: 0, sets: 1, partial: true });
  });
  it('separates tested load, estimated maximum, last performance and volume sum', () => {
    const points = buildEvolution([session('a', '2026-10-01'), session('b', '2026-10-02')], [log('a', 100, 1), log('b', 90, 10)])[0].points;
    expect(evolutionRecord(points, 'load')?.historyId).toBe('a');
    expect(evolutionRecord(points, 'estimatedMax')?.historyId).toBe('b');
    expect(evolutionChange(points, 'load')).toBe(-10);
    expect(points.at(-1)?.load).toBe(90);
    expect(points.reduce((sum, p) => sum + p.volume, 0)).toBe(1000);
  });
  it('ignores orphan sessions, duplicate IDs, invalid data, warmups and long-set estimates', () => {
    const points = buildEvolution([session('a', '2026-10-01')], [log('missing', 500, 1), log('a', 200, 1, { is_warmup: true }), log('a', 50, 20, { id: 'x' }), log('a', 50, 20, { id: 'x' }), log('a', -10, 2), log('a', 100, 'bad')])[0].points;
    expect(points[0]).toMatchObject({ volume: 1000, load: 50, estimatedMax: null });
  });
  it('uses session completion dates rather than log insertion dates', () => {
    const exercise = buildEvolution([session('a', '2026-05-01')], [log('a', 10, 2, { created_at: '2026-10-08' })])[0];
    expect(periodPoints(exercise, 30, now)).toEqual([]);
  });
});


describe('qualidade dos pontos de evolução',()=>{
 it('não cria ponto ou exercício para série inválida',()=>{const h=[session('a','2026-10-01'),session('b','2026-10-02')];const rows=[log('a',20,10),log('b',30,0),{...log('b',30,'x'),exercise_id:'outro'}];const result=buildEvolution(h,rows);expect(result).toHaveLength(1);expect(result[0].points.map(p=>p.historyId)).toEqual(['a']);expect(result[0].points[0].load).toBe(20);});
 it('não calcula ponto para ocorrência ambígua sem ID, mas preserva ocorrências identificáveis',()=>{const h=[session('a','2026-10-01'),session('b','2026-10-02')];const same={...log('a',20,10),set_number:1};const other={...log('b',30,10),set_number:1};expect(buildEvolution(h,[same,{...same},other])[0].points.map(p=>p.historyId)).toEqual(['b']);expect(buildEvolution(h,[{...same,id:'row-a'},{...same,id:'row-b'}])[0].points[0]).toMatchObject({sets:2,volume:400});});
 it('exclui aquecimento tanto no tipo português quanto no indicador booleano',()=>{const h=[session('a','2026-10-01')];const points=buildEvolution(h,[log('a',50,10,{set_type:'Aquecimento'}),log('a',60,2,{is_warmup:true}),log('a',20,10,{set_type:'Trabalho'})])[0].points;expect(points[0]).toMatchObject({sets:1,load:20,volume:200});});
});
