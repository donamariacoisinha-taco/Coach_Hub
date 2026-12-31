import { isCalories, isCount } from '../../domain/workout/timedHistory';

const duration = (seconds: number) => {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
};
/** Display saved measurements only: old records may not have these metrics. */
export function TimedHistoryMetrics({record}: {record: {activeSeconds?: number; recoverySeconds?: number; calories?: unknown}}) {
  const parts = [
    isCount(record.activeSeconds) ? 'Ativo ' + duration(record.activeSeconds) : null,
    isCount(record.recoverySeconds) ? 'Recuperação ' + duration(record.recoverySeconds) : null,
    isCalories(record.calories) ? record.calories.join('–') + ' kcal estimadas' : null,
  ].filter(Boolean);
  return parts.length ? <p className="mt-1 text-sm text-slate-600">{parts.join(' · ')}</p> : null;
}
