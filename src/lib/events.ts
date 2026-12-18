/** Tiny change notification bus (no React). Repositories emit, `useQuery` listens. */
export type Topic = 'books' | 'sessions' | 'notes' | 'tags' | 'shelves' | 'settings' | 'all';
type Listener = (topics: Topic[]) => void;

const listeners = new Set<Listener>();

export function emit(topics: Topic[]): void {
  listeners.forEach((l) => l(topics));
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
