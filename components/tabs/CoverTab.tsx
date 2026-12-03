'use client';

import { ReportTextInput } from '@/components/ReportTextField';

import { getTodayPracticumDate } from '@/lib/coverSchedule';
import type { CoverData } from '@/lib/types';

interface CoverTabProps {
  data: CoverData;
  onChange: (data: CoverData) => void;
}

export default function CoverTab({ data, onChange }: CoverTabProps) {
  const update = (field: keyof CoverData, value: string) => {
    onChange({ ...data, [field]: value });
  };

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
        <span className="w-7 h-7 bg-blue-100 text-blue-700 rounded-lg flex items-center justify-center text-sm font-bold">1</span>
        Halaman Cover
      </h3>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Mata Praktikum
          </label>
          <ReportTextInput
            value={data.mata_praktikum}
            onValueChange={(value) => update('mata_praktikum', value)}
            placeholder="cth: Algoritma dan Pemrograman"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Materi
          </label>
          <ReportTextInput
            value={data.materi}
            onValueChange={(value) => update('materi', value)}
            placeholder="cth: Perulangan (Looping)"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
          />
        </div>

        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-medium text-gray-700">Hari Tanggal dan Sesi Praktikum</legend>
          <div className="grid grid-cols-1 items-end gap-2 min-[380px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.35fr)]">
            <label className="text-xs text-gray-600">
              Tanggal praktikum
              <input
                type="date"
                value={data.tanggal_praktikum ?? getTodayPracticumDate()}
                onChange={(event) => update('tanggal_praktikum', event.target.value)}
                className="mt-1 min-h-10 w-full min-w-0 rounded-xl border border-gray-200 px-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:px-3"
              />
            </label>
            <span aria-hidden="true" className="hidden pb-2.5 text-sm text-gray-400 min-[380px]:block">|</span>
            <label className="text-xs text-gray-600">
              Sesi praktikum
              <ReportTextInput
                value={data.sesi_praktikum ?? ''}
                onValueChange={(value) => update('sesi_praktikum', value)}
                placeholder="cth: Selasa 08:40"
                className="mt-1 min-h-10 w-full min-w-0 rounded-xl border border-gray-200 px-2 text-sm outline-none transition-all focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:px-3"
              />
            </label>
          </div>
        </fieldset>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">
            Tahun
          </label>
          <ReportTextInput
            value={data.tahun}
            onValueChange={(value) => update('tahun', value)}
            placeholder="cth: 2026"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
          />
        </div>

        <hr className="border-gray-100" />

        <div>
          <label htmlFor="cover-nama" className="block text-sm font-medium text-gray-700 mb-1.5">
            Nama Lengkap
            <span className="text-xs text-gray-400 ml-2">(bisa diedit)</span>
          </label>
          <ReportTextInput
            id="cover-nama"
            value={data.nama}
            onValueChange={(value) => update('nama', value)}
            placeholder="cth: Nama Mahasiswa"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
          />
        </div>

        <div>
          <label htmlFor="cover-nim" className="block text-sm font-medium text-gray-700 mb-1.5">
            NIM
            <span className="text-xs text-gray-400 ml-2">(bisa diedit)</span>
          </label>
          <ReportTextInput
            id="cover-nim"
            inputMode="numeric"
            value={data.nim}
            onValueChange={(value) => update('nim', value)}
            placeholder="cth: 2400012345"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all outline-none text-sm"
          />
        </div>
      </div>
    </div>
  );
}
