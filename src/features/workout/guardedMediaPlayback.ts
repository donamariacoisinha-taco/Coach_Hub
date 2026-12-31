/**
 * Track the latest playback intent per actual media node, not per render.
 * Native play() settles asynchronously and the node can have been muted,
 * paused, replaced or detached in the meantime. A superseded completion must
 * never re-start playback; equally, it must not pause a newer valid request
 * on the same node (e.g. resume after pause or a new track).
 */
interface PlaybackIntent {
  wanted: boolean;
  pending?: Promise<boolean>;
}
const intents = new WeakMap<HTMLMediaElement, PlaybackIntent>();

export function stopMediaPlayback(node: HTMLMediaElement | null | undefined) {
  if (!node) return;
  intents.set(node, { wanted: false });
  node.pause();
}

/** True only for a still-current, connected request; stale errors are ignored. */
export function requestMediaPlayback(node: HTMLMediaElement, explicitGesture = false): Promise<boolean> {
  if (!node.isConnected) {
    stopMediaPlayback(node);
    return Promise.resolve(false);
  }
  const previous = intents.get(node);
  if (!explicitGesture && previous?.wanted && previous.pending) return previous.pending;
  const intent: PlaybackIntent = { wanted: true };
  intents.set(node, intent);

  let playback: Promise<void>;
  try {
    playback = Promise.resolve(node.play());
  } catch (error) {
    playback = Promise.reject(error);
  }
  const stillWanted = () => node.isConnected && intents.get(node)?.wanted === true;
  intent.pending = playback.then(() => {
    if (!stillWanted()) {
      node.pause();
      return false;
    }
    return intents.get(node) === intent;
  }, error => {
    if (!stillWanted()) {
      node.pause();
      return false;
    }
    if (intents.get(node) !== intent) return false;
    throw error;
  }).finally(() => {
    if (intents.get(node) === intent) intent.pending = undefined;
  });
  return intent.pending;
}
