const fold = (value: string): string => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

const GENERIC_EQUIPMENT = new Set([
  '',
  'nenhum',
  'nao especificado',
  'sem equipamento',
  'nao informado',
  'livre',
  'solo',
]);

/** Inferência só de rótulo, a partir do nome já visível. Não grava nada no banco. */
export function inferEquipmentFromName(name: string | null | undefined): string | null {
  const normalized = fold(name || '');
  if (!normalized) return null;
  if (normalized.includes('polia') || normalized.includes('cabo') || normalized.includes('crossover') || normalized.includes('pulley')) {
    return 'Cabo';
  }
  if (normalized.includes('halter')) return 'Halteres';
  if (normalized.includes('barra') || normalized.includes('smith')) return 'Barra';
  if (normalized.includes('maquina') || normalized.includes('articulado') || normalized.includes('leg press')) {
    return 'Máquina';
  }
  return null;
}

/**
 * Rótulo de equipamento na execução. O valor salvo no catálogo ganha.
 * Se ele vier vazio ou genérico, o nome do exercício (barra, pulley, cabo)
 * preenche o rótulo — sem alterar o registro.
 */
export function displayEquipmentLabel(name?: string | null, equipment?: string | null): string {
  const stored = (equipment || '').trim();
  if (stored && !GENERIC_EQUIPMENT.has(fold(stored))) return stored;
  return inferEquipmentFromName(name) || 'Sem equipamento';
}
