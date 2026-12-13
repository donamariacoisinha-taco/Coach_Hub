import { Exercise, MuscleGroup } from '../../types';
import {
  exerciseMatchesMuscleFilter,
  getExerciseFilterGroup,
  getExerciseFilterSubgroup,
  normalizeExerciseFilterText,
  type ExerciseFilterGroup,
} from './exerciseFilters';

export interface CatalogExerciseRef {
  muscle_group?: string | null;
  subgroup?: string | null;
  anatomical_cut?: string | null;
  name?: string;
  is_active?: boolean;
  biomechanics?: Exercise['biomechanics'];
  alt_name?: string;
  commercial_alias?: string;
  tags?: string[];
  description?: string;
  instructions?: string;
  secondary_muscles?: string[];
}

export interface CatalogFilterSelection {
  parent?: string | null;
  subgroup?: string | null;
}

const ALL_LABELS = new Set(['todos', 'tudo', '']);

export function listRootMuscleGroups(groups: MuscleGroup[]): MuscleGroup[] {
  const ids = new Set(groups.map((group) => group.id));
  return groups
    .filter((group) => !group.parent_id || !ids.has(group.parent_id))
    .sort((a, b) => (
      (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
      || a.name.localeCompare(b.name, 'pt-BR')
    ));
}

export function listChildMuscleGroups(groups: MuscleGroup[], parentId: string): MuscleGroup[] {
  return groups
    .filter((group) => group.parent_id === parentId)
    .sort((a, b) => (
      (a.sort_order ?? 9999) - (b.sort_order ?? 9999)
      || a.name.localeCompare(b.name, 'pt-BR')
    ));
}

function sameLabel(left: string | null | undefined, right: string | null | undefined): boolean {
  return normalizeExerciseFilterText(left) === normalizeExerciseFilterText(right);
}

/**
 * O subgrupo gravado no exercício (public.exercises.subgroup) manda.
 * "Lombar" permanece Lombar — não cai no alias "eretores" da taxonomia
 * antiga. Grupo legado ("Core", "Peitoral") acompanha o subgrupo canônico.
 */
export function resolveCatalogPlacement(
  exercise: CatalogExerciseRef,
  groups: MuscleGroup[],
): { parentName: string | null; subgroupName: string | null } {
  const parents = listRootMuscleGroups(groups);
  if (parents.length === 0) {
    const asExercise = exercise as Exercise;
    return {
      parentName: getExerciseFilterGroup(asExercise),
      subgroupName: getExerciseFilterSubgroup(asExercise),
    };
  }

  const parentIds = new Set(parents.map((parent) => parent.id));
  const children = groups.filter((group) => group.parent_id && parentIds.has(group.parent_id));
  const subgroup = (exercise.subgroup || '').trim();
  if (subgroup) {
    const child = children.find((item) => sameLabel(item.name, subgroup));
    if (child) {
      const parent = parents.find((item) => item.id === child.parent_id);
      return { parentName: parent?.name ?? null, subgroupName: child.name };
    }
  }

  const byParentName = parents.find((parent) => sameLabel(parent.name, exercise.muscle_group));
  if (byParentName) return { parentName: byParentName.name, subgroupName: null };

  const asExercise = exercise as Exercise;
  const taxParent = getExerciseFilterGroup(asExercise);
  const taxSubgroup = getExerciseFilterSubgroup(asExercise);
  const knownParent = parents.find((parent) => sameLabel(parent.name, taxParent));
  if (!knownParent) return { parentName: taxParent, subgroupName: taxSubgroup };
  const knownSubgroup = taxSubgroup
    ? children.find((child) => child.parent_id === knownParent.id && sameLabel(child.name, taxSubgroup))
    : undefined;
  return { parentName: knownParent.name, subgroupName: knownSubgroup?.name ?? null };
}

export function exerciseMatchesCatalogFilter(
  exercise: CatalogExerciseRef,
  selection: CatalogFilterSelection,
  groups: MuscleGroup[],
): boolean {
  const parent = (selection.parent || '').trim();
  const subgroup = (selection.subgroup || '').trim();
  const parentIsAll = ALL_LABELS.has(normalizeExerciseFilterText(parent));
  if (parentIsAll && !subgroup) return true;

  if (listRootMuscleGroups(groups).length === 0) {
    const asExercise = exercise as Exercise;
    if (subgroup) return exerciseMatchesMuscleFilter(asExercise, subgroup);
    return exerciseMatchesMuscleFilter(asExercise, parent || 'Todos');
  }

  const place = resolveCatalogPlacement(exercise, groups);
  if (subgroup) {
    return !!place.subgroupName && sameLabel(place.subgroupName, subgroup);
  }
  return !!place.parentName && sameLabel(place.parentName, parent);
}

export function buildCatalogFilterGroups(
  exercises: CatalogExerciseRef[],
  groups: MuscleGroup[],
  options: { includeInactive?: boolean } = {},
): ExerciseFilterGroup[] {
  const parents = listRootMuscleGroups(groups);
  if (parents.length === 0) return [];

  const visible = options.includeInactive
    ? exercises
    : exercises.filter((exercise) => exercise.is_active !== false);

  return parents.map((parent) => {
    const subgroups = listChildMuscleGroups(groups, parent.id)
      .map((child) => ({
        name: child.name,
        count: visible.filter((exercise) => exerciseMatchesCatalogFilter(
          exercise,
          { parent: parent.name, subgroup: child.name },
          groups,
        )).length,
      }))
      .filter((subgroup) => subgroup.count > 0);

    return {
      name: parent.name,
      count: visible.filter((exercise) => exerciseMatchesCatalogFilter(
        exercise,
        { parent: parent.name, subgroup: null },
        groups,
      )).length,
      subgroups,
    };
  }).filter((group) => group.count > 0);
}
