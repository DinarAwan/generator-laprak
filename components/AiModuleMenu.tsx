'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, FileText, RefreshCw, Sparkles, Upload, X } from 'lucide-react';
import { MAX_AI_FILE_SIZE } from '@/lib/reportAi';
import type { DriveCourse, DriveMeeting } from '@/lib/reportModules';
import { supabase } from '@/lib/supabase';

type DriveTask = 'courses' | 'meetings' | 'download';

const loadingLabels: Record<DriveTask, string> = {
  courses: 'Memuat mata kuliah…',
  meetings: 'Memuat pertemuan…',
  download: 'Mengambil PDF dari Google Drive…',
};

export default function AiModuleMenu({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const active = useRef<AbortController | null>(null);
  const [courses, setCourses] = useState<DriveCourse[]>([]);
  const [meetings, setMeetings] = useState<DriveMeeting[]>([]);
  const [courseId, setCourseId] = useState('');
  const [meetingId, setMeetingId] = useState('');
  const [task, setTask] = useState<DriveTask | null>(null);
  const [driveError, setDriveError] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => () => active.current?.abort(), []);

  function stopDriveRequest() {
    active.current?.abort();
    active.current = null;
    setTask(null);
  }

  async function loadDrive(kind: DriveTask, params: Record<string, string>, apply: (response: Response, signal: AbortSignal) => Promise<void>) {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setTask(kind);
    setDriveError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Masuk kembali untuk membuka katalog modul.');
      const response = await fetch(`/api/report-modules?${new URLSearchParams(params)}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || 'Katalog Google Drive belum bisa diakses.');
      }
      await apply(response, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setDriveError(error instanceof Error ? error.message : 'Coba lagi atau unggah PDF sendiri.');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setTask(null);
      }
    }
  }

  function loadCourses(keepSelection = false) {
    if (!keepSelection) {
      setCourses([]);
      setMeetings([]);
      setCourseId('');
      setMeetingId('');
    }
    void loadDrive('courses', {}, async (response, signal) => {
      const { courses: updatedCourses }: { courses: DriveCourse[] } = await response.json();
      signal.throwIfAborted();
      setCourses(updatedCourses);
      if (keepSelection && courseId) {
        if (updatedCourses.some(({ id }) => id === courseId)) {
          selectCourse(courseId);
        } else {
          setCourseId('');
          setMeetingId('');
          setMeetings([]);
        }
      }
      if (!updatedCourses.length) setDriveError('Belum ada mata kuliah yang tersedia di katalog Drive.');
    });
  }

  function selectCourse(id: string) {
    const selectedMeeting = id === courseId ? meetingId : '';
    if (id !== courseId) {
      setMeetingId('');
      setMeetings([]);
      setCourseId(id);
    }
    if (!id) {
      stopDriveRequest();
      setDriveError('');
      return;
    }
    void loadDrive('meetings', { course: id }, async (response, signal) => {
      const { meetings: updatedMeetings }: { meetings: DriveMeeting[] } = await response.json();
      signal.throwIfAborted();
      setMeetings(updatedMeetings);
      setMeetingId(updatedMeetings.some(({ id }) => id === selectedMeeting) ? selectedMeeting : '');
      if (!updatedMeetings.length) setDriveError('Belum ada PDF pertemuan untuk mata kuliah ini.');
    });
  }

  function useSelectedModule() {
    const meeting = meetings.find(({ id }) => id === meetingId);
    if (!meeting) return;
    void loadDrive('download', { course: courseId, meeting: meeting.id }, async (response, signal) => {
      const pdf = await response.blob();
      signal.throwIfAborted();
      const name = /\.pdf$/i.test(meeting.name) ? meeting.name : `${meeting.name}.pdf`;
      onChange(new File([pdf], name, { type: 'application/pdf' }));
      dialog.current?.close();
    });
  }

  const selectClass = 'dashboard-surface min-h-11 w-full rounded-lg border border-gray-200 px-2 text-base text-gray-800 disabled:opacity-60 lg:text-sm';
  const loadingDetail = task === 'download'
    ? meetings.find(({ id }) => id === meetingId)?.name
    : task === 'meetings' ? courses.find(({ id }) => id === courseId)?.name : undefined;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={file ? 'Kelola modul PDF' : 'Unggah modul PDF'}
        title={file?.name ?? 'Pilih atau unggah modul PDF'}
        onClick={() => {
          dialog.current?.showModal();
          loadCourses();
        }}
        className="relative inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-purple-50 text-xs font-semibold text-purple-700 hover:bg-purple-100 focus-visible:outline-purple-500 lg:h-8 lg:w-auto lg:px-2"
      >
        <FileText className={`size-4 ${file ? 'lg:hidden' : ''}`} aria-hidden="true" />
        {file && <Check className="absolute bottom-1 right-1 size-2.5 lg:static lg:size-4" aria-hidden="true" />}
        <span className="hidden lg:inline">{file ? 'PDF dipilih' : 'Modul PDF'}</span>
      </button>
      <dialog
        ref={dialog}
        onClose={() => {
          if (dialog.current?.open) return;
          stopDriveRequest();
          setUploadError('');
        }}
        aria-labelledby="ai-module-title"
        className="dashboard-surface m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md space-y-4 overflow-y-auto rounded-2xl border border-gray-200 p-4 text-gray-900 shadow-xl backdrop:bg-black/60 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="ai-module-title" className="text-base font-semibold">Modul PDF pertemuan</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Tutup pengaturan modul PDF" className="grid size-9 shrink-0 place-items-center rounded-lg text-gray-600 hover:bg-gray-100">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-gray-600">Satu modul untuk Pre-Test, Hasil Praktikum, dan Post-Test. Ukuran maksimal 4 MB.</p>
        {file && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-purple-50 px-3 py-2 text-sm text-purple-700">
            <span className="min-w-0 break-words">Modul dipilih: {file.name}</span>
            <button type="button" onClick={() => { stopDriveRequest(); onChange(null); dialog.current?.close(); }} className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50">Hapus modul</button>
          </div>
        )}

        <section aria-labelledby="module-drive-title" className="space-y-3 rounded-xl border border-gray-200 p-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h3 id="module-drive-title" className="text-sm font-semibold text-gray-800">Pilih dari Google Drive</h3>
            <button type="button" onClick={() => loadCourses(true)} disabled={Boolean(task)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50">
              <RefreshCw aria-hidden="true" className="size-3.5" /> Muat ulang
            </button>
          </div>
          <div aria-busy={task === 'courses' || task === 'meetings'} className="grid gap-2 min-[400px]:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <label htmlFor="module-course" className="block text-xs font-medium text-gray-700">Mata Kuliah</label>
              <select id="module-course" className={selectClass} value={courseId} disabled={!courses.length || task === 'courses' || task === 'download'} onChange={(event) => selectCourse(event.target.value)}>
                <option value="">Pilih mata kuliah</option>
                {courses.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <label htmlFor="module-meeting" className="block text-xs font-medium text-gray-700">Pertemuan</label>
              <select id="module-meeting" className={selectClass} value={meetingId} disabled={!meetings.length || Boolean(task)} onChange={(event) => { setMeetingId(event.target.value); setDriveError(''); }}>
                <option value="">Pilih pertemuan</option>
                {meetings.map(({ id, number }) => <option key={id} value={id}>Pertemuan {number}</option>)}
              </select>
            </div>
          </div>
          <div role="status" aria-atomic="true" className={task ? undefined : 'sr-only'}>
            {task && (
              <div className="module-loading relative flex min-h-14 items-center gap-3 overflow-hidden rounded-xl border border-purple-100 px-3 py-2.5">
                <span aria-hidden="true" className="module-loading-icon relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full text-purple-700">
                  <Sparkles className="relative z-10 size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight text-gray-800">{loadingLabels[task]}</p>
                  {loadingDetail && <p className="mt-0.5 break-words text-xs text-gray-600">{loadingDetail}</p>}
                </div>
                <span aria-hidden="true" className="module-loading-track absolute inset-x-0 bottom-0 h-0.5 overflow-hidden" />
              </div>
            )}
          </div>
          {driveError && <p role="alert" className="text-xs text-red-600">{driveError}</p>}
          <button type="button" onClick={useSelectedModule} disabled={!meetingId || Boolean(task)} className="min-h-10 rounded-lg bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
            {task === 'download' ? 'Mengunduh modul…' : 'Pakai Modul'}
          </button>
        </section>

        <section aria-labelledby="module-upload-title" className="space-y-2">
          <h3 id="module-upload-title" className="text-sm font-semibold text-gray-800">Unggah sendiri</h3>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-within:outline-2 focus-within:outline-blue-500">
            <Upload aria-hidden="true" className="size-4" /> Pilih file PDF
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
                  setUploadError('Pilih potongan modul berupa file PDF dengan ukuran maksimal 4 MB.');
                  return;
                }
                stopDriveRequest();
                onChange(selected.type === 'application/pdf' ? selected : new File([selected], selected.name, {
                  type: 'application/pdf',
                  lastModified: selected.lastModified,
                }));
                dialog.current?.close();
              }}
            />
          </label>
          {uploadError && <p role="alert" className="text-xs text-red-600">{uploadError}</p>}
        </section>
      </dialog>
    </>
  );
}
