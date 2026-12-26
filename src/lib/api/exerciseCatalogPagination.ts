type CatalogPage<T> = { data: T[] | null; error: unknown };
/**
 * Read all rows, including a final short/empty page. Stable name/id ordering
 * is supplied by the caller. Dedupe overlapping rows; on an error, reject the
 * entire read so the caller's cache fallback never stores a partial catalogue.
 */
export async function fetchExerciseCatalogPages<T extends { id: string }>(
  fetchPage: (from: number, to: number) => Promise<CatalogPage<T>>,
  pageSize = 500,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize < 1) throw new Error('Tamanho de página inválido.');
  const byId = new Map<string, T>();
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw error;
    const page = data ?? [];
    const previousSize = byId.size;
    for (const row of page) if (row && typeof row.id === 'string' && row.id) byId.set(row.id, row);
    if (page.length < pageSize) return [...byId.values()];
    // A server mistakenly returning the same full page must not keep making requests forever.
    if (byId.size === previousSize) throw new Error('A paginação do catálogo não avançou.');
  }
}
