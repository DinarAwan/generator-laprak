import type { CoverData } from './types';

const jakartaDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const indonesianDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});

export function getTodayPracticumDate(now = new Date()): string {
  const parts = jakartaDate.formatToParts(now);
  const part = (type: 'year' | 'month' | 'day') => parts.find((entry) => entry.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function formatCoverSchedule(cover: CoverData): string {
  const { tanggal_praktikum: date, sesi_praktikum: session, hari_tanggal: legacy } = cover;
  if (date === undefined && session === undefined && legacy?.trim()) return legacy.trim();

  const selectedDate = date ? new Date(`${date}T00:00:00Z`) : null;
  const validDate = selectedDate && !Number.isNaN(selectedDate.getTime())
    ? selectedDate
    : new Date(`${getTodayPracticumDate()}T00:00:00Z`);

  const formatted = indonesianDate.formatToParts(validDate)
    .filter((part) => part.type !== 'literal')
    .map((part) => part.value)
    .join(' ');
  const sessionText = session?.trim();
  return sessionText ? `${formatted} | ${sessionText}` : formatted;
}
