import type { Draft, Layout } from './types';

export function formatPoemAsText(draft: Draft, layout: Layout): string {
  const title = draft.title.trim() || '无题';
  const stanzaLines: string[] = [];
  let slotIndex = 0;
  let segmentIndex = 0;

  for (const stanza of layout.stanzas) {
    let line = '';
    for (const segment of stanza) {
      for (let offset = 0; offset < segment.tones.length; offset += 1) {
        line += draft.chars[slotIndex] || '□';
        slotIndex += 1;
      }
      line += draft.punctuation[segmentIndex] ?? '';
      segmentIndex += 1;
    }
    stanzaLines.push(line);
  }

  return `${title}\n\n${stanzaLines.join('\n')}\n`;
}

