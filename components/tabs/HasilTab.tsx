'use client';

import { ReportTextInput, ReportTextarea } from '@/components/ReportTextField';
import { AiButton, AiImagePicker } from '@/components/ReportAiControls';
import { REPORT_IMAGE_ACCEPT, toReportImage } from '@/lib/reportAi';
import { useState } from 'react';

import type { HasilData, ScreenshotItem } from '@/lib/types';
import { createEmptyScreenshot, getHasilSectionLetters } from '@/lib/types';
import { Plus, Trash2, ImagePlus } from 'lucide-react';

interface HasilTabProps {
  data: HasilData;
  onChange: (data: HasilData) => void;
  ai?: {
    hasKey: boolean;
    busy: boolean;
    hasModule: boolean;
    showEditors: boolean;
    generate: () => void;
  };
}

export default function HasilTab({ data, onChange, ai }: HasilTabProps) {
  const [invalidScreenshotId, setInvalidScreenshotId] = useState<string | null>(null);
  const showEditors = !ai || ai.showEditors;
  const sections = getHasilSectionLetters(data);
  const aiPrerequisite = ai?.busy ? 'AI sedang memproses laporan.'
    : !ai?.hasKey ? 'Masukkan API key Gemini lewat tombol di header.'
    : !ai.hasModule ? 'Pilih modul PDF lewat tombol di header.'
    : '';
  const hasEmptyFields = (sections.materials && !data.alat_bahan.trim()) ||
    (sections.procedure && !data.langkah_kerja.trim()) ||
    data.screenshots.some((item) => item.tipe === 'image' && item.file && !item.penjelasan_bawah.trim());
  const batchHint = hasEmptyFields ? aiPrerequisite
    : showEditors ? 'Semua bagian aktif yang bisa diisi AI sudah terisi atau belum memiliki screenshot.' : '';
  const updateField = <K extends keyof HasilData>(field: K, value: HasilData[K]) => {
    onChange({ ...data, [field]: value });
  };

  const updateScreenshot = (index: number, field: keyof ScreenshotItem, value: string | File | null) => {
    const updated = [...data.screenshots];
    if (field === 'file' && value instanceof File) {
      updated[index] = {
        ...updated[index],
        file: value,
        url: URL.createObjectURL(value),
      };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    onChange({ ...data, screenshots: updated });
  };

  const addScreenshot = () => {
    onChange({ ...data, screenshots: [...data.screenshots, createEmptyScreenshot()] });
  };

  const addAiImages = (files: File[]) => {
    const first = data.screenshots[0];
    const hasBlankPlaceholder = data.screenshots.length === 1 && first.tipe === 'image' &&
      !first.file && !first.url && !first.judul && !first.penjelasan_atas && !first.penjelasan_bawah;
    const added = files.map((file) => ({ ...createEmptyScreenshot(), file, url: URL.createObjectURL(file) }));
    onChange({ ...data, screenshots: hasBlankPlaceholder ? added : [...data.screenshots, ...added] });
  };

  const removeScreenshot = (index: number) => {
    if (data.screenshots.length <= 1) return;
    const updated = data.screenshots.filter((_, i) => i !== index);
    onChange({ ...data, screenshots: updated });
  };

  const updateTableCell = (index: number, rI: number, cI: number, val: string) => {
    const updated = [...data.screenshots];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    const newTable = updated[index].table_data.map((r, i) =>
      i === rI ? r.map((c, j) => (j === cI ? val : c)) : r
    );
    updated[index].table_data = newTable;
    onChange({ ...data, screenshots: updated });
  };

  const addTableRow = (index: number) => {
    const updated = [...data.screenshots];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    const cols = updated[index].table_data[0]?.length || 2;
    updated[index].table_data.push(Array(cols).fill(''));
    onChange({ ...data, screenshots: updated });
  };

  const addTableCol = (index: number) => {
    const updated = [...data.screenshots];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    updated[index].table_data = updated[index].table_data.map(r => [...r, '']);
    onChange({ ...data, screenshots: updated });
  };

  const removeTableRow = (index: number, rI: number) => {
    const updated = [...data.screenshots];
    if (!updated[index].table_data || updated[index].table_data.length <= 1) return;
    updated[index].table_data = updated[index].table_data.filter((_, i) => i !== rI);
    onChange({ ...data, screenshots: updated });
  };

  const removeTableCol = (index: number) => {
    const updated = [...data.screenshots];
    if (!updated[index].table_data || updated[index].table_data[0].length <= 1) return;
    updated[index].table_data = updated[index].table_data.map(r => r.slice(0, -1));
    onChange({ ...data, screenshots: updated });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-7 h-7 bg-amber-100 text-amber-700 rounded-lg flex items-center justify-center text-sm font-bold">3</span>
          Hasil Praktikum
        </h3>
        {ai && <AiButton onClick={ai.generate} disabled={Boolean(batchHint)}>Isi semua penjelasan kosong</AiButton>}
      </div>
      {ai && <p className="text-xs text-gray-600">{batchHint || 'AI juga mengisi Alat dan Bahan serta Langkah Kerja dari modul jika bagiannya aktif dan masih kosong.'}</p>}

      <div className="space-y-4">
        {showEditors && <>
        <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 mb-6">
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Teks Pengantar <span className="text-gray-400">(Bisa dikosongkan)</span>
          </label>
          <ReportTextarea
            value={data.intro}
            onValueChange={(value) => updateField('intro', value)}
            placeholder="Tulis teks pengantar Hasil Praktikum..."
            rows={2}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm resize-none"
          />
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              checked={Boolean(sections.materials)}
              onChange={(event) => updateField('showAlatBahan', event.target.checked)}
              className="size-4 accent-amber-600"
            />
            Tampilkan Alat dan Bahan
          </label>
          {sections.materials && <ReportTextarea
            aria-label="Alat dan Bahan"
            value={data.alat_bahan}
            onValueChange={(value) => updateField('alat_bahan', value)}
            placeholder="Tuliskan alat dan bahan yang digunakan..."
            rows={4}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm resize-none"
          />}
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              checked={Boolean(sections.procedure)}
              onChange={(event) => updateField('showLangkahKerja', event.target.checked)}
              className="size-4 accent-amber-600"
            />
            Tampilkan Langkah Kerja
          </label>
          {sections.procedure && <ReportTextarea
            aria-label="Langkah Kerja"
            value={data.langkah_kerja}
            onValueChange={(value) => updateField('langkah_kerja', value)}
            placeholder="Tuliskan langkah kerja praktikum..."
            rows={5}
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm resize-none"
          />}
        </div>

        <hr className="border-gray-100" />
        </>}

        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">
            Screenshot Implementasi
          </h4>

          <div className="space-y-4">
            {data.screenshots.map((ss, index) => (showEditors || ss.tipe === 'image') && (
              <div
                key={ss.id}
                className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3 relative group"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-500">
                    Implementasi {index + 1}
                  </span>
                  
                  <div className="flex gap-2">
                    {showEditors && <div className="flex items-center gap-1 bg-gray-200 p-1 rounded-lg">
                      <button
                        onClick={() => updateScreenshot(index, 'tipe', 'image')}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${ss.tipe === 'image' ? 'dashboard-surface shadow-sm text-amber-700' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        Gambar
                      </button>
                      <button
                        onClick={() => updateScreenshot(index, 'tipe', 'code')}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${ss.tipe === 'code' ? 'dashboard-surface shadow-sm text-amber-700' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        Source Code
                      </button>
                      <button
                        onClick={() => updateScreenshot(index, 'tipe', 'table')}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${ss.tipe === 'table' ? 'dashboard-surface shadow-sm text-amber-700' : 'text-gray-500 hover:text-gray-700'}`}
                      >
                        Tabel
                      </button>
                    </div>}

                    {data.screenshots.length > 1 && (
                      <button
                        onClick={() => removeScreenshot(index)}
                        aria-label={`Hapus Implementasi ${index + 1}`}
                        className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {showEditors && <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Penjelasan Sebelum {ss.tipe === 'table' ? 'Tabel' : ss.tipe === 'image' ? 'Gambar' : 'Kode'} <span className="text-gray-400">(opsional)</span>
                  </label>
                  <ReportTextarea
                    value={ss.penjelasan_atas || ''}
                    onValueChange={(value) => updateScreenshot(index, 'penjelasan_atas', value)}
                    placeholder="Contoh: Berikut adalah contoh antarmuka dari program login..."
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm resize-none"
                  />
                </div>}

                {ss.tipe === 'image' ? (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Upload Screenshot
                    </label>
                    <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-amber-400 hover:bg-amber-50/50 transition-all">
                      <ImagePlus className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="min-w-0 break-words text-sm text-gray-500">
                        {ss.file ? ss.file.name : 'Pilih gambar...'}
                      </span>
                      <input
                        type="file"
                        aria-label={`Screenshot Implementasi ${index + 1}`}
                        accept={ai ? REPORT_IMAGE_ACCEPT : 'image/*'}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const image = ai ? toReportImage(file) : file;
                          setInvalidScreenshotId(image ? null : ss.id);
                          if (image) updateScreenshot(index, 'file', image);
                        }}
                      />
                    </label>
                    {ai && invalidScreenshotId === ss.id && (
                      <p role="alert" className="mt-1 text-xs text-red-600">Unggah screenshot PNG atau JPEG di kartu ini.</p>
                    )}
                    {ss.url && (
                      <img
                        src={ss.url}
                        alt="Preview"
                        className="mt-2 max-h-32 rounded-lg border border-gray-200"
                      />
                    )}
                  </div>
                ) : ss.tipe === 'table' ? (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-2">
                      Data Tabel (Baris teratas = Header Text Bold)
                    </label>
                    <div className="overflow-x-auto border border-gray-200 rounded-lg p-2 dashboard-surface">
                      <table className="w-full text-sm text-left">
                        <tbody>
                          {ss.table_data?.map((row, rI) => (
                            <tr key={rI}>
                              {row.map((cell, cI) => (
                                <td key={cI} className="p-1 min-w-[100px] relative">
                                  <ReportTextInput
                                    value={cell}
                                    onValueChange={(value) => updateTableCell(index, rI, cI, value)}
                                    className={`w-full px-2 py-1.5 border border-transparent hover:border-gray-300 focus:border-amber-500 rounded transition-all outline-none ${rI === 0 ? 'font-bold bg-gray-50' : 'bg-transparent'}`}
                                  />
                                </td>
                              ))}
                              <td className="w-8 p-1">
                                {ss.table_data.length > 1 && (
                                  <button onClick={() => removeTableRow(index, rI)} className="p-1 text-red-400 hover:text-red-600 rounded">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => addTableRow(index)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded text-xs font-semibold">+ Baris</button>
                        <button onClick={() => addTableCol(index)} className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded text-xs font-semibold">+ Kolom</button>
                        {ss.table_data?.[0]?.length > 1 && (
                          <button onClick={() => removeTableCol(index)} className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs font-semibold">- Kolom Akhir</button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">
                      Source Code Program
                    </label>
                    <textarea
                      value={ss.code || ''}
                      onChange={(e) => updateScreenshot(index, 'code', e.target.value)}
                      placeholder="Paste kode program di sini..."
                      rows={6}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono text-xs transition-all outline-none resize-none"
                    />
                  </div>
                )}

                {showEditors && <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Judul {ss.tipe === 'table' ? 'Tabel' : ss.tipe === 'image' ? 'Gambar' : 'Kode'} <span className="text-gray-400">(opsional)</span>
                  </label>
                  <ReportTextInput
                    value={ss.judul}
                    onValueChange={(value) => updateScreenshot(index, 'judul', value)}
                    placeholder="cth: Halaman Utama Aplikasi"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm"
                  />
                </div>}

                {showEditors && <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Penjelasan Setelah {ss.tipe === 'table' ? 'Tabel' : ss.tipe === 'image' ? 'Gambar' : 'Kode'} <span className="text-gray-400">(opsional)</span>
                  </label>
                  <ReportTextarea
                    value={ss.penjelasan_bawah || ''}
                    onValueChange={(value) => updateScreenshot(index, 'penjelasan_bawah', value)}
                    placeholder="Berikan deskripsi tambahan terkait gambar..."
                    rows={ss.tipe === 'image' ? 5 : 2}
                    className={`w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm ${ss.tipe === 'image' ? 'resize-y' : 'resize-none'}`}
                  />
                </div>}
              </div>
            ))}
          </div>

          <button
            onClick={addScreenshot}
            className="w-full mt-3 flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 hover:border-amber-400 hover:text-amber-600 hover:bg-amber-50/50 transition-all"
          >
            <Plus className="w-4 h-4" />
            Tambah Screenshot
          </button>
          {ai && <div className="mt-3"><AiImagePicker onFiles={addAiImages} /></div>}
        </div>

        {showEditors && <>
        <hr className="border-gray-100" />

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <input
              type="checkbox"
              checked={Boolean(sections.analysis)}
              onChange={(event) => updateField('showAnalisisHasil', event.target.checked)}
              className="size-4 accent-amber-600"
            />
            Tampilkan Analisis Hasil (Ulasan)
          </label>
          {sections.analysis && (
            <ReportTextarea
              aria-label="Analisis Hasil (Ulasan)"
              value={data.analisis_hasil}
              onValueChange={(value) => updateField('analisis_hasil', value)}
              placeholder="Tuliskan analisis hasil praktikum..."
              rows={5}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all outline-none text-sm resize-y"
            />
          )}
        </div>
        </>}
      </div>
    </div>
  );
}
