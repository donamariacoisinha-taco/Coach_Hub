/** Cloud operations belong to an authenticated account, never to the guest profile. */
export function authenticatedQueueOwner(session: unknown): string | null {
  if (!session || typeof session !== 'object') return null;
  const s = session as { user?: { id?: unknown }; access_token?: unknown };
  const owner = s.user?.id;
  return typeof owner === 'string' && owner.trim() && owner !== 'guest-user-id' && s.access_token !== 'guest-token'
    ? owner : null;
}

export function queueOwner(item: { payload?: { user_id?: unknown } }): string | null {
  const owner = item.payload?.user_id;
  return typeof owner === 'string' && owner.trim() && owner !== 'guest-user-id' ? owner : null;
}

export function ownsQueuedItem(item: { payload?: { user_id?: unknown } }, owner: string | null): boolean {
  return Boolean(owner && queueOwner(item) === owner);
}

/** Legacy rows have no revision. Compare all persisted logical fields before touching them. */
export function sameQueueRevision<T extends { id: string; revision?: string; timestamp: number; retryCount: number; type: string; payload: any; lastError?: string }>(a: T | undefined, b: T): boolean {
  if (!a || a.id !== b.id || !ownsQueuedItem(a, queueOwner(b))) return false;
  if (a.revision || b.revision) return a.revision === b.revision && a.retryCount === b.retryCount;
  return a.timestamp === b.timestamp && a.retryCount === b.retryCount && a.type === b.type
    && a.lastError === b.lastError && JSON.stringify(a.payload) === JSON.stringify(b.payload);
}

export function sameSetIdentity(a: { type: string; payload: any }, b: { type: string; payload: any }): boolean {
  if (a.type !== b.type || !ownsQueuedItem(a, queueOwner(b))) return false;
  return a.payload?.history_id === b.payload?.history_id
    && a.payload?.exercise_id === b.payload?.exercise_id
    && Number(a.payload?.set_number) === Number(b.payload?.set_number)
    && a.payload?.client_id === b.payload?.client_id;
}
