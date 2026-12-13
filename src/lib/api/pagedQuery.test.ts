import { describe, expect, it, vi } from 'vitest';
import { fetchAllPages, shouldRequestAnotherPage, SUPABASE_PAGE_SIZE } from './pagedQuery';

describe('paginação do catálogo', () => {
  it('para quando a página volta mais curta que o limite do Supabase', () => {
    expect(shouldRequestAnotherPage(0, SUPABASE_PAGE_SIZE)).toBe(false);
    expect(shouldRequestAnotherPage(999, SUPABASE_PAGE_SIZE)).toBe(false);
    expect(shouldRequestAnotherPage(1000, SUPABASE_PAGE_SIZE)).toBe(true);
  });

  it('junta as páginas até a página curta, inclusive o exercício depois do corte de 1000', async () => {
    const fetchPage = vi.fn(async (from: number, to: number) => {
      if (from === 0 && to === 999) {
        return {
          data: Array.from({ length: 1000 }, (_, index) => ({
            id: `id-${index}`,
            name: index === 999 ? 'Step-up com halteres' : `Exercício ${index}`,
          })),
          error: null,
        };
      }
      if (from === 1000 && to === 1999) {
        return {
          data: [
            { id: 'id-1000', name: 'Supino convergente' },
            { id: 'id-1149', name: 'Tríceps testa' },
          ],
          error: null,
        };
      }
      return { data: [], error: null };
    });

    const rows = await fetchAllPages(fetchPage, 1000);

    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(rows).toHaveLength(1002);
    expect(rows.at(-2)?.name).toBe('Supino convergente');
    expect(rows.at(-1)?.name).toBe('Tríceps testa');
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 999);
    expect(fetchPage).toHaveBeenNthCalledWith(2, 1000, 1999);
  });

  it('não pede outra página quando o catálogo cabe numa página curta', async () => {
    const fetchPage = vi.fn(async () => ({
      data: [{ id: 'only', name: 'Agachamento' }],
      error: null,
    }));

    const rows = await fetchAllPages(fetchPage, 1000);

    expect(rows).toEqual([{ id: 'only', name: 'Agachamento' }]);
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('interrompe se o servidor repetir a mesma página em vez de avançar o intervalo', async () => {
    const page = Array.from({ length: 1000 }, (_, index) => ({ id: `id-${index}`, name: `N${index}` }));
    const fetchPage = vi.fn(async () => ({ data: page, error: null }));

    const rows = await fetchAllPages(fetchPage, 1000);

    expect(rows).toHaveLength(1000);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('propaga o erro da página sem devolver um catálogo pela metade', async () => {
    const fetchPage = vi.fn(async (from: number) => {
      if (from === 0) {
        return { data: [{ id: '1', name: 'Abdominal' }], error: null };
      }
      return { data: null, error: { message: 'timeout' } };
    });

    await expect(fetchAllPages(fetchPage, 1)).rejects.toThrow('timeout');
  });
});
