import { useState } from 'preact/hooks';

/** localStorage can throw in private mode and in-app browsers; the app must work without it. */
export function useStored<V>(key: string, fallback: V, isValid: (value: unknown) => value is V): [V, (next: V) => void] {
  const [value, setValue] = useState<V>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      return isValid(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  });
  const store = (next: V) => {
    setValue(() => next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Not persisted; the in-memory value still applies.
    }
  };
  return [value, store];
}
