'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { FormData as LaprakFormData } from '@/lib/types';
import CoverTab from '@/components/tabs/CoverTab';
import PreTestTab from '@/components/tabs/PreTestTab';
import HasilTab from '@/components/tabs/HasilTab';
import PostTestTab from '@/components/tabs/PostTestTab';
import DaftarTab from '@/components/tabs/DaftarTab';
import FeedbackTab from '@/components/tabs/FeedbackTab';
import { useReportAi } from '@/lib/useReportAi';
import type { UpdateReport } from '@/lib/useReportAi';
import { BookOpen, FlaskConical, BarChart3, ClipboardCheck, LayoutList, MessageSquareText, TriangleAlert, X } from 'lucide-react';

interface FormPanelProps {
  data: LaprakFormData;
  activeTab: ReportTabId;
  onTabChange: (tab: ReportTabId, trigger: HTMLElement) => void;
  onChange: (data: LaprakFormData) => void;
  aiMode: boolean;
  aiKey: string;
  aiModule: File | null;
  onChangeAiKey: () => void;
  updateDraft: UpdateReport;
}

export const reportTabs = [
  { id: 'cover', label: 'Cover', icon: BookOpen, color: 'blue' },
  { id: 'daftar', label: ' Daftar Isi \n (Opsional)', icon: LayoutList, color: 'cyan' },
  { id: 'pretest', label: 'Pre-Test', icon: FlaskConical, color: 'emerald' },
  { id: 'hasil', label: 'Hasil', icon: BarChart3, color: 'amber' },
  { id: 'posttest', label: 'Post-Test', icon: ClipboardCheck, color: 'purple' },
  { id: 'feedback', label: 'Feedback', icon: MessageSquareText, color: 'rose' },
] as const;

export type ReportTabId = typeof reportTabs[number]['id'];

const tabColors: Record<string, string> = {
  blue: 'bg-blue-50 text-blue-700 border-blue-500',
  cyan: 'bg-cyan-50 text-cyan-700 border-cyan-500',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-500',
  amber: 'bg-amber-50 text-amber-700 border-amber-500',
  purple: 'bg-purple-50 text-purple-700 border-purple-500',
  rose: 'bg-rose-50 text-rose-700 border-rose-500',
};

const tabInactiveColors: Record<string, string> = {
  blue: 'hover:bg-blue-50/50 hover:text-blue-600',
  cyan: 'hover:bg-cyan-50/50 hover:text-cyan-600',
  emerald: 'hover:bg-emerald-50/50 hover:text-emerald-600',
  amber: 'hover:bg-amber-50/50 hover:text-amber-600',
  purple: 'hover:bg-purple-50/50 hover:text-purple-600',
  rose: 'hover:bg-rose-50/50 hover:text-rose-600',
};

export default function FormPanel({ data, activeTab, onTabChange, onChange, aiMode, aiKey, aiModule, onChangeAiKey, updateDraft }: FormPanelProps) {
  const [feedbackNote, setFeedbackNote] = useState('');
  const [showPreTestEditors, setShowPreTestEditors] = useState(false);
  const [showHasilEditors, setShowHasilEditors] = useState(false);
  const ai = useReportAi(aiMode, aiKey, aiModule, data, updateDraft);
  const editor = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (editor.current) editor.current.scrollTop = 0;
  }, [activeTab]);

  return (
    <div className="h-full min-h-0 flex flex-col">
      {/* Tab Navigation */}
      <div className="hidden border-b border-gray-100 px-2 pt-2 gap-1 shrink-0 overflow-x-auto lg:flex">
        {reportTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={(event) => onTabChange(tab.id, event.currentTarget)}
              aria-pressed={isActive}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-t-lg border-b-2 transition-all ${
                tab.id === 'daftar' ? 'whitespace-pre-line' : 'whitespace-nowrap'
              } ${
                isActive
                  ? tabColors[tab.color]
                  : `border-transparent text-gray-400 ${tabInactiveColors[tab.color]}`
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label.trim()}</span>
            </button>
          );
        })}
      </div>

      {aiMode && (ai.hasKey || ai.paused) && ai.status && (
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-gray-200 bg-purple-50 px-4 py-2">
          <p role={ai.status.error ? 'alert' : 'status'} className={`max-h-24 overflow-y-auto text-xs ${ai.status.error ? 'text-red-600' : 'text-gray-700'}`}>
            {ai.status.text}
          </p>
          {ai.busy && <button type="button" onClick={ai.cancel} className="shrink-0 text-xs font-semibold text-purple-700 underline">Batalkan proses</button>}
          {ai.paused && !ai.busy && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onChangeAiKey} className="rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100">{ai.hasKey ? 'Ganti API key' : 'Masukkan API key'}</button>
              <button type="button" onClick={() => ai.resume(feedbackNote)} disabled={!ai.hasKey} className="rounded-md bg-purple-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 disabled:opacity-50">Lanjutkan proses</button>
            </div>
          )}
        </div>
      )}

      {aiMode && ai.incomplete && (
        <div className="report-ai-notice dashboard-chrome no-print pointer-events-none visible fixed z-30 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 shadow-lg sm:p-4">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-amber-700" />
          <div role="status" aria-atomic="true" className="min-w-0 flex-1">
            {ai.incompleteSection !== 'pretest' && <p className="text-sm font-semibold">AI belum selesai mengisi</p>}
            <p className={ai.incompleteSection === 'pretest' ? 'text-sm font-semibold leading-snug' : 'mt-1 text-sm leading-snug'}>{ai.incomplete}</p>
          </div>
          <button type="button" aria-label="Tutup pemberitahuan AI" onClick={ai.dismissIncomplete} className="pointer-events-auto grid size-8 shrink-0 place-items-center rounded-md hover:bg-amber-100 focus-visible:outline-2">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}

      {/* Tab Content */}
      <div ref={editor} className="dashboard-editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5">
        {activeTab === 'cover' && (
          <CoverTab
            data={data.cover}
            onChange={(cover) => onChange({ ...data, cover })}
          />
        )}
        {activeTab === 'daftar' && (
          <DaftarTab
            data={data}
            onChange={onChange}
          />
        )}
        {activeTab === 'pretest' && (
          <PreTestTab
            data={data.preTest}
            onChange={(preTest) => onChange({ ...data, preTest })}
            sheet={data.preTestSheet}
            onSheetChange={(preTestSheet) => onChange({ ...data, preTestSheet })}
            ai={aiMode ? {
              ready: ai.hasKey && !ai.busy,
              showEditors: showPreTestEditors,
              generate: () => {
                setShowPreTestEditors(true);
                ai.generatePreTest();
              },
            } : undefined}
          />
        )}
        {activeTab === 'hasil' && (
          <HasilTab
            data={data.hasil}
            onChange={(hasil) => onChange({ ...data, hasil })}
            ai={aiMode ? {
              hasKey: ai.hasKey,
              busy: ai.busy,
              hasModule: Boolean(aiModule),
              showEditors: showHasilEditors,
              generate: () => {
                setShowHasilEditors(true);
                ai.generateHasil();
              },
            } : undefined}
          />
        )}
        {activeTab === 'posttest' && (
          <PostTestTab
            data={data.postTest}
            onChange={(postTest) => onChange({ ...data, postTest })}
            ai={aiMode ? { ready: ai.hasKey && !ai.busy, generate: ai.generatePostTest } : undefined}
          />
        )}
        {activeTab === 'feedback' && (
          <FeedbackTab
            value={data.feedback ?? ''}
            onChange={(feedback) => onChange({ ...data, feedback })}
            ai={aiMode ? {
              ready: ai.hasKey && !ai.busy && ai.hasFeedbackSource(feedbackNote),
              busy: ai.busy,
              note: feedbackNote,
              onNoteChange: setFeedbackNote,
              generate: () => ai.generateFeedback(feedbackNote),
            } : undefined}
          />
        )}
      </div>
    </div>
  );
}
