'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { SessionRequestError } from './authSession';
import type { SessionFetch } from './authSession';
import { AI_IMAGE_TYPES, MAX_AI_FILE_SIZE, MAX_IMAGE_SEQUENCE_LENGTH, UNREADABLE_PRETEST } from './reportAi';
import type { AiAction, AiImageResult, AiModuleResult, AiResults } from './reportAi';
import { BULLET_PREFIX } from './reportText';
import { createEmptySoal, getPostAnswerItems, showHasilAnalysis } from './types';
import type { FormData as Report, SoalItem } from './types';

export type UpdateReport = (update: (previous: Report) => Report) => void;

class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function canChangeKey(error: unknown): error is RequestError {
  return error instanceof RequestError && [403, 404, 429].includes(error.status);
}

async function prepareImage(file: File): Promise<File> {
  if (file.size <= MAX_AI_FILE_SIZE && AI_IMAGE_TYPES.includes(file.type)) return file;

  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new Error('Gambar tidak bisa dibaca. Gunakan PNG atau JPEG.');
  }
  try {
    const ratio = Math.min(1, 2200 / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.width * ratio));
    canvas.height = Math.max(1, Math.round(picture.height * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Gambar tidak bisa dipersiapkan. Pilih gambar di bawah 4 MB.');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob || blob.size > MAX_AI_FILE_SIZE) throw new Error('Gambar terlalu besar. Pilih gambar di bawah 4 MB.');
    return new File([blob], 'gambar.jpg', { type: 'image/jpeg' });
  } finally {
    picture.close();
  }
}

async function requestAi<T extends AiAction>(
  send: SessionFetch,
  action: T, key: string, file: File | null, signal: AbortSignal,
  { context = '', moduleContext = '', draftNonce, imageSequence }: {
    context?: string;
    moduleContext?: string;
    draftNonce?: string;
    imageSequence?: string;
  } = {},
): Promise<AiResults[T]> {
  const attachment = file && action !== 'module' ? await prepareImage(file) : file;
  signal.throwIfAborted();
  const body = new FormData();
  body.set('action', action);
  body.set('key', key);
  if (attachment) body.set('file', attachment);
  body.set('context', context);
  if (moduleContext) body.set('moduleContext', moduleContext);
  if (draftNonce) body.set('draftNonce', draftNonce);
  if (imageSequence) body.set('imageSequence', imageSequence);
  const response = await send('/api/report-ai', {
    method: 'POST',
    body,
    signal,
    cache: 'no-store',
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const message = typeof result?.error === 'string'
      ? result.error
      : response.status === 413 ? 'Ukuran file melebihi 4 MB.' : 'Permintaan AI gagal. Coba lagi.';
    throw new RequestError(response.status, message);
  }
  return result as AiResults[T];
}

interface ImageJob {
  id: string;
  label: string;
  file: File;
  url: string;
  previous: string;
}

type AiTask = { type: 'pretest' | 'feedback' | 'hasil' | 'posttest' };
type FinishedTask = { type: 'pretest' | 'hasil' | 'posttest'; limited: boolean; readSheet: boolean };

interface OrderedImage {
  id: string;
  file: File | null;
  url: string;
  title: string;
  description: string;
}

function hasilImages(report: Report): OrderedImage[] {
  return report.hasil.screenshots.flatMap(({ id, tipe, file, url, judul, penjelasan_bawah }) =>
    tipe === 'image' && (file || url) ? [{ id, file, url, title: judul, description: penjelasan_bawah }] : []);
}

function postTestImages(question: SoalItem): OrderedImage[] {
  return getPostAnswerItems(question).flatMap(({ id, tipe, file, url, judul, penjelasan }) =>
    tipe === 'image' && (file || url) ? [{ id, file, url, title: judul, description: penjelasan }] : []);
}

function needsPreTestAnswer(item: SoalItem) {
  return !item.analisis.trim() && !(item.tipe === 'image' && (item.gambar || item.gambar_url)) &&
    !(item.tipe === 'code' && item.code.trim()) &&
    !(item.tipe === 'table' && item.table_data.some((row) => row.some((cell) => cell.trim())));
}

function hasUnreadableQuestion(text: string) {
  return text.toLowerCase().includes(UNREADABLE_PRETEST);
}

function pendingPreTestQuestions(items: SoalItem[]) {
  return items.flatMap((item, index) => item.pertanyaan.trim() && (needsPreTestAnswer(item) || hasUnreadableQuestion(item.pertanyaan))
    ? [{ item, number: index + 1 }] : []);
}

function incompleteMessage(report: Report, finished: FinishedTask) {
  const wait = finished.limited ? ' Jika batas per menit tercapai, tunggu sebentar sebelum mencoba lagi.' : '';
  if (finished.type === 'pretest') {
    if (!report.preTestSheet?.file) return '';
    return !finished.readSheet || pendingPreTestQuestions(report.preTest).length
      ? 'Cek dulu cuy kalo belom bisa/ga sesuai pencet generate lagi! tulisanlu jelek soalnya :)' : '';
  }
  const retry = `Klik “Isi semua penjelasan kosong” lagi untuk melanjutkan.${wait}`;
  if (finished.type === 'hasil') {
    const remaining = hasilImages(report).filter((item) => item.file && !item.description.trim()).length;
    return remaining ? `Masih ada ${remaining} penjelasan gambar Hasil Praktikum yang kosong. ${retry}` : '';
  }
  let ready = 0;
  let needsQuestion = 0;
  for (const question of report.postTest) {
    const empty = postTestImages(question).filter((item) => item.file && !item.description.trim()).length;
    if (question.pertanyaan.trim()) ready += empty;
    else needsQuestion += empty;
  }
  if (!ready && !needsQuestion) return '';
  const questionHint = needsQuestion ? ` Isi pertanyaan untuk ${needsQuestion} gambar yang belum memiliki soal.` : '';
  return `Masih ada ${ready + needsQuestion} penjelasan gambar Post-Test yang kosong.${questionHint} ${retry}`;
}

function sameImage(image: OrderedImage, job: ImageJob) {
  return image.id === job.id && image.file === job.file && image.url === job.url;
}

function sequenceContext(images: OrderedImage[], position: number) {
  const previous = images.slice(0, position);
  const entries = previous.map((image, index) => ({ ...image, number: index + 1 }))
    .filter(({ title, description }) => title.trim() || description.trim());
  const recent = entries.length > 4 ? [entries[0], ...entries.slice(-3)] : entries;
  const lines = recent.map(({ number, title, description }) => [
    `Gambar ${number}`, title.trim().slice(0, 100), description.trim().slice(0, 480),
  ].filter(Boolean).join(' — '));
  return [`Posisi gambar saat ini: ${position + 1} dari ${images.length}.`,
    position && !lines.length ? 'Penjelasan gambar sebelumnya belum tersedia.' : '', ...lines]
    .filter(Boolean).join('\n').slice(0, MAX_IMAGE_SEQUENCE_LENGTH);
}

function hasPreTestContent(questions: SoalItem[]) {
  return questions.some((item) =>
    Boolean(item.pertanyaan.trim() || item.analisis.trim() || item.gambar_url || item.gambar ||
      item.code || item.judul_gambar || item.tipe === 'table' || item.list_gambar?.length || item.jawaban_items?.length)
  );
}

function feedbackContext(report: Report, note: string) {
  const documentation = report.hasil.screenshots.filter((item) => item.judul.trim() || item.penjelasan_bawah.trim())
    .slice(0, 5).map((item) => [item.judul.trim(), item.penjelasan_bawah.trim()].filter(Boolean).join(' — ').slice(0, 350))
    .join('\n');
  const postQuestions = report.postTest.map((item) => item.pertanyaan.trim()).filter(Boolean).slice(0, 4).join('\n');
  const sources: [label: string, value: string, limit: number][] = [
    ['Catatan pribadi mahasiswa', note, 1000],
    ['Mata praktikum', report.cover.mata_praktikum, 300],
    ['Materi', report.cover.materi, 300],
    ['Langkah kerja', report.hasil.showLangkahKerja === false ? '' : report.hasil.langkah_kerja, 1600],
    ['Analisis hasil', showHasilAnalysis(report.hasil) ? report.hasil.analisis_hasil : '', 800],
    ['Dokumentasi', documentation, 1800],
    ['Topik Post-Test', postQuestions, 600],
  ];
  return sources.flatMap(([label, value, limit]) => {
    const text = value.trim().slice(0, limit);
    return text ? [`${label}: ${text}`] : [];
  }).join('\n');
}

export function useReportAi(enabled: boolean, key: string, moduleFile: File | null, data: Report, update: UpdateReport) {
  const { fetchWithSession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [pausedTask, setPausedTask] = useState<AiTask | null>(null);
  const [finished, setFinished] = useState<FinishedTask | null>(null);
  const latest = useRef(data);
  const active = useRef<AbortController | null>(null);
  const moduleCache = useRef<{ file: File; data: AiModuleResult } | null>(null);
  const draftNonce = useRef<string | null>(null);
  const preTestGenerated = useRef(false);

  useLayoutEffect(() => { latest.current = data; }, [data]);
  useEffect(() => () => { active.current?.abort(); }, [enabled]);
  useLayoutEffect(() => () => {
    active.current?.abort();
  }, [key, moduleFile]);
  useLayoutEffect(() => () => { moduleCache.current = null; }, [moduleFile]);

  function getDraftNonce() {
    if (!draftNonce.current) {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      draftNonce.current = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    }
    return draftNonce.current;
  }

  const cancel = () => active.current?.abort();
  async function getModule(signal: AbortSignal) {
    if (!moduleFile) return null;
    if (moduleCache.current?.file === moduleFile) return moduleCache.current.data;
    setStatus({ text: 'Membaca modul praktikum…' });
    const result = await requestAi(fetchWithSession, 'module', key, moduleFile, signal);
    signal.throwIfAborted();
    moduleCache.current = { file: moduleFile, data: result };
    return result;
  }

  async function run(task: AiTask, label: string, work: (signal: AbortSignal) => Promise<void>) {
    if (active.current || !enabled) return;
    if (!key) {
      setStatus({ text: 'Masukkan Gemini API key kamu terlebih dahulu.', error: true });
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setPausedTask(null);
    setFinished(null);
    setBusy(true);
    setStatus({ text: label });
    let limited = false;
    try {
      await work(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        limited = error instanceof RequestError && error.status === 429;
        if (canChangeKey(error)) setPausedTask(task);
        setStatus({ text: error instanceof Error ? error.message : 'Permintaan AI gagal.', error: true });
      }
    } finally {
      if (controller.signal.aborted) setStatus({ text: 'Proses AI dibatalkan. Isian yang sudah selesai tetap tersimpan di draf.' });
      else if (task.type !== 'feedback') setFinished({ type: task.type, limited, readSheet: preTestGenerated.current });
      active.current = null;
      setBusy(false);
    }
  }

  function generatePreTest() {
    const { preTest, preTestSheet, cover } = latest.current;
    if (!preTestSheet?.file || !key || busy) return false;
    const pending = preTestGenerated.current ? pendingPreTestQuestions(preTest) : [];
    if (!pending.length && hasPreTestContent(preTest) && !window.confirm('Ganti isian soal dan jawaban Pre-Test dengan hasil AI?')) return false;
    const file = preTestSheet.file;
    void run({ type: 'pretest' }, 'Membaca lembar Pre-Test…', async (signal) => {
      const moduleDetails = await getModule(signal);
      signal.throwIfAborted();
      if (pending.length) {
        setStatus({ text: 'Melengkapi soal dan jawaban Pre-Test…' });
        const targets = new Map<number, SoalItem>();
        let context = 'Soal pada draf yang perlu dilengkapi dalam urutan laporan:\n';
        for (const { item, number } of pending) {
          const row = `\nNomor draf ${number}. ${item.pertanyaan.trim().slice(0, 4000)}`;
          if (context.length + row.length > 12000 || targets.size >= 50) break;
          targets.set(number, item);
          context += row;
        }
        const result = await requestAi(fetchWithSession, 'pretest-retry', key, file, signal, {
          context, moduleContext: moduleDetails?.context, draftNonce: getDraftNonce(),
        });
        signal.throwIfAborted();
        const answers = new Map(result.answers.map((answer) => [targets.get(answer.number)?.id, answer]));
        update((previous) => previous.preTestSheet?.file === file ? {
          ...previous,
          preTest: previous.preTest.map((item) => {
            const result = answers.get(item.id);
            if (!result || item.pertanyaan !== targets.get(result.number)?.pertanyaan) return item;
            const pertanyaan = hasUnreadableQuestion(item.pertanyaan) && result.question && !hasUnreadableQuestion(result.question)
              ? result.question : item.pertanyaan;
            const analisis = needsPreTestAnswer(item) && !hasUnreadableQuestion(pertanyaan) && result.answer
              ? result.answer : item.analisis;
            return { ...item, pertanyaan, analisis };
          }),
        } : previous);
        setStatus({ text: ['AI selesai mencoba melengkapi Pre-Test.', ...result.warnings].join(' ') });
        return;
      }
      setStatus({ text: 'Membaca lembar Pre-Test…' });
      const result = await requestAi(fetchWithSession, 'pretest', key, file, signal, {
        context: [cover.mata_praktikum, cover.materi].filter(Boolean).join('\n'),
        moduleContext: moduleDetails?.context,
        draftNonce: getDraftNonce(),
      });
      signal.throwIfAborted();
      if (!result.questions.length) throw new Error(result.warnings.join(' ') || 'Tidak ada soal yang terbaca. Coba unggah foto yang lebih jelas.');
      if (latest.current.preTest !== preTest || latest.current.preTestSheet?.file !== file) {
        throw new Error('Soal atau foto berubah selama proses. Isian terbaru dipertahankan.');
      }
      const questions = result.questions.map(({ question, answer }) => ({
        ...createEmptySoal(),
        pertanyaan: question,
        analisis: answer,
      }));
      update((previous) => previous.preTest === preTest && previous.preTestSheet?.file === file
        ? { ...previous, preTest: questions }
        : previous);
      preTestGenerated.current = true;
      setStatus({ text: [`${questions.length} soal dan draf jawaban tersedia.`, ...result.warnings].join(' ') });
    });
    return true;
  }

  async function describe<T extends ImageJob>(
    action: 'hasil' | 'posttest',
    jobs: T[],
    context: (job: T) => string,
    sequence: (report: Report, job: T) => OrderedImage[],
    moduleContext: string,
    signal: AbortSignal,
    apply: (job: T, result: AiImageResult) => boolean,
    moduleFields?: { text: string; filled: boolean },
  ) {
    let completed = 0;
    const notes: string[] = [];
    const applied = new Map<string, { job: T; report: Report; result: AiImageResult }>();
    for (const [index, job] of jobs.entries()) {
      signal.throwIfAborted();
      const report = latest.current;
      const images = sequence(report, job).map((image) => {
        const saved = applied.get(image.id);
        // The next request can start before the preceding caption is committed to the draft.
        return saved && saved.report === report && sameImage(image, saved.job)
          ? { ...image, title: image.title || saved.result.title, description: saved.result.description }
          : image;
      });
      const position = images.findIndex((image) => sameImage(image, job) && image.description === job.previous);
      if (position === -1) continue;
      setStatus({ text: `Memproses gambar ${index + 1} dari ${jobs.length}…` });
      try {
        const result = await requestAi(fetchWithSession, action, key, job.file, signal, {
          context: context(job), moduleContext, draftNonce: getDraftNonce(), imageSequence: sequenceContext(images, position),
        });
        signal.throwIfAborted();
        const beforeApply = latest.current;
        if (!apply(job, result)) {
          notes.push(`${job.label} berubah saat diproses.`);
          continue;
        }
        applied.set(job.id, { job, report: beforeApply, result });
        completed += 1;
        if (result.needsReview) notes.push(`Periksa ${job.label}.`);
      } catch (error) {
        signal.throwIfAborted();
        if (canChangeKey(error)) {
          throw new RequestError(error.status, [moduleFields?.text, `${completed} dari ${jobs.length} penjelasan diisi.`, error.message].filter(Boolean).join(' '));
        }
        if (error instanceof SessionRequestError || (error instanceof RequestError && [401, 503].includes(error.status))) {
          notes.push(error.message);
          break;
        }
        notes.push(`${job.label}: ${error instanceof Error ? error.message : 'gagal diproses.'}`);
      }
    }
    const detail = notes.length > 5 ? [...notes.slice(0, 5), `Ada ${notes.length - 5} catatan lain.`] : notes;
    setStatus({
      text: [moduleFields?.text, `${completed} dari ${jobs.length} penjelasan diisi.`, ...detail].filter(Boolean).join(' '),
      error: completed === 0 && !moduleFields?.filled,
    });
  }

  function applyModuleDetails(moduleDetails: AiModuleResult) {
    const hasil = latest.current.hasil;
    const needsMaterials = hasil.showAlatBahan !== false && !hasil.alat_bahan.trim();
    const needsProcedure = hasil.showLangkahKerja !== false && !hasil.langkah_kerja.trim();
    const materials = needsMaterials ? moduleDetails.materials.map((item) => BULLET_PREFIX + item).join('\n') : '';
    const procedure = needsProcedure ? moduleDetails.procedure : '';
    if (materials || procedure) update((previous) => ({
      ...previous,
      hasil: {
        ...previous.hasil,
        alat_bahan: materials && previous.hasil.showAlatBahan !== false && !previous.hasil.alat_bahan.trim()
          ? materials : previous.hasil.alat_bahan,
        langkah_kerja: procedure && previous.hasil.showLangkahKerja !== false && !previous.hasil.langkah_kerja.trim()
          ? procedure : previous.hasil.langkah_kerja,
      },
    }));
    const filled = [materials && 'Alat dan Bahan', procedure && 'Langkah Kerja'].filter(Boolean);
    const missing = [needsMaterials && !materials && 'Alat dan Bahan', needsProcedure && !procedure && 'Langkah Kerja'].filter(Boolean);
    return {
      filled: filled.length > 0,
      text: [
        filled.length ? `${filled.join(' serta ')} diisi dari modul.` : '',
        missing.length ? `Modul tidak memuat ${missing.join(' atau ')}.` : '',
      ].filter(Boolean).join(' '),
    };
  }

  function generateHasil() {
    if (!moduleFile || !key || busy) return false;
    const hasil = latest.current.hasil;
    const fillModuleFields = (hasil.showAlatBahan !== false && !hasil.alat_bahan.trim()) ||
      (hasil.showLangkahKerja !== false && !hasil.langkah_kerja.trim());
    const jobs = hasil.screenshots.flatMap((item, index) =>
      item.tipe === 'image' && item.file && !item.penjelasan_bawah.trim()
        ? [{ id: item.id, file: item.file, url: item.url, previous: item.penjelasan_bawah, label: `Gambar 2.${index + 1}` }] : []
    );
    if (!jobs.length && !fillModuleFields) return false;
    void run({ type: 'hasil' }, 'Menyiapkan Hasil Praktikum…', async (signal) => {
      const moduleDetails = await getModule(signal);
      signal.throwIfAborted();
      if (!moduleDetails) return;
      const fields = fillModuleFields ? applyModuleDetails(moduleDetails) : undefined;
      if (!jobs.length) {
        setStatus({ text: fields?.text || 'Isian Hasil Praktikum sudah lengkap.', error: Boolean(fields?.text && !fields.filled) });
        return;
      }
      await describe('hasil', jobs, () => '', hasilImages, moduleDetails.context, signal, (job, result) => {
        const matches = (item: Report['hasil']['screenshots'][number]) =>
          item.id === job.id && item.tipe === 'image' && item.file === job.file &&
          item.url === job.url && item.penjelasan_bawah === job.previous;
        if (!latest.current.hasil.screenshots.some(matches)) return false;
        update((previous) => ({
          ...previous,
          hasil: {
            ...previous.hasil,
            screenshots: previous.hasil.screenshots.map((item) => matches(item) ? {
              ...item,
              judul: item.judul.trim() ? item.judul : result.title,
              penjelasan_bawah: result.description,
            } : item),
          },
        }));
        return true;
      }, fields);
    });
    return true;
  }

  function generatePostTest() {
    if (!key || busy) return false;
    const jobs = latest.current.postTest.flatMap((question, index) => {
      if (!question.pertanyaan.trim()) return [];
      return getPostAnswerItems(question).flatMap((item, attachmentIndex) =>
        item.tipe === 'image' && item.file && !item.penjelasan.trim()
          ? [{
            id: item.id, file: item.file, url: item.url, previous: item.penjelasan,
            questionId: question.id, question: question.pertanyaan,
            label: `soal ${index + 1}, lampiran ${attachmentIndex + 1}`,
          }] : []
      );
    });
    if (!jobs.length) return false;
    void run({ type: 'posttest' }, 'Menganalisis gambar Post-Test…', async (signal) => {
      const moduleDetails = await getModule(signal);
      await describe('posttest', jobs, (job) => job.question, (report, job) => {
        const question = report.postTest.find((item) => item.id === job.questionId && item.pertanyaan === job.question);
        return question ? postTestImages(question) : [];
      }, moduleDetails?.context ?? '', signal, (job, result) => {
        const matchesQuestion = (item: SoalItem) =>
          item.id === job.questionId && item.pertanyaan === job.question;
        const matchesImage = (item: ReturnType<typeof getPostAnswerItems>[number]) =>
          item.id === job.id && item.tipe === 'image' && item.file === job.file &&
          item.url === job.url && item.penjelasan === job.previous;
        const current = latest.current.postTest.find(matchesQuestion);
        if (!current || !getPostAnswerItems(current).some(matchesImage)) return false;
        update((previous) => ({
          ...previous,
          postTest: previous.postTest.map((item) => matchesQuestion(item) ? {
            ...item,
            jawaban_items: getPostAnswerItems(item).map((image) => matchesImage(image) ? {
              ...image,
              judul: image.judul.trim() ? image.judul : result.title,
              penjelasan: result.description,
            } : image),
          } : item),
        }));
        return true;
      });
    });
    return true;
  }

  function generateFeedback(note: string) {
    if (!key || busy) return false;
    const report = latest.current;
    const context = feedbackContext(report, note);
    if (!context && !moduleFile) return false;
    if (report.feedback.trim() && !window.confirm('Ganti feedback ini dengan hasil AI?')) return false;
    void run({ type: 'feedback' }, 'Menyiapkan feedback…', async (signal) => {
      const moduleDetails = await getModule(signal);
      signal.throwIfAborted();
      setStatus({ text: 'Menulis feedback praktikum…' });
      const result = await requestAi(fetchWithSession, 'feedback', key, null, signal, {
        context, moduleContext: moduleDetails?.context, draftNonce: getDraftNonce(),
      });
      signal.throwIfAborted();
      if (latest.current.feedback !== report.feedback) {
        throw new Error('Feedback berubah selama proses. Isian terbaru dipertahankan.');
      }
      update((previous) => previous.feedback === report.feedback ? { ...previous, feedback: result.paragraph } : previous);
      setStatus({ text: 'Draf feedback sudah diisi.' });
    });
    return true;
  }

  function resume(note: string) {
    if (!pausedTask || !key || busy) return;
    let started: boolean;
    switch (pausedTask.type) {
      case 'pretest': started = generatePreTest(); break;
      case 'hasil': started = generateHasil(); break;
      case 'posttest': started = generatePostTest(); break;
      case 'feedback': started = generateFeedback(note); break;
    }
    if (!started) setStatus({ text: 'Proses belum dilanjutkan. Periksa bahan dan bagian yang masih kosong.' });
  }

  return {
    hasKey: Boolean(key), busy, status, paused: Boolean(pausedTask), cancel, resume,
    incomplete: finished ? incompleteMessage(data, finished) : '',
    incompleteSection: finished?.type,
    dismissIncomplete: () => setFinished(null),
    hasFeedbackSource: (note: string) => Boolean(moduleFile || feedbackContext(data, note)),
    generatePreTest, generateHasil, generatePostTest, generateFeedback,
  };
}
