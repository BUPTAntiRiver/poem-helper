import { useEffect, useRef, useState } from 'react';

interface PlainTextDialogProps {
  open: boolean;
  text: string;
  onClose: () => void;
  onCopied: () => void;
}

export function PlainTextDialog({ open, text, onClose, onCopied }: PlainTextDialogProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (!open) return undefined;
    setCopyState('idle');
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const focusTimer = window.setTimeout(() => textareaRef.current?.focus(), 50);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const copyText = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      const textarea = textareaRef.current;
      if (textarea) {
        textarea.focus();
        textarea.select();
        copied = document.execCommand('copy');
      }
    }
    setCopyState(copied ? 'copied' : 'failed');
    if (copied) onCopied();
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="import-dialog plain-text-dialog" role="dialog" aria-modal="true" aria-labelledby="plain-text-title">
        <div className="dialog-heading">
          <div>
            <span className="section-kicker">题目与正文</span>
            <h2 id="plain-text-title">纯文本</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭纯文本窗口">×</button>
        </div>
        <p className="dialog-copy">这里随修改实时更新。可以直接选择文字复制，也可以点“复制全文”。未填的字格以“□”显示。</p>
        <textarea
          ref={textareaRef}
          className="plain-text-output"
          value={text}
          readOnly
          rows={11}
          spellCheck={false}
          aria-label="诗词纯文本内容"
        />
        <div className="dialog-footer">
          <span className={copyState === 'failed' ? 'import-count overflow' : 'import-count'}>
            {copyState === 'failed' ? '浏览器未允许自动复制，请按 Ctrl/⌘ + C。' : '保留当前题目、分联、分阕与句读标点。'}
          </span>
          <div>
            <button type="button" className="button secondary" onClick={onClose}>关闭</button>
            <button type="button" className={`button primary${copyState === 'copied' ? ' is-copied' : ''}`} onClick={copyText}>
              {copyState === 'copied' ? '已复制全文' : '复制全文'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
