'use client';

import { ReportTextInput } from '@/components/ReportTextField';

import type { DaftarData, FormData, DaftarItem, JawabanItem, PertemuanItem, SoalItem } from '@/lib/types';
import { getVisibleDaftar, HASIL_ANALYSIS_ID, PRE_TEST_SHEET_ID, PRE_TEST_SHEET_IMAGE_ID, PRE_TEST_SHEET_LABEL, showHasilAnalysis } from '@/lib/types';
import { LayoutList, RefreshCcw, Plus, Trash2 } from 'lucide-react';

interface DaftarTabProps {
  data: FormData;
  onChange: (data: FormData) => void;
}

function getPostJawabanItems(soal: SoalItem): JawabanItem[] {
  if (soal.jawaban_items && soal.jawaban_items.length > 0) return soal.jawaban_items;

  if ((!soal.tipe || soal.tipe === 'image') && soal.list_gambar && soal.list_gambar.length > 0) {
    return soal.list_gambar.map((gbr) => ({
      id: gbr.id,
      tipe: 'image',
      file: gbr.file,
      url: gbr.url,
      code: '',
      table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
      judul: gbr.nama,
      penjelasan: gbr.penjelasan,
    }));
  }

  if ((!soal.tipe || soal.tipe === 'image') && soal.gambar_url) {
    return [{
      id: soal.id,
      tipe: 'image',
      file: soal.gambar,
      url: soal.gambar_url,
      code: '',
      table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
      judul: soal.judul_gambar,
      penjelasan: '',
    }];
  }

  if (soal.tipe === 'code' && soal.code) {
    return [{
      id: soal.id,
      tipe: 'code',
      file: null,
      url: '',
      code: soal.code,
      table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
      judul: soal.judul_gambar,
      penjelasan: '',
    }];
  }

  if (soal.tipe === 'table' && soal.table_data) {
    return [{
      id: soal.id,
      tipe: 'table',
      file: null,
      url: '',
      code: '',
      table_data: soal.table_data,
      judul: soal.judul_gambar,
      penjelasan: '',
    }];
  }

  return [];
}

export default function DaftarTab({ data, onChange }: DaftarTabProps) {
  const daftars: DaftarData = {
    show: data.daftars?.show ?? false,
    pertemuan: data.daftars?.pertemuan ?? '',
    materi: data.daftars?.materi ?? '',
    isi: data.daftars?.isi ?? [],
    gambar: data.daftars?.gambar ?? [],
    tabel: data.daftars?.tabel ?? [],
    kode: data.daftars?.kode ?? [],
    listPertemuan: data.daftars?.listPertemuan ?? [],
  };
  const visibleDaftar = getVisibleDaftar({ ...data, daftars });

  const updateDaftars = <K extends keyof DaftarData>(field: K, value: DaftarData[K]) => {
    onChange({ ...data, daftars: { ...daftars, [field]: value } });
  };

  const updateItem = (listType: 'isi' | 'gambar' | 'tabel' | 'kode', id: string, field: 'label' | 'halaman', value: string) => {
    const updatedList = daftars[listType].map((item) => item.id === id ? { ...item, [field]: value } : item);
    updateDaftars(listType, updatedList);
  };

  const addPertemuan = () => {
    const newList = [...(daftars.listPertemuan || [])];
    newList.push({ id: crypto.randomUUID(), no: (newList.length + 1).toString(), materi: '' });
    updateDaftars('listPertemuan', newList);
  };

  const removePertemuan = (index: number) => {
    const newList = [...(daftars.listPertemuan || [])];
    newList.splice(index, 1);
    updateDaftars('listPertemuan', newList);
  };

  const updatePertemuan = (index: number, field: keyof PertemuanItem, value: string) => {
    const newList = [...(daftars.listPertemuan || [])];
    newList[index] = { ...newList[index], [field]: value };
    updateDaftars('listPertemuan', newList);
  };

  const capitalizeEachWord = (str: string): string => {
    if (!str) return '';
    return str.replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const handleGenerate = () => {
    const toRoman = (num: number): string => {
      const romanMap: [number, string][] = [
        [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'],
        [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
      ];
      let result = '';
      let n = num;
      for (const [val, sym] of romanMap) {
        while (n >= val) {
          result += sym;
          n -= val;
        }
      }
      return result || '0';
    };

    const getPageNumber = (id: string): string => {
      const el = document.querySelector(`[data-report-measure] [id="${id}"]`);
      const measure = el?.closest<HTMLElement>('[data-report-measure]');
      const section = measure?.closest<HTMLElement>('.page-container');
      if (!el || !measure?.offsetWidth || !section) return '';

      const startPage = Number(section.dataset.startPage);
      const contentHeight = Number(section.dataset.contentHeight);
      if (!startPage || !contentHeight) return '';

      const elRect = el.getBoundingClientRect();
      const measureRect = measure.getBoundingClientRect();
      const scale = measureRect.width / measure.offsetWidth;
      const relativeTop = (elRect.top - measureRect.top) / scale;
      const pageOffset = Math.floor(Math.max(0, relativeTop) / contentHeight);
      const isRoman = section.getAttribute('data-is-roman') === 'true';
      const num = startPage + pageOffset;
      return isRoman ? toRoman(num) : num.toString();
    };

    const getSectionPage = (id: string): string => {
      const section = document.getElementById(`section-${id}`);
      if (!section) return '';
      const sp = section.getAttribute('data-start-page') || '';
      if (!sp) return '';
      const isRoman = section.getAttribute('data-is-roman') === 'true';
      return isRoman ? toRoman(parseInt(sp, 10)) : sp;
    };

    const newGambar: DaftarItem[] = [];
    const newTabel: DaftarItem[] = [];
    const newKode: DaftarItem[] = [];

    // Pre Test (Bab 1)
    let preImageCount = 0;
    data.preTest.forEach((ss, i) => {
      const judul = ss.judul_gambar ? capitalizeEachWord(ss.judul_gambar) : '';
      if (!ss.tipe || ss.tipe === 'image') {
        if (ss.gambar_url) {
          preImageCount += 1;
          const idStr = `pre-img-${i}`;
          newGambar.push({ id: idStr, label: `Gambar 1.${preImageCount} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      } else if (ss.tipe === 'code') {
        if (ss.code) {
          const idStr = `pre-code-${i}`;
          newKode.push({ id: idStr, label: `Kode Program 1.${i + 1} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      } else if (ss.tipe === 'table') {
        if (ss.table_data) {
          const idStr = `pre-tab-${i}`;
          newTabel.push({ id: idStr, label: `Tabel 1.${i + 1} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      }
    });

    if (data.preTestSheet?.url) {
      const title = data.preTestSheet.judul.trim() || PRE_TEST_SHEET_LABEL;
      newGambar.push({
        id: PRE_TEST_SHEET_IMAGE_ID,
        label: `Gambar 1.${preImageCount + 1} ${title}`,
        halaman: getPageNumber(PRE_TEST_SHEET_IMAGE_ID),
      });
    }

    // Hasil Praktikum (Bab 2)
    data.hasil.screenshots.forEach((ss, i) => {
      const judul = ss.judul ? capitalizeEachWord(ss.judul) : '';
      if (ss.tipe === 'image') {
        if (ss.url) {
          const idStr = `has-img-${i}`;
          newGambar.push({ id: idStr, label: `Gambar 2.${i + 1} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      } else if (ss.tipe === 'code') {
        if (ss.code) {
          const idStr = `has-code-${i}`;
          newKode.push({ id: idStr, label: `Kode Program 2.${i + 1} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      } else if (ss.tipe === 'table') {
        if (ss.table_data) {
          const idStr = `has-tab-${i}`;
          newTabel.push({ id: idStr, label: `Tabel 2.${i + 1} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      }
    });

    // Post Test (Bab 3)
    let postImageCount = 0;
    let postCodeCount = 0;
    let postTableCount = 0;
    data.postTest.forEach((ss, i) => {
      const items = getPostJawabanItems(ss);

      items.forEach((item, itemIndex) => {
        const judul = item.judul ? capitalizeEachWord(item.judul) : '';

        if (item.tipe === 'image' && item.url) {
          postImageCount += 1;
          const idStr = `pos-img-${i}-${itemIndex}`;
          newGambar.push({ id: idStr, label: `Gambar 3.${postImageCount} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }

        if (item.tipe === 'code' && item.code) {
          postCodeCount += 1;
          const idStr = `pos-code-${i}-${itemIndex}`;
          newKode.push({ id: idStr, label: `Kode Program 3.${postCodeCount} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }

        if (item.tipe === 'table' && item.table_data) {
          postTableCount += 1;
          const idStr = `pos-tab-${i}-${itemIndex}`;
          newTabel.push({ id: idStr, label: `Tabel 3.${postTableCount} ${judul}`.trim(), halaman: getPageNumber(idStr) });
        }
      });
    });

    const materiCap = data.cover.materi?.toUpperCase() || 'MATERI';
    const hasFeedback = !!data.feedback?.trim();

    // Daftar Isi otomatis berdasarkan halaman LiveCanvas
    const newIsi: DaftarItem[] = [
      { id: 'i1', label: 'DAFTAR ISI', halaman: getSectionPage('daftar-isi') || '2' },
      { id: 'i2', label: 'DAFTAR GAMBAR', halaman: getSectionPage('daftar-gambar') || '3' },
      { id: 'i3', label: 'DAFTAR TABEL', halaman: getSectionPage('daftar-tabel') || '4' },
      { id: 'i4', label: 'DAFTAR KODE PROGRAM', halaman: getSectionPage('daftar-kode') || '5' },
      { id: 'i5', label: 'DAFTAR PERTEMUAN PRAKTIKUM', halaman: getSectionPage('daftar-pertemuan') || '6' },
      { id: 'i6', label: `PRAKTIKUM ${daftars.pertemuan}: ${materiCap}`, halaman: getSectionPage('pre-test') || '7' },
      { id: 'i7', label: 'Informasi Praktikum', halaman: getSectionPage('pre-test') || '7' },
      { id: 'i8', label: 'I.\tPre Test', halaman: getSectionPage('pre-test') || '7' },
      ...(data.preTestSheet?.url ? [{
        id: PRE_TEST_SHEET_ID,
        label: `\t${PRE_TEST_SHEET_LABEL}`,
        halaman: getPageNumber(PRE_TEST_SHEET_ID) || getSectionPage('pre-test'),
      }] : []),
      { id: 'i9', label: 'II.\tHasil Praktikum', halaman: getSectionPage('hasil') || '9' },
      { id: 'i10', label: '\tA. Alat dan Bahan', halaman: getSectionPage('hasil') || '9' },
      { id: 'i11', label: '\tB. Langkah Kerja', halaman: getSectionPage('hasil') || '9' },
      { id: 'i12', label: '\tC. Implementasi dan Dokumentasi', halaman: getSectionPage('hasil') || '10' },
      ...(showHasilAnalysis(data.hasil) ? [{
        id: HASIL_ANALYSIS_ID,
        label: '\tD. Analisis Hasil (Ulasan)',
        halaman: getPageNumber('hasil-analysis') || getSectionPage('hasil'),
      }] : []),
      { id: 'i14', label: 'III.\tPost Test', halaman: getSectionPage('post-test') || '23' },
      ...(hasFeedback
        ? [{
            id: 'i14b',
            label: 'IV.\tFeedback',
            halaman: getPageNumber('feedback-section') || getSectionPage('post-test') || '24',
          }]
        : []),
      { id: 'i15', label: 'Daftar Pustaka Singkat', halaman: getSectionPage('post-test') || '26' },
      { id: 'i16', label: 'Lampiran', halaman: getSectionPage('post-test') || '26' }
    ];

    onChange({
      ...data,
      daftars: {
        ...daftars,
        show: true,
        materi: materiCap,
        isi: newIsi,
        gambar: newGambar,
        tabel: newTabel,
        kode: newKode,
      }
    });
  };

  const renderListEditor = (title: string, listType: 'isi' | 'gambar' | 'tabel' | 'kode') => {
    const list = visibleDaftar[listType];
    if (list.length === 0) return null;
    return (
      <div className="mt-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-2">{title}</h4>
        <div className="space-y-1">
          {list.map((item) => (
            <div key={item.id} className="flex gap-2 items-center">
              <ReportTextInput
                value={item.label}
                onValueChange={(value) => updateItem(listType, item.id, 'label', value)}
                className="flex-1 px-2 py-1 border border-gray-200 rounded text-xs focus:border-blue-500 outline-none w-full"
              />
              <ReportTextInput
                value={item.halaman}
                onValueChange={(value) => updateItem(listType, item.id, 'halaman', value)}
                placeholder="Hal"
                className="w-12 px-2 py-1 border border-gray-200 rounded text-xs text-center focus:border-blue-500 outline-none"
              />
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
        <span className="w-7 h-7 bg-blue-100 text-blue-700 rounded-lg flex items-center justify-center text-sm font-bold">
          <LayoutList className="w-4 h-4" />
        </span>
        Daftar (Otomasisasi)
      </h3>

      <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
        <p className="text-sm text-blue-800 mb-3">
          Sistem akan men-scan seluruh dokumen untuk membuat Daftar Isi, Gambar, Tabel, dan Kode Program secara otomatis.
        </p>

        <div className="flex items-center gap-3 mb-4">
          <label className="text-sm font-medium text-gray-700">Pertemuan Ke-</label>
          <input
            type="number"
            value={daftars.pertemuan}
            onChange={(e) => updateDaftars('pertemuan', e.target.value)}
            className="w-16 px-2 py-1 border border-gray-200 rounded text-sm text-center"
            min="1"
            max="14"
          />
        </div>

        <div className="mt-4 p-3 dashboard-surface rounded-lg border border-blue-100">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider">Editor Daftar Pertemuan</h4>
            <button
              onClick={addPertemuan}
              className="p-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded transition-colors"
              title="Tambah Baris Pertemuan"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2">
            {daftars.listPertemuan?.map((p, idx) => (
              <div key={p.id} className="flex gap-2 items-center">
                <ReportTextInput
                  value={p.no}
                  placeholder="Ke-"
                  onValueChange={(value) => updatePertemuan(idx, 'no', value)}
                  className="w-10 px-2 py-1 border border-gray-100 rounded text-xs text-center focus:border-blue-300 outline-none"
                />
                <ReportTextInput
                  value={p.materi}
                  placeholder="Judul Materi..."
                  onValueChange={(value) => updatePertemuan(idx, 'materi', value)}
                  className="flex-1 px-2 py-1 border border-gray-100 rounded text-xs focus:border-blue-300 outline-none"
                />
                <button
                  onClick={() => removePertemuan(idx)}
                  className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {(!daftars.listPertemuan || daftars.listPertemuan.length === 0) && (
              <p className="text-[10px] text-gray-400 italic text-center py-2">Belum ada daftar pertemuan. Klik tombol + untuk menambah.</p>
            )}
          </div>
        </div>

        <button
          onClick={handleGenerate}
          className="w-full flex items-center justify-center gap-2 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition-all shadow-sm active:scale-[0.98]"
        >
          <RefreshCcw className="w-4 h-4" />
          Generate Daftar
        </button>
      </div>

      {daftars.show && (
        <div className="dashboard-surface border text-left border-gray-200 rounded-xl p-4">
          <label className="flex items-center gap-2 mb-4 pb-4 border-b border-gray-100 cursor-pointer">
            <input
              type="checkbox"
              checked={daftars.show}
              onChange={(e) => updateDaftars('show', e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded border-gray-300 rounded focus:ring-blue-500"
            />
            <span className="text-sm font-medium text-gray-700">Tampilkan ke dalam Canvas Halaman</span>
          </label>

          <p className="text-xs text-gray-500 mb-4 bg-gray-50 p-2 rounded leading-relaxed border border-gray-200">
            <strong>✓ Berhasil!</strong> Karena keterbatasan sistem <i>HTML Print</i> bawaan yang tidak mengizinkan pendeteksian letak potong kertas dinamis, sistem kami telah mensimulasikannya via kalkulasi DOM dan mendaftarkan koordinatnya (Auto-Pagination). <br/>
            Untuk hasil pencetakan nomor halaman pojok kanan bawah yang sempurna, pastikan Anda <strong>TIDAK MENCENTANG</strong> opsi <i>&quot;Headers and Footers&quot;</i> pada Print Dialog!
          </p>

          {renderListEditor('Daftar Isi', 'isi')}
          {renderListEditor('Daftar Gambar', 'gambar')}
          {renderListEditor('Daftar Tabel', 'tabel')}
          {renderListEditor('Daftar Kode Program', 'kode')}

        </div>
      )}
    </div>
  );
}
