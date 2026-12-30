import { useEffect, useRef } from 'react';
import { getReadings } from '../lib/rhymes';
import type { Analysis, Draft, Layout, RimeBookId } from '../lib/types';
import { CharCell } from './CharCell';

interface PoemGridProps {
  layout: Layout;
  draft: Draft;
  analysis: Analysis;
  bookId: RimeBookId;
  selectedIndex: number | null;
  focusRequest: { index: number; nonce: number };
  onSelect: (index: number) => void;
  onCommit: (index: number, char: string) => void;
  onChangePunctuation: (segmentIndex: number, punctuation: string) => void;
  onPasteText: (text: string, startIndex: number) => number | void;
}

const PUNCTUATION_OPTIONS = ['，', '。', '、', '；', '：', '？', '！'];

function stanzaLabel(index: number, count: number, genre: Layout['genre']): string {
  if (count === 1 || genre === 'shi') return '';
  if (count === 2) return index === 0 ? '上阕' : '下阕';
  return `${index + 1}`;
}

export function PoemGrid({
  layout,
  draft,
  analysis,
  bookId,
  selectedIndex,
  focusRequest,
  onSelect,
  onCommit,
  onChangePunctuation,
  onPasteText,
}: PoemGridProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  const focusSlot = (index: number) => {
    if (index < 0 || index >= layout.totalChars) return;
    const input = inputs.current[index];
    if (!input) return;
    input.focus({ preventScroll: false });
    const end = input.value.length;
    input.setSelectionRange(end, end);
    onSelect(index);
  };

  useEffect(() => {
    if (focusRequest.nonce > 0) focusSlot(focusRequest.index);
    // focusSlot 只使用稳定的 ref 与 layout 边界。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest.nonce]);

  const moveVertically = (index: number, direction: -1 | 1) => {
    const current = inputs.current[index]?.getBoundingClientRect();
    if (!current) return;
    let bestIndex = -1;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let candidateIndex = 0; candidateIndex < layout.totalChars; candidateIndex += 1) {
      if (candidateIndex === index) continue;
      const rect = inputs.current[candidateIndex]?.getBoundingClientRect();
      if (!rect) continue;
      const deltaY = rect.top - current.top;
      if (direction > 0 ? deltaY <= current.height * 0.55 : deltaY >= -current.height * 0.55) continue;
      const currentCenter = current.left + current.width / 2;
      const candidateCenter = rect.left + rect.width / 2;
      const score = Math.abs(deltaY) + Math.abs(candidateCenter - currentCenter) * 0.2;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = candidateIndex;
      }
    }
    if (bestIndex >= 0) focusSlot(bestIndex);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const char = draft.chars[index];
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusSlot(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusSlot(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveVertically(index, -1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveVertically(index, 1);
    } else if (event.key === 'Backspace' && !char) {
      event.preventDefault();
      focusSlot(index - 1);
    } else if (event.key === 'Delete' && char) {
      event.preventDefault();
      onCommit(index, '');
    }
  };

  const handleCommit = (index: number, char: string) => {
    onCommit(index, char);
    if (char && index < layout.totalChars - 1) requestAnimationFrame(() => focusSlot(index + 1));
  };

  const handlePaste = (index: number, text: string) => {
    const nextIndex = onPasteText(text, index);
    if (typeof nextIndex === 'number') requestAnimationFrame(() => focusSlot(nextIndex));
  };

  let globalSegmentIndex = 0;
  let globalSlotIndex = 0;
  const longestSentence = Math.max(...layout.stanzas.flat().map((segment) => segment.tones.length));

  return (
    <div className={`poem-grid mode-${layout.genre}`} style={{ '--line-length': longestSentence } as React.CSSProperties}>
      {layout.stanzas.map((stanza, stanzaIndex) => {
        const label = stanzaLabel(stanzaIndex, layout.stanzas.length, layout.genre);
        const rows = stanza.map((segment, segmentInStanza) => {
          const segmentIndex = globalSegmentIndex;
          const startSlot = globalSlotIndex;
          globalSegmentIndex += 1;
          globalSlotIndex += segment.tones.length;
          return { segment, segmentIndex, startSlot, segmentInStanza };
        });
        return (
          <section className="stanza-wrap" key={`${layout.id}-stanza-${stanzaIndex}`} aria-label={label || `第 ${stanzaIndex + 1} 联`}>
            {label && <div className="stanza-label"><span>{label}</span></div>}
            <div className="stanza">
              {rows.map(({ segment, segmentIndex, startSlot }) => {
                const punctuation = draft.punctuation[segmentIndex] ?? segment.defaultPunctuation;
                return (
                  <div className="sentence-group" key={`${layout.id}-segment-${segmentIndex}`}>
                    <div className="char-row">
                      {segment.tones.map((_, offset) => {
                        const slotIndex = startSlot + offset;
                        const slot = layout.slots[slotIndex];
                        const char = draft.chars[slotIndex] ?? '';
                        return (
                          <CharCell
                            key={slotIndex}
                            slot={slot}
                            value={char}
                            status={analysis.slotStatuses[slotIndex]}
                            readings={char ? getReadings(char, bookId) : []}
                            selected={selectedIndex === slotIndex}
                            registerInput={(element) => {
                              inputs.current[slotIndex] = element;
                            }}
                            onCommit={(nextChar) => handleCommit(slotIndex, nextChar)}
                            onInsertText={(text) => handlePaste(slotIndex, text)}
                            onFocus={() => onSelect(slotIndex)}
                            onKeyDown={(event) => handleKeyDown(slotIndex, event)}
                            onPasteText={(text) => handlePaste(slotIndex, text)}
                          />
                        );
                      })}
                    </div>
                    <label className="punctuation-control" title="点击修改标点（不影响格律校验）">
                      <span className="sr-only">第 {segmentIndex + 1} 句标点</span>
                      <select
                        value={punctuation}
                        onChange={(event) => onChangePunctuation(segmentIndex, event.target.value)}
                        aria-label={`第 ${segmentIndex + 1} 句标点`}
                      >
                        {PUNCTUATION_OPTIONS.map((mark) => (
                          <option value={mark} key={mark}>
                            {mark}
                          </option>
                        ))}
                        <option value="">无</option>
                      </select>
                      <span className="punctuation-chevron" aria-hidden="true">⌄</span>
                    </label>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      <div className="grid-legend" aria-hidden="true">
        <span><i className="legend-dot ping" />平声</span>
        <span><i className="legend-dot ze" />仄声</span>
        <span><i className="legend-dot neutral" />可平可仄</span>
        <span><i className="legend-seal">韵</i>韵脚</span>
      </div>
    </div>
  );
}
