export interface UserProfile {
  id: string;
  email: string;
  nama_lengkap: string;
  nim: string;
  status_langganan: 'free' | 'premium';
}

export interface CoverData {
  mata_praktikum: string;
  materi: string;
  tanggal_praktikum?: string;
  sesi_praktikum?: string;
  hari_tanggal?: string;
  tahun: string;
  nama: string;
  nim: string;
}

export interface GambarItem {
  id: string;
  file: File | null;
  url: string;
  nama: string;
  penjelasan: string;
}

export interface JawabanItem {
  id: string;
  tipe: 'image' | 'code' | 'table';
  file: File | null;
  url: string;
  code: string;
  table_data: string[][];
  judul: string;
  penjelasan: string;
}

export interface SoalItem {
  id: string;
  pertanyaan: string;
  tipe: 'image' | 'code' | 'table';
  gambar: File | null;
  gambar_url: string;
  code: string;
  table_data: string[][];
  judul_gambar: string;
  analisis: string;
  jawaban_teks?: string;
  showJawabanTeks?: boolean;
  list_gambar?: GambarItem[];
  jawaban_items?: JawabanItem[];
}

export interface HasilData {
  intro: string;
  alat_bahan: string;
  showAlatBahan?: boolean;
  langkah_kerja: string;
  showLangkahKerja?: boolean;
  analisis_hasil: string;
  showAnalisisHasil?: boolean;
  screenshots: ScreenshotItem[];
}

export interface ScreenshotItem {
  id: string;
  tipe: 'image' | 'code' | 'table';
  file: File | null;
  url: string;
  code: string;
  table_data: string[][];
  judul: string;
  penjelasan_atas: string;
  penjelasan_bawah: string;
}

export interface DaftarItem {
  id: string;
  label: string;
  halaman: string;
}

export interface PertemuanItem {
  id: string;
  no: string;
  materi: string;
}

export interface DaftarData {
  show: boolean;
  pertemuan: string;
  materi: string;
  isi: DaftarItem[];
  gambar: DaftarItem[];
  tabel: DaftarItem[];
  kode: DaftarItem[];
  listPertemuan: PertemuanItem[];
}

export interface FormData {
  cover: CoverData;
  preTest: SoalItem[];
  preTestSheet?: PreTestSheet;
  hasil: HasilData;
  postTest: SoalItem[];
  feedback: string; // Bab IV: satu paragraf, satu halaman/section dengan Post Test
  daftars: DaftarData;
}

export interface PreTestSheet {
  file: File | null;
  url: string;
  judul: string;
}

export const PRE_TEST_SHEET_LABEL = 'Lembar Pre-Test';
export const PRE_TEST_SHEET_ID = 'pre-test-sheet';
export const PRE_TEST_SHEET_IMAGE_ID = 'pre-test-sheet-image';
export const HASIL_SECTIONS = {
  materials: { daftarId: 'i10', anchor: 'hasil-materials', title: 'Alat dan Bahan' },
  procedure: { daftarId: 'i11', anchor: 'hasil-procedure', title: 'Langkah Kerja' },
  implementation: { daftarId: 'i12', anchor: 'hasil-implementation', title: 'Implementasi dan Dokumentasi' },
  analysis: { daftarId: 'i13', anchor: 'hasil-analysis', title: 'Analisis Hasil (Ulasan)' },
} as const;

export function showHasilAnalysis(hasil: HasilData): boolean {
  return hasil.showAnalisisHasil ?? Boolean(hasil.analisis_hasil.trim());
}

export function getHasilSectionLetters(hasil: HasilData) {
  let index = 65;
  const nextLetter = () => String.fromCharCode(index++);
  return {
    materials: hasil.showAlatBahan === false ? '' : nextLetter(),
    procedure: hasil.showLangkahKerja === false ? '' : nextLetter(),
    implementation: nextLetter(),
    analysis: showHasilAnalysis(hasil) ? nextLetter() : '',
  };
}

export function getVisibleDaftar(data: FormData): DaftarData {
  const { hasil, preTestSheet } = data;
  const letters = getHasilSectionLetters(hasil);
  const hasilSections = (Object.keys(HASIL_SECTIONS) as (keyof typeof HASIL_SECTIONS)[])
    .map((key) => ({ ...HASIL_SECTIONS[key], letter: letters[key] }));
  const daftars = data.daftars ?? {
    show: false, pertemuan: '', materi: '',
    isi: [], gambar: [], tabel: [], kode: [], listPertemuan: [],
  };
  return {
    ...daftars,
    isi: daftars.isi.flatMap((item) => {
      if (item.id === PRE_TEST_SHEET_ID && !preTestSheet?.url) return [];
      const section = hasilSections.find(({ daftarId }) => daftarId === item.id);
      if (!section) return [item];
      if (!section.letter) return [];
      const isStandardLabel = /^\t[A-D]\. /.test(item.label) && item.label.slice(4) === section.title;
      return [isStandardLabel ? { ...item, label: `\t${section.letter}. ${section.title}` } : item];
    }),
    gambar: daftars.gambar.filter(({ id }) =>
      id !== PRE_TEST_SHEET_IMAGE_ID || Boolean(preTestSheet?.url)
    ),
  };
}

export function createEmptySoal(): SoalItem {
  return {
    id: crypto.randomUUID(),
    pertanyaan: '',
    tipe: 'image',
    gambar: null,
    gambar_url: '',
    code: '',
    table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
    judul_gambar: '',
    analisis: '',
    list_gambar: [],
    jawaban_items: [],
  };
}

export function createEmptyJawabanItem(tipe: 'image' | 'code' | 'table' = 'image'): JawabanItem {
  return {
    id: crypto.randomUUID(),
    tipe,
    file: null,
    url: '',
    code: '',
    table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
    judul: '',
    penjelasan: '',
  };
}

export function createEmptyScreenshot(): ScreenshotItem {
  return {
    id: crypto.randomUUID(),
    tipe: 'image',
    file: null,
    url: '',
    code: '',
    table_data: [['Header 1', 'Header 2'], ['Data 1', 'Data 2']],
    judul: '',
    penjelasan_atas: '',
    penjelasan_bawah: '',
  };
}

export function showPostTextAnswer(soal: SoalItem) {
  return soal.showJawabanTeks ?? Boolean(soal.jawaban_teks?.trim());
}

export function getPostTextAnswer(soal: SoalItem) {
  return showPostTextAnswer(soal) ? soal.jawaban_teks?.trim() ?? '' : '';
}

export function getPostAnswerItems(soal: SoalItem): JawabanItem[] {
  if (soal.jawaban_items && soal.jawaban_items.length > 0) {
    return soal.jawaban_items;
  }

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

  if ((!soal.tipe || soal.tipe === 'image') && (soal.gambar_url || soal.gambar)) {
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

  return soal.jawaban_items || [];
}

export function createInitialFormData(nama: string, nim: string): FormData {
  return {
    cover: {
      mata_praktikum: '',
      materi: '',
      sesi_praktikum: '',
      tahun: new Date().getFullYear().toString(),
      nama,
      nim,
    },
    preTest: [createEmptySoal()],
    preTestSheet: { file: null, url: '', judul: '' },
    hasil: {
      intro: '',
      alat_bahan: '',
      langkah_kerja: '',
      screenshots: [createEmptyScreenshot()],
      analisis_hasil: '',
      showAnalisisHasil: false,
    },
    postTest: [createEmptySoal()],
    feedback: '',
    daftars: {
      show: false,
      pertemuan: '',
      materi: '',
      isi: [],
      gambar: [],
      tabel: [],
      kode: [],
      listPertemuan: [
        { id: crypto.randomUUID(), no: '1', materi: '' }
      ],
    },
  };
}
