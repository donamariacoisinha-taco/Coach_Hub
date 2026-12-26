import { describe, expect, it } from 'vitest';
import type { Exercise } from '../../types';
import {
  EMPTY_REPLACEMENT_FILTERS,
  filterReplacementCandidates,
  getReplacementDefaults,
  getReplacementFilterOptions,
  getReplacementTraits,
} from './replacementFilters';

const exercise = (id: string, name: string, props: Partial<Exercise> = {}): Exercise => ({
  id, name, muscle_group_id: '', muscle_group: 'Peito', type: 'Composto',
  difficulty_level: 'intermediate', is_active: true, ...props,
});
const original = exercise('original', 'Supino inclinado com barra', {
  subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength',
});
const catalog = [
  original,
  exercise('near', 'Supino inclinado com halteres', { subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength' }),
  exercise('flat', 'Supino reto', { subgroup: 'Peitoral médio', movement_pattern: 'push', training_goal: 'strength' }),
  exercise('fly', 'Crucifixo', { subgroup: 'Peitoral superior', movement_pattern: 'isolation', training_goal: 'hypertrophy' }),
  exercise('row', 'Remada', { muscle_group: 'Costas', movement_pattern: 'pull', training_goal: 'strength' }),
  exercise('inactive', 'Supino inclinado máquina', { subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength', is_active: false }),
];

describe('replacement filters', () => {
  it('prefills from the loaded catalog even when a workout snapshot lacks complete metadata', () => {
    expect(getReplacementDefaults({ exercise_id: 'original', exercise_name: 'Supino inclinado', muscle_group: 'Ombros' }, catalog))
      .toEqual({ muscle: 'Peito', pattern: 'Empurrar', goal: 'Força', intensity: '', impact: '' });
  });
  it('prefers the biomechanically closest option, never includes current/inactive items, and protects favorites as a tie breaker', () => {
    const defaults = getReplacementDefaults(original, catalog);
    expect(filterReplacementCandidates(catalog, original, '', defaults, ['flat', 'row']).map(x => x.id)).toEqual(['near', 'flat']);
    const favoriteTwin = exercise('favorite', 'Supino inclinado máquina', { subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'strength' });
    expect(filterReplacementCandidates([...catalog, favoriteTwin], original, '', defaults, ['favorite']).map(x => x.id)).toEqual(['favorite', 'near', 'flat']);
  });
  it('lets users change each field, clear them all and search the entire active library', () => {
    const defaults = getReplacementDefaults(original, catalog);
    expect(filterReplacementCandidates(catalog, original, '', { ...defaults, pattern: 'Isolamento', goal: 'Hipertrofia' }).map(x => x.id)).toEqual(['fly']);
    expect(filterReplacementCandidates(catalog, original, 'remada', EMPTY_REPLACEMENT_FILTERS).map(x => x.id)).toEqual(['row']);
    expect(filterReplacementCandidates(catalog, original, '', EMPTY_REPLACEMENT_FILTERS).length).toBe(4);
    expect(getReplacementFilterOptions(catalog).goals).toEqual(['Força', 'Hipertrofia']);
  });
  it('uses cautious legacy name inference without inventing a strength goal or impact', () => {
    const legacy = exercise('legacy', 'Remada com halteres', { muscle_group: 'Costas' });
    expect(getReplacementTraits(legacy)).toEqual({ muscle: 'Costas', pattern: 'Puxar', goal: '', intensity: '', impact: '' });
    expect(getReplacementTraits(exercise('unknown', 'Exercício sem dados', { muscle_group: '' }))).toEqual(EMPTY_REPLACEMENT_FILTERS);
  });
  it('allows cardio intensity/impact to be selected independently and changed to low impact', () => {
    const sprint = exercise('sprint', 'Corrida em tiros', { muscle_group: 'Cardio' });
    const jumping = exercise('jump', 'Polichinelos', { muscle_group: 'Cardio' });
    const march = exercise('march', 'Marcha leve', { muscle_group: 'Cardio' });
    const unknown = exercise('bike', 'Bicicleta', { muscle_group: 'Cardio' });
    const cardio = [sprint, jumping, march, unknown];
    const defaults = getReplacementDefaults(sprint, cardio);
    expect(defaults).toEqual({ muscle: 'Cardio', pattern: 'Cardio', goal: 'Resistência cardiovascular', intensity: 'Alta', impact: 'Alto impacto' });
    expect(filterReplacementCandidates(cardio, sprint, '', defaults).map(x => x.id)).toEqual(['jump']);
    expect(filterReplacementCandidates(cardio, sprint, '', { ...defaults, intensity: 'Leve', impact: 'Baixo impacto' }).map(x => x.id)).toEqual(['march']);
    expect(filterReplacementCandidates(cardio, sprint, '', { ...defaults, intensity: '', impact: '' }).map(x => x.id)).toContain('bike');
  });
  it('resolves a draft station by name and excludes the matching library original', () => {
    const current = { id: 'synthetic', name: original.name, muscle_group: 'Peito' };
    expect(filterReplacementCandidates(catalog, current, '', EMPTY_REPLACEMENT_FILTERS).map(x => x.id)).not.toContain('original');
  });

  it('ranks specific burpee variants before generic cardio even when the unrelated option is a favorite', () => {
    const burpee = exercise('burpee', 'Burpee', { muscle_group: 'Cardio' });
    const lateral = exercise('burpee-lateral', 'Burpee com salto lateral', { muscle_group: 'Cardio' });
    const box = exercise('burpee-box', 'Burpee com salto na caixa', { muscle_group: 'Cardio' });
    const run = exercise('run', 'Corrida com salto lateral', { muscle_group: 'Cardio' });
    const generic = exercise('jump', 'Polichinelo com salto', { muscle_group: 'Cardio' });
    const sameWord = exercise('warm-up', 'Aquecimento para burpee com salto', { muscle_group: 'Cardio' });
    const catalog = [burpee, run, generic, sameWord, lateral, box];
    const current = { exercise_id: burpee.id, replacement_context: 'cardio', impact: 'alto impacto' };
    const defaults = getReplacementDefaults(current, catalog);
    expect(defaults.impact).toBe('Alto impacto');
    expect(filterReplacementCandidates(catalog, current, '', defaults, ['run', 'jump']).map(x => x.id).slice(0, 2))
      .toEqual(['burpee-lateral', 'burpee-box']);
  });

  it('does not let a generic shared name bypass the underlying muscle and motion pillars', () => {
    const differentMuscle = exercise('other', 'Supino adaptado', {
      muscle_group: 'Ombros', movement_pattern: 'pull', training_goal: 'strength',
    });
    expect(filterReplacementCandidates([...catalog, differentMuscle], original, '', EMPTY_REPLACEMENT_FILTERS, ['other'])[0].id)
      .toBe('near');
  });

  it('does not prioritize a same-family variant that changes the known objective when filters are cleared', () => {
    const mismatchedGoal = exercise('power', 'Supino inclinado explosivo', {
      subgroup: 'Peitoral superior', movement_pattern: 'push', training_goal: 'power',
    });
    const results = filterReplacementCandidates([...catalog, mismatchedGoal], original, '', EMPTY_REPLACEMENT_FILTERS, ['power']);
    expect(results[0].id).toBe('near');
  });

  it('recognizes aquatic running as low impact and does not label it high intensity from its name alone', () => {
    const water = exercise('water', 'Corrida na água', { muscle_group: 'Cardio' });
    expect(getReplacementTraits(water).impact).toBe('Baixo impacto');
    expect(getReplacementTraits(water).intensity).toBe('');
    expect(getReplacementTraits({ ...water, intensity: 'alta' }).intensity).toBe('Alta');
  });

  it('keeps explicit station metadata when matching catalog fields are absent', () => {
    const sparse = { ...exercise('sparse', 'Burpee', { muscle_group: 'Cardio' }), impact: null, intensity: null };
    const station = { exercise_id: 'sparse', replacement_context: 'cardio', impact: 'baixo impacto', intensity: 'moderada' };
    expect(getReplacementDefaults(station, [sparse]).impact).toBe('Baixo impacto');
    expect(getReplacementDefaults(station, [sparse]).intensity).toBe('Moderada');
  });
});
