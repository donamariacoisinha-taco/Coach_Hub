import type { Exercise } from '../../types';
import {
  buildExerciseSearchText,
  exerciseMatchesMuscleFilter,
  getExerciseFilterGroup,
  getExerciseFilterSubgroup,
  normalizeExerciseFilterText as fold,
} from './exerciseFilters';

type Candidate = Partial<Exercise> & Record<string, any>;
export type ReplacementFilters = {
  muscle: string;
  pattern: string;
  goal: string;
  intensity: string;
  impact: string;
};
export const EMPTY_REPLACEMENT_FILTERS: ReplacementFilters = {
  muscle: '', pattern: '', goal: '', intensity: '', impact: '',
};
export type ReplacementFilterOptions = {
  muscles: string[];
  patterns: string[];
  goals: string[];
  intensities: string[];
  impacts: string[];
};

const PATTERNS: Array<[string, string[]]> = [
  ['Empurrar', ['push', 'empurrar', 'empurrada']],
  ['Puxar', ['pull', 'puxar', 'puxada']],
  ['Dobradiça do quadril', ['hinge', 'dobradica', 'dobradica do quadril']],
  ['Agachar', ['squat', 'agachar', 'agachamento']],
  ['Avançar', ['lunge', 'avancar', 'avanco', 'afundo']],
  ['Carregar', ['carry', 'carregar']],
  ['Isolamento', ['isolation', 'isolamento', 'isolado']],
  ['Rotação', ['rotation', 'rotacao']],
  ['Antirrotação', ['anti rotation', 'antirotacao', 'anti rotacao']],
  ['Flexão', ['flexion', 'flexao']],
  ['Extensão', ['extension', 'extensao']],
  ['Cardio', ['cardio', 'aerobico', 'cardiorrespiratorio', 'metabolico']],
  ['Mobilidade', ['mobility', 'mobilidade', 'alongamento']],
];
const GOALS: Array<[string, string[]]> = [
  ['Força', ['strength', 'forca']],
  ['Hipertrofia', ['hypertrophy', 'hipertrofia']],
  ['Potência', ['power', 'potencia']],
  ['Resistência', ['endurance', 'resistencia', 'muscular endurance', 'resistencia muscular']],
  ['Resistência cardiovascular', ['resistencia cardiovascular', 'cardio', 'cardiorrespiratorio', 'aerobico', 'cardiovascular endurance']],
  ['Mobilidade', ['mobility', 'mobilidade', 'flexibilidade']],
];
const INTENSITIES: Array<[string, string[]]> = [
  ['Leve', ['low', 'light', 'leve', 'baixa', 'low intensity', 'baixa intensidade']],
  ['Moderada', ['moderate', 'medium', 'moderada', 'moderate intensity', 'intensidade moderada']],
  ['Alta', ['high', 'vigorous', 'alta', 'intensa', 'high intensity', 'alta intensidade', 'vigorosa']],
];
const IMPACTS: Array<[string, string[]]> = [
  ['Sem impacto', ['no impact', 'sem impacto', 'zero impacto']],
  ['Baixo impacto', ['low impact', 'baixo impacto', 'low', 'baixo']],
  ['Alto impacto', ['high impact', 'alto impacto', 'high', 'alto']],
];

const label = (value: unknown, dictionary: Array<[string, string[]]>): string =>
  dictionary.find(([name, aliases]) => [name, ...aliases].some((alias) => fold(alias) === fold(value)))?.[0] || '';

const exerciseName = (ex: Candidate): string => String(ex.name || ex.exercise_name || '');
const candidateId = (ex: Candidate | undefined | null): string => String(ex?.exercise_id || ex?.id || '');

export const resolveReplacementOriginal = (current: Candidate | undefined | null, candidates: readonly Candidate[]): Candidate | undefined => {
  if (!current) return undefined;
  const id = candidateId(current);
  const matching = candidates.find((candidate) => id && candidate.id === id)
    || candidates.find((candidate) => fold(exerciseName(current)) && fold(exerciseName(candidate)) === fold(exerciseName(current)));
  // Catalog fields are authoritative, but preserve a draft station's explicit
  // metadata where its matched entry has no value.
  return { ...current, ...(matching || {}), ...(matching?.id ? { exercise_id: matching.id } : {}), name: exerciseName(matching || current) };
};

const knownPattern = (exercise: Candidate, group: string): string => {
  if (group === 'Cardio') return 'Cardio';
  if (group === 'Mobilidade') return 'Mobilidade';
  return label(exercise.movement_pattern, PATTERNS)
    || label(exercise.biomechanics?.movement_pattern, PATTERNS)
    || (() => {
      const name = fold(exerciseName(exercise));
      if (/\b(burpees?|mountain climbers?|escalador|polichinelos?|corrida|jumping jacks?|saltos laterais|saltar corda|pular corda|high knees)\b/.test(name)) return 'Cardio';
      if (/\b(agachamento|squats?|leg press|hack squat)\b/.test(name)) return 'Agachar';
      if (/\b(stiff|rdl|terra|deadlift|hip hinge)\b/.test(name)) return 'Dobradiça do quadril';
      if (/\b(afundo|avanco|lunges?|passada)\b/.test(name)) return 'Avançar';
      if (/\b(remada|puxada|row|pulldown|barra fixa|pull ups?)\b/.test(name)) return 'Puxar';
      if (/\b(supino|desenvolvimento|push ups?|flexao de braco|flexao de bracos)\b/.test(name)) return 'Empurrar';
      if (/\b(crucifixo|crossover|roscas?|extensora|flexora|elevacao lateral)\b/.test(name)) return 'Isolamento';
      if (/\b(pec deck|triceps pulley)\b/.test(name)) return 'Isolamento';
      return '';
    })();
};

export const getReplacementTraits = (exercise: Candidate): ReplacementFilters => {
  const normalized = { ...exercise, name: exerciseName(exercise) } as Exercise;
  const group = exercise.replacement_context === 'cardio' ? 'Cardio' : getExerciseFilterGroup(normalized);
  const muscle = group === 'Outros' ? '' : group;
  const pattern = knownPattern(exercise, group);
  const cardiovascular = muscle === 'Cardio' || pattern === 'Cardio';
  // The intended use of a cardio station is endurance; difficulty and RPE do
  // not establish the exercise's actual intensity or impact for a user.
  const declaredGoal = label(exercise.training_goal || exercise.goal, GOALS);
  const goal = (exercise.replacement_context === 'cardio' || (cardiovascular && declaredGoal === 'Resistência') ? 'Resistência cardiovascular' : declaredGoal)
    || (cardiovascular ? 'Resistência cardiovascular' : pattern === 'Mobilidade' ? 'Mobilidade' : '');
  const tags = Array.isArray(exercise.tags) ? exercise.tags : [];
  const named = fold(exerciseName(exercise));
  const tagLabel = (dictionary: Array<[string, string[]]>) => tags.map((tag: unknown) => label(tag, dictionary)).find(Boolean) || '';
  const vigorousName = /\b(burpees?|jumping jacks?|polichinelos?|corrida|high knees|mountain climbers?|saltos?|pular corda|saltar corda)\b/.test(named);
  const lowImpactName = /\b(caminhada|marcha|bicicleta|bike|eliptico|sem salto|sem impacto|baixo impacto)\b/.test(named);
  const intensity = cardiovascular
    ? label(exercise.intensity || exercise.intensity_level, INTENSITIES)
      || tagLabel(INTENSITIES)
      || (/\b(caminhada leve|marcha leve)\b/.test(named) ? 'Leve' : /\b(hiit|sprint|tiro)\b/.test(named) ? 'Alta' : vigorousName && !lowImpactName ? 'Alta' : '')
    : '';
  const impact = cardiovascular
    ? label(exercise.impact || exercise.impact_level, IMPACTS)
      || tagLabel(IMPACTS)
      || (/\b(sem impacto|sem salto|bicicleta|bike|eliptico)\b/.test(named) ? 'Sem impacto' : lowImpactName ? 'Baixo impacto' : /\b(corrida|saltos?|jumping jacks?|polichinelos?|high knees|pular corda|saltar corda)\b/.test(named) ? 'Alto impacto' : '')
    : '';
  return { muscle, pattern, goal, intensity, impact };
};

export const getReplacementDefaults = (current: Candidate | undefined | null, candidates: readonly Candidate[]): ReplacementFilters => {
  const original = resolveReplacementOriginal(current, candidates);
  if (!original) return { ...EMPTY_REPLACEMENT_FILTERS };
  return getReplacementTraits(original);
};

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
export const getReplacementFilterOptions = (candidates: readonly Candidate[]): ReplacementFilterOptions => {
  const traits = candidates.filter((candidate) => candidate.is_active !== false).map(getReplacementTraits);
  const values = (key: keyof ReplacementFilters) => [...new Set(traits.map((item) => item[key]).filter(Boolean))].sort(collator.compare);
  return {
    muscles: values('muscle'), patterns: values('pattern'), goals: values('goal'), intensities: values('intensity'), impacts: values('impact'),
  };
};

export const getReplacementScore = (candidate: Candidate, original: Candidate | undefined | null): number => {
  if (!original) return 0;
  const a = getReplacementTraits(original);
  const b = getReplacementTraits(candidate);
  const aCut = getExerciseFilterSubgroup({ ...original, name: exerciseName(original) } as Exercise);
  const bCut = getExerciseFilterSubgroup({ ...candidate, name: exerciseName(candidate) } as Exercise);
  const aAgonists = (original.biomechanics?.agonist_muscles || []).map(fold);
  const bAgonists = new Set((candidate.biomechanics?.agonist_muscles || []).map(fold));
  return (a.muscle && a.muscle === b.muscle ? 40 : 0)
    + (a.pattern && a.pattern === b.pattern ? 30 : 0)
    + (a.goal && a.goal === b.goal ? 20 : 0)
    + (a.intensity && a.intensity === b.intensity ? 8 : 0)
    + (a.impact && a.impact === b.impact ? 6 : 0)
    + (aCut && bCut && fold(aCut) === fold(bCut) ? 10 : 0)
    + Math.min(12, aAgonists.filter((term) => term && bAgonists.has(term)).length * 4);
};

export const filterReplacementCandidates = <T extends Candidate>(
  candidates: readonly T[],
  current: Candidate | undefined | null,
  search: string,
  filters: ReplacementFilters,
  favoriteIds: Iterable<string> = [],
): T[] => {
  const original = resolveReplacementOriginal(current, candidates);
  const currentId = candidateId(original);
  const terms = fold(search).split(' ').filter(Boolean);
  const favorites = new Set(favoriteIds);
  const replacementOptions = candidates.filter((candidate) => {
    if (candidate.is_active === false || (currentId && candidate.id === currentId)) return false;
    const exercise = candidate as Exercise;
    const traits = getReplacementTraits(candidate);
    if (filters.muscle && !exerciseMatchesMuscleFilter(exercise, filters.muscle)) return false;
    if (filters.pattern && traits.pattern !== filters.pattern) return false;
    if (filters.goal && traits.goal !== filters.goal) return false;
    if (filters.intensity && traits.intensity !== filters.intensity) return false;
    if (filters.impact && traits.impact !== filters.impact) return false;
    return terms.every((term) => buildExerciseSearchText(exercise).includes(term));
  });
  return replacementOptions
    .map((item, index) => ({ item, index, score: getReplacementScore(item, original) }))
    .sort((a, b) => b.score - a.score
      || Number(favorites.has(b.item.id || '')) - Number(favorites.has(a.item.id || ''))
      || collator.compare(exerciseName(a.item), exerciseName(b.item))
      || a.index - b.index)
    .map(({ item }) => item);
};
