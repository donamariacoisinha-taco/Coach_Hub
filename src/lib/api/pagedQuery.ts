import { supabase } from './supabase';

/**
 * PostgREST / Supabase corta uma consulta sem intervalo em no máximo 1000
 * linhas (o app via 999 ativas: as primeiras 1000 em ordem alfabética, menos
 * a inativa). Uma página cheia significa que ainda pode haver mais; uma
 * página curta encerra a leitura.
 */
export const SUPABASE_PAGE_SIZE = 1000;

export interface PageResponse<T> {
  data: T[] | null;
  error: { message?: string } | null;
}

export function shouldRequestAnotherPage(pageLength: number, pageSize: number): boolean {
  return pageLength >= pageSize;
}

function pageSignature(chunk: unknown[]): string {
  if (chunk.length === 0) return '';
  const first = chunk[0] as { id?: unknown; exercise_id?: unknown; name?: unknown } | null;
  const key = first?.id ?? first?.exercise_id ?? first?.name ?? '';
  return `${chunk.length}:${String(key)}`;
}

export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResponse<T>>,
  pageSize = SUPABASE_PAGE_SIZE,
): Promise<T[]> {
  if (!Number.isFinite(pageSize) || pageSize < 1) {
    throw new Error('pageSize inválido');
  }

  const rows: T[] = [];
  let from = 0;
  let previousSignature = '';

  // Teto de segurança caso o servidor ignore .range() e devolva a mesma página.
  for (let page = 0; page < 100; page += 1) {
    const to = from + pageSize - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) {
      throw new Error(error.message || 'Falha ao buscar página do catálogo');
    }
    const chunk = data ?? [];
    const signature = pageSignature(chunk);
    if (signature && signature === previousSignature) break;
    previousSignature = signature;
    rows.push(...chunk);
    if (!shouldRequestAnotherPage(chunk.length, pageSize)) break;
    from += pageSize;
  }

  return rows;
}

export interface TableOrder {
  column: string;
  ascending?: boolean;
}

/**
 * Lê uma tabela inteira em páginas estáveis. `refine` aplica filtros
 * (eq, or, etc.) antes do intervalo.
 */
export async function fetchTablePages<T = any>(
  table: string,
  columns: string,
  order: TableOrder[] = [{ column: 'id', ascending: true }],
  refine?: (query: any) => any,
): Promise<T[]> {
  return fetchAllPages(async (from, to) => {
    let query = supabase.from(table).select(columns);
    for (const item of order) {
      query = query.order(item.column, { ascending: item.ascending !== false });
    }
    if (refine) query = refine(query);
    const response = await query.range(from, to);
    return {
      data: (response.data ?? null) as T[] | null,
      error: response.error,
    };
  });
}
