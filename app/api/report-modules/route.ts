import { createClient } from '@supabase/supabase-js';
import { MAX_AI_FILE_SIZE } from '@/lib/reportAi';
import type { DriveCourse, DriveMeeting } from '@/lib/reportModules';

const CATALOG_ID = '1hdyhuYRpNZ1HLs5l0oYHNKKMG-zo-AVK';
const DRIVE_ID = /^[\w-]{10,100}$/;
const responseHeaders = { 'Cache-Control': 'private, no-store' };
const PDF_TOO_LARGE = 'PDF modul melebihi 4 MB. Pilih pertemuan lain atau unggah potongan modul yang lebih kecil.';

class ModuleError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

function entryName(raw: string) {
  const entities: Record<string, string> = {
    '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&#34;': '"',
  };
  return raw.replace(/&(amp|lt|gt|quot|apos|#39|#34);/g, (match) => entities[match] ?? match).trim();
}

async function folderEntries(folderId: string) {
  // The publicly shared catalog uses Drive's embedded listing.
  const url = new URL('https://drive.google.com/embeddedfolderview');
  url.searchParams.set('id', folderId);
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { 'Cache-Control': 'no-cache' },
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new ModuleError(502, 'Folder modul tidak bisa dibuka dari Google Drive.');
  const html = await response.text();
  return html.split(/<div\s+class="flip-entry"[^>]*>/i).slice(1).flatMap((entry) => {
    const link = entry.match(/<a\b[^>]*\bhref="https:\/\/drive\.google\.com\/(drive\/folders|file\/d)\/([\w-]+)(?=[/?"])/i);
    const title = entry.match(/<div\s+class="flip-entry-title">([^<]+)<\/div>/i)?.[1];
    if (!link || !title || !DRIVE_ID.test(link[2])) return [];
    return [{ id: link[2], name: entryName(title), folder: link[1] === 'drive/folders' }];
  });
}

async function listCourses(): Promise<DriveCourse[]> {
  const courses = (await folderEntries(CATALOG_ID)).filter((entry) => entry.folder).map(({ id, name }) => ({
    id,
    name: name.replace(/[_-]+/g, ' ').replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase('id')),
  }));
  return courses.sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

async function listMeetings(courseId: string): Promise<DriveMeeting[]> {
  const entries = await folderEntries(courseId);
  return entries.flatMap(({ id, name, folder }) => {
    const match = name.match(/^pertemuan[\s_-]+(\d{1,2})(?:\.pdf)?$/i);
    const number = Number(match?.[1]);
    return !folder && number >= 1 && number <= 14 ? [{ id, number, name }] : [];
  }).sort((a, b) => a.number - b.number || a.name.localeCompare(b.name, 'id'));
}

async function downloadPdf(id: string, signal: AbortSignal) {
  const url = new URL('https://drive.usercontent.google.com/download');
  url.search = new URLSearchParams({ id, export: 'download', confirm: 't' }).toString();
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
  });
  if (!response.ok || !response.body) throw new ModuleError(502, 'PDF tidak dapat diunduh dari Google Drive.');
  if (Number(response.headers.get('content-length')) > MAX_AI_FILE_SIZE) {
    await response.body.cancel();
    throw new ModuleError(413, PDF_TOO_LARGE);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_AI_FILE_SIZE) {
        await reader.cancel();
        throw new ModuleError(413, PDF_TOO_LARGE);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const pdf = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    pdf.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (!Buffer.from(pdf.subarray(0, 1024)).includes('%PDF-')) {
    throw new ModuleError(502, 'Google Drive tidak mengirim PDF. Periksa izin unduh atau pilih modul lain.');
  }
  return new Response(pdf, { headers: { ...responseHeaders, 'Content-Type': 'application/pdf' } });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course');
    const meetingId = searchParams.get('meeting');
    if ((courseId !== null && !DRIVE_ID.test(courseId)) || (meetingId !== null && (!courseId || !DRIVE_ID.test(meetingId)))) {
      throw new ModuleError(400, 'Pilihan modul tidak valid.');
    }

    const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new ModuleError(401, 'Masuk kembali untuk membuka katalog modul.');
    const auth = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: { user } } = await auth.auth.getUser(token);
    if (!user) throw new ModuleError(401, 'Sesi login berakhir. Masuk kembali untuk membuka katalog modul.');

    const courses = await listCourses();
    if (!courseId) return Response.json({ courses }, { headers: responseHeaders });
    if (!courses.some(({ id }) => id === courseId)) throw new ModuleError(404, 'Mata kuliah tidak ditemukan di katalog.');

    const meetings = await listMeetings(courseId);
    if (!meetingId) return Response.json({ meetings }, { headers: responseHeaders });
    if (!meetings.some(({ id }) => id === meetingId)) throw new ModuleError(404, 'PDF pertemuan tidak ditemukan di mata kuliah ini.');
    return await downloadPdf(meetingId, request.signal);
  } catch (error) {
    return Response.json({ error: error instanceof ModuleError ? error.message : 'Katalog Google Drive belum bisa diakses. Coba lagi atau unggah PDF sendiri.' }, {
      status: error instanceof ModuleError ? error.status : 502,
      headers: responseHeaders,
    });
  }
}
