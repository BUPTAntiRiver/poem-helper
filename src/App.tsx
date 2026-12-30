import { useCallback, useMemo, useRef, useState } from 'react';
import { ImportDialog } from './components/ImportDialog';
import { Inspector } from './components/Inspector';
import { PlainTextDialog } from './components/PlainTextDialog';
import { PoemGrid } from './components/PoemGrid';
import { analyzePoem } from './lib/checker';
import { formatPoemAsText } from './lib/export';
import { RIME_BOOK_IDS, RIME_BOOKS } from './lib/rhymes';
import {
  buildLayout,
  createBlankDraft,
  DEFAULT_SELECTION,
  getGenreOptions,
  recommendedRimeFor,
  SHI_VARIANTS,
} from './lib/templates';
import type { CheckMode, Draft, Genre, Layout, RimeBookId, Selection, ShiFormId, ShiVariantId } from './lib/types';

const DEMO_TEXT = '白日依山尽黄河入海流欲穷千里目更上一层楼';
const INITIAL_SELECTION: Selection = DEFAULT_SELECTION;
const INITIAL_LAYOUT = buildLayout(INITIAL_SELECTION, 'standard');

function createDemoDraft(layout: Layout): Draft {
  return {
    title: '登鹳雀楼',
    chars: Array.from(DEMO_TEXT),
    punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
  };
}

function normalizePunctuation(char: string): string {
  const map: Record<string, string> = {
    ',': '，',
    '.': '。',
    '?': '？',
    '!': '！',
    ';': '；',
    ':': '：',
    '、': '、',
    '，': '，',
    '。': '。',
    '？': '？',
    '！': '！',
    '；': '；',
    '：': '：',
  };
  return map[char] ?? '';
}

export default function App() {
  const [selection, setSelection] = useState<Selection>(INITIAL_SELECTION);
  const [mode, setMode] = useState<CheckMode>('standard');
  const [rimeBook, setRimeBook] = useState<RimeBookId>('pingshui');
  const [draft, setDraft] = useState<Draft>(() => createDemoDraft(INITIAL_LAYOUT));
  const [selectedIndex, setSelectedIndex] = useState<number | null>(0);
  const [focusRequest, setFocusRequest] = useState({ index: 0, nonce: 0 });
  const [importOpen, setImportOpen] = useState(false);
  const [plainTextOpen, setPlainTextOpen] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<number | null>(null);

  const layout = useMemo(() => buildLayout(selection, mode), [selection, mode]);
  const analysis = useMemo(() => analyzePoem(draft, layout, rimeBook), [draft, layout, rimeBook]);
  const plainText = useMemo(() => formatPoemAsText(draft, layout), [draft, layout]);
  const book = RIME_BOOKS[rimeBook];

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2800);
  }, []);
  const closeImportDialog = useCallback(() => setImportOpen(false), []);
  const closePlainTextDialog = useCallback(() => setPlainTextOpen(false), []);
  const handlePlainTextCopied = useCallback(() => showToast('已复制纯文本到剪贴板。'), [showToast]);

  const focusAndSelect = (index: number) => {
    setSelectedIndex(index);
    setFocusRequest((previous) => ({ index, nonce: previous.nonce + 1 }));
  };

  const applyTemplate = (nextSelection: Selection, nextRime?: RimeBookId) => {
    const nextLayout = buildLayout(nextSelection, mode);
    setSelection(nextSelection);
    if (nextRime) setRimeBook(nextRime);
    setDraft(createBlankDraft(nextLayout));
    setSelectedIndex(0);
    setImportOpen(false);
    const kind = nextSelection.genre === 'shi' ? '铺好诗谱' : '铺好词谱';
    showToast(`${kind}「${nextLayout.name}」，共 ${nextLayout.totalChars} 格。`);
  };

  const handleGenre = (nextGenre: Genre) => {
    if (nextGenre === selection.genre) return;
    const nextSelection: Selection =
      nextGenre === 'shi' ? { genre: 'shi', form: 'wujue', variant: 'ze-start-no-rhyme' } : { genre: 'ci', cipai: '浣溪沙' };
    // 新韵在诗、词中都可使用；若原先用传统诗韵或词韵，则随文体切到对应推荐韵书。
    const nextRime = rimeBook === 'xinyun' ? 'xinyun' : recommendedRimeFor(nextGenre);
    applyTemplate(nextSelection, nextRime);
  };

  const handleForm = (form: ShiFormId) => {
    if (selection.genre !== 'shi' || selection.form === form) return;
    applyTemplate({ ...selection, form });
  };

  const handleVariant = (variant: ShiVariantId) => {
    if (selection.genre !== 'shi' || selection.variant === variant) return;
    applyTemplate({ ...selection, variant });
  };

  const handleCipai = (cipai: string) => {
    if (selection.genre !== 'ci' || selection.cipai === cipai) return;
    applyTemplate({ ...selection, cipai });
  };

  const handleCommit = (index: number, char: string) => {
    setDraft((previous) => {
      const chars = [...previous.chars];
      chars[index] = char;
      return { ...previous, chars };
    });
  };

  const handleChooseRhymeChar = (index: number, char: string) => {
    handleCommit(index, char);
    setSelectedIndex(index);
    showToast(`已取“${char}”填入第 ${index + 1} 格。`);
  };

  const handlePunctuation = (segmentIndex: number, punctuation: string) => {
    setDraft((previous) => {
      const punctuationList = [...previous.punctuation];
      punctuationList[segmentIndex] = punctuation;
      return { ...previous, punctuation: punctuationList };
    });
  };

  const clearDraft = () => {
    const blank = createBlankDraft(layout);
    setDraft(blank);
    setSelectedIndex(0);
    setFocusRequest((previous) => ({ index: 0, nonce: previous.nonce + 1 }));
    showToast('已清空字格，标点恢复为当前词谱的默认句读。');
  };

  const loadDemo = () => {
    const demoLayout = buildLayout(INITIAL_SELECTION, 'standard');
    setSelection(INITIAL_SELECTION);
    setMode('standard');
    setRimeBook('pingshui');
    setDraft(createDemoDraft(demoLayout));
    setSelectedIndex(0);
    setFocusRequest((previous) => ({ index: 0, nonce: previous.nonce + 1 }));
    showToast('已填入《登鹳雀楼》，可逐格查看平仄与韵部。');
  };

  const importPoem = (text: string, startIndex: number, replaceAll = false): number => {
    const tokens = Array.from(text);
    const hanTokens = tokens.filter((char) => /\p{Script=Han}/u.test(char));
    if (hanTokens.length === 0) {
      showToast('没有识别到汉字，请粘贴诗词正文。');
      return startIndex;
    }

    const available = Math.max(0, layout.totalChars - startIndex);
    const filledCount = Math.min(available, hanTokens.length);
    const segments = layout.stanzas.flat();
    const groupBoundaries = new Map<number, number>();
    let cumulative = 0;
    segments.forEach((segment, segmentIndex) => {
      cumulative += segment.tones.length;
      groupBoundaries.set(cumulative, segmentIndex);
    });

    setDraft((previous) => {
      const chars = replaceAll ? Array.from({ length: layout.totalChars }, () => '') : [...previous.chars];
      const punctuation = replaceAll
        ? segments.map((segment) => segment.defaultPunctuation)
        : [...previous.punctuation];
      let position = startIndex;
      for (const token of tokens) {
        if (/\p{Script=Han}/u.test(token)) {
          if (position < layout.totalChars) chars[position] = token;
          position += 1;
        } else {
          const mark = normalizePunctuation(token);
          const segmentIndex = groupBoundaries.get(position);
          if (mark && segmentIndex !== undefined) punctuation[segmentIndex] = mark;
        }
      }
      return { title: previous.title, chars, punctuation };
    });

    const nextIndex = startIndex + filledCount < layout.totalChars ? startIndex + filledCount : layout.totalChars - 1;
    const overflow = hanTokens.length - filledCount;
    showToast(overflow > 0 ? `已填入 ${filledCount} 字；原文超出当前格数的 ${overflow} 字未纳入。` : `已将 ${filledCount} 字铺入字格。`);
    return nextIndex;
  };

  const genreOptions = getGenreOptions(selection.genre);
  const currentValue = selection.genre === 'shi' ? selection.form : selection.cipai;

  return (
    <div className="app-shell">
      <div className="paper-grain" aria-hidden="true" />
      <header className="site-header">
        <div className="brand" aria-label="拾韵">
          <div className="brand-seal" aria-hidden="true"><span>拾</span></div>
          <div className="brand-copy">
            <strong>拾韵</strong>
            <span>SHIYUN · POETRY STUDIO</span>
          </div>
        </div>
        <p className="header-motto">按谱填字，一字一音；平仄有据，落笔成章。</p>
        <div className="header-actions">
          <button type="button" className="button text-button" onClick={() => setPlainTextOpen(true)}>
            <span aria-hidden="true">文</span> 纯文本
          </button>
          <button type="button" className="button text-button" onClick={() => setImportOpen(true)}>
            <span aria-hidden="true">↧</span> 导入诗稿
          </button>
          <button type="button" className="button text-button" onClick={clearDraft}>
            <span aria-hidden="true">⌫</span> 清空
          </button>
        </div>
      </header>

      <main>
        <section className="setup-panel" aria-label="诗词规格设置">
          <div className="setup-group genre-group">
            <span className="setup-label">体裁</span>
            <div className="genre-tabs" role="tablist" aria-label="选择诗或词">
              <button type="button" role="tab" aria-selected={selection.genre === 'shi'} className={selection.genre === 'shi' ? 'is-active' : ''} onClick={() => handleGenre('shi')}>诗</button>
              <button type="button" role="tab" aria-selected={selection.genre === 'ci'} className={selection.genre === 'ci' ? 'is-active' : ''} onClick={() => handleGenre('ci')}>词</button>
            </div>
          </div>

          <label className="setup-field form-field">
            <span className="setup-label">{selection.genre === 'shi' ? '诗体' : '词牌'}</span>
            <span className="select-shell">
              <select
                value={currentValue}
                onChange={(event) => {
                  if (selection.genre === 'shi') handleForm(event.target.value as ShiFormId);
                  else handleCipai(event.target.value);
                }}
                aria-label={selection.genre === 'shi' ? '选择诗体' : '选择词牌'}
              >
                {genreOptions.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
              </select>
              <span aria-hidden="true">⌄</span>
            </span>
          </label>

          {selection.genre === 'shi' ? (
            <label className="setup-field variant-field">
              <span className="setup-label">起式</span>
              <span className="select-shell">
                <select value={selection.variant} onChange={(event) => handleVariant(event.target.value as ShiVariantId)} aria-label="选择首句起式">
                  {SHI_VARIANTS.map((variant) => <option value={variant.id} key={variant.id}>{variant.name}</option>)}
                </select>
                <span aria-hidden="true">⌄</span>
              </span>
            </label>
          ) : (
            <div className="setup-field source-field">
              <span className="setup-label">谱本</span>
              <span className="source-badge">《钦定词谱》正体</span>
            </div>
          )}

          <label className="setup-field rime-field">
            <span className="setup-label">用韵</span>
            <span className="select-shell">
              <select value={rimeBook} onChange={(event) => setRimeBook(event.target.value as RimeBookId)} aria-label="选择韵书">
                {RIME_BOOK_IDS.map((id) => (
                  <option value={id} key={id}>
                    {RIME_BOOKS[id].fullName}{id === 'pingshui' ? ' · 诗体推荐' : id === 'cilin' ? ' · 词体推荐' : ' · 诗体词体通用'}
                  </option>
                ))}
              </select>
              <span aria-hidden="true">⌄</span>
            </span>
          </label>

          {selection.genre === 'shi' ? (
            <div className="setup-field mode-field">
              <span className="setup-label">尺度</span>
              <div className="mode-switch" role="group" aria-label="选择校验尺度">
                <button type="button" className={mode === 'standard' ? 'is-active' : ''} onClick={() => setMode('standard')} title="采纳常见一三不论，同时避开孤平、三平尾与三仄尾">通行</button>
                <button type="button" className={mode === 'strict' ? 'is-active' : ''} onClick={() => setMode('strict')} title="逐字对照基础诗谱">逐字</button>
              </div>
            </div>
          ) : (
            <div className="setup-field source-field">
              <span className="setup-label">尺度</span>
              <span className="source-badge">按谱内“中”字从宽</span>
            </div>
          )}
          <span className="setup-book-note" title={book.description}>{book.description}</span>
        </section>

        <div className="workspace-grid">
          <article className="paper-card">
            <div className="paper-topline">
              <div>
                <span className="section-kicker">{selection.genre === 'shi' ? '诗谱' : '词谱'} · {layout.source}</span>
                <h1>{layout.displayName}</h1>
                <p>{layout.summary}</p>
              </div>
              <button type="button" className="button paper-button" onClick={loadDemo}>填入示例</button>
            </div>

            <div className="title-field">
              <span>题目</span>
              <input
                value={draft.title}
                onChange={(event) => setDraft((previous) => ({ ...previous, title: event.target.value }))}
                maxLength={30}
                placeholder="无题"
                aria-label="诗词题目"
              />
              <i aria-hidden="true" />
            </div>

            <div className="poem-stage">
              <PoemGrid
                layout={layout}
                draft={draft}
                analysis={analysis}
                bookId={rimeBook}
                selectedIndex={selectedIndex}
                focusRequest={focusRequest}
                onSelect={setSelectedIndex}
                onCommit={handleCommit}
                onChangePunctuation={handlePunctuation}
                onPasteText={importPoem}
              />
            </div>

            <div className="paper-footnotes">
              {layout.notes.map((note) => <p key={note}><span>按</span>{note}</p>)}
              <p><span>音</span>多音字列出韵书全部读法，只要有一种符合谱式便不误报；具体语境仍请作者裁定。</p>
              <p><span>读</span>输入后自动跳格，一次输入多个字会从当前格依次顺延；方向键移动时光标落在字末，直接输入可替换、退格可清空。标点可点击修改，不计入格律。</p>
            </div>
          </article>

          <Inspector
            layout={layout}
            draft={draft}
            analysis={analysis}
            bookId={rimeBook}
            selectedIndex={selectedIndex}
            onSelectSlot={focusAndSelect}
            onChooseRhymeChar={handleChooseRhymeChar}
          />
        </div>
      </main>

      <footer className="site-footer">
        <span>拾韵 · 开源诗词格律助手</span>
        <span>全部校验在本机完成，诗稿不会上传</span>
        <span>MIT License</span>
      </footer>

      <div className={`toast${toast ? ' is-visible' : ''}`} role="status" aria-live="polite">{toast}</div>
      <ImportDialog
        open={importOpen}
        totalChars={layout.totalChars}
        onClose={closeImportDialog}
        onImport={(text) => {
          importPoem(text, 0, true);
          setImportOpen(false);
        }}
      />
      <PlainTextDialog
        open={plainTextOpen}
        text={plainText}
        onClose={closePlainTextDialog}
        onCopied={handlePlainTextCopied}
      />
    </div>
  );
}
