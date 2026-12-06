// Local storage can be missing, blocked, or throw (private windows, cleared site data).
// Every read and write is wrapped, and the app works fine without it.
const memory = new Map<string, string>();

export function load<T>(key: string, fallback: T): T {
  try {
    const v = window.localStorage.getItem(key);
    if (v !== null) return JSON.parse(v) as T;
  } catch {
    /* fall through to the in-memory copy */
  }
  try {
    const m = memory.get(key);
    if (m !== undefined) return JSON.parse(m) as T;
  } catch {
    /* ignore */
  }
  return fallback;
}

export function save(key: string, value: unknown): void {
  let s: string;
  try {
    s = JSON.stringify(value);
  } catch {
    return;
  }
  memory.set(key, s);
  try {
    window.localStorage.setItem(key, s);
  } catch {
    /* storage unavailable: the in-memory copy still works for this visit */
  }
}

export interface SavedQuery {
  name: string;
  text: string;
  savedAt: number;
}

export const KEYS = {
  draft: 'aql.draft',
  saved: 'aql.saved',
  progress: 'aql.progress',
  exercise: 'aql.exercise',
  theme: 'aql.theme',
};
