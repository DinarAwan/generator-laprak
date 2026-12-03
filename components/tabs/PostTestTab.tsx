'use client';

import { ReportTextInput, ReportTextarea } from '@/components/ReportTextField';
import { AiButton, AiImagePicker } from '@/components/ReportAiControls';
import { REPORT_IMAGE_ACCEPT } from '@/lib/reportAi';

import type { JawabanItem, SoalItem } from '@/lib/types';
import { createEmptyJawabanItem, createEmptySoal, getPostAnswerItems, showPostTextAnswer } from '@/lib/types';
import { FileCode2, ImagePlus, Plus, Table2, Trash2 } from 'lucide-react';

interface PostTestTabProps {
  data: SoalItem[];
  onChange: (data: SoalItem[]) => void;
  ai?: { ready: boolean; generate: () => void };
}

type AnswerType = JawabanItem['tipe'];

export default function PostTestTab({ data, onChange, ai }: PostTestTabProps) {
  const hasPendingImages = data.some((soal) => soal.pertanyaan.trim() &&
    getPostAnswerItems(soal).some((item) => item.tipe === 'image' && item.file && !item.penjelasan.trim()));
  const updateSoal = <K extends keyof SoalItem>(index: number, field: K, value: SoalItem[K]) => {
    const updated = [...data];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const addSoal = () => onChange([...data, createEmptySoal()]);

  const removeSoal = (index: number) => {
    if (data.length <= 1) return;
    onChange(data.filter((_, i) => i !== index));
  };

  const setJawabanItems = (soalIndex: number, items: JawabanItem[]) => {
    updateSoal(soalIndex, 'jawaban_items', items);
  };

  const addJawabanItem = (soalIndex: number, tipe: AnswerType) => {
    const items = getPostAnswerItems(data[soalIndex]);
    setJawabanItems(soalIndex, [...items, createEmptyJawabanItem(tipe)]);
  };

  const removeJawabanItem = (soalIndex: number, itemIndex: number) => {
    const items = getPostAnswerItems(data[soalIndex]).filter((_, i) => i !== itemIndex);
    setJawabanItems(soalIndex, items);
  };

  const updateJawabanItem = (
    soalIndex: number,
    itemIndex: number,
    field: keyof JawabanItem,
    value: string | File | null | string[][],
  ) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));

    if (field === 'file' && value instanceof File) {
      items[itemIndex] = {
        ...items[itemIndex],
        file: value,
        url: URL.createObjectURL(value),
      };
    } else {
      items[itemIndex] = { ...items[itemIndex], [field]: value };
    }

    setJawabanItems(soalIndex, items);
  };

  const updateTableCell = (soalIndex: number, itemIndex: number, rowIndex: number, colIndex: number, value: string) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));
    const table = items[itemIndex].table_data || [['', ''], ['', '']];
    items[itemIndex].table_data = table.map((row, rI) =>
      rI === rowIndex ? row.map((cell, cI) => (cI === colIndex ? value : cell)) : row,
    );
    setJawabanItems(soalIndex, items);
  };

  const addTableRow = (soalIndex: number, itemIndex: number) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));
    const table = items[itemIndex].table_data || [['', ''], ['', '']];
    const cols = table[0]?.length || 2;
    items[itemIndex].table_data = [...table, Array(cols).fill('')];
    setJawabanItems(soalIndex, items);
  };

  const addTableCol = (soalIndex: number, itemIndex: number) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));
    const table = items[itemIndex].table_data || [['', ''], ['', '']];
    items[itemIndex].table_data = table.map((row) => [...row, '']);
    setJawabanItems(soalIndex, items);
  };

  const removeTableRow = (soalIndex: number, itemIndex: number, rowIndex: number) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));
    const table = items[itemIndex].table_data || [];
    if (table.length <= 1) return;
    items[itemIndex].table_data = table.filter((_, i) => i !== rowIndex);
    setJawabanItems(soalIndex, items);
  };

  const removeTableCol = (soalIndex: number, itemIndex: number) => {
    const items = getPostAnswerItems(data[soalIndex]).map((item) => ({ ...item }));
    const table = items[itemIndex].table_data || [];
    if (!table[0] || table[0].length <= 1) return;
    items[itemIndex].table_data = table.map((row) => row.slice(0, -1));
    setJawabanItems(soalIndex, items);
  };

  const renderJawabanItem = (soalIndex: number, item: JawabanItem, itemIndex: number) => (
    <div key={item.id} className="border border-gray-200 rounded-xl dashboard-surface p-4 space-y-3 relative group/item">
      <button
        onClick={() => removeJawabanItem(soalIndex, itemIndex)}
        className="absolute right-3 top-3 rounded-lg p-2 text-red-500 transition-colors hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover/item:opacity-100 lg:focus-visible:opacity-100"
        title="Hapus jawaban"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg bg-gray-100 p-1 pr-8">
        {(['image', 'code', 'table'] as const).map((tipe) => (
          <button
            key={tipe}
            onClick={() => updateJawabanItem(soalIndex, itemIndex, 'tipe', tipe)}
            className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:px-3 ${
              item.tipe === tipe ? 'dashboard-surface shadow-sm text-purple-700' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tipe === 'image' && <ImagePlus className="w-3.5 h-3.5" />}
            {tipe === 'code' && <FileCode2 className="w-3.5 h-3.5" />}
            {tipe === 'table' && <Table2 className="w-3.5 h-3.5" />}
            {tipe === 'image' ? 'Gambar' : tipe === 'code' ? 'Source Code' : 'Tabel'}
          </button>
        ))}
      </div>

      {item.tipe === 'image' && (
        <div className="space-y-3">
          <div className="flex items-start gap-3">
            <label className="flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-gray-200 transition-all hover:border-purple-400 hover:bg-purple-50/50 focus-within:border-purple-400 sm:size-24">
              {item.url ? (
                <img src={item.url} alt="Preview" className="w-full h-full object-cover rounded-md" />
              ) : (
                <ImagePlus className="w-6 h-6 text-gray-400" />
              )}
              <input
                type="file"
                accept={ai ? REPORT_IMAGE_ACCEPT : 'image/*'}
                className="sr-only"
                aria-label={`Gambar jawaban soal ${soalIndex + 1}, lampiran ${itemIndex + 1}`}
                onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  if (file) updateJawabanItem(soalIndex, itemIndex, 'file', file);
                }}
              />
            </label>

            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-medium text-gray-500 mb-1">Judul Gambar</label>
              <ReportTextInput
                value={item.judul}
                onValueChange={(value) => updateJawabanItem(soalIndex, itemIndex, 'judul', value)}
                placeholder="cth: Tampilan Login"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-medium text-gray-500 mb-1">Penjelasan Gambar</label>
            <ReportTextarea
              value={item.penjelasan}
              onValueChange={(value) => updateJawabanItem(soalIndex, itemIndex, 'penjelasan', value)}
              placeholder="Tuliskan penjelasan gambar dengan lebih lengkap di sini..."
              rows={5}
              className="w-full min-h-32 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-sm resize-y"
            />
          </div>
        </div>
      )}

      {item.tipe === 'code' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-medium text-gray-500 mb-1">Judul Kode</label>
            <ReportTextInput
              value={item.judul}
              onValueChange={(value) => updateJawabanItem(soalIndex, itemIndex, 'judul', value)}
              placeholder="cth: Program Login"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-xs"
            />
          </div>
          <textarea
            value={item.code}
            onChange={(event) => updateJawabanItem(soalIndex, itemIndex, 'code', event.target.value)}
            placeholder="Paste source code di sini..."
            rows={8}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 font-mono text-xs transition-all outline-none resize-y"
          />
        </div>
      )}

      {item.tipe === 'table' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-medium text-gray-500 mb-1">Judul Tabel</label>
            <ReportTextInput
              value={item.judul}
              onValueChange={(value) => updateJawabanItem(soalIndex, itemIndex, 'judul', value)}
              placeholder="cth: Hasil Pengujian"
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-xs"
            />
          </div>

          <div className="overflow-x-auto border border-gray-200 rounded-lg p-2 bg-gray-50">
            <table className="w-full text-sm text-left">
              <tbody>
                {item.table_data.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, colIndex) => (
                      <td key={colIndex} className="p-1 min-w-[100px]">
                        <ReportTextInput
                          value={cell}
                          onValueChange={(value) => updateTableCell(soalIndex, itemIndex, rowIndex, colIndex, value)}
                          className={`w-full px-2 py-1.5 border border-transparent hover:border-gray-300 focus:border-purple-500 rounded transition-all outline-none ${
                            rowIndex === 0 ? 'font-bold dashboard-surface' : 'bg-transparent'
                          }`}
                        />
                      </td>
                    ))}
                    <td className="w-8 p-1">
                      {item.table_data.length > 1 && (
                        <button onClick={() => removeTableRow(soalIndex, itemIndex, rowIndex)} className="p-1 text-red-400 hover:text-red-600 rounded">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2 mt-2">
              <button onClick={() => addTableRow(soalIndex, itemIndex)} className="px-3 py-1.5 dashboard-surface hover:bg-gray-100 text-gray-600 rounded text-xs font-semibold">+ Baris</button>
              <button onClick={() => addTableCol(soalIndex, itemIndex)} className="px-3 py-1.5 dashboard-surface hover:bg-gray-100 text-gray-600 rounded text-xs font-semibold">+ Kolom</button>
              {item.table_data[0]?.length > 1 && (
                <button onClick={() => removeTableCol(soalIndex, itemIndex)} className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded text-xs font-semibold">- Kolom Akhir</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-7 h-7 bg-purple-100 text-purple-700 rounded-lg flex items-center justify-center text-sm font-bold">4</span>
          Post-Test
        </h3>
        {ai && <AiButton onClick={ai.generate} disabled={!ai.ready || !hasPendingImages}>Isi semua penjelasan kosong</AiButton>}
      </div>

      <div className="space-y-6">
        {data.map((soal, index) => {
          const jawabanItems = getPostAnswerItems(soal);
          const showTextAnswer = showPostTextAnswer(soal);

          return (
            <div key={soal.id} className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3 relative group">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-600">Soal {index + 1}</span>
                {data.length > 1 && (
                  <button
                    onClick={() => removeSoal(index)}
                    className="rounded-lg p-2 text-red-500 transition-colors hover:bg-red-50 hover:text-red-600 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                    title="Hapus soal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">Pertanyaan</label>
                <ReportTextarea
                  value={soal.pertanyaan}
                  onValueChange={(value) => updateSoal(index, 'pertanyaan', value)}
                  placeholder="Tuliskan pertanyaan post-test..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-sm resize-none"
                />
              </div>

              <div className="pt-2 border-t border-gray-100 space-y-3">
                <div className="space-y-2">
                  <label className="flex w-fit cursor-pointer items-center gap-2 rounded-lg text-sm font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={showTextAnswer}
                      onChange={(event) => updateSoal(index, 'showJawabanTeks', event.target.checked)}
                      className="size-4 accent-purple-600"
                    />
                    Tampilkan Jawaban Teks
                  </label>
                  {showTextAnswer && (
                    <ReportTextarea
                      aria-label={`Jawaban teks soal ${index + 1}`}
                      value={soal.jawaban_teks ?? ''}
                      onValueChange={(value) => updateSoal(index, 'jawaban_teks', value)}
                      placeholder="Tuliskan jawaban Post-Test..."
                      rows={4}
                      bullets
                      className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none transition-all focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                    />
                  )}
                </div>

                {jawabanItems.length > 0 && (
                  <div className="space-y-3">
                    {jawabanItems.map((item, itemIndex) => renderJawabanItem(index, item, itemIndex))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => addJawabanItem(index, 'image')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Tambah Gambar
                  </button>
                  <button
                    onClick={() => addJawabanItem(index, 'code')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    Tambah Source Code
                  </button>
                  <button
                    onClick={() => addJawabanItem(index, 'table')}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    <Table2 className="w-3.5 h-3.5" />
                    Tambah Tabel
                  </button>
                </div>
                {ai && <AiImagePicker onFiles={(files) => setJawabanItems(index, [
                  ...jawabanItems,
                  ...files.map((file) => ({ ...createEmptyJawabanItem('image'), file, url: URL.createObjectURL(file) })),
                ])} />}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1">
                  Analisis <span className="text-gray-400">(opsional)</span>
                </label>
                <ReportTextarea
                  value={soal.analisis}
                  onValueChange={(value) => updateSoal(index, 'analisis', value)}
                  placeholder="Tuliskan analisis jawaban..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all outline-none text-sm resize-y"
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={addSoal}
        className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 hover:border-purple-400 hover:text-purple-600 hover:bg-purple-50/50 transition-all"
      >
        <Plus className="w-4 h-4" />
        Tambah Soal
      </button>
    </div>
  );
}
