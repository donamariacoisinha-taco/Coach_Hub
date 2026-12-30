import type { Exercise } from '../../types';
import type { HybridPhase } from './hybrid15';

export const HIIT_TITLE = 'HIIT 15 — Cardio Intenso';
export const HIIT_DESCRIPTION = 'Circuito aeróbico de corpo inteiro, personalizável e sem equipamentos na ficha padrão.';
export const HIIT_LEVELS = [
  { id: 'moderate', label: 'Moderada', work: 30, rest: 30, effort: '5–6/10' },
  { id: 'high', label: 'Alta', work: 40, rest: 20, effort: '7–8/10' },
  { id: 'veryHigh', label: 'Muito alta', work: 45, rest: 15, effort: '8–9/10' },
] as const;
export type HiitLevel = typeof HIIT_LEVELS[number]['id'];
export type HiitExercise = Exercise & { intensity?: string; impact?: string; };
const exercise = (id: string, name: string, instruction: string, tips: string, impact: 'Baixo' | 'Alto', level: 'beginner' | 'intermediate' | 'advanced' = 'intermediate', pattern = 'cardio'): HiitExercise => ({
  id: 'hiit15:' + id, name, instructions: instruction, technical_tips: tips,
  muscle_group: 'Cardio', muscle_group_id: 'cardio', subgroup: 'Cardiorrespiratório',
  type: 'bodyweight', equipment: 'Peso corporal', is_active: true, difficulty_level: level,
  movement_pattern: pattern, training_goal: 'endurance', tags: ['cardio', 'HIIT', 'peso corporal'],
  intensity: impact === 'Alto' ? 'Alta' : 'Moderada', impact,
});
export const HIIT_STANDARD: readonly HiitExercise[] = [
  exercise('high-knees', 'Corrida com joelhos elevados', 'Corra no lugar elevando os joelhos alternadamente. Mova os braços e mantenha o ritmo que permite boa técnica.', 'Pouse com os pés sob o corpo, tronco alto. Sem salto: marche elevando os joelhos.', 'Alto'),
  exercise('burpees', 'Burpee', 'Agache, apoie as mãos no chão, leve os pés à prancha; faça uma flexão se confortável, retorne e salte com controle.', 'Abdômen firme; não deixe a lombar afundar. Sem salto: volte um pé de cada vez e fique de pé.', 'Alto', 'advanced'),
  exercise('lateral-jumps', 'Saltos laterais', 'Salte de um lado para o outro em distância confortável, aterrissando com joelhos levemente flexionados.', 'Mantenha pés e joelhos alinhados. Sem salto: dê passos laterais rápidos.', 'Alto'),
  exercise('mountain-climbers', 'Mountain climber', 'Na prancha alta, aproxime alternadamente os joelhos do peito, com o tronco firme.', 'Mãos sob os ombros e lombar neutra. Para reduzir impacto, alterne sem salto ou apoie as mãos em uma bancada firme.', 'Baixo'),
  exercise('squat-jumps', 'Agachamento com salto', 'Flexione os quadris e joelhos; impulsione para cima e aterrisse suavemente, absorvendo a queda.', 'Não force profundidade. Joelhos acompanham os pés. Sem salto: agache e estenda com controle.', 'Alto', 'advanced', 'squat'),
];
export const HIIT_ALTERNATIVES: readonly HiitExercise[] = [
  exercise('march', 'Marcha rápida com joelhos elevados', 'Marche no lugar elevando os joelhos e movendo os braços.', 'Mantenha o tronco alto e um pé apoiado.', 'Baixo', 'beginner'),
  exercise('step-burpee', 'Burpee sem salto', 'Apoie as mãos, avance um pé de cada vez até a prancha, volte um pé de cada vez e levante sem pular.', 'Mantenha a coluna neutra e controle a transição; apoie as mãos em bancada firme se necessário.', 'Baixo', 'intermediate'),
  exercise('lateral-step', 'Passos laterais rápidos', 'Dê passos laterais alternados e mova os braços.', 'Controle a largura dos passos para manter o equilíbrio.', 'Baixo', 'beginner'),
  exercise('standing-climber', 'Mountain climber em pé', 'Eleve alternadamente um joelho e o braço oposto, mantendo um pé no chão.', 'Mantenha a postura e respire sem prender o ar.', 'Baixo', 'beginner'),
  exercise('squat', 'Agachamento livre sem salto', 'Agache flexionando o quadril e os joelhos, depois volte em ritmo controlado.', 'Joelhos acompanham os pés e coluna neutra.', 'Baixo', 'beginner', 'squat'),
];
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const MEDIA_ALIASES: Record<string, string[]> = {
  'hiit15:high-knees': ['Corrida com joelhos elevados', 'Corrida estacionária com joelhos altos', 'High knees'],
  'hiit15:burpees': ['Burpee', 'Burpees'],
  'hiit15:lateral-jumps': ['Saltos laterais', 'Salto lateral'],
  'hiit15:mountain-climbers': ['Mountain climber', 'Mountain climbers', 'Escalador'],
  'hiit15:squat-jumps': ['Agachamento com salto', 'Jump squat'],
  'hiit15:march': ['Marcha rápida com joelhos elevados'],
  'hiit15:step-burpee': ['Burpee sem salto'],
  'hiit15:lateral-step': ['Passos laterais rápidos'],
  'hiit15:standing-climber': ['Mountain climber em pé'],
  'hiit15:squat': ['Agachamento livre sem salto', 'Agachamento com peso corporal'],
};
export function enrichHiitExercise(source: HiitExercise, catalog: readonly Exercise[]): HiitExercise {
  if (!source.id.startsWith('hiit15:')) {
    const exact = catalog.find(e => e.id === source.id && e.is_active !== false);
    return exact ? { ...source, ...exact } : source;
  }
  const aliases = (MEDIA_ALIASES[source.id] ?? [source.name]).map(normalize);
  const matches = catalog.filter(e => e.is_active !== false && aliases.includes(normalize(e.name)));
  if (matches.length !== 1) return source;
  const match = matches[0];
  // Preserve the prescribed movement and use media only for an unambiguous exact/catalog alias match.
  return { ...source, video_url: match.video_url, image_url: match.image_url, thumbnail_url: match.thumbnail_url };
}
export type HiitPhase = HybridPhase & { movement?: HiitExercise };
export function hiitPlan(level: HiitLevel, stationList: readonly HiitExercise[] = HIIT_STANDARD): HiitPhase[] {
  const selected = HIIT_LEVELS.find(i => i.id === level) ?? HIIT_LEVELS[0];
  const stations = stationList.length === 5 ? stationList : HIIT_STANDARD;
  const phases: HiitPhase[] = [
    { id: 'warm-1', kind: 'warmup', name: 'Marcha progressiva', seconds: 60, instruction: 'Comece com passos leves, aumentando aos poucos o ritmo sem salto.' },
    { id: 'warm-2', kind: 'warmup', name: 'Mobilidade dinâmica', seconds: 60, instruction: 'Mobilize os ombros alternando os braços à frente do peito (ou com círculos suaves); depois, faça agachamentos curtos e controlados.' },
    { id: 'warm-3', kind: 'warmup', name: 'Corrida leve ou marcha rápida', seconds: 60, instruction: 'Aumente gradualmente a atividade, ainda conseguindo conversar.' },
  ];
  for (const round of [1, 2]) {
    stations.forEach((movement, index) => {
      const station = index + 1;
      const prefix = 'r' + round + '-s' + station;
      phases.push({ id: prefix + '-work', kind: 'work', name: movement.name, seconds: selected.work, instruction: movement.instructions || movement.description || 'Use a técnica do exercício da biblioteca e ajuste a velocidade ao seu controle.', round, station, movement });
      phases.push({ id: prefix + '-rest', kind: 'rest', name: 'Recuperação ativa', seconds: selected.rest, instruction: 'Marche devagar ou pare se precisar recuperar a respiração. Prepare-se para a próxima estação.', round, station });
    });
  }
  phases.push(
    { id: 'cool-1', kind: 'cooldown', name: 'Marcha leve', seconds: 60, instruction: 'Desacelere aos poucos até conseguir conversar confortavelmente.' },
    { id: 'cool-2', kind: 'cooldown', name: 'Respiração e mobilidade leve', seconds: 60, instruction: 'Respire naturalmente, relaxe os ombros e faça movimentos suaves, sem forçar.' },
  );
  return phases;
}
export interface HiitPreference { level: HiitLevel; stations: HiitExercise[] }
export const defaultHiitPreference = (): HiitPreference => ({ level: 'moderate', stations: [...HIIT_STANDARD] });
type StoragePort = Pick<Storage, 'getItem' | 'setItem'>;
const key = (user: string, section: string) => 'kyron:hiit15:' + section + ':v1:' + encodeURIComponent(user);
export function readHiitPreference(storage: StoragePort, user: string): HiitPreference {
  if (!user) return defaultHiitPreference();
  try {
    const raw = storage.getItem(key(user, 'preferences'));
    if (!raw) return defaultHiitPreference();
    const val = JSON.parse(raw);
    if (!HIIT_LEVELS.some(i => i.id === val.level) || !Array.isArray(val.stations) || val.stations.length !== 5 || !val.stations.every((e: HiitExercise) => e && typeof e.id === 'string' && typeof e.name === 'string' && typeof e.muscle_group === 'string' && e.is_active !== false)) return defaultHiitPreference();
    return { level: val.level, stations: val.stations };
  } catch { return defaultHiitPreference(); }
}
export function saveHiitPreference(storage: StoragePort, user: string, preference: HiitPreference) {
  if (!user) throw new Error('Sessão indisponível.');
  storage.setItem(key(user, 'preferences'), JSON.stringify(preference));
}
export interface HiitSession {
  id: string; completedAt: string; level: HiitLevel; names: string[];
  completedStations: number; status: 'complete' | 'partial'; effort: number;
  activeSeconds?:number; recoverySeconds?:number; calories?:[number,number]|null;
}
export function readHiitHistory(storage: StoragePort, user: string): HiitSession[] {
  if (!user) return [];
  const raw = storage.getItem(key(user, 'history'));
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('Histórico inválido.');
  return value as HiitSession[];
}
export function saveHiitSession(storage: StoragePort, user: string, session: HiitSession) {
  if (!user) throw new Error('Sessão indisponível.');
  storage.setItem(key(user, 'history'), JSON.stringify([session, ...readHiitHistory(storage, user).filter(row => row.id !== session.id)]));
}

/** Approximation in gross kcal; MET ranges are scenario estimates, not measured values for this program. */
export function estimateHiitCalories(level: HiitLevel, weightKg: number): [number, number] | undefined {
  if (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 300) return undefined;
  const ranges = { moderate: [4.5, 6.0], high: [6.0, 8.0], veryHigh: [7.0, 9.0] } as const;
  return ranges[level].map(met => Math.round(met * 3.5 * weightKg / 200 * 15)) as [number, number];
}
