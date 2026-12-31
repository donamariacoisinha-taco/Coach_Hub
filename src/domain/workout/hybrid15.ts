import { readTimedHistory, saveTimedHistory, hasIdentity, isDate, isCount, isStatus, isTextList, isMap, isText } from './timedHistory';
import { GYMPLAN_VIDEO_BASE, isApprovedGymPlanVideo } from '../../lib/exercises/gymPlanMedia';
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
export interface HybridGymPlanOption extends HybridExercise {
  id: string; equipment: string; video: string;
}
const gymPlanOption = (slug: string, equipment: string, name: string, instruction: string, technique: string, muscles: string, easier: string, harder: string, safety: string): HybridGymPlanOption => ({
  id: slug, equipment, video: GYMPLAN_VIDEO_BASE + slug + '.mp4',
  name, instruction, technique, muscles, easier, harder, safety,
});
/** Explicit alternatives only, respecting this beginner, low-impact program.
 * The original narrator describes a different movement, so these run silently.
 * Never reuse an original narration or original poster when a station is replaced. */
export const HYBRID_GYMPLAN_OPTIONS: readonly (readonly HybridGymPlanOption[])[] = [
  [gymPlanOption('bodyweight-glute-bridge','Solo / colchonete','Ponte de glúteos no chão','Deite com joelhos flexionados e apoie os pés; eleve o quadril e desça com controle.','Abdômen firme, pés estáveis e coluna neutra.','Glúteos, posteriores das coxas','Use amplitude menor.','Faça uma pausa curta no alto.','Não force a lombar.')],
  [gymPlanOption('push-up','Peso corporal / solo','Flexão de braços no solo','Na prancha alta, desça o peito controladamente e empurre de volta.','Corpo alinhado e cotovelos em diagonal.','Peito, ombros e tríceps','Volte à flexão inclinada original.','Somente se já domina a versão inclinada.','Se perder o alinhamento ou sentir dor, use a versão original.')],
  [gymPlanOption('bent-over-dumbbell-row','Dois halteres leves','Remada curvada com halteres','Incline pelo quadril com costas neutras, puxe os halteres e desça sem balançar.','Cotovelos para trás; movimento lento e controlado.','Costas e bíceps','Use halteres bem leves.','Pause um segundo no alto sem aumentar a carga.','Confirme espaço livre e técnica; não arredonde a lombar.')],
  [gymPlanOption('concept-2-rowing-machine','Remo ergômetro','Remada no ergômetro','Reme em cadência confortável e resistência leve; empurre com as pernas, depois tronco e braços. Retorne na ordem inversa.','Tronco neutro, movimento coordenado, sem puxar com força excessiva.','Condicionamento, pernas e costas','Diminua a resistência e a cadência.','Aumente a cadência apenas com técnica e recuperação adequadas.','Só escolha se dispõe do ergômetro e conhece a técnica; fixe as alças.')],
  [gymPlanOption('lying-floor-leg-raise','Solo / colchonete','Elevação de pernas deitado','Deite de costas, eleve e abaixe as pernas devagar até onde mantém a lombar estável.','Não deixe a lombar arquear; evite impulso.','Abdômen','Diminua a amplitude ou volte ao dead bug original.','Faça o retorno ainda mais controlado.','Escolha apenas se mantém o controle do tronco; pare se houver desconforto lombar.')],
];
export type HybridGymPlanSelection = Partial<Record<number,string>>;
export function hybridGymPlanOption(index: number, id: string | undefined): HybridGymPlanOption | undefined {
  return HYBRID_GYMPLAN_OPTIONS[index]?.find(option => option.id === id && isApprovedGymPlanVideo(option.video));
}
export interface HybridPhase {
  id: string; kind: HybridPhaseKind; name: string; seconds: number;
  instruction: string; round?: number; station?: number; exercise?: HybridExercise;
  gymPlanOption?: HybridGymPlanOption;
}
export const HYBRID_PHASE_LABEL: Record<HybridPhaseKind, string> = {
  warmup: 'Aquecimento', work: 'Trabalho', rest: 'Descanso', 'round-break': 'Pausa entre voltas', cooldown: 'Volta à calma',
};
export function hybridPlan(week: HybridWeek, alternative = false, gymPlanSelection: HybridGymPlanSelection = {}): HybridPhase[] {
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
      const selected = hybridGymPlanOption(index, gymPlanSelection[index]);
      const actual = selected || exercise;
      phases.push({ ...phase(id + '-work', 'work', actual.name, work, actual.instruction), round, station, exercise: actual, ...(selected ? {gymPlanOption:selected} : {}) });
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
  recordedMs?: {active:number;recovery:number};
}
export function initialHybridClock(phases: HybridPhase[]): HybridClock {
  return { index: 0, remainingMs: (phases[0]?.seconds ?? 0) * 1000, endAt: null, completedWork: [] };
}
export function addRecordedPhaseTime(clock:HybridClock,phase:HybridPhase|undefined,ms:number):HybridClock{
 if(!phase||!Number.isFinite(ms)||ms<=0)return clock;
 const recorded=clock.recordedMs||{active:0,recovery:0};
 const key=phase.kind==='rest'||phase.kind==='round-break'?'recovery':'active';
 return {...clock,recordedMs:{...recorded,[key]:recorded[key]+ms}};
}
export function timedExecutionTotals(clock:HybridClock){
 const data=clock.recordedMs||{active:0,recovery:0};
 return {activeSeconds:Math.floor(Math.max(0,data.active)/1000),recoverySeconds:Math.floor(Math.max(0,data.recovery)/1000)};
}
export function tickHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  if (clock.endAt === null || clock.index >= phases.length) return clock;
  let recorded=clock, deltaMs=Math.max(0,now-(clock.endAt-clock.remainingMs));
  for(let i=clock.index;i<phases.length&&deltaMs>0;i++){
    const used=Math.min(deltaMs,i===clock.index?clock.remainingMs:phases[i].seconds*1000);
    recorded=addRecordedPhaseTime(recorded,phases[i],used);deltaMs-=used;
  }
  let { index, endAt, completedWork } = clock;
  while (index < phases.length && now >= endAt) {
    if (phases[index].kind === 'work' && !completedWork.includes(phases[index].id)) completedWork = [...completedWork, phases[index].id];
    index++;
    if (index >= phases.length) return { ...recorded,index, remainingMs: 0, endAt: null, completedWork };
    endAt += phases[index].seconds * 1000;
  }
  return { ...recorded,index, remainingMs: Math.max(0, endAt - now), endAt, completedWork };
}
export function resumeHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  if (clock.endAt !== null || clock.index >= phases.length) return clock;
  return { ...clock, endAt: now + clock.remainingMs };
}
export function pauseHybridClock(clock: HybridClock, phases: HybridPhase[], now: number): HybridClock {
  return { ...tickHybridClock(clock, phases, now), endAt: null };
}
/** Apply navigation to the phase actually displayed when the button was pressed.
 * A queued click from an older render must not navigate a second time. If the
 * clock has already advanced at the deadline, forward navigation is satisfied. */
export function moveHybridClock(
  clock: HybridClock, phases: HybridPhase[], delta: -1 | 1, now: number,
  visiblePhaseId = phases[clock.index]?.id,
  reconcile = tickHybridClock,
): HybridClock {
  if (!visiblePhaseId || phases[clock.index]?.id !== visiblePhaseId) return clock;
  const current = reconcile(clock, phases, now);
  const index = Math.max(0, Math.min(phases.length, clock.index + delta));
  if (delta > 0 && current.index >= index) return current;
  const remainingMs = (phases[index]?.seconds ?? 0) * 1000;
  const completedWork = delta < 0 ? current.completedWork.filter(id => phases.findIndex(p => p.id === id) < index) : current.completedWork;
  return { ...current,index, remainingMs, completedWork, endAt: current.endAt !== null && index < phases.length ? now + remainingMs : null };
}
/** Restart only the visible phase. The preceding completion ledger and pause
 * state survive; unlike back/skip this never changes the phase index. */
export function restartHybridClock(clock:HybridClock, phases:readonly HybridPhase[], now:number):HybridClock {
  const phase=phases[clock.index];
  if(!phase||!Number.isFinite(now))return clock;
  const remainingMs=phase.seconds*1000;
  const elapsed=Math.max(0,Math.min(remainingMs,remainingMs-clock.remainingMs));
  const recorded=clock.recordedMs;
  const key=phase.kind==='rest'||phase.kind==='round-break'?'recovery':'active';
  return {...clock,remainingMs,endAt:clock.endAt===null?null:now+remainingMs,
    ...(recorded?{recordedMs:{...recorded,[key]:Math.max(0,recorded[key]-elapsed)}}:{}),
    completedWork:clock.completedWork.filter(id=>id!==phase.id)};
}
export function hybridProgress(clock: HybridClock, phases: HybridPhase[]) {
  const elapsed = phases.slice(0, clock.index).reduce((n, p) => n + p.seconds, 0) + (phases[clock.index] ? phases[clock.index].seconds - clock.remainingMs / 1000 : 0);
  return Math.max(0, Math.min(hybridDuration(phases), elapsed));
}
export interface HybridSession {
  id: string; completedAt: string; week: HybridWeek; alternative: boolean;
  status: 'complete' | 'partial'; stations: string[]; rounds: number;
  effort: number; reps: Record<string, number>; notes: string; discomfort: boolean;
  stationNames?: Record<string,string>;
  activeSeconds?:number; recoverySeconds?:number;
}
export function hybridRounds(stations: readonly string[]): number {
  return [1, 2].filter(round => HYBRID_EXERCISES.every((_, index) => stations.includes('r' + round + '-s' + (index + 1) + '-work'))).length;
}
type HybridStorage = Pick<Storage, 'getItem' | 'setItem'>;
const storageKey = (userId: string) => 'kyron:hybrid15:history:v1:' + encodeURIComponent(userId);
function isHybridSession(v: unknown): v is HybridSession { return hasIdentity(v) && isDate(v.completedAt) && typeof v.week==='number' && [1,2,3,4].includes(v.week) && typeof v.alternative==='boolean' && isStatus(v.status) && isTextList(v.stations) && isCount(v.rounds) && isCount(v.effort) && isMap(v.reps,isCount) && isText(v.notes) && typeof v.discomfort==='boolean' && (v.stationNames===undefined || isMap(v.stationNames,isText)); }
export function readHybridHistory(storage: HybridStorage, userId: string): HybridSession[] {
  if (!userId) throw new Error('Sessão indisponível.');
  return readTimedHistory(storage, storageKey(userId), isHybridSession);
}
export function saveHybridSession(storage: HybridStorage, userId: string, session: HybridSession) {
  if (!userId) throw new Error('Sessão indisponível.');
  return saveTimedHistory(storage, storageKey(userId), session, isHybridSession);
}
