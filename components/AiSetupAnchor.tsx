'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export default function AiSetupAnchor({ active, blocked, message, onDismiss, children }: {
  active: boolean;
  blocked: boolean;
  message: string;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const dismissButton = useRef<HTMLButtonElement>(null);
  const messageId = useId();

  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => anchor.current?.querySelector<HTMLButtonElement>('button')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [active]);

  return (
    <div
      ref={anchor}
      inert={blocked}
      role={active ? 'dialog' : undefined}
      aria-modal={active || undefined}
      aria-labelledby={active ? messageId : undefined}
      className={`relative flex shrink-0 items-center${active ? ' z-20' : ''}`}
      onKeyDown={(event) => {
        if (!active || !(event.target instanceof HTMLElement) || event.target.closest('dialog[open]')) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          onDismiss();
        }
        if (event.key === 'Tab') {
          event.preventDefault();
          const trigger = anchor.current?.querySelector<HTMLButtonElement>('button');
          (event.target === dismissButton.current ? trigger : dismissButton.current)?.focus();
        }
      }}
    >
      {children}
      {active && (
        <div className="ai-setup-bubble dashboard-surface absolute top-full z-10 mt-2.5 flex items-start gap-1 rounded-xl border border-purple-100 py-1.5 pl-2.5 pr-1 shadow-xl">
          <p id={messageId} className="relative flex-1 py-1 text-xs font-semibold leading-snug text-purple-700">{message}</p>
          <button ref={dismissButton} type="button" aria-label="Tutup petunjuk Mode AI" onClick={onDismiss} className="relative grid size-7 shrink-0 place-items-center rounded-md text-gray-600 hover:bg-gray-100 focus-visible:outline-2">
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
