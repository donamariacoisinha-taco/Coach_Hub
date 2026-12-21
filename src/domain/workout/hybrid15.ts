export type HybridWeek = 1 | 2 | 3 | 4;
export type HybridPhaseKind = 'warmup' | 'work' | 'rest' | 'round-break' | 'cooldown';
export interface HybridExercise {
  name: string; instruction: string; technique: string; muscles: string;
  easier: string; harder: string; safety: string;
}
export const HYBRID_TITLE = 'Híbrido 15 — Calistenia + HIIT';
export const HYBRID_DESCRIPTION = 'Força e condicionamento em 15 minutos, sem saltos, para iniciantes ou quem está retomando.';
export const HYBRID_EQUIPMENT = 'Cadeira e mesa/bancada firmes; mochila leve opcional.';
export const HYBRID_SAFETY = 'Técnica antes da velocidade. Não force dor articular. Interrompa e procure avaliação se houver dor no peito, tontura, desmaio, falta de ar desproporcional ou dor aguda.';
export const HYBRID_WEEKS = [
  { week: 1, work: 25, rest: 35, effort: '6–7/10' },
  { week: 2, work: 30, rest: 30, effort: '7/10' },
  { week: 3, work: 35, rest: 25, effort: '7–8/10' },
  { week: 4, work: 40, rest: 20, effort: 'Até 8/10' },
] as const;
export const HYBRID_EXERCISES: readonly HybridExercise[] = [
  { name: 'Agachamento para cadeira', instruction: 'Flexione quadris e joelhos até tocar a cadeira e levante com controle.', technique: 'Joelhos alinhados com os pés; não despencar.', muscles: 'Pernas e glúteos', easier: 'Cadeira mais alta ou apoio.', harder: 'Pausa embaixo ou mochila leve.', safety: 'Use cadeira firme, sem rodas; não force dor nos joelhos.' },
  { name: 'Flexão inclinada', instruction: 'Mãos na bancada; dobre os cotovelos e empurre de volta.', technique: 'Corpo reto e abdômen firme.', muscles: 'Peito, ombros e tríceps', easier: 'Flexão na parede.', harder: 'Apoio mais baixo e estável.', safety: 'Não use móvel instável ou que possa deslizar.' },
  { name: 'Remada com mochila leve', instruction: 'Incline o tronco pelo quadril e puxe a mochila em direção ao corpo.', technique: 'Costas neutras, cotovelos para trás.', muscles: 'Costas e bíceps', easier: 'Mochila vazia ou menor inclinação; sem mochila, retraia os cotovelos com controle.', harder: 'Pausa de 1 s no topo.', safety: 'Verifique as alças e evite arredondar a lombar.' },
  { name: 'Marcha rápida ou step baixo', instruction: 'Eleve os joelhos alternadamente e mova os braços, sem salto.', technique: 'Mantenha apoio e controle; ritmo que permita respirar.', muscles: 'Condicionamento, pernas', easier: 'Marcha moderada.', harder: 'Ritmo maior ou degrau baixo e estável.', safety: 'Não use cadeira como degrau; reduza o ritmo se perder o equilíbrio.' },
  { name: 'Dead bug alternado', instruction: 'Deite de costas e estenda braço e perna opostos, alternando os lados.', technique: 'Lombar apoiada; expire na extensão.', muscles: 'Core', easier: 'Apenas toque os calcanhares no chão.', harder: 'Alavanca mais longa, sem perder a lombar.', safety: 'Reduza a amplitude se a lombar levantar ou doer.' },
];
export interface HybridPhase {
  id: string; kind: HybridPhaseKind; name: string; seconds: number;
  instruction: string; round?: number; station?: number; exercise?: HybridExercise;
}
export const HYBRID_PHASE_LABEL: Record<HybridPhaseKind, string> = {
  warmup: 'Aquecimento', work: 'Trabalho', rest: 'Descanso', 'round-break': 'Pausa entre voltas', cooldown: 'Volta à calma',
};
export function hybridPlan(week: HybridWeek, alternative = false): HybridPhase[] {
  const work = week === 4 && alternative ? 35 : HYBRID_WEEKS[week - 1].work;
  const rest = 60 - work;
  const phase = (id: string, kind: HybridPhaseKind, name: string, seconds: number, instruction: string): HybridPhase => ({ id, kind, name, seconds, instruction });
  const phases = [
    phase('warm-1', 'warmup', 'Marcha no lugar', 40, 'Marche suavemente e respire de forma natural.'),
    phase('warm-2', 'warmup', 'Mobilidade + agachamento parcial', 40, 'Circule ombros e quadril e faça agachamentos curtos sem dor.'),
    phase('warm-3', 'warmup', 'Passo lateral', 40, 'Dê passos laterais e eleve levemente os joelhos.'),
  ];
  for (const round of [1, 2]) {
    HYBRID_EXERCISES.forEach((exercise, index) => {
      const station = index + 1;
      const id = 'r' + round + '-s' + station;
      phases.push({ ...phase(id + '-work', 'work', exercise.name, work, exercise.instruction), round, station, exercise });
      phases.push({ ...phase(id + '-rest', 'rest', 'Descanso', rest, 'Respire e prepare-se para a próxima fase.'), round, station });
    });
    if (round === 1) phases.push(phase('round-break', 'round-break', 'Pausa entre voltas', 60, 'Recupere a respiração e prepare-se para a segunda volta.'));
  }
  phases.push(
    phase('cool-1', 'cooldown', 'Panturrilhas', 30, 'Respire lentamente e alongue as panturrilhas com apoio; troque de lado.'),
    phase('cool-2', 'cooldown', 'Quadríceps', 30, 'Com apoio firme, alongue suavemente a frente das coxas; troque de lado.'),
    phase('cool-3', 'cooldown', 'Peito', 30, 'Abra o peito suavemente, sem forçar os ombros, respirando devagar.'),
    phase('cool-4', 'cooldown', 'Posterior das pernas', 30, 'Alongue suavemente a parte posterior das pernas; troque de lado e respire.'),
  );
  return phases;
}
export const hybridDuration = (phases: HybridPhase[]) => phases.reduce((total, p) => total + p.seconds, 0);
export interface HybridClock {
  index: number; remainingMs: number; endAt: number | null; completedWork: string[];
}
export function initialHybridClock(phases: HybridPhase[]): HybridClock {
  return { index: 0, remainingMs: (phases[0]?.seconds ?? 0) * 1000, endAt: null, completedWork: [] };
}
export function tickHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  if (clock.endAt === null || clock.index >= phases.length) return clock;
  let { index, endAt, completedWork } = clock;
  while (index < phases.length && now >= endAt) {
    if (phases[index].kind === 'work' && !completedWork.includes(phases[index].id)) completedWork = [...completedWork, phases[index].id];
    index++;
    if (index >= phases.length) return { index, remainingMs: 0, endAt: null, completedWork };
    endAt += phases[index].seconds * 1000;
  }
  return { index, remainingMs: Math.max(0, endAt - now), endAt, completedWork };
}
export function resumeHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  if (clock.endAt !== null || clock.index >= phases.length) return clock;
  return { ...clock, endAt: now + clock.remainingMs };
}
export function pauseHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  return { ...tickHybridClock(clock, phases, now), endAt: null };
}
export function moveHybridClock(clock: HybridClock, phases: HybridPhase[], delta: -1 | 1, now: number): HybridClock {
  const current = tickHybridClock(clock, phases, now);
  const index = Math.max(0, Math.min(phases.length, current.index + delta));
  const remainingMs = (phases[index]?.seconds ?? 0) * 1000;
  const completedWork = delta < 0 ? current.completedWork.filter(id => phases.findIndex(p => p.id === id) < index) : current.completedWork;
  return { index, remainingMs, completedWork, endAt: current.endAt !== null && index < phases.length ? now + remainingMs : null };
}
export function hybridProgress(clock: HybridClock, phases: HybridPhase[]) {
  const elapsed = phases.slice(0, clock.index).reduce((n, p) => n + p.seconds, 0) + (phases[clock.index] ? phases[clock.index].seconds - clock.remainingMs / 1000 : 0);
  return Math.max(0, Math.min(hybridDuration(phases), elapsed));
}
export interface HybridSession {
  id: string; completedAt: string; week: HybridWeek; alternative: boolean;
  status: 'complete' | 'partial'; stations: string[]; rounds: number;
  effort: number; reps: Record<string, number>; notes: string; discomfort: boolean;
}
export function hybridRounds(stations: readonly string[]): number {
  return [1, 2].filter(round => HYBRID_EXERCISES.every((_, index) => stations.includes('r' + round + '-s' + (index + 1) + '-work'))).length;
}
type HybridStorage = Pick<Storage, 'getItem' | 'setItem'>;
const storageKey = (userId: string) => 'kyron:hybrid15:history:v1:' + encodeURIComponent(userId);
export function readHybridHistory(storage: HybridStorage, userId: string): HybridSession[] {
  if (!userId) throw new Error('Sessão indisponível.');
  const raw = storage.getItem(storageKey(userId));
  if (!raw) return [];
  const rows: unknown = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error('Histórico local inválido.');
  return rows as HybridSession[];
}
export function saveHybridSession(storage: HybridStorage, userId: string, session: HybridSession) {
  const previous = readHybridHistory(storage, userId);
  const next = [session, ...previous.filter(item => item.id !== session.id)];
  storage.setItem(storageKey(userId), JSON.stringify(next));
  return next;
}
