import { workoutApi } from './api/workoutApi';
import { offlineQueue } from './offline/offlineQueue';
import { SetType } from '../types';
import { authApi } from './api/authApi';

interface SaveSetData {
  history_id: string;
  user_id?: string;
  exercise_id: string;
  set_number: number;
  weight_achieved: number;
  reps_achieved: number;
  rpe: number;
  set_type: SetType;
  client_id?: string;
  rest_time?: number | null;
  rest_time_actual?: number | null;
  notes?: string | null;
}

const isDev = typeof import.meta !== 'undefined' ? import.meta.env.DEV : process.env.NODE_ENV === 'development';

export const saveSet = async (data: SaveSetData): Promise<{ success: boolean, client_id: string }> => {
  // Reuse the caller's id so a retry or the final save updates the same row.
  const client_id = data.client_id || crypto.randomUUID();

  // Ensure user_id is present for RLS
  let user_id = data.user_id;
  if (!user_id) {
    const user = await authApi.getUser();
    user_id = user?.id;
  }

  const payload = {
    ...data,
    user_id,
    client_id,
  };

  if (isDev) console.log(`[saveSet] Attempting to save set: ${data.exercise_id} (client_id: ${client_id})`);

  if (!user_id) throw new Error('Não há conta válida para salvar esta série.');

  // If an older revision of this series is pending, update the queue instead of
  // writing around it: otherwise a later retry could overwrite the newer cloud data.
  let existing = false;
  try {
    const snapshot = await offlineQueue.getSnapshot(user_id);
    existing = [...snapshot.queue, ...snapshot.deadLetters].some(item => item.id === client_id);
  } catch (err) {
    console.warn('[saveSet] Unable to inspect local queue; preserving session instead of risking a stale overwrite.', err);
    throw new Error('Não foi possível verificar a fila offline. Aguarde a recuperação do armazenamento antes de salvar.');
  }
  if (existing) {
    await offlineQueue.addToQueue('SAVE_SET', payload);
    return { success: false, client_id };
  }

  try {
    const { error } = await workoutApi.saveSetLog(payload);
    if (!error) {
      if (isDev) console.log(`[saveSet] SUCCESS: Saved to Supabase (client_id: ${client_id})`);
      return { success: true, client_id };
    }
    console.warn(`[saveSet] Supabase save failed, queuing offline: ${error.message}`);
  } catch (err) {
    console.error('[saveSet] Network error, queuing offline:', err);
  }
  await offlineQueue.addToQueue('SAVE_SET', payload);
  return { success: false, client_id };
};
