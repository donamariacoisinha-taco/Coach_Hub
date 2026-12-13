import { describe, expect, it } from 'vitest';
import {
  menuOpensUpward,
  parseLoadDraft,
  parseWholeNumberDraft,
  shouldAutofocusWorkoutName,
  shouldPromptPermanentSave,
  withSetField,
} from './editorInput';

describe('foco do nome do treino', () => {
  const ready = {
    isNewWorkout: true,
    editorReady: true,
    modalOpen: false,
    alreadyFocused: false,
    activeElementIsForeign: false,
  };

  it('foca o nome só na abertura de um treino novo', () => {
    expect(shouldAutofocusWorkoutName(ready)).toBe(true);
  });

  it('não rouba o foco quando o Ajuste Técnico (ou outro modal) está aberto', () => {
    expect(shouldAutofocusWorkoutName({ ...ready, modalOpen: true })).toBe(false);
  });

  it('não foca de novo depois que o usuário já saiu do nome', () => {
    expect(shouldAutofocusWorkoutName({ ...ready, alreadyFocused: true })).toBe(false);
    expect(shouldAutofocusWorkoutName({ ...ready, activeElementIsForeign: true })).toBe(false);
  });

  it('não autofoca a edição de uma ficha que já existe', () => {
    expect(shouldAutofocusWorkoutName({ ...ready, isNewWorkout: false })).toBe(false);
  });
});

describe('rascunho numérico do Ajuste Técnico', () => {
  it('aceita cola e preenchimento de vários caracteres', () => {
    expect(parseLoadDraft('60')).toBe(60);
    expect(parseLoadDraft('90')).toBe(90);
    expect(parseLoadDraft('80')).toBe(80);
    expect(parseLoadDraft('80,5')).toBe(80.5);
    expect(parseLoadDraft(' 12.5 kg ')).toBe(12.5);
    expect(parseWholeNumberDraft('90')).toBe(90);
    expect(parseWholeNumberDraft('60s')).toBe(60);
  });

  it('não reduz um número de dois dígitos ao primeiro', () => {
    expect(parseLoadDraft('60')).not.toBe(6);
    expect(parseLoadDraft('90')).not.toBe(9);
    expect(parseWholeNumberDraft('80')).toBe(80);
  });

  it('campo vazio não vira um dígito solto', () => {
    expect(parseLoadDraft('')).toBeNull();
    expect(parseLoadDraft('   ')).toBeNull();
    expect(parseWholeNumberDraft('')).toBeNull();
  });

  it('atualiza só a série editada, sem compartilhar o objeto com o vizinho', () => {
    const agachamento = [{ reps: '8', weight: 80, rest_time: 90 }];
    const leg = [{ reps: '12', weight: 0, rest_time: 60 }];
    const next = withSetField(leg, 0, { weight: parseLoadDraft('80') ?? 0, reps: '1' });
    expect(next[0]).toEqual({ reps: '1', weight: 80, rest_time: 60 });
    expect(leg[0].weight).toBe(0);
    expect(agachamento[0].weight).toBe(80);
    expect(next[0]).not.toBe(leg[0]);
  });
});

describe('menu do exercício', () => {
  it('abre para baixo quando há espaço na viewport', () => {
    expect(menuOpensUpward(120, 160, 800, 280)).toBe(false);
  });

  it('abre para cima no último exercício, quando o menu não cabe abaixo', () => {
    expect(menuOpensUpward(640, 690, 720, 280)).toBe(true);
  });
});

describe('salvar treino novo', () => {
  it('não pergunta permanente/temporário quando a ficha ainda não existe', () => {
    expect(shouldPromptPermanentSave(null)).toBe(false);
    expect(shouldPromptPermanentSave(undefined)).toBe(false);
    expect(shouldPromptPermanentSave('')).toBe(false);
  });

  it('pergunta só ao editar uma ficha existente', () => {
    expect(shouldPromptPermanentSave('ficha-1')).toBe(true);
  });
});
