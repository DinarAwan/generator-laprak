'use client';

import { useState, useEffect, useRef } from 'react';
import type { TouchEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import DashboardPreview from '@/components/DashboardPreview';
import FormPanel, { reportTabs } from '@/components/FormPanel';
import type { ReportTabId } from '@/components/FormPanel';
import DashboardGuide from '@/components/DashboardGuide';
import type { DashboardGuideHandle } from '@/components/DashboardGuide';
import PaymentModal from '@/components/PaymentModal';
import AiModuleMenu from '@/components/AiModuleMenu';
import AiSetupAnchor from '@/components/AiSetupAnchor';
import { GeminiKeyMenu } from '@/components/ReportAiControls';
import type { GeminiKeyMenuHandle } from '@/components/ReportAiControls';
import { createInitialFormData } from '@/lib/types';
import type { FormData as LaprakFormData } from '@/lib/types';
import { useDashboardTheme } from '@/lib/dashboardTheme';
import { useGeminiCredential } from '@/lib/useGeminiCredential';
import { BookOpen, ChevronDown, Download, Eye, LogOut, Crown, FilePlus2, FileText, Loader2, Moon, PenLine, Sparkles, Sun, X } from 'lucide-react';
import { exportToWord } from '@/lib/exportToWord';
import Image from 'next/image';
import './dashboard.css';

const MODE_TRANSITION_MS = 680;
const MODE_SWITCH_MS = 190;
// The navbar crops the transparent edges and scales the logo up inside its square slot.
const NAVBAR_LOGO_SOURCE_SIZE = '64px';

export default function DashboardPage() {
  const { user, profile, loading, sessionError, retrySession, signOut } = useAuth();
  const [theme, setTheme] = useDashboardTheme();
  const credential = useGeminiCredential(user?.id);
  const router = useRouter();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [draft, setDraft] = useState<LaprakFormData>(() => createInitialFormData('', ''));
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [hasEdited, setHasEdited] = useState(false);
  const [hasEditedName, setHasEditedName] = useState(false);
  const [hasEditedNim, setHasEditedNim] = useState(false);
  const [aiMode, setAiMode] = useState(true);
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [activeTab, setActiveTab] = useState<ReportTabId>('cover');
  const [requestedTab, setRequestedTab] = useState<ReportTabId | null>(null);
  const [modeTransition, setModeTransition] = useState<'ai' | 'manual' | null>(null);
  const [moduleSelection, setModuleSelection] = useState<{ userId: string; file: File } | null>(null);
  const keyMenu = useRef<GeminiKeyMenuHandle>(null);
  const guide = useRef<DashboardGuideHandle>(null);
  const settingsMenu = useRef<HTMLDialogElement>(null);
  const dashboard = useRef<HTMLDivElement>(null);
  const downloadDialog = useRef<HTMLDialogElement>(null);
  const newReportDialog = useRef<HTMLDialogElement>(null);
  const intentionalReload = useRef(false);
  const setupTrigger = useRef<HTMLElement | null>(null);
  const refreshSwipe = useRef<{ identifier: number; x: number; y: number; scrollArea: Element } | null>(null);
  const dashboardReady = !loading && Boolean(user);
  const aiKey = credential.key;
  const aiModule = moduleSelection?.userId === user?.id ? moduleSelection?.file ?? null : null;
  const setupTarget = requestedTab && aiMode ? !aiKey ? 'key' : !aiModule ? 'module' : null : null;

  useEffect(() => {
    const element = dashboard.current;
    const viewport = window.visualViewport;
    if (!dashboardReady || !element || !viewport) return;

    const syncHeight = () => {
      const heightDifference = window.innerHeight - viewport.height;
      const isUnzoomed = Math.abs(viewport.scale - 1) < 0.01;
      const editing = document.activeElement?.matches('#dashboard-editor input, #dashboard-editor textarea');
      element.toggleAttribute('data-keyboard-open', Boolean(editing && isUnzoomed && heightDifference > 100));
      if (isUnzoomed && heightDifference > 4) {
        element.style.setProperty('--dashboard-visible-height', `${viewport.height}px`);
      } else {
        element.style.removeProperty('--dashboard-visible-height');
      }
    };

    syncHeight();
    viewport.addEventListener('resize', syncHeight);
    return () => {
      viewport.removeEventListener('resize', syncHeight);
      element.removeAttribute('data-keyboard-open');
      element.style.removeProperty('--dashboard-visible-height');
    };
  }, [dashboardReady]);

  useEffect(() => {
    if (!modeTransition) return;
    const switchMode = window.setTimeout(() => setAiMode(modeTransition === 'ai'), MODE_SWITCH_MS);
    const finish = window.setTimeout(() => setModeTransition(null), MODE_TRANSITION_MS);
    return () => {
      window.clearTimeout(switchMode);
      window.clearTimeout(finish);
    };
  }, [modeTransition]);

  function toggleMode() {
    if (modeTransition) return;
    setRequestedTab(null);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAiMode((current) => !current);
      return;
    }
    setModeTransition(aiMode ? 'manual' : 'ai');
  }

  useEffect(() => {
    if (!requestedTab || !aiMode || !aiKey || !aiModule) return;
    const frame = requestAnimationFrame(() => {
      setActiveTab(requestedTab);
      setMobileView('editor');
      setRequestedTab(null);
      setupTrigger.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [requestedTab, aiMode, aiKey, aiModule]);

  function selectTab(tab: ReportTabId, trigger: HTMLElement) {
    if (aiMode && (!aiKey || !aiModule)) {
      setupTrigger.current = trigger;
      setRequestedTab(tab);
      return;
    }
    setActiveTab(tab);
    setMobileView('editor');
  }

  function dismissSetup() {
    setRequestedTab(null);
    requestAnimationFrame(() => setupTrigger.current?.focus());
  }

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !user && !sessionError) {
      router.replace('/login');
    }
  }, [user, loading, sessionError, router]);

  useEffect(() => {
    if (!hasEdited) return;

    const confirmLeaving = (event: BeforeUnloadEvent) => {
      if (intentionalReload.current) return;
      event.preventDefault();
      event.returnValue = true;
    };

    window.addEventListener('beforeunload', confirmLeaving);
    return () => window.removeEventListener('beforeunload', confirmLeaving);
  }, [hasEdited]);

  function reloadReport() {
    intentionalReload.current = true;
    window.location.reload();
  }

  function requestNewReport() {
    if (hasEdited) newReportDialog.current?.showModal();
    else reloadReport();
  }

  function startRefreshSwipe(event: TouchEvent<HTMLDivElement>) {
    refreshSwipe.current = null;
    if (setupTarget || modeTransition || event.touches.length !== 1 || !window.matchMedia('(width < 64rem)').matches ||
        !(event.target instanceof Element) || event.target.closest('input, textarea, select, [contenteditable]') ||
        event.currentTarget.querySelector('dialog[open]')) return;

    const scrollArea = event.target.closest('.dashboard-desk, .dashboard-editor-scroll') ??
      event.currentTarget.querySelector(mobileView === 'preview' ? '.dashboard-desk' : '.dashboard-editor-scroll');
    if (!scrollArea || scrollArea.scrollTop > 1) return;
    const { identifier, clientX: x, clientY: y } = event.touches[0];
    refreshSwipe.current = { identifier, x, y, scrollArea };
  }

  function finishRefreshSwipe(event: TouchEvent<HTMLDivElement>) {
    const start = refreshSwipe.current;
    refreshSwipe.current = null;
    if (!start || event.touches.length || start.scrollArea.scrollTop > 1) return;
    const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === start.identifier);
    if (!touch) return;
    const distance = touch.clientY - start.y;
    if (distance >= 90 && distance > 1.5 * Math.abs(touch.clientX - start.x)) requestNewReport();
  }

  const sheetUrl = draft.preTestSheet?.url;
  useEffect(() => {
    if (!sheetUrl) return;
    return () => URL.revokeObjectURL(sheetUrl);
  }, [sheetUrl]);

  const formData = {
    ...draft,
    cover: {
      ...draft.cover,
      nama: hasEditedName ? draft.cover.nama : profile?.nama_lengkap ?? '',
      nim: hasEditedNim ? draft.cover.nim : profile?.nim ?? '',
    },
  };

  const updateFormData = (next: LaprakFormData) => {
    if (next.cover.nama !== formData.cover.nama) setHasEditedName(true);
    if (next.cover.nim !== formData.cover.nim) setHasEditedNim(true);
    setDraft(next);
    setHasEdited(true);
  };

  const isPremium = profile?.status_langganan === 'premium';
  const isDark = theme === 'dark';
  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');

  async function handleSignOut() {
    settingsMenu.current?.close();
    if (await signOut()) {
      credential.clearTemporary();
      setModuleSelection(null);
    }
  }

  const handleDownloadPDF = () => {
    window.print();
  };

  const handleDownloadWord = async () => {
    try {
      setIsExportingWord(true);
      await exportToWord(formData);
    } catch (err) {
      console.error("Gagal ekspor word:", err);
      alert("Terjadi kesalahan saat mengekspor ke Word.");
    } finally {
      setIsExportingWord(false);
    }
  };

  if (loading || (!user && sessionError)) {
    return (
      <div data-theme={theme} className="dashboard dashboard-frame flex items-center justify-center bg-gray-50">
        <div className="dashboard-chrome flex flex-col items-center gap-3 px-5 text-center">
          {loading ? (
            <>
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
              <p role="status" className="text-sm text-gray-600">Memuat...</p>
            </>
          ) : (
            <>
              <p role="alert" className="text-sm text-gray-700">{sessionError}</p>
              <button type="button" onClick={() => void retrySession()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Coba lagi</button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div ref={dashboard} data-theme={theme} data-mobile-view={mobileView} onTouchStart={startRefreshSwipe} onTouchEnd={finishRefreshSwipe} onTouchCancel={() => { refreshSwipe.current = null; }} className="dashboard dashboard-frame flex flex-col overflow-hidden bg-gray-100">
      <dialog ref={newReportDialog} aria-labelledby="new-report-title" className="dashboard-chrome dashboard-surface no-print m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-gray-200 p-5 text-gray-900 shadow-xl backdrop:bg-black/50">
        <h2 id="new-report-title" className="text-base font-semibold">Mulai laporan baru?</h2>
        <p className="mt-2 text-sm text-gray-600">Isi draf dan lampiran saat ini akan dihapus. Unduh laporan terlebih dahulu jika ingin menyimpannya.</p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus onClick={() => newReportDialog.current?.close()} className="min-h-10 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100">Batal</button>
          <button type="button" onClick={reloadReport} className="min-h-10 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700">Mulai laporan baru</button>
        </div>
      </dialog>
      {/* Top Bar */}
      <header className={`dashboard-header dashboard-chrome dashboard-surface no-print ${setupTarget ? 'z-40' : 'z-10'} flex shrink-0 items-center justify-between gap-1 border-b border-gray-200 py-1 lg:min-h-14 lg:gap-3 lg:px-5`}>
        {setupTarget && <div aria-hidden="true" onClick={dismissSetup} className="fixed inset-0 z-10 bg-black/40 backdrop-blur-[2px]" />}
        <div inert={Boolean(setupTarget)} className="flex min-w-0 items-center gap-1.5 sm:gap-2 lg:mr-auto">
          <button
            type="button"
            aria-label="Menu Auto-Laprak"
            aria-haspopup="dialog"
            title="Menu Auto-Laprak"
            onClick={() => settingsMenu.current?.showModal()}
            className="relative grid size-11 shrink-0 place-items-center rounded-lg hover:bg-gray-100 focus-visible:outline-blue-500 lg:hidden"
          >
            <span className="relative block size-[30px]">
              <Image src="/laprakin.png" alt="" fill sizes={NAVBAR_LOGO_SOURCE_SIZE} className="scale-125 object-cover" />
            </span>
            <ChevronDown aria-hidden="true" className="dashboard-surface absolute bottom-0.5 right-0.5 size-3.5 rounded-full border border-gray-200 text-gray-700" />
          </button>
          <div className="relative hidden size-8 shrink-0 lg:block">
            <Image
              src="/laprakin.png"
              alt="Logo Laprakin"
              fill
              sizes={NAVBAR_LOGO_SOURCE_SIZE}
              className="scale-125 object-cover"
            />
          </div>
          <h1 className="sr-only truncate text-sm font-bold text-gray-800 min-[420px]:not-sr-only">
            <span className="sm:hidden">Auto-Laprak</span>
            <span className="hidden sm:inline">Laporan Praktikum UAD</span>
          </h1>
          {isPremium && (
            <span className="hidden items-center gap-1 px-2 py-0.5 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-full text-xs font-medium text-amber-700 xl:flex">
              <Crown className="w-3 h-3" />
              Premium
            </span>
          )}
        </div>

        <dialog
          ref={settingsMenu}
          inert={Boolean(setupTarget)}
          aria-labelledby="dashboard-menu-title"
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
          }}
          className="dashboard-surface fixed left-3 top-14 m-0 max-h-[calc(100dvh-4rem)] w-[calc(100%-1.5rem)] max-w-72 overflow-y-auto rounded-xl border border-gray-200 p-2 text-gray-900 shadow-xl backdrop:bg-black/35"
        >
          <div className="flex min-w-0 items-center justify-between gap-2 px-2">
            <h2 id="dashboard-menu-title" className="truncate text-sm font-semibold">{profile?.nama_lengkap || user.email}</h2>
            <button type="button" aria-label="Tutup menu" onClick={() => settingsMenu.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-gray-100">
              <X aria-hidden="true" className="size-4" />
            </button>
          </div>
          <button type="button" role="switch" aria-label="Tema gelap" aria-checked={isDark} onClick={toggleTheme} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
            {isDark ? <Moon aria-hidden="true" className="size-4" /> : <Sun aria-hidden="true" className="size-4" />}
            Tema gelap <span aria-hidden="true" className="ml-auto text-xs text-gray-600">{isDark ? 'Aktif' : 'Nonaktif'}</span>
          </button>
          <button type="button" aria-haspopup="dialog" onClick={() => { settingsMenu.current?.close(); guide.current?.open(); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100">
            <BookOpen aria-hidden="true" className="size-4" /> Panduan penggunaan
          </button>
          <button type="button" onClick={handleSignOut} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-medium text-red-600 hover:bg-red-50">
            <LogOut aria-hidden="true" className="size-4" /> Keluar
          </button>
        </dialog>

          <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0 lg:gap-3">
            {aiMode && (
              <AiSetupAnchor active={setupTarget === 'module'} blocked={setupTarget === 'key'} message="Pilih modul PDF praktikum di sini." onDismiss={dismissSetup}>
                <AiModuleMenu
                  key={`module-${user.id}`}
                  file={aiModule}
                  onChange={(file) => setModuleSelection(file ? { userId: user.id, file } : null)}
                />
              </AiSetupAnchor>
            )}
            {aiMode && (
              <AiSetupAnchor active={setupTarget === 'key'} blocked={setupTarget === 'module'} message="Masukkan API key Gemini di sini." onDismiss={dismissSetup}>
                <GeminiKeyMenu
                  key={user.id}
                  ref={keyMenu}
                  hasKey={Boolean(aiKey)}
                  saved={credential.saved}
                  storageError={credential.error}
                  onConfigure={credential.configure}
                />
              </AiSetupAnchor>
            )}
            <button
              inert={Boolean(setupTarget)}
              type="button"
              role="switch"
              aria-label="Mode AI"
              aria-checked={aiMode}
              aria-disabled={Boolean(modeTransition)}
              onClick={toggleMode}
              className="inline-flex min-h-11 shrink-0 items-center gap-0.5 rounded-full border border-gray-200 bg-gray-100 p-0.5 text-xs font-semibold text-gray-600 focus-visible:outline-blue-500 lg:min-h-0"
            >
              <span className={`rounded-full px-2 py-1 ${aiMode ? '' : 'dashboard-surface text-gray-900 shadow-sm'}`}>Manual</span>
              <span className={`rounded-full px-2 py-1 ${aiMode ? 'bg-purple-100 text-purple-700' : ''}`}>AI</span>
            </button>
          </div>

        <div inert={Boolean(setupTarget)} className="flex shrink-0 items-center justify-end gap-1 lg:gap-3">
          <button
            type="button"
            role="switch"
            aria-label="Tema gelap"
            aria-checked={isDark}
            title={isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
            onClick={toggleTheme}
            className="relative hidden h-8 w-14 grid-cols-2 place-items-center rounded-full border border-gray-200 bg-gray-100 text-gray-500 hover:border-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 lg:inline-grid"
          >
            <span
              aria-hidden="true"
              className={`absolute top-1/2 left-px hidden size-6 -translate-y-1/2 rounded-full border border-gray-200 dashboard-surface shadow-sm transition-transform motion-reduce:transition-none lg:block ${isDark ? 'translate-x-7' : ''}`}
            />
            <Sun aria-hidden="true" className={`relative size-4 ${isDark ? 'hidden lg:block' : 'text-amber-700'}`} />
            <Moon aria-hidden="true" className={`relative size-4 ${isDark ? 'text-blue-500' : 'hidden lg:block'}`} />
          </button>

          <DashboardGuide key={user.id} ref={guide} userId={user.id} />

          <button type="button" aria-label="Laporan baru" title="Laporan baru" onClick={requestNewReport} className="hidden h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 focus-visible:outline-blue-500 lg:inline-flex">
            <FilePlus2 aria-hidden="true" className="size-4" />
            <span className="hidden xl:inline">Laporan baru</span>
          </button>

          <button type="button" aria-label="Unduh" title="Unduh laporan" aria-haspopup="dialog" onClick={() => downloadDialog.current?.showModal()} className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 lg:hidden">
            <Download aria-hidden="true" className="size-[18px]" />
          </button>
          <dialog ref={downloadDialog} aria-labelledby="dashboard-download-title" className="dashboard-surface m-auto w-[calc(100%-2rem)] max-w-sm space-y-3 rounded-2xl border border-gray-200 p-4 text-gray-900 shadow-xl backdrop:bg-black/60">
            <div className="flex items-center justify-between gap-2">
              <h2 id="dashboard-download-title" className="text-base font-semibold">Unduh laporan</h2>
              <button type="button" aria-label="Tutup pilihan unduh" onClick={() => downloadDialog.current?.close()} className="grid size-11 place-items-center rounded-lg text-gray-600 hover:bg-gray-100">
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <button type="button" onClick={() => { downloadDialog.current?.close(); handleDownloadPDF(); }} className="flex min-h-12 w-full items-center gap-2 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700">
              <Download aria-hidden="true" className="size-4" /> Unduh PDF
            </button>
            <button type="button" disabled={isExportingWord} onClick={() => { downloadDialog.current?.close(); void handleDownloadWord(); }} className="flex min-h-12 w-full items-center gap-2 rounded-lg border border-gray-200 px-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50">
              <FileText aria-hidden="true" className="size-4" /> {isExportingWord ? 'Menyiapkan Word…' : 'Unduh Word'}
            </button>
          </dialog>

          <button
            onClick={handleDownloadWord}
            disabled={isExportingWord}
            aria-label="Unduh Word"
            className="hidden items-center gap-2 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.97] dashboard-surface border border-gray-200 text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50 lg:flex xl:px-4"
          >
            {isExportingWord ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4 text-blue-500" />
            )}
            <span className="hidden sm:inline">Unduh Word</span>
          </button>

          <button
            onClick={handleDownloadPDF}
            aria-label="Unduh PDF"
            className="hidden items-center gap-2 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.97] bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 lg:flex xl:px-4"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Unduh PDF</span>
          </button>

        </div>

          <div inert={Boolean(setupTarget)} className="hidden min-w-0 items-center justify-end gap-2 border-l border-gray-200 pl-2 lg:flex">
            <div className="hidden min-w-0 text-right lg:block xl:max-w-40 lg:max-w-28">
              <p className="truncate text-xs font-medium text-gray-700">
                {profile?.nama_lengkap || user.email}
              </p>
              <p className="text-[10px] text-gray-400">{profile?.nim}</p>
            </div>
            <button
              onClick={handleSignOut}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-red-50 hover:text-red-500 transition-colors lg:size-8"
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
      </header>

      <div inert={Boolean(setupTarget)} className="dashboard-view-picker dashboard-chrome dashboard-surface no-print grid shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5 border-b border-gray-200 px-3 py-1.5 sm:gap-2 lg:hidden">
        <div role="group" aria-label="Tampilan laporan" className="grid grid-cols-[0.8fr_1.2fr] gap-0.5 rounded-xl bg-gray-100 p-0.5">
          <button type="button" aria-label="Edit laporan" aria-pressed={mobileView === 'editor'} aria-controls="dashboard-editor" onClick={() => setMobileView('editor')} className="dashboard-view-button flex min-h-10 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold text-gray-600">
            <PenLine aria-hidden="true" className="hidden size-3.5 shrink-0 min-[360px]:block" /> Edit
          </button>
          <button type="button" aria-pressed={mobileView === 'preview'} aria-controls="dashboard-preview" onClick={() => setMobileView('preview')} className="dashboard-view-button flex min-h-10 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold text-gray-600">
            <Eye aria-hidden="true" className="hidden size-3.5 shrink-0 min-[360px]:block" /> Pratinjau
          </button>
        </div>
        <select
          aria-label="Bagian laporan"
          aria-controls="dashboard-editor"
          value={activeTab}
          onChange={(event) => selectTab(event.target.value as ReportTabId, event.currentTarget)}
          className="dashboard-surface h-11 w-full min-w-0 rounded-lg border border-gray-200 px-2 text-base font-medium text-gray-800"
        >
          {reportTabs.map(({ id, label }) => <option key={id} value={id}>{id === 'daftar' ? 'Daftar Isi' : label}</option>)}
        </select>
        <button type="button" aria-label="Laporan baru" title="Laporan baru" onClick={requestNewReport} className="grid size-11 place-items-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 focus-visible:outline-blue-500">
          <FilePlus2 aria-hidden="true" className="size-[18px]" />
        </button>
      </div>

      <main inert={Boolean(setupTarget)} className="dashboard-workspace min-h-0 flex-1 overflow-hidden">
        <section id="dashboard-preview" aria-label="Pratinjau laporan" className="dashboard-preview flex min-h-0 min-w-0 flex-col">
          <DashboardPreview data={formData} />
        </section>

        <section id="dashboard-editor" aria-label="Editor laporan" className="dashboard-editor dashboard-chrome dashboard-surface no-print flex min-h-0 min-w-0 flex-col overflow-hidden lg:border-l lg:border-gray-200">
          {sessionError && <p role="alert" className="shrink-0 bg-red-50 px-3 py-1.5 text-xs text-red-600">{sessionError}</p>}
          {hasEdited && (
            <p className="shrink-0 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 lg:px-4 lg:py-2" role="status">
              Draf belum disimpan. Jangan muat ulang halaman.
            </p>
          )}
          <div className="min-h-0 flex-1">
            <FormPanel
              key={user.id}
              data={formData}
              activeTab={activeTab}
              onTabChange={selectTab}
              onChange={updateFormData}
              aiMode={aiMode}
              aiKey={aiKey}
              aiModule={aiModule}
              onChangeAiKey={() => keyMenu.current?.changeKey()}
              updateDraft={(update) => {
                setDraft(update);
                setHasEdited(true);
              }}
            />
          </div>
        </section>
      </main>

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
      />
      {modeTransition && (
        <div
          aria-hidden="true"
          data-mode={modeTransition}
          className="dashboard-mode-transition no-print"
          style={{ animationDuration: `${MODE_TRANSITION_MS}ms` }}
        >
          <div className="dashboard-mode-transition-label">
            <span className="dashboard-mode-transition-icon">
              {modeTransition === 'ai' ? <Sparkles /> : <PenLine />}
            </span>
            <span>{modeTransition === 'ai' ? 'Mode AI' : 'Mode Manual'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
