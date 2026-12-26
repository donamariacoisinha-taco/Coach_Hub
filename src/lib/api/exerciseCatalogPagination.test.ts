import { describe, expect, it, vi } from 'vitest';
import { fetchExerciseCatalogPages } from './exerciseCatalogPagination';

describe('paginação do catálogo de exercícios', () => {
  it('carrega todos os 1150 exercícios, não apenas os primeiros mil', async () => {
    const catalog = Array.from({ length: 1150 }, (_, i) => ({ id: 'exercise-' + i }));
    const read = vi.fn(async (from: number, to: number) => ({ data: catalog.slice(from, to + 1), error: null }));
    expect(await fetchExerciseCatalogPages(read)).toEqual(catalog);
    expect(read.mock.calls).toEqual([[0, 499], [500, 999], [1000, 1499]]);
  });
  it('consulta página vazia quando a última foi cheia e não duplica IDs que se repetirem', async () => {
    const read = vi.fn(async (from: number) => ({ data: from === 0 ? [{ id: 'a' }, { id: 'b' }] : from === 2 ? [{ id: 'b' }, { id: 'c' }] : [], error: null }));
    expect((await fetchExerciseCatalogPages(read, 2)).map(row => row.id)).toEqual(['a', 'b', 'c']);
    expect(read).toHaveBeenCalledTimes(3);
  });
  it('propaga erro de página intermediária em vez de devolver catálogo truncado', async () => {
    const failure = { message: 'server error' };
    const read = vi.fn(async (from: number) => from === 0 ? { data: [{ id: 'a' }, { id: 'b' }], error: null } : { data: null, error: failure });
    await expect(fetchExerciseCatalogPages(read, 2)).rejects.toEqual(failure);
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('interrompe se o servidor repetir a mesma página cheia', async () => {
    const read = vi.fn(async () => ({ data: [{ id: 'a' }, { id: 'b' }], error: null }));
    await expect(fetchExerciseCatalogPages(read, 2)).rejects.toThrow('não avançou');
    expect(read).toHaveBeenCalledTimes(2);
  });
});
