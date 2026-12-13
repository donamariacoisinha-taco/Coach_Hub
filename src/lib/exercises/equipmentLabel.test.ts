import { describe, expect, it } from 'vitest';
import { displayEquipmentLabel, inferEquipmentFromName } from './equipmentLabel';

describe('rótulo de equipamento', () => {
  it('não mostra Sem equipamento em supino com barra nem em tríceps pulley quando o campo está vazio', () => {
    expect(displayEquipmentLabel('Supino reto barra', '')).toBe('Barra');
    expect(displayEquipmentLabel('Supino reto com barra', null)).toBe('Barra');
    expect(displayEquipmentLabel('Tríceps pulley', '')).toBe('Cabo');
    expect(displayEquipmentLabel('Tríceps na polia', 'Sem equipamento')).toBe('Cabo');
  });

  it('mantém o equipamento específico que já veio do catálogo', () => {
    expect(displayEquipmentLabel('Supino reto barra', 'Smith')).toBe('Smith');
    expect(inferEquipmentFromName('Agachamento livre')).toBeNull();
    expect(displayEquipmentLabel('Agachamento livre', '')).toBe('Sem equipamento');
  });
});
