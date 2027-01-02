type FastingChangedListener = () => void;

const listeners = new Set<FastingChangedListener>();

export function notifyFastingChanged(): void {
  for (const listener of [...listeners]) {
    listener();
  }
}

export function subscribeFastingChanged(listener: FastingChangedListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
