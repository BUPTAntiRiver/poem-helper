import { useEffect, useState } from 'react';

interface ImportDialogProps {
  open: boolean;
  totalChars: number;
  onClose: () => void;
  onImport: (text: string) => void;
}

const SAMPLE_TEXT = '白日依山尽，黄河入海流。欲穷千里目，更上一层楼。';

export function ImportDialog({ open, totalChars, onClose, onImport }: ImportDialogProps) {
  const [text, setText] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const hanCount = Array.from(text).filter((char) => /\p{Script=Han}/u.test(char)).length;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <div className="dialog-heading">
          <div>
            <span className="section-kicker">铺入诗笺</span>
            <h2 id="import-title">粘贴一首诗或词</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="关闭导入窗口">×</button>
        </div>
        <p className="dialog-copy">只取其中的汉字，按顺序铺进当前字格；句子交界处的标点也会一并带入。当前字格共 {totalChars} 字。</p>
        <textarea
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={`例如：\n${SAMPLE_TEXT}`}
          aria-label="待导入的诗词正文"
          rows={8}
        />
        <div className="dialog-footer">
          <span className={hanCount > totalChars ? 'import-count overflow' : 'import-count'}>
            识别到 {hanCount} 字{hanCount > totalChars ? `，将铺入前 ${totalChars} 字` : ''}
          </span>
          <div>
            <button type="button" className="button secondary" onClick={onClose}>取消</button>
            <button type="button" className="button primary" disabled={hanCount === 0} onClick={() => onImport(text)}>铺入字格</button>
          </div>
        </div>
      </section>
    </div>
  );
}
