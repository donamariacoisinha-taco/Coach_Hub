export type ComparedSet = { number: number; weight: number; reps: number };
export type ComparisonSession = { id: string; date: string; sets: ComparedSet[] };

function asNumber(n: unknown) {
  return typeof n === 'number' || typeof n === 'string' && n.trim() ? Number(n) : NaN;
}

function readSet(number: unknown, weight: unknown, reps: unknown): ComparedSet | null {
  const set = { number: asNumber(number), weight: asNumber(weight), reps: asNumber(reps) };
  return Number.isInteger(set.number) && set.number > 0 && Number.isFinite(set.weight) && set.weight >= 0 &&
    Number.isInteger(set.reps) && set.reps > 0 && Number.isFinite(set.weight * set.reps) ? set : null;
}

export function completedExerciseSets(sets: readonly {weight: unknown; reps: unknown}[], completed: ReadonlySet<number>) {
  return sets.flatMap((set, index) => {
    const row = completed.has(index) ? readSet(index + 1, set.weight, set.reps) : null;
    return row ? [row] : [];
  });
}

type LoggedSet = {set_number?: unknown; weight_achieved?: unknown; reps_achieved?: unknown; exercise_id?: unknown};
type HistoryInput = {id?: unknown; date?: unknown; logs?: readonly LoggedSet[]};

export function exerciseComparisonHistory(input: readonly HistoryInput[], exerciseId: string, activeId?: string) {
  return input.flatMap(({id, date, logs}): ComparisonSession[] => {
    if (typeof id !== 'string' || !id || id === activeId || typeof date !== 'string' || !Number.isFinite(Date.parse(date)) || !Array.isArray(logs)) return [];
    const sets = new Map<number, ComparedSet>();
    for (const log of logs) {
      if (!log || log.exercise_id !== exerciseId) continue;
      const set = readSet(log.set_number, log.weight_achieved, log.reps_achieved);
      if (set && !sets.has(set.number)) sets.set(set.number, set);
    }
    return sets.size ? [{id, date, sets: [...sets.values()].sort((a,b)=>a.number-b.number)}] : [];
  }).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)).slice(0,3);
}

export const setVolume = (set: ComparedSet) => set.weight * set.reps;

export function exerciseComparison(today: readonly ComparedSet[], last: readonly ComparedSet[], planned: number) {
  const current = new Map(today.map(set=>[set.number,set]));
  const previous = new Map(last.map(set=>[set.number,set]));
  const numbers = new Set([...current.keys(), ...previous.keys()]);
  for (let i=1; i<=planned; i++) numbers.add(i);
  const rows = [...numbers].sort((a,b)=>a-b).map(number=>({number,today:current.get(number),last:previous.get(number)}));
  // Do not treat an unrecorded set, no external load, or an unmatched set as zero volume.
  let todayVolume=0, lastVolume=0, comparableCount=0;
  for (const row of rows) {
    if (!row.today || !row.last || row.today.weight <= 0 || row.last.weight <= 0) continue;
    todayVolume+=setVolume(row.today); lastVolume+=setVolume(row.last); comparableCount++;
  }
  return {rows, todayVolume, lastVolume, comparableCount,
    percent: lastVolume>0 ? Math.round((todayVolume-lastVolume)/lastVolume*100) : null};
}

// Accumulate completed sets through this card. Only this card's unconfirmed entry
// may be added to the preview; future or skipped slots are never silently counted.
export function cumulativeSetVolume(
  today: readonly ComparedSet[],
  last: readonly ComparedSet[],
  through: number,
  draft?: {weight:string; reps:string},
) {
  const rows = today.filter(set=>set.number<=through);
  const decimal = (value:string) => /^\d+(?:[.,]\d*)?$/.test(value.trim()) ? Number(value.trim().replace(',','.')) : NaN;
  const planned = draft && !rows.some(set=>set.number===through)
    ? readSet(through, Math.min(1000,decimal(draft.weight)), Math.min(500,decimal(draft.reps)))
    : null;
  if (planned) rows.push(planned);
  if (!rows.length) return null;
  const total = rows.reduce((sum,set)=>sum+setVolume(set),0);
  const previous = new Map(last.map(set=>[set.number,set]));
  const match = rows.every(set=>previous.has(set.number));
  const lastTotal = match ? rows.reduce((sum,set)=>sum+setVolume(previous.get(set.number)!),0) : null;
  if (!Number.isFinite(total) || (lastTotal!==null && !Number.isFinite(lastTotal))) return null;
  return {total,lastTotal,count:rows.length,preview:!!planned};
}

// Rest controls prepare the next series of this exercise, not the recorded one.
export function quickAdjustSetIndex(current: number, resting: boolean, count: number, completed: ReadonlySet<number>, pending: number | null) {
  const target = resting ? (pending ?? current) + 1 : current;
  return target >= 0 && target < count && target !== pending && !completed.has(target) ? target : null;
}
