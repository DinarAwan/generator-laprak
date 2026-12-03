'use client';

import { useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Check, KeyRound, Sparkles, X } from 'lucide-react';
import { isGeminiKey, normalizeGeminiKey, REPORT_IMAGE_ACCEPT, toReportImage } from '@/lib/reportAi';

export function AiButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500 bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </button>
  );
}

export function AiImagePicker({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [hasUnsupported, setHasUnsupported] = useState(false);
  return (
    <div>
      <label className="block text-xs font-medium text-gray-700">
        Tambah beberapa screenshot
        <input
          type="file"
          accept={REPORT_IMAGE_ACCEPT}
          multiple
          className="mt-1 block w-full text-xs"
          onChange={(event) => {
            const chosen = Array.from(event.target.files ?? []);
            const supported = chosen.map(toReportImage).filter((file) => file !== null);
            event.target.value = '';
            setHasUnsupported(supported.length !== chosen.length);
            if (supported.length) onFiles(supported);
          }}
        />
      </label>
      {hasUnsupported && <p role="alert" className="mt-1 text-xs text-red-600">Pilih screenshot dalam format PNG atau JPEG.</p>}
    </div>
  );
}

export interface GeminiKeyMenuHandle {
  changeKey: () => void;
}

interface GeminiKeyMenuProps {
  hasKey: boolean;
  saved: boolean;
  storageError?: string;
  onConfigure: (key: string, remember: boolean) => boolean;
  ref?: Ref<GeminiKeyMenuHandle>;
}

export function GeminiKeyMenu({ hasKey, saved, storageError, onConfigure, ref }: GeminiKeyMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [invalidKey, setInvalidKey] = useState(false);
  const [remember, setRemember] = useState(true);
  useImperativeHandle(ref, () => ({
    changeKey() {
      if (!dialog.current || dialog.current.open) return;
      setEditing(hasKey);
      setRemember(!hasKey || saved);
      dialog.current.showModal();
    },
  }), [hasKey, saved]);

  const reset = () => {
    setEditing(false);
    setValue('');
    setInvalidKey(false);
    setRemember(true);
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={hasKey ? 'Pengaturan API Gemini' : 'Masukkan API Gemini'}
        title={hasKey ? 'Pengaturan API Gemini' : 'Masukkan API Gemini'}
        onClick={() => {
          setRemember(!hasKey || saved);
          dialog.current?.showModal();
        }}
        className="relative inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-purple-50 text-xs font-semibold text-purple-700 hover:bg-purple-100 focus-visible:outline-purple-500 lg:h-8 lg:w-auto lg:px-2"
      >
        <KeyRound className={`size-4 ${hasKey ? 'lg:hidden' : ''}`} aria-hidden="true" />
        {hasKey && <Check className="absolute bottom-1 right-1 size-2.5 lg:static lg:size-4" aria-hidden="true" />}
        <span className="hidden lg:inline">{hasKey ? 'API Gemini' : 'Masukkan API'}</span>
      </button>
      <dialog
        ref={dialog}
        onClose={reset}
        aria-labelledby="gemini-key-title"
        className="dashboard-surface m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-2xl border border-gray-200 p-5 text-gray-900 shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="gemini-key-title" className="text-base font-semibold">API Gemini</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Tutup pengaturan API Gemini" className="rounded p-1.5 text-gray-600 hover:bg-gray-100">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        {!hasKey || editing ? (
          <form onSubmit={(event) => {
            event.preventDefault();
            const key = normalizeGeminiKey(value);
            if (!isGeminiKey(key)) {
              setInvalidKey(true);
              return;
            }
            const success = onConfigure(key, remember);
            reset();
            if (success) dialog.current?.close();
          }} className="space-y-1.5">
            <label htmlFor="gemini-key" className="block text-xs font-semibold text-purple-700">Gemini API key</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="gemini-key"
                type="password"
                autoComplete="off"
                aria-invalid={invalidKey}
                aria-describedby={invalidKey ? 'gemini-key-error' : undefined}
                value={value}
                onChange={(event) => {
                  setValue(event.target.value);
                  setInvalidKey(false);
                }}
                className="dashboard-surface min-w-0 flex-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
              />
              <button type="submit" disabled={!value.trim()} className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                Gunakan key
              </button>
              {hasKey && <button type="button" onClick={reset} className="text-xs text-gray-600 underline">Batal</button>}
            </div>
            {invalidKey && <p id="gemini-key-error" role="alert" className="text-xs text-red-600">Salin API key lengkap dari Google AI Studio dan tempel tanpa spasi di tengah.</p>}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block py-1 text-xs font-semibold text-purple-700 underline underline-offset-2"
            >
              Dapatkan API key di sini
            </a>
            <label className="flex items-center gap-2 pt-2 text-xs font-medium text-gray-700">
              <input type="checkbox" className="size-4 accent-purple-600" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
              Ingat API key di browser ini
            </label>
            <p className="text-xs text-gray-600">
              Matikan pilihan ini jika kamu hanya ingin memakai key untuk sesi ini. Saat AI dijalankan, bahan yang dipilih dikirim ke Google Gemini dengan kuota proyek kamu.
            </p>
          </form>
        ) : (
          <div className="space-y-3 text-sm">
            <span className="font-semibold text-purple-700">{saved ? 'Gemini API key tersimpan di browser ini' : 'Gemini API key tersedia untuk sesi ini'}</span>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => { setRemember(saved); setEditing(true); }} className="rounded-lg border border-gray-200 px-3 py-1.5 text-gray-700 hover:bg-gray-100">Ganti API key</button>
              <button type="button" onClick={() => { if (onConfigure('', false)) dialog.current?.close(); }} className="rounded-lg px-3 py-1.5 text-red-600 hover:bg-red-50">Lepas API key</button>
            </div>
          </div>
        )}
        {storageError && <p role="status" className="text-xs text-gray-600">{storageError}</p>}
      </dialog>
    </>
  );
}
