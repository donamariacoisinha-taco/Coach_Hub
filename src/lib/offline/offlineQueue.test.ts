import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueueItem } from './offlineQueue';

const fake = vi.hoisted(() => {
  const maps = new Map([
    ['sync_queue', new Map<string, any>()],
    ['sync_dead_letter_queue', new Map<string, any>()],
  ]);
  const store = (name: string) => {
    const values = maps.get(name)!;
    return {
      get: async (id: string) => structuredClone(values.get(id)),
      getAll: async () => [...values.values()].map(value => structuredClone(value)),
      put: async (item: QueueItem) => { values.set(item.id, structuredClone(item)); return item.id; },
      delete: async (id: string) => { values.delete(id); },
    };
  };
  const transaction = vi.fn((names: string | string[], _mode: string) => ({
    objectStore: store, store: store(typeof names === 'string' ? names : names[0]), done: Promise.resolve(),
  }));
  return { maps, transaction, db: { transaction, getAll: (name: string) => store(name).getAll() } };
});
vi.mock('idb', () => ({ openDB: async () => fake.db }));
vi.mock('../telemetry/operationalTelemetry', () => ({ bucketOperationalCount: String, recordOperationalEvent: vi.fn() }));
import { offlineQueue } from './offlineQueue';

const payload = (owner: string, clientId: string, extra: Record<string, unknown> = {}) => ({
  user_id: owner, client_id: clientId, history_id: 'h1', exercise_id: 'exercise', set_number: 1, weight_achieved: 20, reps_achieved: 10, ...extra,
});
const queued = async (owner: string, id: string) => (await offlineQueue.getQueue(owner)).find(item => item.id === id)!;
const fail = async (owner: string, id: string) => {
  const item = await queued(owner, id);
  expect(await offlineQueue.moveToDeadLetter(item, { ...item, retryCount: item.retryCount + 1 }, 'mock failure')).toBe(true);
};
beforeEach(() => { fake.maps.forEach(values => values.clear()); vi.clearAllMocks(); });

describe('account scope and revision-safe offline storage', () => {
  it('filters counts, queue, dead letters and both retry actions to the given owner', async () => {
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a1'));
    await offlineQueue.addToQueue('SAVE_SET', payload('bob', 'b1'));
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a2'));
    await offlineQueue.addToQueue('SAVE_SET', payload('bob', 'b2'));
    await fail('alice', 'a2'); await fail('bob', 'b2');
    expect((await offlineQueue.getSnapshot('alice')).queue.map(i => i.id)).toEqual(['a1']);
    expect((await offlineQueue.getSnapshot('alice')).deadLetters.map(i => i.id)).toEqual(['a2']);
    expect(await offlineQueue.getSnapshot(null)).toEqual({ queue: [], deadLetters: [] });
    expect(await offlineQueue.retryDeadLetter('b2', 'alice')).toBe(false);
    expect(await offlineQueue.retryAllDeadLetters('alice')).toBe(1);
    expect((await offlineQueue.getDeadLetters('bob')).map(i => i.id)).toEqual(['b2']);
    expect((await offlineQueue.getQueue('alice')).map(i => i.id).sort()).toEqual(['a1', 'a2']);
  });

  it('never deletes, retries or dead-letters a newer same-ID update after an in-flight write', async () => {
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a1', { rest_time_actual: 35, notes: '' }));
    const first = await queued('alice', 'a1');
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a1', { notes: 'updated' }));
    const latest = await queued('alice', 'a1');
    expect(latest.revision).not.toBe(first.revision);
    expect(latest.payload).toMatchObject({ notes: 'updated', rest_time_actual: 35 });
    const retry = { ...first, retryCount: 1 };
    expect(await offlineQueue.removeFromQueue(first)).toBe(false);
    expect(await offlineQueue.updateItem(first, retry)).toBe(false);
    expect(await offlineQueue.moveToDeadLetter(first, retry, 'stale error')).toBe(false);
    expect(await queued('alice', 'a1')).toEqual(latest);
    expect(await offlineQueue.removeFromQueue(latest)).toBe(true);
    expect(fake.transaction).toHaveBeenCalledWith('sync_queue', 'readwrite');
  });

  it('will neither clobber another owner nor accept the same client ID for a different logical series', async () => {
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'shared'));
    await expect(offlineQueue.addToQueue('SAVE_SET', payload('bob', 'shared'))).rejects.toThrow('conflito');
    await expect(offlineQueue.addToQueue('SAVE_SET', payload('alice', 'shared', { set_number: 2 }))).rejects.toThrow('conflito');
    expect((await queued('alice', 'shared')).payload.set_number).toBe(1);
    expect(await offlineQueue.getQueue('bob')).toEqual([]);
    await fail('alice','shared');
    await expect(offlineQueue.addToQueue('SAVE_SET', payload('bob', 'shared'))).rejects.toThrow('conflito');
    expect((await offlineQueue.getDeadLetters('alice')).map(i=>i.id)).toEqual(['shared']);
    await offlineQueue.addToQueue('SAVE_SET', payload('alice','shared',{notes:'new'}));
    expect(await offlineQueue.getDeadLetters('alice')).toEqual([]);
    expect((await queued('alice','shared')).payload.notes).toBe('new');
  });

  it('clears only the confirmed history of its owner and never resurrects a removed item', async () => {
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a1'));
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a2'));
    await offlineQueue.addToQueue('SAVE_SET', payload('bob', 'b1'));
    await offlineQueue.addToQueue('SAVE_SET', payload('alice', 'a3', { history_id: 'h2' }));
    await fail('alice','a2');
    const inFlight = await queued('alice','a1');
    await offlineQueue.clearByHistoryId('h1','alice');
    expect((await offlineQueue.getQueue('alice')).map(i=>i.id)).toEqual(['a3']);
    expect((await offlineQueue.getQueue('bob')).map(i=>i.id)).toEqual(['b1']);
    expect(await offlineQueue.getDeadLetters('alice')).toEqual([]);
    expect(await offlineQueue.updateItem(inFlight,{...inFlight,retryCount:1})).toBe(false);
    expect(await offlineQueue.moveToDeadLetter(inFlight,{...inFlight,retryCount:3},'late failure')).toBe(false);
  });

  it('supports legacy IndexedDB records without revision but refuses a changed payload or retry count', async () => {
    const legacy = { id:'legacy',type:'SAVE_SET',timestamp:1,retryCount:0,payload:payload('alice','legacy') };
    fake.maps.get('sync_queue')!.set('legacy',legacy);
    const snapshot = await queued('alice','legacy');
    fake.maps.get('sync_queue')!.set('legacy',{...legacy,payload:{...legacy.payload,notes:'changed'}});
    expect(await offlineQueue.removeFromQueue(snapshot)).toBe(false);
    const changed=await queued('alice','legacy');
    expect(await offlineQueue.updateItem(changed,{...changed,retryCount:1})).toBe(true);
    expect((await queued('alice','legacy')).revision).toBeTruthy();
    expect(await offlineQueue.removeFromQueue(changed)).toBe(false);
  });
});
