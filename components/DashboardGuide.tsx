'use client';

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Ref } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Download, PenLine, Sparkles, X } from 'lucide-react';

const steps = [
  {
    title: 'Mulai dari Cover',
    icon: BookOpen,
    instructions: [
      'Isi mata praktikum, materi, tanggal, dan sesi di tab Cover. Lihat perubahan laporan langsung di kanvas.',
      'Di HP, gunakan Edit dan Pratinjau untuk berpindah layar. Pilih bagian laporan dari menu di sebelahnya.',
      'Gunakan tombol AI / Manual di header untuk berpindah mode AI otomatis. laporan yang tealh kamu buat tetap ada saat kamu berganti mode.',
    ],
  },
  {
    title: 'Buat Langkah Praktikum dengan Mode AI',
    icon: Sparkles,
    instructions: [
      'Masukkan API key Gemini dan buka Modul PDF di header. Pilih mata kuliah dan pertemuan dari Drive atau unggah PDF sendiri.',
      'Di Pre-Test, unggah foto lembar soal lalu klik “Buat soal dan jawaban”.',
      'Di Hasil Praktikum, unggah screenshot lalu klik "Isi penjelasn yang kosong". Di Post-Test, isi soal dan tambahkan gambar. Klik “Isi semua penjelasan kosong” AI akan menggenarate penjelasannya',
      'Di Feedback, tambahkan catatan pengalaman jika perlu, lalu klik “Buat feedback”. Kamu bisa menyunting hasil AI sebelum mengunduh.',
    ],
  },
  {
    title: 'TANPA AI | Isi sendiri di Mode Manual',
    icon: PenLine,
    instructions: [
      'Pilih Manual di header, lalu isi soal dan jawaban Pre-Test serta Post-Test langsung di editor.',
      'Di Hasil, tambahkan screenshot, judul, dan penjelasan. Gunakan centang Alat dan Bahan atau Langkah Kerja untuk mengatur bagian yang tampil.',
      'Tulis kesan praktikum di tab Feedback jika diperlukan.',
    ],
  },
  {
    title: 'Periksa dan unduh laporan',
    icon: Download,
    instructions: [
      'Jika perlu daftar isi atau daftar gambar, buka tab Daftar dan klik “Generate Daftar” setelah laporan selesai.',
      'Periksa laporan di kanvas, lalu unduh sebagai PDF atau Word. Di HP, pilihan format ada di balik ikon unduh.',
    ],
  },
];

export interface DashboardGuideHandle {
  open: () => void;
}

export default function DashboardGuide({ userId, ref }: { userId: string; ref?: Ref<DashboardGuideHandle> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const storageKey = `auto-laprak-guide-seen:${userId}`;
  const { title, icon: Icon, instructions } = steps[index];
  const isLast = index === steps.length - 1;

  function openGuide() {
    setIndex(0);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }

  useImperativeHandle(ref, () => ({ open: openGuide }), []);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(storageKey)) return;
    } catch {
      // The guide remains available when browser storage is blocked.
    }
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [storageKey]);

  function markSeen() {
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // Dismissing the guide still works without persistent storage.
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Panduan penggunaan"
        aria-haspopup="dialog"
        title="Panduan penggunaan"
        onClick={openGuide}
        className="hidden h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 focus-visible:outline-blue-500 lg:inline-flex"
      >
        <BookOpen aria-hidden="true" className="size-4" />
        <span className="hidden xl:inline">Panduan</span>
      </button>
      <dialog
        ref={dialog}
        onClose={markSeen}
        aria-labelledby="dashboard-guide-title"
        className="dashboard-surface no-print m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-gray-200 p-5 text-gray-900 shadow-xl backdrop:bg-black/60 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="dashboard-guide-title" className="text-sm font-semibold text-gray-700">Panduan penggunaan</h2>
          <button type="button" aria-label="Tutup panduan" onClick={() => dialog.current?.close()} className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="my-5" aria-live="polite">
          <div className="mb-3 flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-xs text-gray-600">Langkah {index + 1} dari {steps.length}</p>
              <h3 className="text-lg font-semibold">{title}</h3>
            </div>
          </div>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-gray-700">
            {instructions.map((instruction) => <li key={instruction}>{instruction}</li>)}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-4">
          <button type="button" onClick={() => dialog.current?.close()} className="rounded-lg px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">Lewati</button>
          <div className="ml-auto flex flex-wrap gap-2">
            {index > 0 && <button type="button" onClick={() => setIndex(index - 1)} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-100">
              <ArrowLeft aria-hidden="true" className="size-4" /> Kembali
            </button>}
            <button
              type="button"
              onClick={() => isLast ? dialog.current?.close() : setIndex(index + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {isLast ? 'Mulai menulis' : 'Selanjutnya'}
              {!isLast && <ArrowRight aria-hidden="true" className="size-4" />}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
