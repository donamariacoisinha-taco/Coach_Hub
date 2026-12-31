import { authApi, GUEST_USER_ID, isGuestSession } from '../api/authApi';
import { workoutApi } from '../api/workoutApi';
import { cacheStore } from './cacheStore';

/** Guest remains device-local; every signed-in dashboard has its own memory entry. */
export const dashboardCacheKey = (ownerId: string) =>
  ownerId === GUEST_USER_ID ? 'guest_dashboard_data' : `dashboard_data:${ownerId}`;

export function invalidateDashboardCache(ownerId?: string | null) {
  if (ownerId) cacheStore.clear(dashboardCacheKey(ownerId));
  else {
    cacheStore.clearPrefix('dashboard_data:');
    cacheStore.clear('guest_dashboard_data');
  }
}

export async function loadOwnerDashboard(ownerId: string) {
  const ensureOwner = async () => {
    const session = await authApi.getSession();
    if (!session?.user || session.user.id !== ownerId) throw new Error('A conta mudou. Reabra o painel.');
    return session;
  };
  const session = await ensureOwner();
  const data = isGuestSession(session) ? workoutApi.getGuestDashboardData() : await workoutApi.getDashboardData(ownerId);
  await ensureOwner();
  return data;
}
