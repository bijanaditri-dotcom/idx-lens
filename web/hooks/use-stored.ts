'use client';
import { useCallback, useSyncExternalStore } from 'react';

const memory = new Map<string, string>(), listeners = new Set<() => void>();
function read(key: string) { try { return localStorage.getItem(key) ?? memory.get(key) ?? null; } catch { return memory.get(key) ?? null; } }
function subscribe(listener: () => void) {
  listeners.add(listener); addEventListener('storage', listener);
  return () => { listeners.delete(listener); removeEventListener('storage', listener); };
}

/** A preference kept in this browser. Private windows fall back to memory; the server renders null. */
export function useStored(key: string): [string | null, (value: string) => void] {
  const value = useSyncExternalStore(subscribe, () => read(key), () => null);
  const store = useCallback((next: string) => {
    memory.set(key, next);
    try { localStorage.setItem(key, next); } catch { /* storage blocked */ }
    listeners.forEach(listener => listener());
  }, [key]);
  return [value, store];
}

export function useMedia(query: string) {
  return useSyncExternalStore(listener => {
    const list = matchMedia(query);
    list.addEventListener('change', listener);
    return () => list.removeEventListener('change', listener);
  }, () => matchMedia(query).matches, () => false);
}

const MINUTE = 60_000;
/** The current minute, or null while rendering on the server. */
export function useNow() {
  const minute = useSyncExternalStore(listener => { const timer = setInterval(listener, MINUTE); return () => clearInterval(timer); },
    () => Math.floor(Date.now() / MINUTE), () => null);
  return minute === null ? null : minute * MINUTE;
}

const never = () => () => {};
export const useMounted = () => useSyncExternalStore(never, () => true, () => false);
export const useIsMac = () => useSyncExternalStore(never, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);
