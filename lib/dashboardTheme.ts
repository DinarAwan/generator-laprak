'use client';

import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';

const storageKey = 'auto-laprak-theme';
const listeners = new Set<() => void>();
let unsavedTheme: Theme | undefined;

function getTheme(): Theme {
  if (unsavedTheme) return unsavedTheme;
  try {
    return window.localStorage.getItem(storageKey) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };

  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

function setTheme(theme: Theme) {
  try {
    window.localStorage.setItem(storageKey, theme);
    unsavedTheme = undefined;
  } catch {
    // Keep the theme for the current session if browser storage is unavailable.
    unsavedTheme = theme;
  }
  listeners.forEach((listener) => listener());
}

export function useDashboardTheme() {
  const theme = useSyncExternalStore<Theme>(subscribe, getTheme, () => 'light');
  return [theme, setTheme] as const;
}
