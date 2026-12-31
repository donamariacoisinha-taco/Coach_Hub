import { useState, useEffect } from 'react';
import { offlineQueue } from '../lib/offline/offlineQueue';
import { authenticatedQueueOwner } from '../lib/offline/queueIdentity';
import { useAuthStore } from '../store/authStore';

export function useSyncStatus() {
  const owner = useAuthStore(state => authenticatedQueueOwner(state.session));
  const [count, setCount] = useState<{ owner: string | null; value: number }>({ owner: null, value: 0 });
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    let disposed = false;
    const updateStatus = async () => {
      try {
        const queue = await offlineQueue.getQueue(owner);
        if (!disposed && authenticatedQueueOwner(useAuthStore.getState().session) === owner) setCount({ owner, value: queue.length });
      } catch {
        // The health panel will surface unavailable storage. Do not display another account's count.
        if (!disposed && authenticatedQueueOwner(useAuthStore.getState().session) === owner) setCount({ owner, value: 0 });
      }
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const interval = window.setInterval(updateStatus, 2000);
    void updateStatus();
    return () => {
      disposed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [owner]);

  return { pendingCount: count.owner === owner ? count.value : 0, isOnline };
}
