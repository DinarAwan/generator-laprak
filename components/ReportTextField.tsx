'use client';

import { useRef } from 'react';
import type { ClipboardEvent, ComponentPropsWithoutRef } from 'react';
import { List } from 'lucide-react';
import { BULLET_PREFIX, normalizeReportPaste } from '@/lib/reportText';

type TextField = HTMLInputElement | HTMLTextAreaElement;

function clipboardListText(html: string): string {
  if (!/<(?:ul|ol)\b/i.test(html)) return '';

  const template = document.createElement('template');
  template.innerHTML = html;

  const isList = (node: Node) => node instanceof HTMLElement && (node.tagName === 'UL' || node.tagName === 'OL');
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? '').replace(/\s+/g, ' ');
    }
    if (!(node instanceof HTMLElement)) return '';

    const tag = node.tagName;
    if (tag === 'STYLE' || tag === 'SCRIPT') return '';
    if (tag === 'BR') return '\n';
    if (isList(node)) {
      const ordered = tag === 'OL';
      const reversed = ordered && node.hasAttribute('reversed');
      const items = Array.from(node.children).filter((item) => item.tagName === 'LI');
      const initial = reversed ? items.length : 1;
      const start = Number(node.getAttribute('start') ?? initial);
      let number = Number.isInteger(start) ? start : initial;
      const result = items.map((item) => {
        const value = item.getAttribute('value');
        if (ordered && value !== null && Number.isInteger(Number(value))) number = Number(value);
        const children = Array.from(item.childNodes);
        const body = children.filter((child) => !isList(child)).map(read).join('').trim();
        const nested = children.filter(isList).map(read).join('');
        const marker = ordered ? `${number}. ` : BULLET_PREFIX;
        if (ordered) number += reversed ? -1 : 1;
        return `${marker}${body}\n${nested}`;
      });
      return `\n${result.join('')}`;
    }
    const body = Array.from(node.childNodes).map(read).join('');
    return tag === 'P' || tag === 'DIV' ? `${body}\n\n` : body;
  };

  return Array.from(template.content.childNodes).map(read).join('');
}

function editText(field: TextField, text: string, change: (value: string) => void, start: number, end: number) {
  const next = field.value.slice(0, start) + text + field.value.slice(end);
  const caret = start + text.length;
  change(next);
  requestAnimationFrame(() => {
    if (field.isConnected && document.activeElement === field && field.value === next) {
      field.setSelectionRange(caret, caret);
    }
  });
}

function pasteText(event: ClipboardEvent<TextField>, change: (value: string) => void) {
  const field = event.currentTarget;
  const plain = event.clipboardData.getData('text/plain');
  const text = field instanceof HTMLTextAreaElement
    ? normalizeReportPaste(clipboardListText(event.clipboardData.getData('text/html')) || plain)
    : plain.replace(/(?:[ \t]*[\r\n]+)+[ \t]*/g, ' ');
  if (!text || text === plain || field.selectionStart === null || field.selectionEnd === null) return;

  event.preventDefault();
  editText(field, text, change, field.selectionStart, field.selectionEnd);
}

type TextInputProps = Omit<ComponentPropsWithoutRef<'input'>, 'onChange' | 'onPaste' | 'type'> & {
  onValueChange: (text: string) => void;
};

export function ReportTextInput({ onValueChange, ...props }: TextInputProps) {
  return (
    <input
      {...props}
      type="text"
      onChange={(event) => onValueChange(event.target.value)}
      onPaste={(event) => pasteText(event, onValueChange)}
    />
  );
}

type TextareaProps = Omit<ComponentPropsWithoutRef<'textarea'>, 'onChange' | 'onPaste'> & {
  onValueChange: (text: string) => void;
  bullets?: boolean;
};

export function ReportTextarea({ onValueChange, bullets, ...props }: TextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const textarea = (
    <textarea
      {...props}
      ref={ref}
      onChange={(event) => onValueChange(event.target.value)}
      onPaste={(event) => pasteText(event, onValueChange)}
      onKeyDown={(event) => {
        props.onKeyDown?.(event);
        if (!bullets || event.defaultPrevented || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
        const field = event.currentTarget;
        const { value, selectionStart: start, selectionEnd: end } = field;
        if (start !== end) return;
        const lineStart = start === 0 ? 0 : value.lastIndexOf('\n', start - 1) + 1;
        const nextNewline = value.indexOf('\n', start);
        const line = value.slice(lineStart, nextNewline === -1 ? value.length : nextNewline);
        if (!line.startsWith(BULLET_PREFIX) || start < lineStart + BULLET_PREFIX.length) return;

        event.preventDefault();
        if (!line.slice(BULLET_PREFIX.length).trim()) {
          editText(field, '', onValueChange, lineStart, lineStart + line.length);
        } else {
          editText(field, `\n${BULLET_PREFIX}`, onValueChange, start, end);
        }
      }}
    />
  );

  if (!bullets) return textarea;

  return (
    <>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const field = ref.current;
          if (!field) return;
          const { value, selectionStart, selectionEnd } = field;
          const start = selectionStart === 0 ? 0 : value.lastIndexOf('\n', selectionStart - 1) + 1;
          const nextNewline = value.indexOf('\n', Math.max(selectionStart, selectionEnd - 1));
          const end = nextNewline === -1 ? value.length : nextNewline;
          const lines = value.slice(start, end).split('\n');
          const remove = lines.every((line) => line.startsWith(BULLET_PREFIX));
          const replacement = lines.map((line) => {
            if (remove) return line.slice(BULLET_PREFIX.length);
            return line.startsWith(BULLET_PREFIX) ? line : BULLET_PREFIX + line;
          }).join('\n');
          field.focus();
          editText(field, replacement, onValueChange, start, end);
        }}
        className="mb-2 inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-emerald-50"
      >
        <List className="h-4 w-4" aria-hidden="true" />
        Poin bullet
      </button>
      {textarea}
    </>
  );
}
