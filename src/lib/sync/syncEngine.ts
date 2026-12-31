import { offlineQueue, QueueItem } from '../offline/offlineQueue';
import { authenticatedQueueOwner, ownsQueuedItem } from '../offline/queueIdentity';
import { workoutApi } from '../api/workoutApi';
import { authApi } from '../api/authApi';
import { useAppStore } from '../../app/store/appStore';
import { bucketOperationalCount, recordOperationalEvent } from '../telemetry/operationalTelemetry';

export type SyncProcessOptions = { force?: boolean };

class SyncEngine {
  private isProcessing = false;
  private lastProcessTime = 0;
  private readonly MIN_INTERVAL = 2000;
  private readonly MAX_RETRIES = 3;

  private async currentOwner(): Promise<string | null> {
    return authenticatedQueueOwner(await authApi.getSession());
  }

  async processQueue(options: SyncProcessOptions = {}) {
    const now = Date.now();
    const throttled = !options.force && now - this.lastProcessTime < this.MIN_INTERVAL;
    if (this.isProcessing || !navigator.onLine || throttled) return;

    // Claim BEFORE the first await (including auth/storage). Always release in the outer finally.
    this.isProcessing = true;
    try {
      // The Web Locks API also serializes sync cycles in two tabs when the browser supports it.
      // IndexedDB compare-and-set remains mandatory even without Web Locks.
      if (navigator.locks?.request) {
        await navigator.locks.request('kyron-offline-sync-v2', { ifAvailable: true }, async lock => {
          if (lock) await this.processOwnedQueue(options, now);
        });
      } else {
        await this.processOwnedQueue(options, now);
      }
    } finally {
      this.isProcessing = false;
      useAppStore.getState().setSyncing(false);
    }
  }

  private async processOwnedQueue(options: SyncProcessOptions, now: number) {
    const owner = await this.currentOwner();
    if (!owner) {
      useAppStore.getState().setPendingCount(0);
      return;
    }
    const queue = (await offlineQueue.getQueue(owner)).filter(item => ownsQueuedItem(item, owner));
    if (await this.currentOwner() !== owner) return;
    if (queue.length === 0) {
      const deadLetters = await offlineQueue.getDeadLetters(owner);
      if (await this.currentOwner() === owner) useAppStore.getState().setPendingCount(deadLetters.length);
      return;
    }

    const source = options.force ? 'manual' : 'automatic';
    recordOperationalEvent('sync_cycle_started', { source, countBucket: bucketOperationalCount(queue.length) });
    this.lastProcessTime = now;
    useAppStore.getState().setSyncing(true);
    useAppStore.getState().setPendingCount(queue.length);
    let successCount = 0, failCount = 0;
    let interrupted = false;
    try {
      for (const item of queue) {
        // A sign-out or account switch must not send (or penalize) the previous owner's work.
        if (!navigator.onLine || await this.currentOwner() !== owner) { interrupted = true; break; }
        const { success, error, terminal } = await this.processItem(item);
        if (!navigator.onLine || await this.currentOwner() !== owner) { interrupted = true; break; }

        // Use the original snapshot as a CAS token, not the mutated retry object or id alone.
        // A new edit can have replaced this payload while the request was in flight.
        if (success) {
          if (await offlineQueue.removeFromQueue(item)) successCount++;
        } else {
          const retry = { ...item, retryCount: item.retryCount + 1, lastError: error?.message || String(error || 'Unknown error') };
          const committed = terminal || retry.retryCount >= this.MAX_RETRIES
            ? await offlineQueue.moveToDeadLetter(item, retry, terminal
              ? `Terminal sync failure: ${retry.lastError}`
              : `Retry limit reached after ${this.MAX_RETRIES} attempts: ${retry.lastError}`)
            : await offlineQueue.updateItem(item, retry);
          if (committed) failCount++;
        }
      }
    } finally {
      // Storage errors here must not strand either lock or the app's syncing state.
      // The outer finally releases both even if a read throws.
      const activeOwner = await this.currentOwner();
      if (activeOwner !== owner) {
        const active = await offlineQueue.getSnapshot(activeOwner);
        if (await this.currentOwner() === activeOwner) useAppStore.getState().setPendingCount(active.queue.length + active.deadLetters.length);
      } else {
        const remaining = await offlineQueue.getSnapshot(owner);
        if (await this.currentOwner() === owner) useAppStore.getState().setPendingCount(remaining.queue.length + remaining.deadLetters.length);
        if (!interrupted) {
          if (failCount) recordOperationalEvent('sync_cycle_failed', {
            source, result: successCount ? 'partial' : 'failure', countBucket: bucketOperationalCount(failCount), healthLevel: remaining.deadLetters.length ? 'attention' : 'pending',
          });
          else recordOperationalEvent('sync_cycle_succeeded', {
            source, result: 'success', countBucket: bucketOperationalCount(successCount), healthLevel: remaining.queue.length + remaining.deadLetters.length === 0 ? 'healthy' : 'pending',
          });
        }
      }
    }
  }

  private async processItem(item: QueueItem): Promise<{ success: boolean; error?: any; terminal?: boolean }> {
    try {
      if (item.type !== 'SAVE_SET') return { success: false, error: new Error('Tipo de operação offline não reconhecido.'), terminal: true };
      const { error } = await workoutApi.saveSetLog(item.payload);
      if (!error) return { success: true };
      if ((error as any).code === '23505') {
        // A generic uniqueness conflict is not proof the user's exact series was saved.
        // Only an exact owned identity + values readback can acknowledge it; otherwise preserve it for retries.
        if (await this.currentOwner() === item.payload.user_id && await workoutApi.verifySetLog(item.payload)) return { success: true };
      }
      return { success: false, error, terminal: (error as any).code === '23503' };
    } catch (err) {
      return { success: false, error: err };
    }
  }
}

export const syncEngine = new SyncEngine();
