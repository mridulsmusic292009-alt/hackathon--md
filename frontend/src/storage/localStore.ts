// Privacy-preserving browser-local storage with automatic in-memory fallback.
// Never stores data on any Haq backend server and does not claim hardware/device encryption.

const memoryFallback = new Map<string, string>();
export const HAQ_STORAGE_PREFIX = 'haq:';

function checkLocalStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const probeKey = `${HAQ_STORAGE_PREFIX}__probe__`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function isPersistentStorageAvailable(): boolean {
  return checkLocalStorage();
}

export function readLocalJson<T>(key: string, fallback: T): T {
  const fullKey = key.startsWith(HAQ_STORAGE_PREFIX) ? key : `${HAQ_STORAGE_PREFIX}${key}`;
  try {
    if (checkLocalStorage()) {
      const raw = window.localStorage.getItem(fullKey);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    }
  } catch {
    // Fall back to in-memory copy
  }
  const mem = memoryFallback.get(fullKey);
  if (mem !== undefined) {
    try {
      return JSON.parse(mem) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function writeLocalJson<T>(key: string, value: T): boolean {
  const fullKey = key.startsWith(HAQ_STORAGE_PREFIX) ? key : `${HAQ_STORAGE_PREFIX}${key}`;
  const serialized = JSON.stringify(value);
  memoryFallback.set(fullKey, serialized);
  try {
    if (checkLocalStorage()) {
      window.localStorage.setItem(fullKey, serialized);
      return true;
    }
  } catch {
    // Kept in memoryFallback
  }
  return false;
}

export function clearAllHaqLocalData(): void {
  memoryFallback.clear();
  if (typeof window === 'undefined') return;
  try {
    const toDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(HAQ_STORAGE_PREFIX)) {
        toDelete.push(k);
      }
    }
    for (const k of toDelete) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage removal errors
  }
}
