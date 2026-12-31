import { useEffect } from 'react';
import { syncEngine } from '../lib/sync/syncEngine';
import { useOfflineStatus } from './useOfflineStatus';
import { useAuthStore } from '../store/authStore';
import { authenticatedQueueOwner } from '../lib/offline/queueIdentity';
import { useAppStore } from '../app/store/appStore';

export function useSync() {
  const { isOnline } = useOfflineStatus();
  const owner = useAuthStore(state => authenticatedQueueOwner(state.session));

  useEffect(() => {
    // Pending counts from the previous account must not linger after switching accounts.
    useAppStore.getState().setPendingCount(0);
  }, [owner]);

  useEffect(() => {
    if (!owner || !isOnline) return;
    const sync = () => void syncEngine.processQueue().catch(error => {
      console.warn('[Sync] Local queue unavailable; retry after storage or connection recovers.', error);
    });
    sync();
    const interval = window.setInterval(sync, 10000);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', sync);
    };
  }, [owner, isOnline]);
}
