'use client';

import { useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Check, FileText, KeyRound, Sparkles, X } from 'lucide-react';
import { MAX_AI_FILE_SIZE, isGeminiKey, normalizeGeminiKey, REPORT_IMAGE_ACCEPT, toReportImage } from '@/lib/reportAi';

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

export function AiModuleMenu({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={file ? 'Kelola modul PDF' : 'Unggah modul PDF'}
        title={file?.name ?? 'Unggah modul PDF'}
        onClick={() => dialog.current?.showModal()}
        className="relative inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-purple-50 text-xs font-semibold text-purple-700 hover:bg-purple-100 focus-visible:outline-purple-500 lg:h-8 lg:w-auto lg:px-2"
      >
        <FileText className={`size-4 ${file ? 'lg:hidden' : ''}`} aria-hidden="true" />
        {file && <Check className="absolute bottom-1 right-1 size-2.5 lg:static lg:size-4" aria-hidden="true" />}
        <span className="hidden lg:inline">{file ? 'PDF dipilih' : 'Modul PDF'}</span>
      </button>
      <dialog
        ref={dialog}
        onClose={() => setError('')}
        aria-labelledby="ai-module-title"
        className="dashboard-surface m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-2xl border border-gray-200 p-5 text-gray-900 shadow-xl backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="ai-module-title" className="text-base font-semibold">Modul PDF pertemuan</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Tutup pengaturan modul PDF" className="rounded p-1.5 text-gray-600 hover:bg-gray-100">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-gray-600">Satu modul untuk Pre-Test, Hasil Praktikum, dan Post-Test. Ukuran maksimal 4 MB.</p>
        {file && <p className="break-all text-sm text-gray-700">Modul dipilih: {file.name}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 focus-within:outline-2 focus-within:outline-blue-500">
            {file ? 'Ganti PDF modul' : 'Pilih PDF modul'}
            <input
              type="file"
              aria-label="Potongan modul PDF pertemuan ini"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(event) => {
                const selected = event.target.files?.[0];
                event.target.value = '';
                if (!selected) return;
                const isPdf = selected.type === 'application/pdf' ||
                  ((!selected.type || selected.type === 'application/octet-stream') && /\.pdf$/i.test(selected.name));
                if (!isPdf || !selected.size || selected.size > MAX_AI_FILE_SIZE) {
                  setError('Pilih potongan modul berupa file PDF dengan ukuran maksimal 4 MB.');
                  return;
                }
                onChange(selected.type === 'application/pdf' ? selected : new File([selected], selected.name, {
                  type: 'application/pdf',
                  lastModified: selected.lastModified,
                }));
                dialog.current?.close();
              }}
            />
          </label>
          {file && <button type="button" onClick={() => { onChange(null); dialog.current?.close(); }} className="rounded-lg px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">Hapus modul</button>}
        </div>
        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
      </dialog>
    </>
  );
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
