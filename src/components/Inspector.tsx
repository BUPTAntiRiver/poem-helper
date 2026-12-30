import { getReadings, getTones } from '../lib/rhymes';
import type { Analysis, Draft, Layout, RimeBookId } from '../lib/types';
import { RhymeCandidates } from './RhymeCandidates';

interface InspectorProps {
  layout: Layout;
  draft: Draft;
  analysis: Analysis;
  bookId: RimeBookId;
  selectedIndex: number | null;
  onSelectSlot: (index: number) => void;
  onChooseRhymeChar: (slotIndex: number, char: string) => void;
}

function toneClass(tones: string[]): string {
  if (tones.length > 1) return 'multi';
  return tones[0] === '平' ? 'ping' : tones[0] === '仄' ? 'ze' : 'unknown';
}

export function Inspector({ layout, draft, analysis, bookId, selectedIndex, onSelectSlot, onChooseRhymeChar }: InspectorProps) {
  const selectedSlot = selectedIndex === null ? null : layout.slots[selectedIndex];
  const selectedChar = selectedSlot ? draft.chars[selectedSlot.index] ?? '' : '';
  const selectedReadings = selectedChar ? getReadings(selectedChar, bookId) : [];
  const selectedTones = getTones(selectedReadings);
  const status = analysis.slotStatuses[selectedSlot?.index ?? -1];

  let verdictTitle = '静候落笔';
  let verdictCopy = '在字格中填入第一个字，平仄与韵部会即时显现。';
  if (analysis.verdict === 'draft') {
    verdictTitle = `已落笔 ${analysis.filledCount} / ${analysis.totalCount} 字`;
    verdictCopy = analysis.errorCount > 0 ? `目前有 ${analysis.errorCount} 处需要推敲，可继续填写。` : '已填部分暂未发现出律，继续成篇吧。';
  } else if (analysis.verdict === 'issues') {
    verdictTitle = `${analysis.errorCount} 处可再斟酌`;
    verdictCopy = `平仄 ${analysis.meterErrorCount} 处，用韵 ${analysis.rhymeErrorCount} 处；点击条目即可定位。`;
  } else if (analysis.verdict === 'passed') {
    verdictTitle = '格律稳当';
    verdictCopy = analysis.warningCount > 0 ? `全篇合律，另有 ${analysis.warningCount} 条提醒可留意。` : '全篇平仄与用韵均符合当前诗谱和韵书。';
  }

  return (
    <aside className="inspector" aria-label="格律检查结果">
      <section className={`verdict-card verdict-${analysis.verdict}`} aria-live="polite">
        <div className="verdict-topline">
          <span className="section-kicker">即时批阅</span>
          <span className="progress-number">{analysis.filledCount}<i> / {analysis.totalCount}</i></span>
        </div>
        <div className="verdict-main">
          <div className="verdict-seal" aria-hidden="true">
            {analysis.verdict === 'passed' ? '合' : analysis.verdict === 'issues' ? '酌' : analysis.verdict === 'empty' ? '始' : '续'}
          </div>
          <div>
            <h2>{verdictTitle}</h2>
            <p>{verdictCopy}</p>
          </div>
        </div>
        <div className="progress-track" aria-hidden="true">
          <span style={{ width: `${(analysis.filledCount / analysis.totalCount) * 100}%` }} />
        </div>
        <div className="check-counters">
          <div><strong>{analysis.meterErrorCount}</strong><span>平仄待酌</span></div>
          <div><strong>{analysis.rhymeErrorCount}</strong><span>用韵待酌</span></div>
          <div><strong>{analysis.warningCount}</strong><span>提醒</span></div>
        </div>
      </section>

      <section className="inspector-section selected-reading">
        <div className="section-heading">
          <h3>格中一字</h3>
          {selectedSlot && <span>第 {selectedSlot.index + 1} 格</span>}
        </div>
        {selectedSlot ? (
          <div className={`reading-card reading-${status ?? 'empty'}`}>
            <div className="reading-glyph">
              {selectedChar ? <span>{selectedChar}</span> : <small>{selectedSlot.expected}</small>}
            </div>
            <div className="reading-copy">
              <div className="reading-expectation">
                <span>谱式</span>
                <strong className={`tone-${selectedSlot.expected === '平' ? 'ping' : selectedSlot.expected === '仄' ? 'ze' : 'multi'}`}>
                  {selectedSlot.expected === '中' ? '可平可仄' : `${selectedSlot.expected}声`}
                </strong>
                {selectedSlot.rhymeFoot && <em>{selectedSlot.rhymeMarker === '叠' ? '叠韵' : '韵脚'}</em>}
              </div>
              {!selectedChar && <p className="reading-placeholder">这一格尚未落字。</p>}
              {selectedChar && selectedReadings.length === 0 && (
                <p className="reading-placeholder warning-copy">《{getBookName(bookId)}》未收录此字，暂不能判断声调与韵部。</p>
              )}
              {selectedReadings.length > 0 && (
                <div className="reading-list">
                  <div className="actual-summary">
                    <span className={`tone-chip tone-${toneClass(selectedTones)}`}>{selectedTones.join(' / ')}</span>
                    <span>{selectedReadings.length} 种韵书读法</span>
                  </div>
                  {selectedReadings.map((reading, index) => (
                    <div className="reading-entry" key={`${reading.groupId}-${reading.tone}-${index}`}>
                      <span className={`mini-tone tone-${reading.tone === '平' ? 'ping' : 'ze'}`}>{reading.tone}</span>
                      <span>{reading.groupLabel}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="empty-note">点击任意字格，可查看这个字在韵书中的全部读法。</p>
        )}
      </section>

      <RhymeCandidates
        layout={layout}
        draft={draft}
        bookId={bookId}
        selectedIndex={selectedIndex}
        onChooseChar={onChooseRhymeChar}
      />

      <section className="inspector-section">
        <div className="section-heading">
          <h3>校验札记</h3>
          <span>{analysis.issues.length ? `${analysis.issues.length} 条` : '清白'}</span>
        </div>
        {analysis.issues.length === 0 ? (
          <div className="clean-note">
            <span className="clean-mark" aria-hidden="true">✓</span>
            <div>
              <strong>{analysis.complete ? '未检出平仄与用韵问题' : '已填字格暂未发现问题'}</strong>
              <p>诗谱中的“中”可自由选择平仄；多音字只要有一种读法合律，便不会误报。</p>
            </div>
          </div>
        ) : (
          <div className="issue-list">
            {analysis.issues.map((issue) => (
              <button
                type="button"
                className={`issue-item issue-${issue.severity}`}
                key={issue.id}
                onClick={() => onSelectSlot(issue.slotIndex)}
              >
                <span className={`issue-badge issue-${issue.kind}`}>
                  {issue.kind === 'rhyme' ? '韵' : issue.kind === 'meter' ? '声' : '!'}
                </span>
                <span className="issue-copy">
                  <span className="issue-title"><strong>{issue.title}</strong><i>第 {issue.slotIndex + 1} 格</i></span>
                  <span className="issue-message">{issue.message}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="inspector-section rhyme-ledger">
        <div className="section-heading">
          <h3>韵脚簿</h3>
          <span>{layout.rhymeFeet.length} 处用韵</span>
        </div>
        <div className="rhyme-chips">
          {analysis.rhymeFeet.map((foot) => (
            <button
              type="button"
              key={foot.slotIndex}
              className={`rhyme-chip status-${foot.status}`}
              onClick={() => onSelectSlot(foot.slotIndex)}
              title={`第 ${foot.slotIndex + 1} 格`}
            >
              <span className="rhyme-chip-char">{foot.char || '空'}</span>
              <span className="rhyme-chip-meta">
                <strong>{foot.groupLabels.length ? foot.groupLabels.join(' / ') : foot.status === 'empty' ? `待填${foot.expectedTone === '中' ? '' : foot.expectedTone}` : '待核'}</strong>
                <i>第 {foot.slotIndex + 1} 格</i>
              </span>
            </button>
          ))}
        </div>
      </section>
    </aside>
  );
}

function getBookName(bookId: RimeBookId): string {
  if (bookId === 'pingshui') return '平水韵';
  if (bookId === 'cilin') return '词林正韵';
  return '中华新韵';
}
