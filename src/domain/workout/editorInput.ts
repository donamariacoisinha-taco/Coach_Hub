/**
 * Regras puras do editor de treino: foco do nome, rascunho numérico,
 * menu do exercício e quando perguntar se a edição é permanente.
 */

export function shouldAutofocusWorkoutName(input: {
  isNewWorkout: boolean;
  editorReady: boolean;
  modalOpen: boolean;
  alreadyFocused: boolean;
  activeElementIsForeign: boolean;
}): boolean {
  return input.isNewWorkout
    && input.editorReady
    && !input.modalOpen
    && !input.alreadyFocused
    && !input.activeElementIsForeign;
}

/** Treino novo grava direto. A pergunta temporário/permanente só vale para ficha que já existe. */
export function shouldPromptPermanentSave(workoutId: string | null | undefined): boolean {
  return Boolean(workoutId);
}

/**
 * Lê o valor inteiro de um campo numérico, inclusive cola e preenchimento
 * de vários caracteres. `null` quando o campo fica vazio.
 */
export function parseWholeNumberDraft(raw: string): number | null {
  const digits = String(raw ?? '').replace(/[^\d]/g, '');
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Lê carga digitada, colada ou preenchida de uma vez. Aceita vírgula decimal.
 * Não corta o rascunho no primeiro caractere.
 */
export function parseLoadDraft(raw: string): number | null {
  const trimmed = String(raw ?? '').trim().replace(/\s/g, '');
  if (!trimmed) return null;
  const normalized = trimmed.replace(',', '.');
  const match = normalized.match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
}

export function withSetField<T extends object>(sets: readonly T[], index: number, patch: Partial<T>): T[] {
  return sets.map((set, setIndex) => (setIndex === index ? { ...set, ...patch } : { ...set }));
}

/** Abre o menu para cima quando não cabe abaixo da âncora e há mais espaço acima. */
export function menuOpensUpward(
  anchorTop: number,
  anchorBottom: number,
  viewportHeight: number,
  menuHeight: number,
  margin = 8,
): boolean {
  const spaceBelow = viewportHeight - anchorBottom - margin;
  const spaceAbove = anchorTop - margin;
  return spaceBelow < menuHeight && spaceAbove >= spaceBelow;
}
