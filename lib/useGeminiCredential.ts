'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';
import { isGeminiKey } from './reportAi';

const storagePrefix = 'auto-laprak-gemini-key:';
const changedEvent = 'auto-laprak-gemini-key-changed';

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(storagePrefix)) listener();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(changedEvent, listener);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(changedEvent, listener);
  };
}

export function useGeminiCredential(userId: string | undefined) {
  const storageKey = userId ? `${storagePrefix}${userId}` : '';
  const [temporary, setTemporary] = useState<{ storageKey: string; key: string; error?: string } | null>(null);
  const readKey = useCallback(() => {
    if (!storageKey) return '';
    try {
      const saved = window.localStorage.getItem(storageKey) ?? '';
      return isGeminiKey(saved) ? saved : '';
    } catch {
      return '';
    }
  }, [storageKey]);
  const savedKey = useSyncExternalStore(subscribe, readKey, () => '');
  const current = temporary?.storageKey === storageKey ? temporary : null;

  function configure(key: string, remember: boolean) {
    if (!storageKey) return false;
    try {
      if (key && remember) window.localStorage.setItem(storageKey, key);
      else window.localStorage.removeItem(storageKey);
    } catch {
      const error = key && remember
        ? 'Penyimpanan browser tidak tersedia. Key aktif untuk sesi ini.'
        : 'Key lama tidak bisa dihapus dari penyimpanan. Kamu bisa menghapus data situs melalui pengaturan browser.';
      setTemporary({ storageKey, key, error });
      return false;
    }

    setTemporary(key && !remember ? { storageKey, key } : null);
    window.dispatchEvent(new Event(changedEvent));
    return true;
  }

  return {
    key: current?.key ?? savedKey,
    saved: !current && Boolean(savedKey),
    error: current?.error,
    configure,
    clearTemporary: () => setTemporary(null),
  };
}
