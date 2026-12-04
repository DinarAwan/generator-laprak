export const REPORT_AI_MODEL = 'gemini-3.5-flash-lite';
export const MAX_AI_FILE_SIZE = 4 * 1024 * 1024;
export const MAX_IMAGE_SEQUENCE_LENGTH = 3000;
export const UNREADABLE_PRETEST = '[bagian tidak terbaca]';
export const AI_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const REPORT_IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg';

export function toReportImage(file: File): File | null {
  if (!file.size) return null;
  if (file.type === 'image/png' || file.type === 'image/jpeg') return file;

  let mime = '';
  if (file.type === 'image/jpg') {
    mime = 'image/jpeg';
  } else if (!file.type || file.type === 'application/octet-stream') {
    if (/\.png$/i.test(file.name)) mime = 'image/png';
    if (/\.jpe?g$/i.test(file.name)) mime = 'image/jpeg';
  }
  return mime ? new File([file], file.name, { type: mime, lastModified: file.lastModified }) : null;
}

export function normalizeGeminiKey(value: string): string {
  return value.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim().replace(/^(["'])(.*)\1$/, '$2').trim();
}

export function isGeminiKey(value: string): boolean {
  return /^[A-Za-z0-9_.~+/=-]{10,1024}$/.test(value);
}

export interface AiImageResult {
  title: string;
  description: string;
  needsReview: boolean;
}

export interface AiModuleResult {
  context: string;
  materials: string[];
  procedure: string;
}

export interface AiResults {
  pretest: {
    questions: { question: string; answer: string }[];
    warnings: string[];
  };
  'pretest-retry': {
    answers: { number: number; question: string; answer: string }[];
    warnings: string[];
  };
  module: AiModuleResult;
  hasil: AiImageResult;
  posttest: AiImageResult;
  feedback: { paragraph: string };
}

export type AiAction = keyof AiResults;
