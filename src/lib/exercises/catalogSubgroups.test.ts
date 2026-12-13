import { describe, expect, it } from 'vitest';
import { MuscleGroup } from '../../types';
import {
  buildCatalogFilterGroups,
  exerciseMatchesCatalogFilter,
  resolveCatalogPlacement,
} from './catalogSubgroups';

const groups: MuscleGroup[] = [
  { id: 'bracos', name: 'Braços', body_side: 'front', parent_id: null, sort_order: 4 },
  { id: 'biceps', name: 'Bíceps', body_side: 'front', parent_id: 'bracos', sort_order: 1 },
  { id: 'triceps', name: 'Tríceps', body_side: 'back', parent_id: 'bracos', sort_order: 2 },
  { id: 'antebraco', name: 'Antebraços', body_side: 'front', parent_id: 'bracos', sort_order: 3 },
  { id: 'pernas', name: 'Pernas', body_side: 'front', parent_id: null, sort_order: 6 },
  { id: 'quad', name: 'Quadríceps', body_side: 'front', parent_id: 'pernas', sort_order: 1 },
  { id: 'post', name: 'Posteriores de coxa', body_side: 'back', parent_id: 'pernas', sort_order: 2 },
  { id: 'glut', name: 'Glúteos', body_side: 'back', parent_id: 'pernas', sort_order: 3 },
  { id: 'adut', name: 'Adutores', body_side: 'front', parent_id: 'pernas', sort_order: 4 },
  { id: 'abdu', name: 'Abdutores', body_side: 'front', parent_id: 'pernas', sort_order: 5 },
  { id: 'pant', name: 'Panturrilhas', body_side: 'back', parent_id: 'pernas', sort_order: 6 },
  { id: 'costas', name: 'Costas', body_side: 'back', parent_id: null, sort_order: 2 },
  { id: 'dorsais', name: 'Dorsais', body_side: 'back', parent_id: 'costas', sort_order: 1 },
  { id: 'eretores', name: 'Eretores da espinha', body_side: 'back', parent_id: 'costas', sort_order: 3 },
  { id: 'lombar', name: 'Lombar', body_side: 'back', parent_id: 'costas', sort_order: 4 },
  { id: 'ombros', name: 'Ombros', body_side: 'front', parent_id: null, sort_order: 3 },
  { id: 'posterior', name: 'Deltoide posterior', body_side: 'back', parent_id: 'ombros', sort_order: 3 },
  { id: 'abdomen', name: 'Abdômen', body_side: 'front', parent_id: null, sort_order: 5 },
  { id: 'reto', name: 'Reto abdominal', body_side: 'front', parent_id: 'abdomen', sort_order: 1 },
  { id: 'peito', name: 'Peito', body_side: 'front', parent_id: null, sort_order: 1 },
  { id: 'medio', name: 'Peitoral médio', body_side: 'front', parent_id: 'peito', sort_order: 2 },
];

const exercise = (muscle_group: string, subgroup: string, name = subgroup) => ({
  name, muscle_group, subgroup, is_active: true,
});

describe('subgrupos do catálogo a partir de muscle_groups', () => {
  it('separa Bíceps de Tríceps e mantém Lombar fora de eretores', () => {
    const biceps = exercise('Braços', 'Bíceps');
    const triceps = exercise('Braços', 'Tríceps');
    const lombar = exercise('Costas', 'Lombar');
    const eretores = exercise('Costas', 'Eretores da espinha');

    expect(exerciseMatchesCatalogFilter(biceps, { parent: 'Braços', subgroup: 'Bíceps' }, groups)).toBe(true);
    expect(exerciseMatchesCatalogFilter(triceps, { parent: 'Braços', subgroup: 'Bíceps' }, groups)).toBe(false);
    expect(resolveCatalogPlacement(lombar, groups)).toEqual({ parentName: 'Costas', subgroupName: 'Lombar' });
    expect(exerciseMatchesCatalogFilter(lombar, { parent: 'Costas', subgroup: 'Eretores da espinha' }, groups)).toBe(false);
    expect(exerciseMatchesCatalogFilter(eretores, { parent: 'Costas', subgroup: 'Lombar' }, groups)).toBe(false);
  });

  it('leva rótulos legados para o subgrupo gravado', () => {
    expect(resolveCatalogPlacement(exercise('Core', 'Reto abdominal'), groups)).toEqual({
      parentName: 'Abdômen',
      subgroupName: 'Reto abdominal',
    });
    expect(resolveCatalogPlacement(exercise('Peitoral', 'Peitoral médio'), groups)).toEqual({
      parentName: 'Peito',
      subgroupName: 'Peitoral médio',
    });
    expect(resolveCatalogPlacement(exercise('Costas', 'Deltoide posterior'), groups).parentName).toBe('Ombros');
  });

  it('monta a fileira de Pernas com os subgrupos que têm exercício', () => {
    const catalog = [
      exercise('Pernas', 'Quadríceps'),
      exercise('Pernas', 'Posteriores de coxa'),
      exercise('Pernas', 'Glúteos'),
      exercise('Pernas', 'Adutores'),
      exercise('Pernas', 'Abdutores'),
      exercise('Pernas', 'Panturrilhas'),
      exercise('Braços', 'Bíceps'),
    ];
    const pernas = buildCatalogFilterGroups(catalog, groups).find((group) => group.name === 'Pernas');
    expect(pernas?.count).toBe(6);
    expect(pernas?.subgroups.map((item) => item.name)).toEqual([
      'Quadríceps',
      'Posteriores de coxa',
      'Glúteos',
      'Adutores',
      'Abdutores',
      'Panturrilhas',
    ]);
  });

  it('sem a tabela de grupos, cai no filtro que já existia', () => {
    const triceps = {
      name: 'Tríceps pulley',
      muscle_group: 'Braços',
      subgroup: 'Tríceps',
      is_active: true,
    };
    expect(exerciseMatchesCatalogFilter(triceps, { parent: 'Braços' }, [])).toBe(true);
    expect(exerciseMatchesCatalogFilter(triceps, { subgroup: 'Tríceps' }, [])).toBe(true);
    expect(exerciseMatchesCatalogFilter(triceps, { subgroup: 'Bíceps' }, [])).toBe(false);
  });
});
