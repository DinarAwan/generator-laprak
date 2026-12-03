'use client';

import { useState } from 'react';
import type { PreTestSheet, SoalItem } from '@/lib/types';
import { createEmptySoal, PRE_TEST_SHEET_LABEL } from '@/lib/types';
import { Plus, Trash2, ImagePlus } from 'lucide-react';
import { ReportTextInput, ReportTextarea } from '@/components/ReportTextField';
import { AiButton } from '@/components/ReportAiControls';

interface PreTestTabProps {
  data: SoalItem[];
  onChange: (data: SoalItem[]) => void;
  sheet?: PreTestSheet;
  onSheetChange: (sheet: PreTestSheet) => void;
  ai?: { ready: boolean; showEditors: boolean; generate: () => void };
}

export default function PreTestTab({ data, onChange, sheet, onSheetChange, ai }: PreTestTabProps) {
  const sheetData = sheet ?? { file: null, url: '', judul: '' };
  const showEditors = !ai || ai.showEditors;
  const [sheetError, setSheetError] = useState('');
  const updateSoal = (index: number, field: keyof SoalItem, value: string | File | null) => {
    const updated = [...data];
    if (field === 'gambar' && value instanceof File) {
      updated[index] = {
        ...updated[index],
        gambar: value,
        gambar_url: URL.createObjectURL(value),
      };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    onChange(updated);
  };

  const addSoal = () => onChange([...data, createEmptySoal()]);

  const removeSoal = (index: number) => {
    if (data.length <= 1) return;
    const updated = data.filter((_, i) => i !== index);
    onChange(updated);
  };

  const updateTableCell = (index: number, rI: number, cI: number, val: string) => {
    const updated = [...data];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    const newTable = updated[index].table_data.map((r, i) =>
      i === rI ? r.map((c, j) => (j === cI ? val : c)) : r
    );
    updated[index].table_data = newTable;
    onChange(updated);
  };

  const addTableRow = (index: number) => {
    const updated = [...data];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    const cols = updated[index].table_data[0]?.length || 2;
    updated[index].table_data.push(Array(cols).fill(''));
    onChange(updated);
  };

  const addTableCol = (index: number) => {
    const updated = [...data];
    if (!updated[index].table_data) updated[index].table_data = [['', ''], ['', '']];
    updated[index].table_data = updated[index].table_data.map(r => [...r, '']);
    onChange(updated);
  };

  const removeTableRow = (index: number, rI: number) => {
    const updated = [...data];
    if (!updated[index].table_data || updated[index].table_data.length <= 1) return;
    updated[index].table_data = updated[index].table_data.filter((_, i) => i !== rI);
    onChange(updated);
  };

  const removeTableCol = (index: number) => {
    const updated = [...data];
    if (!updated[index].table_data || updated[index].table_data[0].length <= 1) return;
    updated[index].table_data = updated[index].table_data.map(r => r.slice(0, -1));
    onChange(updated);
  };

  const sheetEditor = (
    <section aria-labelledby="pre-test-sheet-editor" className="space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-4">
      <h4 id="pre-test-sheet-editor" className="text-sm font-semibold text-gray-700">
        {PRE_TEST_SHEET_LABEL} {!ai && <span className="font-normal text-gray-500">(opsional)</span>}
      </h4>
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-600 hover:border-emerald-400">
        <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{sheetData.file?.name || 'Pilih gambar lembar Pre-Test'}</span>
        <input
          type="file"
          aria-label="Gambar lembar Pre-Test"
          accept="image/png,image/jpeg,image/gif,image/bmp,image/x-ms-bmp,.png,.jpg,.jpeg,.gif,.bmp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            if (!/^image\/(?:png|jpe?g|gif|(?:x-ms-)?bmp)$/i.test(file.type) && !/\.(?:png|jpe?g|gif|bmp)$/i.test(file.name)) {
              setSheetError('Gunakan gambar PNG, JPEG, GIF, atau BMP.');
              return;
            }
            setSheetError('');
            onSheetChange({ ...sheetData, file, url: URL.createObjectURL(file) });
          }}
        />
      </label>
      {sheetError && <p role="alert" className="text-xs text-red-600">{sheetError}</p>}
      {sheetData.url && (
        <div className="flex items-start gap-2">
          {/* The image is an object URL created by the file picker. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sheetData.url} alt="Pratinjau lembar Pre-Test" className="max-h-32 max-w-full rounded-lg border border-gray-200 object-contain" />
          <button
            type="button"
            onClick={() => {
              setSheetError('');
              onSheetChange({ ...sheetData, file: null, url: '' });
            }}
            className="shrink-0 rounded-lg p-1.5 text-red-600 hover:bg-red-50"
            aria-label="Hapus gambar lembar Pre-Test"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
      <label className="block text-xs font-medium text-gray-600">
        Judul Gambar
        <ReportTextInput
          value={sheetData.judul}
          onValueChange={(judul) => onSheetChange({ ...sheetData, judul })}
          placeholder="Tulis judul gambar lembar Pre-Test..."
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
        />
      </label>
    </section>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-7 h-7 bg-emerald-100 text-emerald-700 rounded-lg flex items-center justify-center text-sm font-bold">2</span>
          Pre-Test
        </h3>
        {ai && <AiButton onClick={ai.generate} disabled={!ai.ready || !sheetData.file}>Buat soal dan jawaban</AiButton>}
      </div>

      {ai && sheetEditor}

      {showEditors && <div className="space-y-6">
        {data.map((soal, index) => (
          <div
            key={soal.id}
            className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3 relative group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-600">
                Soal {index + 1}
              </span>
              {data.length > 1 && (
                <button
                  onClick={() => removeSoal(index)}
                  className="rounded-lg p-2 text-red-500 transition-colors hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Pertanyaan
              </label>
              <ReportTextarea
                value={soal.pertanyaan}
                onValueChange={(value) => updateSoal(index, 'pertanyaan', value)}
                placeholder="Tuliskan pertanyaan pre-test..."
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none text-sm resize-none"
              />
            </div>

            <div className="pt-2 border-t border-gray-100">
              <label className="block text-xs font-semibold text-gray-600 mb-2">Jawaban (Opsional)</label>
              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => updateSoal(index, 'tipe', 'image')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${(!soal.tipe || soal.tipe === 'image') ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  Gambar
                </button>
                <button
                  onClick={() => updateSoal(index, 'tipe', 'code')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${soal.tipe === 'code' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  Source Code
                </button>
                <button
                  onClick={() => updateSoal(index, 'tipe', 'table')}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${soal.tipe === 'table' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                >
                  Tabel
                </button>
              </div>

              {soal.tipe === 'code' ? (
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Source Code Program
                  </label>
                  <textarea
                    value={soal.code || ''}
                    onChange={(e) => updateSoal(index, 'code', e.target.value)}
                    placeholder="Paste kode program di sini..."
                    rows={6}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono text-xs transition-all outline-none resize-none"
                  />
                </div>
              ) : soal.tipe === 'table' ? (
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-2">
                    Data Tabel (Baris teratas = Header Border Tebal)
                  </label>
                  <div className="overflow-x-auto border border-gray-200 rounded-lg p-2 dashboard-surface">
                    <table className="w-full text-sm text-left">
                      <tbody>
                        {soal.table_data?.map((row, rI) => (
                          <tr key={rI}>
                            {row.map((cell, cI) => (
                              <td key={cI} className="p-1 min-w-[100px] relative">
                                <ReportTextInput
                                  value={cell}
                                  onValueChange={(value) => updateTableCell(index, rI, cI, value)}
                                  className={`w-full px-2 py-1.5 border border-transparent hover:border-gray-300 focus:border-emerald-500 rounded transition-all outline-none ${rI === 0 ? 'font-bold bg-gray-50' : 'bg-transparent'}`}
                                />
                              </td>
                            ))}
                            <td className="w-8 p-1">
                              {soal.table_data.length > 1 && (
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
                      {soal.table_data?.[0]?.length > 1 && (
                        <button onClick={() => removeTableCol(index)} className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs font-semibold">- Kolom Akhir</button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">
                    Upload Screenshot
                  </label>
                  <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/50 transition-all">
                    <ImagePlus className="h-4 w-4 shrink-0 text-gray-400" />
                    <span className="min-w-0 break-words text-sm text-gray-500">
                      {soal.gambar ? soal.gambar.name : 'Pilih gambar...'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        if (file) updateSoal(index, 'gambar', file);
                      }}
                    />
                  </label>
                  {soal.gambar_url && (
                    <img
                      src={soal.gambar_url}
                      alt="Preview"
                      className="mt-2 max-h-32 rounded-lg border border-gray-200"
                    />
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                Judul Gambar <span className="text-gray-400">(opsional)</span>
              </label>
              <ReportTextInput
                value={soal.judul_gambar}
                onValueChange={(value) => updateSoal(index, 'judul_gambar', value)}
                placeholder="cth: Jawaban Pre-Test Nomor 1"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none text-sm"
              />
            </div>

            <div>
              <label htmlFor={`pre-test-answer-${soal.id}`} className="block text-xs font-medium text-gray-500 mb-1">
                Analisis <span className="text-gray-400">(opsional)</span>
              </label>
              <ReportTextarea
                id={`pre-test-answer-${soal.id}`}
                bullets
                value={soal.analisis}
                onValueChange={(value) => updateSoal(index, 'analisis', value)}
                placeholder="Tuliskan jawaban atau analisis..."
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none text-sm resize-y"
              />
            </div>
          </div>
        ))}
      </div>}

      {showEditors && <button
        onClick={addSoal}
        className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 hover:border-emerald-400 hover:text-emerald-600 hover:bg-emerald-50/50 transition-all"
      >
        <Plus className="w-4 h-4" />
        Tambah Soal
      </button>}

      {!ai && sheetEditor}
    </div>
  );
}
