'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';
import LiveCanvas from '@/components/LiveCanvas';
import type { FormData } from '@/lib/types';

const PAPER_WIDTH = 210 * 96 / 25.4;
const zoomLevels = [1, 1.35, 1.75, 2.25];

export default function DashboardPreview({ data }: { data: FormData }) {
  const desk = useRef<HTMLDivElement>(null);
  const [fitScale, setFitScale] = useState(0.4);
  const [zoom, setZoom] = useState(0);

  useEffect(() => {
    const element = desk.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setFitScale(Math.min(1, entry.contentRect.width / PAPER_WIDTH));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const zoomButton = 'grid size-11 place-items-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 disabled:opacity-40';

  return (
    <>
      <div className="dashboard-chrome dashboard-surface no-print flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-3 py-1 lg:hidden">
        <span className="text-sm font-medium text-gray-700">Halaman A4</span>
        <div role="group" aria-label="Ukuran pratinjau" className="flex items-center gap-1.5">
          <button type="button" aria-label="Perkecil pratinjau" className={zoomButton} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
            <Minus aria-hidden="true" className="size-4" />
          </button>
          <button type="button" className="h-11 rounded-lg px-2 text-xs font-semibold text-gray-700 hover:bg-gray-100" onClick={() => setZoom(0)}>Pas lebar</button>
          <button type="button" aria-label="Perbesar pratinjau" className={zoomButton} disabled={zoom === zoomLevels.length - 1} onClick={() => setZoom(zoom + 1)}>
            <Plus aria-hidden="true" className="size-4" />
          </button>
        </div>
      </div>
      <div
        ref={desk}
        className="dashboard-desk min-h-0 flex-1 overflow-auto overscroll-contain bg-gray-100 p-3 lg:p-8"
        style={{ '--report-fit-scale': fitScale, '--report-zoom': zoomLevels[zoom] } as CSSProperties}
      >
        <div className="dashboard-preview-track flex w-max min-w-full justify-center">
          <div className="a4-wrapper">
            <LiveCanvas data={data} />
          </div>
        </div>
      </div>
    </>
  );
}
