import { useEffect, useMemo, useState } from 'react';
import { getRhymeCandidateGroups } from '../lib/rhymeCandidates';
import type { Draft, Layout, RimeBookId } from '../lib/types';

interface RhymeCandidatesProps {
  layout: Layout;
  draft: Draft;
  bookId: RimeBookId;
  selectedIndex: number | null;
  onChooseChar: (slotIndex: number, char: string) => void;
}

export function RhymeCandidates({ layout, draft, bookId, selectedIndex, onChooseChar }: RhymeCandidatesProps) {
  const selectedSlot = selectedIndex === null ? null : layout.slots[selectedIndex];
  const isRhymeFoot = Boolean(selectedSlot?.rhymeFoot);
  const groups = useMemo(
    () => (isRhymeFoot && selectedIndex !== null ? getRhymeCandidateGroups(layout, draft, bookId, selectedIndex) : []),
    [bookId, draft, isRhymeFoot, layout, selectedIndex],
  );
  const [activeGroupId, setActiveGroupId] = useState('');

  useEffect(() => {
    setActiveGroupId('');
  }, [bookId, layout.id, selectedIndex]);

  const candidateGroup = groups.find((group) => group.groupId === activeGroupId) ?? groups[0] ?? null;
  const selectedChar = selectedIndex === null ? '' : draft.chars[selectedIndex] ?? '';
  const usedSet = new Set(candidateGroup?.usedChars ?? []);

  return (
    <section className={`inspector-section rhyme-suggestions${isRhymeFoot ? ' is-active' : ''}`} aria-live="polite">
      <div className="section-heading">
        <h3>同韵字库</h3>
        <span>{candidateGroup ? `${candidateGroup.chars.length} 字` : isRhymeFoot ? '待定韵部' : '点击韵脚'}</span>
      </div>

      {!isRhymeFoot && (
        <div className="rhyme-lookup-prompt">
          <span className="prompt-seal" aria-hidden="true">韵</span>
          <p>点击任意带“韵”的字格，即可查看这个韵部下还有哪些字可以选。</p>
        </div>
      )}

      {isRhymeFoot && !candidateGroup && (
        <p className="empty-note rhyme-pending-note">
          {selectedChar
            ? `《${bookId === 'pingshui' ? '平水韵' : bookId === 'cilin' ? '词林正韵' : '中华新韵'}》未给出“${selectedChar}”在${selectedSlot?.expected === '中' ? '本格' : `${selectedSlot?.expected}声`}下的韵部。可先点同韵段另一个韵脚。`
            : '先填入这个韵脚，或先填同韵段的另一个韵脚，便能直接列出可选同韵字。'}
        </p>
      )}

      {candidateGroup && (
        <>
          {groups.length > 1 && (
            <div className="candidate-tabs" role="tablist" aria-label="选择韵部">
              {groups.map((group) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={group.groupId === candidateGroup.groupId}
                  className={group.groupId === candidateGroup.groupId ? 'is-active' : ''}
                  key={group.groupId}
                  title={group.label}
                  onClick={() => setActiveGroupId(group.groupId)}
                >
                  {group.short}
                </button>
              ))}
            </div>
          )}

          <div className="candidate-meta">
            <strong>{candidateGroup.label}</strong>
            <span>{selectedSlot?.expected === '平' ? '平声' : selectedSlot?.expected === '仄' ? '仄声' : '本格'} · 点字填入第 {(selectedIndex ?? 0) + 1} 格</span>
          </div>

          <div className="rhyme-char-grid" aria-label={`${candidateGroup.label}同韵字`}>
            {candidateGroup.chars.map((char) => {
              const isUsed = usedSet.has(char);
              const isCurrent = selectedChar === char;
              return (
                <button
                  type="button"
                  key={char}
                  className={`rhyme-char-button${isCurrent ? ' is-current' : ''}${isUsed ? ' is-used' : ''}`}
                  aria-label={`填入“${char}”${isUsed ? '，本韵段已用' : ''}`}
                  title={`${char}${isUsed ? ' · 本韵段已用' : ''}`}
                  onClick={() => onChooseChar(selectedIndex ?? 0, char)}
                >
                  {char}
                </button>
              );
            })}
          </div>
          <p className="candidate-note">
            点击任一字可替换当前韵脚。带朱砂点的字已在本韵段使用，重复时请注意词谱是否允许叠韵。
          </p>
        </>
      )}
    </section>
  );
}
