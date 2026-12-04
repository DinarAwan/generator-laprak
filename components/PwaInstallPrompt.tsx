'use client';

import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { useDashboardTheme } from '@/lib/dashboardTheme';
import iconPack from '@/public/pwa/favicon-for-app/manifest.json';

interface BrowserInstallEvent extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type ManualInstall = 'ios' | 'android' | 'desktop';
const offerKey = 'auto-laprak-pwa-install-offered';
const dismissedKey = 'auto-laprak-pwa-install-dismissed';
let offeredThisVisit = false;

function alreadyOffered() {
  try {
    return offeredThisVisit || localStorage.getItem(offerKey) === '1' || localStorage.getItem(dismissedKey) === '1';
  } catch {
    return offeredThisVisit;
  }
}

function rememberOffer() {
  offeredThisVisit = true;
  try {
    localStorage.setItem(offerKey, '1');
  } catch {
    // Keep the offer dismissed for this visit when browser storage is blocked.
  }
}

const installSteps: Record<ManualInstall, string> = {
  ios: `Buka ${iconPack.short_name} di Safari. Ketuk Bagikan, lalu pilih Tambahkan ke Layar Utama. Aktifkan Buka sebagai App Web jika tersedia, lalu ketuk Tambah.`,
  android: `Buka ${iconPack.short_name} di Chrome. Ketuk menu ⋮, pilih Tambahkan ke layar utama, lalu pilih Instal jika tersedia.`,
  desktop: `Buka menu browser atau ikon instal di bilah alamat, lalu pilih Instal ${iconPack.short_name}.`,
};

function mobileInstallMethod(): ManualInstall | null {
  const { userAgent, maxTouchPoints } = navigator;
  if (/iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  return /Android/i.test(userAgent) ? 'android' : null;
}

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export default function PwaInstallPrompt() {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const [browserPrompt, setBrowserPrompt] = useState<BrowserInstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (!window.isSecureContext) return;
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      if (!isInstalled()) setBrowserPrompt(event as BrowserInstallEvent);
    };
    const onInstalled = () => {
      rememberOffer();
      setInstalled(true);
      setBrowserPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return pathname === '/login' && !loading && !user && !installed
    ? <InstallOffer browserPrompt={browserPrompt} /> : null;
}

function InstallOffer({ browserPrompt }: { browserPrompt: BrowserInstallEvent | null }) {
  const [theme] = useDashboardTheme();
  const [method, setMethod] = useState<'browser' | ManualInstall | null>(null);
  const [showSteps, setShowSteps] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const opened = useRef(false);
  const dismissed = useRef(false);

  useEffect(() => {
    if (showSteps || prompting || !window.isSecureContext || isInstalled() || (!opened.current && alreadyOffered())) return;
    const available = browserPrompt ? 'browser' : mobileInstallMethod();
    if (!available) return;
    const timer = window.setTimeout(() => {
      if (dismissed.current || isInstalled() || (!opened.current && alreadyOffered())) return;
      opened.current = true;
      rememberOffer();
      setMethod(available);
    }, browserPrompt ? 0 : 1500);
    return () => window.clearTimeout(timer);
  }, [browserPrompt, showSteps, prompting]);

  function dismiss() {
    dismissed.current = true;
    setMethod(null);
  }

  async function install() {
    const event = method === 'browser' ? browserPrompt : null;
    if (!event) {
      setShowSteps(true);
      return;
    }

    setPrompting(true);
    try {
      await event.prompt();
      await event.userChoice;
      dismiss();
    } catch {
      setMethod(mobileInstallMethod() ?? 'desktop');
      setShowSteps(true);
    } finally {
      setPrompting(false);
    }
  }

  if (!method) return null;
  const instructions = showSteps && method !== 'browser' ? installSteps[method] : '';

  return (
    <aside
      data-theme={theme}
      aria-labelledby="pwa-install-title"
      className="pwa-install no-print fixed inset-x-3 z-[70] mx-auto w-auto max-w-sm overflow-y-auto rounded-2xl border border-gray-200 bg-white p-4 text-gray-900 shadow-xl data-[theme=dark]:border-zinc-700 data-[theme=dark]:bg-zinc-900 data-[theme=dark]:text-zinc-50 sm:right-5 sm:left-auto sm:mx-0 sm:w-88"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 data-[theme=dark]:bg-blue-950 data-[theme=dark]:text-blue-300" data-theme={theme}>
          <Download aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="pwa-install-title" className="py-1 text-sm font-semibold leading-snug">
            {instructions ? `Cara instal ${iconPack.short_name}` : 'Pengen instal tools ini sebagai aplikasi?'}
          </h2>
          {instructions && <p className="mt-1 text-sm leading-relaxed" aria-live="polite">{instructions}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={dismiss} disabled={prompting} className="min-h-11 rounded-lg border border-gray-300 px-4 text-sm font-semibold disabled:opacity-50">
          {instructions ? 'Mengerti' : 'Tidak'}
        </button>
        {!instructions && (
          <button type="button" onClick={install} disabled={prompting} className="min-h-11 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {prompting ? 'Membuka…' : 'Ya'}
          </button>
        )}
      </div>
    </aside>
  );
}
