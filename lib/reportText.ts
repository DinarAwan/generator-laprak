export const BULLET_PREFIX = '• ';

const BULLET_MARKER = /^(?:[•●◦▪‣∙·○]\s*|[-*–]\s+)/u;
const NUMBERED_MARKER = /^\d+[.)]\s+/;

export function reportTextLines(text: string) {
  const lines: { text: string; bullet: boolean; spaceBefore: boolean }[] = [];
  let hasBlankLine = false;

  for (const line of text.split(/\r\n?|\n/)) {
    const trimmed = line.trim();
    const marker = trimmed.match(BULLET_MARKER)?.[0];
    const content = marker ? trimmed.slice(marker.length).trimStart() : trimmed;
    if (!content) {
      hasBlankLine = true;
      continue;
    }

    const previous = lines.at(-1);
    const sameList = previous && (
      (marker && previous.bullet) ||
      (!marker && !previous.bullet && NUMBERED_MARKER.test(content) && NUMBERED_MARKER.test(previous.text))
    );
    lines.push({
      text: content,
      bullet: Boolean(marker),
      spaceBefore: Boolean(previous && hasBlankLine && !sameList),
    });
    hasBlankLine = false;
  }
  return lines;
}

export function normalizeReportPaste(text: string): string {
  return reportTextLines(text).map(({ text, bullet, spaceBefore }) =>
    `${spaceBefore ? '\n' : ''}${bullet ? BULLET_PREFIX : ''}${text}`
  ).join('\n');
}
