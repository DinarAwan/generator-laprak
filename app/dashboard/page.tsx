'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import LiveCanvas from '@/components/LiveCanvas';
import FormPanel from '@/components/FormPanel';
import DashboardGuide from '@/components/DashboardGuide';
import PaymentModal from '@/components/PaymentModal';
import { AiModuleMenu, GeminiKeyMenu } from '@/components/ReportAiControls';
import type { GeminiKeyMenuHandle } from '@/components/ReportAiControls';
import { createInitialFormData } from '@/lib/types';
import type { FormData as LaprakFormData } from '@/lib/types';
import { useDashboardTheme } from '@/lib/dashboardTheme';
import { useGeminiCredential } from '@/lib/useGeminiCredential';
import { Download, LogOut, Crown, FileText, Loader2, Moon, PenLine, Sparkles, Sun } from 'lucide-react';
import { exportToWord } from '@/lib/exportToWord';
import Image from 'next/image';
import './dashboard.css';

const MODE_TRANSITION_MS = 680;
const MODE_SWITCH_MS = 190;

export default function DashboardPage() {
  const { user, profile, loading, signOut } = useAuth();
  const [theme, setTheme] = useDashboardTheme();
  const credential = useGeminiCredential(user?.id);
  const router = useRouter();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [draft, setDraft] = useState<LaprakFormData>(() => createInitialFormData('', ''));
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [hasEdited, setHasEdited] = useState(false);
  const [hasEditedName, setHasEditedName] = useState(false);
  const [aiMode, setAiMode] = useState(true);
  const [modeTransition, setModeTransition] = useState<'ai' | 'manual' | null>(null);
  const [moduleSelection, setModuleSelection] = useState<{ userId: string; file: File } | null>(null);
  const keyMenu = useRef<GeminiKeyMenuHandle>(null);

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
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setAiMode((current) => !current);
      return;
    }
    setModeTransition(aiMode ? 'manual' : 'ai');
  }

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!hasEdited) return;

    const confirmLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };

    window.addEventListener('beforeunload', confirmLeaving);
    return () => window.removeEventListener('beforeunload', confirmLeaving);
  }, [hasEdited]);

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
      nim: profile?.nim ?? '',
    },
  };

  const updateFormData = (next: LaprakFormData) => {
    if (next.cover.nama !== formData.cover.nama) setHasEditedName(true);
    setDraft(next);
    setHasEdited(true);
  };

  const isPremium = profile?.status_langganan === 'premium';
  const isDark = theme === 'dark';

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

  if (loading) {
    return (
      <div data-theme={theme} className="dashboard h-screen flex items-center justify-center bg-gray-50">
        <div className="dashboard-chrome flex flex-col items-center gap-3">
          <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full" />
          <p className="text-sm text-gray-400">Memuat...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  const aiKey = credential.key;
  const aiModule = moduleSelection?.userId === user.id ? moduleSelection.file : null;

  return (
    <div data-theme={theme} className="dashboard h-screen flex flex-col overflow-hidden bg-gray-100">
      {/* Top Bar */}
      <header className="dashboard-chrome dashboard-surface flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-2 py-2 sm:h-14 sm:flex-nowrap sm:px-5 sm:py-0 no-print z-10">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 shrink-0 items-center justify-center">
            <Image
              src="/uad.png"
              alt="Auto-Laprak Logo"
              width={16}
              height={16}
              className="w-8 h-8"
            />
          </div>
          <h1 className="truncate text-sm font-bold text-gray-800">Laporan Praktikum UAD</h1>
          {isPremium && (
            <span className="flex items-center gap-1 px-2 py-0.5 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200 rounded-full text-xs font-medium text-amber-700">
              <Crown className="w-3 h-3" />
              Premium
            </span>
          )}
        </div>

        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1 sm:shrink-0 sm:flex-nowrap sm:gap-3">
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {aiMode && <AiModuleMenu
              file={aiModule}
              onChange={(file) => setModuleSelection(file ? { userId: user.id, file } : null)}
            />}
            {aiMode && <GeminiKeyMenu
              key={user.id}
              ref={keyMenu}
              hasKey={Boolean(aiKey)}
              saved={credential.saved}
              storageError={credential.error}
              onConfigure={credential.configure}
            />}
            <button
              type="button"
              role="switch"
              aria-label="Mode AI"
              aria-checked={aiMode}
              aria-disabled={Boolean(modeTransition)}
              onClick={toggleMode}
              className="inline-flex gap-0.5 rounded-full border border-gray-200 bg-gray-100 p-0.5 text-xs font-semibold text-gray-600 focus-visible:outline-blue-500"
            >
              <span className={`rounded-full px-2 py-1 ${aiMode ? '' : 'dashboard-surface text-gray-900 shadow-sm'}`}>Manual</span>
              <span className={`rounded-full px-2 py-1 ${aiMode ? 'bg-purple-100 text-purple-700' : ''}`}>AI</span>
            </button>
          </div>

          <button
            type="button"
            role="switch"
            aria-label="Tema gelap"
            aria-checked={isDark}
            title={isDark ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="relative inline-grid h-8 w-14 grid-cols-2 place-items-center rounded-full border border-gray-200 bg-gray-100 text-gray-500 hover:border-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
          >
            <span
              aria-hidden="true"
              className={`absolute top-1/2 left-px size-6 -translate-y-1/2 rounded-full border border-gray-200 dashboard-surface shadow-sm transition-transform motion-reduce:transition-none ${isDark ? 'translate-x-7' : ''}`}
            />
            <Sun aria-hidden="true" className={`relative size-4 ${isDark ? '' : 'text-amber-700'}`} />
            <Moon aria-hidden="true" className={`relative size-4 ${isDark ? 'text-blue-500' : ''}`} />
          </button>

          <DashboardGuide key={user.id} userId={user.id} />

          <button
            onClick={handleDownloadWord}
            disabled={isExportingWord}
            aria-label="Unduh Word"
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.97] dashboard-surface border border-gray-200 text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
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
            className="flex items-center gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-sm font-semibold transition-all active:scale-[0.97] bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Unduh PDF</span>
          </button>

          <div className="hidden sm:block w-px h-6 bg-gray-200" />

          <div className="flex items-center gap-2">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-medium text-gray-700">
                {profile?.nama_lengkap || user.email}
              </p>
              <p className="text-[10px] text-gray-400">{profile?.nim}</p>
            </div>
            <button
              onClick={() => { credential.clearTemporary(); setModuleSelection(null); void signOut(); }}
              className="p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Split Screen */}
      <div className="flex flex-1 overflow-hidden">
        {/* Panel Kiri — Live Canvas (60%) */}
        <div className="dashboard-desk w-[60%] bg-gray-100 overflow-y-auto p-8 flex justify-center no-print-hide">
          <div className="a4-wrapper">
            <LiveCanvas data={formData} />
          </div>
        </div>

        {/* Divider */}
        <div className="dashboard-chrome w-px bg-gray-200 shrink-0 no-print" />

        {/* Panel Kanan — Form Workspace (40%) */}
        <div className="dashboard-chrome w-[40%] dashboard-surface overflow-hidden no-print flex flex-col">
          {hasEdited && (
            <p className="shrink-0 bg-amber-50 px-4 py-2 text-xs text-amber-900" role="status">
              Draf belum disimpan. Jika halaman dimuat ulang, Anda harus mengisi laporan dari awal.
            </p>
          )}
          <div className="min-h-0 flex-1">
            <FormPanel
              key={user.id}
              data={formData}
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
        </div>
      </div>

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
