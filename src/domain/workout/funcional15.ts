import type { Exercise } from '../../types';
import type { HybridPhase } from './hybrid15';
import { HIIT_LEVELS, type HiitLevel } from './hiit15';

export const FUNCIONAL_TITLE = 'Funcional 15 — Corpo inteiro';
export const FUNCIONAL_DESCRIPTION = 'Força, cardio e controle corporal em três voltas de cinco estações. Circuito de 15 min, mais aquecimento e volta à calma.';
export const FUNCIONAL_LEVELS = HIIT_LEVELS;
export const FUNCIONAL_WORK_STATIONS = 15;
export const FUNCIONAL_CIRCUIT_SECONDS = 900;
export const FUNCIONAL_WARM_SECONDS = 300;
export const FUNCIONAL_COOL_SECONDS = 300;
export const FUNCIONAL_TOTAL_SECONDS = FUNCIONAL_CIRCUIT_SECONDS + FUNCIONAL_WARM_SECONDS + FUNCIONAL_COOL_SECONDS;
export type FuncionalExercise = Exercise & { intensity?: string; impact?: string };
export type FuncionalLevel = HiitLevel;
const movement = (id: string, name: string, group: string, groupId: string, pattern: string, instruction: string, tips: string, difficulty: Exercise['difficulty_level'] = 'intermediate', impact: 'Baixo' | 'Alto' = 'Baixo', equipment = 'Peso corporal'): FuncionalExercise => ({
  id: 'funcional15:' + id, name, muscle_group: group, muscle_group_id: groupId, movement_pattern: pattern,
  subgroup: group === 'Pernas' ? 'Posteriores de coxa' : undefined,
  image_url: id==='cross-crunch'?'/funcional15-media/cross-crunch-positions-v2.webp':id==='hip-hinge'?'/funcional15-media/hip-hinge-positions-v2.webp':id==='short-hinge'?'/funcional15-media/short-hinge-cc0-positions-v1.webp':id==='gentle-cross-crunch'?'/funcional15-media/gentle-cross-crunch-positions-v1.webp':id==='wall-pike'?'/funcional15-media/wall-pike-positions-v2.webp':['high-knees', 'push-up', 'pike-push-up', 'childs-pose'].includes(id) ? '/funcional15-media/' + id + '.webp?v=realistic-20261226' : undefined,
  instructions: instruction, technical_tips: tips, type: 'bodyweight', equipment, difficulty_level: difficulty,
  training_goal: 'endurance', tags: [group, 'peso corporal'], is_active: true, intensity: impact === 'Alto' ? 'Alta' : 'Moderada', impact,
});
export const FUNCIONAL_STANDARD: readonly FuncionalExercise[] = [
  movement('high-knees', 'Corrida com joelhos elevados', 'Cardio', 'cardio', 'cardio', 'Corra no lugar elevando alternadamente os joelhos, num ritmo confortável e controlado.', 'Tronco alto, aterrissagens leves e pés sob o corpo. Para menor impacto, marche sem saltar.', 'intermediate', 'Alto'),
  movement('push-up', 'Flexão de braços', 'Peito', 'peito', 'push', 'Na prancha alta, dobre os cotovelos para baixar o peito e empurre até voltar à posição inicial.', 'Mãos próximas à largura dos ombros, cotovelos em diagonal, corpo alinhado; expire ao subir. Apoie os joelhos ou use uma parede firme se necessário.'),
  movement('hip-hinge', 'Inclinação alternada com alcance ao pé', 'Pernas', 'pernas', 'hinge', 'Com um pé levemente à frente do outro, leve o quadril para trás e incline o tronco, alcançando em direção ao pé da frente. Volte e alterne os lados.', 'Joelhos macios, costas neutras e alcance apenas até onde mantém o equilíbrio, sem arredondar a lombar nem precisar tocar o pé. Faça amplitude menor se necessário.'),
  movement('cross-crunch', 'Abdominal em pé — joelho e cotovelo opostos', 'Abdômen', 'abdomen', 'rotation', 'Eleve um joelho e aproxime o cotovelo oposto com leve rotação do tronco. Volte com controle e alterne.', 'Olhar à frente, abdômen firme e um pé sempre apoiado. Não puxe a cabeça nem force a rotação.'),
  movement('pike-push-up', 'Flexão em V (pike push-up)', 'Ombros', 'ombros', 'push', 'Com mãos e pés apoiados e quadris altos em V invertido, flexione os cotovelos levando a cabeça em direção ao chão, sem encostar, e empurre com controle.', 'Mantenha o pescoço neutro e os joelhos ligeiramente flexionados se precisar. Reduza a amplitude ou use mãos na parede com o quadril recuado. Se houver desconforto no ombro ou punho, substitua.', 'advanced'),
];
export const FUNCIONAL_ALTERNATIVES: readonly FuncionalExercise[] = [
  movement('march', 'Marcha rápida com joelhos elevados', 'Cardio', 'cardio', 'cardio', 'Marche no lugar alternando os joelhos elevados, sem salto.', 'Mantenha um pé apoiado e o tronco alto.', 'beginner'),
  movement('knee-push-up', 'Flexão de braços com joelhos apoiados', 'Peito', 'peito', 'push', 'Apoie as mãos e ambos os joelhos. Desça o peito controladamente e empurre para subir.', 'Mantenha cabeça, quadril e joelhos alinhados. Evite arquear a lombar.', 'beginner'),
  movement('short-hinge', 'Dobradiça do quadril sem peso', 'Pernas', 'pernas', 'hinge', 'Com os dois pés apoiados, leve os quadris para trás e incline o tronco até uma amplitude confortável. Volte à posição ereta.', 'Joelhos levemente flexionados e coluna neutra. Controle a volta.', 'beginner'),
  movement('gentle-cross-crunch', 'Abdominal em pé alternado — amplitude curta', 'Abdômen', 'abdomen', 'rotation', 'Alterne joelhos elevados com uma rotação curta do tronco, em ritmo confortável.', 'Um pé sempre apoiado. Mantenha o pescoço relaxado.', 'beginner'),
  movement('wall-pike', 'Flexão em V na parede — amplitude curta', 'Ombros', 'ombros', 'push', 'Apoie as mãos em uma parede firme e recue os quadris. Flexione pouco os cotovelos e empurre para voltar.', 'Mantenha o pescoço neutro e os pés estáveis. Não force os ombros.', 'beginner', 'Baixo', 'Parede firme'),
  movement('mountain-climbers', 'Mountain climber', 'Cardio', 'cardio', 'cardio', 'Na prancha alta, aproxime alternadamente os joelhos do peito, com o tronco firme.', 'Mãos sob os ombros e lombar neutra. Para reduzir o impacto, alterne sem salto ou apoie as mãos em uma bancada firme.'),
];
export const FUNCIONAL_CHILD_POSE = movement('childs-pose', 'Posição da criança', 'Mobilidade', 'mobilidade', 'mobility', 'Ajoelhe-se, leve o quadril em direção aos calcanhares e estenda os braços à frente suavemente, se confortável.', 'Respire naturalmente. Não force joelhos, quadril ou ombros; use apoio macio ou mantenha a marcha leve se não for confortável.', 'beginner');
const local = [...FUNCIONAL_STANDARD, ...FUNCIONAL_ALTERNATIVES, FUNCIONAL_CHILD_POSE];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const aliases: Record<string, readonly string[]> = {
  'funcional15:mountain-climbers': ['Mountain climbers','Escalador'],
  'funcional15:high-knees': ['High knees', 'Corrida estacionária com joelhos altos'],
  'funcional15:push-up': ['Push-up', 'Push-ups', 'Flexão de braço', 'Flexão de braços tradicional'],
  'funcional15:pike-push-up': ['Pike push-up', 'Pike push-ups', 'Flexão em V'],
};
export function enrichFuncionalExercise(source: FuncionalExercise, catalog: readonly Exercise[]): FuncionalExercise {
  // Rehydrate standard/local station data, without substituting similar-looking media.
  const original = local.find(e => e.id === source.id);
  if (original) {
    const names = [original.name, ...(aliases[original.id] || [])].map(normalize);
    const matches = catalog.filter(e => e.is_active !== false && names.includes(normalize(e.name)));
    if (matches.length !== 1) return original;
    const match = matches[0];
    return { ...original, video_url: match.video_url, image_url: original.image_url || match.image_url, thumbnail_url: match.thumbnail_url };
  }
  const exact = catalog.find(e => e.id === source.id && e.is_active !== false);
  return exact ? { ...source, ...exact } : source;
}
export type FuncionalPhase = HybridPhase & { movement?: FuncionalExercise };
export function funcionalPlan(level: FuncionalLevel, stationList: readonly FuncionalExercise[] = FUNCIONAL_STANDARD): FuncionalPhase[] {
  const selected = FUNCIONAL_LEVELS.find(l => l.id === level) || FUNCIONAL_LEVELS[1];
  const stations = stationList.length === 5 ? stationList : FUNCIONAL_STANDARD;
  const phases: FuncionalPhase[] = [
    { id: 'warm-1', kind: 'warmup', name: 'Marcha progressiva', seconds: 120, instruction: 'Comece com passos leves e aumente aos poucos o ritmo, sem saltar.' },
    { id: 'warm-2', kind: 'warmup', name: 'Mobilidade dinâmica', seconds: 120, instruction: 'Mobilize os ombros alternando os braços à frente do peito (ou com círculos suaves); depois, faça agachamentos curtos e controlados.' },
    { id: 'warm-3', kind: 'warmup', name: 'Marcha rápida', seconds: 60, instruction: 'Aumente gradualmente a atividade; ainda deve ser possível conversar. Se precisar de mais aquecimento, continue por alguns minutos antes de iniciar o circuito.' },
  ];
  for (const round of [1, 2, 3]) {
    stations.forEach((exercise, i) => {
      const station = i + 1;
      const id = 'r' + round + '-s' + station;
      phases.push({ id: id + '-work', kind: 'work', name: exercise.name, seconds: selected.work, instruction: exercise.instructions || exercise.description || 'Siga as orientações da biblioteca e ajuste o ritmo à sua técnica.', round, station, movement: exercise });
      phases.push({ id: id + '-rest', kind: 'rest', name: 'Recuperação ativa', seconds: selected.rest, instruction: 'Marche devagar ou pare se precisar recuperar a respiração. Prepare-se para a próxima fase.', round, station });
    });
  }
  phases.push(
    { id: 'cool-1', kind: 'cooldown', name: 'Marcha progressivamente leve', seconds: 240, instruction: 'Desacelere aos poucos. Continue a marcha até a respiração e a frequência cardíaca voltarem a níveis confortáveis; estenda esta etapa se necessário.' },
    { id: 'cool-child', kind: 'cooldown', name: FUNCIONAL_CHILD_POSE.name, seconds: 30, instruction: FUNCIONAL_CHILD_POSE.instructions!, movement: FUNCIONAL_CHILD_POSE },
    { id: 'cool-2', kind: 'cooldown', name: 'Respiração leve', seconds: 30, instruction: 'Respire naturalmente; relaxe ombros e pescoço, sem prender o ar.' },
  );
  return phases;
}
export interface FuncionalPreference { level: FuncionalLevel; stations: FuncionalExercise[] }
export const defaultFuncionalPreference = (): FuncionalPreference => ({ level: 'high', stations: [...FUNCIONAL_STANDARD] });
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
const key = (user: string, section: string) => 'kyron:funcional15:' + section + ':v1:' + encodeURIComponent(user);
export function readFuncionalPreference(storage: StoragePort, user: string): FuncionalPreference {
  if (!user) return defaultFuncionalPreference();
  try {
    const raw = storage.getItem(key(user, 'preferences'));
    if (!raw) return defaultFuncionalPreference();
    const val = JSON.parse(raw);
    if (!FUNCIONAL_LEVELS.some(i => i.id === val.level) || !Array.isArray(val.stations) || val.stations.length !== 5 || !val.stations.every((e: FuncionalExercise) => e && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.muscle_group === 'string' && e.is_active !== false)) return defaultFuncionalPreference();
    return { level: val.level, stations: val.stations };
  } catch { return defaultFuncionalPreference(); }
}
export function saveFuncionalPreference(storage: StoragePort, user: string, preference: FuncionalPreference) {
  if (!user) throw new Error('Sessão indisponível.');
  storage.setItem(key(user, 'preferences'), JSON.stringify(preference));
}
export interface FuncionalSession {
  id: string; completedAt: string; level: FuncionalLevel; names: string[];
  completedStations: number; status: 'complete' | 'partial'; effort: number;
  activeSeconds?:number; recoverySeconds?:number;
}
export function readFuncionalHistory(storage: StoragePort, user: string): FuncionalSession[] {
  if (!user) return [];
  const raw = storage.getItem(key(user, 'history'));
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('Histórico inválido.');
  return value as FuncionalSession[];
}
export function saveFuncionalSession(storage: StoragePort, user: string, session: FuncionalSession) {
  if (!user) throw new Error('Sessão indisponível.');
  storage.setItem(key(user, 'history'), JSON.stringify([session, ...readFuncionalHistory(storage, user).filter(row => row.id !== session.id)]));
}
