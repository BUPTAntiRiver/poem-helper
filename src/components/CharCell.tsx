import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { getInsertedHanCharacters } from '../lib/charInput';
import { getTones } from '../lib/rhymes';
import type { LayoutSlot, Reading, SlotStatus } from '../lib/types';

interface CharCellProps {
  slot: LayoutSlot;
  value: string;
  status: SlotStatus;
  readings: Reading[];
  selected: boolean;
  registerInput: (element: HTMLInputElement | null) => void;
  onCommit: (char: string) => void;
  onInsertText: (text: string) => void;
  onFocus: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onPasteText: (text: string) => void;
}

export const CharCell = forwardRef<HTMLInputElement, CharCellProps>(function CharCell(
  { slot, value, status, readings, selected, registerInput, onCommit, onInsertText, onFocus, onKeyDown, onPasteText },
  forwardedRef,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const latestValue = useRef(value);

  useImperativeHandle(forwardedRef, () => inputRef.current as HTMLInputElement);

  useEffect(() => {
    latestValue.current = value;
    const input = inputRef.current;
    if (input && !composingRef.current && input.value !== value) input.value = value;
  }, [value]);

  const tones = getTones(readings);
  const toneLabel = tones.length > 0 ? tones.join('/') : value ? '?' : '';
  const toneClass = tones.length > 1 ? 'multi' : tones[0] === '平' ? 'ping' : tones[0] === '仄' ? 'ze' : 'unknown';

  let rhythmLabel = '';
  if (slot.rhymeFoot && value && readings.length > 0) {
    const preferred = slot.expected === '中' ? readings : readings.filter((reading) => reading.tone === slot.expected);
    const visibleReadings = preferred.length > 0 ? preferred : readings;
    const groups = [...new Set(visibleReadings.map((reading) => reading.groupShort))];
    rhythmLabel = groups.length > 2 ? `${groups.slice(0, 2).join('/')}…` : groups.join('/');
  }

  const setRefs = (element: HTMLInputElement | null) => {
    inputRef.current = element;
    registerInput(element);
    if (typeof forwardedRef === 'function') forwardedRef(element);
    else if (forwardedRef) forwardedRef.current = element;
  };

  const commitRawValue = (raw: string) => {
    const input = inputRef.current;
    if (raw.trim() === '') {
      onCommit('');
      requestAnimationFrame(() => {
        if (input && !composingRef.current) input.value = '';
      });
      return;
    }
    const chars = getInsertedHanCharacters(raw, latestValue.current);
    if (chars.length === 1) {
      onCommit(chars[0]);
      requestAnimationFrame(() => {
        if (input && !composingRef.current) input.value = chars[0];
      });
    } else if (chars.length > 1) {
      onInsertText(chars.join(''));
      requestAnimationFrame(() => {
        if (input && !composingRef.current) input.value = chars[0];
      });
    } else if (input) {
      input.value = latestValue.current;
    }
  };

  const expectedLabel = slot.expected === '中' ? '可平可仄' : `应${slot.expected}`;

  const placeCaretAtEnd = () => {
    const input = inputRef.current;
    if (!input || document.activeElement !== input) return;
    const end = input.value.length;
    input.setSelectionRange(end, end);
  };

  return (
    <div className={`cell-unit status-${status}${selected ? ' is-selected' : ''}`}>
      <div className="cell-annotation" aria-hidden={!value}>
        {value ? (
          <>
            <span className={`actual-tone tone-${toneClass}`}>{toneLabel}</span>
            {rhythmLabel && <span className="actual-rhyme">{rhythmLabel}</span>}
          </>
        ) : (
          <span className="annotation-placeholder">{slot.rhymeFoot ? '韵脚' : ''}</span>
        )}
      </div>
      <div className="cell-box">
        <input
          ref={setRefs}
          className="char-input"
          type="text"
          inputMode="text"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="next"
          value={undefined}
          defaultValue=""
          aria-label={`第 ${slot.index + 1} 格，${expectedLabel}${slot.rhymeFoot ? '，韵脚' : ''}${value ? `，已填 ${value}` : '，待填'}`}
          aria-invalid={status === 'error'}
          data-slot-index={slot.index}
          onFocus={() => {
            onFocus();
            requestAnimationFrame(placeCaretAtEnd);
          }}
          onKeyDown={onKeyDown}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={(event) => {
            composingRef.current = false;
            commitRawValue(event.currentTarget.value);
          }}
          onChange={(event) => {
            if (!composingRef.current) commitRawValue(event.currentTarget.value);
          }}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData('text/plain');
            if (text) onPasteText(text);
          }}
        />
        {!value && (
          <span className={`expected-tone tone-${slot.expected === '平' ? 'ping' : slot.expected === '仄' ? 'ze' : 'multi'}`}>
            {slot.expected}
          </span>
        )}
        {slot.rhymeFoot && <span className="foot-seal">韵</span>}
        {status === 'ok' && <span className="cell-ok-mark" aria-hidden="true" />}
      </div>
    </div>
  );
});
