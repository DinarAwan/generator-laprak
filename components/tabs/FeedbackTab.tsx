'use client';

import { ReportTextarea } from '@/components/ReportTextField';
import { AiButton } from '@/components/ReportAiControls';

interface FeedbackTabProps {
  value: string;
  onChange: (text: string) => void;
  ai?: {
    ready: boolean;
    busy: boolean;
    note: string;
    onNoteChange: (text: string) => void;
    generate: () => void;
  };
}

export default function FeedbackTab({ value, onChange, ai }: FeedbackTabProps) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <span className="w-7 h-7 bg-rose-100 text-rose-700 rounded-lg flex items-center justify-center text-sm font-bold">5</span>
          Feedback
        </h3>
        {ai && <AiButton onClick={ai.generate} disabled={!ai.ready}>Buat feedback</AiButton>}
      </div>

      {ai && (
        <div className="space-y-1">
          <label htmlFor="feedback-note" className="block text-xs font-medium text-gray-700">Catatan pengalaman (opsional)</label>
          <ReportTextarea
            id="feedback-note"
            value={ai.note}
            onValueChange={ai.onNoteChange}
            placeholder="Misalnya, bagian yang mudah dipahami atau bantuan yang kamu dapat dari asisten..."
            rows={3}
            maxLength={1000}
            disabled={ai.busy}
            className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
          />
        </div>
      )}

      <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
        <label htmlFor="practicum-feedback" className="block text-xs font-medium text-gray-500 mb-1">
          Feedback Praktikum <span className="text-gray-400">(satu paragraf, bisa dikosongkan)</span>
        </label>
        <ReportTextarea
          id="practicum-feedback"
          value={value ?? ''}
          onValueChange={(value) => onChange(value)}
          placeholder="Tuliskan kesan, pesan, atau masukan untuk praktikum ini..."
          rows={6}
          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all outline-none text-sm resize-y"
        />
      </div>
    </div>
  );
}
