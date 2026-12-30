import { describe, expect, it } from 'vitest';
import { formatPoemAsText } from './export';
import { getRhymeCandidateGroups, getTargetRimeGroupIds } from './rhymeCandidates';
import { buildLayout, createBlankDraft } from './templates';
import type { Draft, Selection } from './types';

const jueju = buildLayout(
  { genre: 'shi', form: 'wujue', variant: 'ze-start-no-rhyme' },
  'standard',
);

function demoDraft(layout = jueju): Draft {
  return {
    title: '登鹳雀楼',
    chars: Array.from('白日依山尽黄河入海流欲穷千里目更上一层楼'),
    punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
  };
}

describe('纯文本展示', () => {
  it('按题目、空格、上下联与标点导出五言绝句', () => {
    expect(formatPoemAsText(demoDraft(), jueju)).toBe(
      '登鹳雀楼\n\n白日依山尽，黄河入海流。\n欲穷千里目，更上一层楼。\n',
    );
  });

  it('未填字格用方框保留，无题与空标点也能导出', () => {
    const draft = createBlankDraft(jueju);
    draft.chars[0] = '白';
    draft.punctuation = draft.punctuation.map(() => '');
    expect(formatPoemAsText(draft, jueju)).toContain('白□□□□');
    expect(formatPoemAsText(draft, jueju).startsWith('无题\n\n')).toBe(true);
  });

  it('词按阕显示为两段，题目前后空白会自动清理', () => {
    const selection: Selection = { genre: 'ci', cipai: '清平乐' };
    const layout = buildLayout(selection, 'standard');
    const draft = createBlankDraft(layout);
    draft.title = '  春/日:词?  ';
    const text = formatPoemAsText(draft, layout);
    expect(text.split('\n').filter(Boolean)).toHaveLength(3);
    expect(text.startsWith('春/日:词?\n\n')).toBe(true);
  });
});

describe('同韵字建议', () => {
  it('点击韵脚时列出同韵部字表，并标出同韵段已用字', () => {
    const groups = getRhymeCandidateGroups(jueju, demoDraft(), 'pingshui', 9);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toContain('十一尤');
    expect(groups[0].chars).toEqual(expect.arrayContaining(['秋', '流', '楼', '舟', '愁']));
    expect(groups[0].usedChars).toEqual(['楼']);
  });

  it('韵脚填错时优先给出首韵所在的韵部，便于直接改正', () => {
    const draft = demoDraft();
    draft.chars[19] = '峰';
    const targetIds = getTargetRimeGroupIds(jueju, draft, 'pingshui', 19);
    expect(targetIds).toEqual(['下平声·十一尤']);
    const groups = getRhymeCandidateGroups(jueju, draft, 'pingshui', 19);
    expect(groups[0].chars).toContain('楼');
    expect(groups[0].chars).not.toContain('峰');
  });

  it('空韵脚会沿用同韵段已有韵脚；全空时等待先落字', () => {
    const draft = createBlankDraft(jueju);
    expect(getRhymeCandidateGroups(jueju, draft, 'pingshui', 19)).toEqual([]);
    draft.chars[9] = '流';
    const groups = getRhymeCandidateGroups(jueju, draft, 'pingshui', 19);
    expect(groups.map((group) => group.groupId)).toEqual(['下平声·十一尤']);
    expect(groups[0].usedChars).toEqual(['流']);
  });

  it('非韵脚字格不会弹出韵部字表', () => {
    expect(getRhymeCandidateGroups(jueju, demoDraft(), 'pingshui', 0)).toEqual([]);
  });
});
