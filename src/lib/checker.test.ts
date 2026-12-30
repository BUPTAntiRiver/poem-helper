import { describe, expect, it } from 'vitest';
import { analyzePoem } from './checker';
import { buildLayout } from './templates';
import type { Draft, Selection } from './types';

function makeDraft(text: string, layout = buildLayout({ genre: 'shi', form: 'wujue', variant: 'ze-start-no-rhyme' }, 'standard')): Draft {
  return {
    title: '',
    chars: Array.from(text.padEnd(layout.totalChars, '　')).map((char) => (char === '　' ? '' : char)),
    punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
  };
}

const wujue: Selection = { genre: 'shi', form: 'wujue', variant: 'ze-start-no-rhyme' };

describe('近体诗校验', () => {
  it('接受《登鹳雀楼》的通行格律与平水韵', () => {
    const layout = buildLayout(wujue, 'standard');
    const result = analyzePoem(makeDraft('白日依山尽黄河入海流欲穷千里目更上一层楼', layout), layout, 'pingshui');
    expect(result.complete).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.verdict).toBe('passed');
    expect(result.rhymeFeet.map((foot) => foot.groupLabels)).toEqual([['十一尤'], ['十一尤']]);
  });

  it('能定位平仄错误，并说明实际声调', () => {
    const layout = buildLayout(wujue, 'standard');
    const draft = makeDraft('白日依山尽黄河入海流欲穷千里目更上二楼层', layout);
    // 调换末句五、四两字：第五格应为平，却填入仄声“层”（实际仍为平，因此再换入“月”）。
    draft.chars[19] = '月';
    const result = analyzePoem(draft, layout, 'pingshui');
    expect(result.issues.some((issue) => issue.kind === 'meter' && issue.slotIndex === 19)).toBe(true);
    expect(result.issues.find((issue) => issue.slotIndex === 19)?.message).toContain('“月”');
    expect(result.meterErrorCount).toBeGreaterThan(0);
  });

  it('按平水韵识别出韵，并指向出韵的韵脚', () => {
    const layout = buildLayout(wujue, 'standard');
    const draft = makeDraft('白日依山尽黄河入海流欲穷千里目更上一层峰', layout);
    const result = analyzePoem(draft, layout, 'pingshui');
    const rhymeIssue = result.issues.find((issue) => issue.kind === 'rhyme');
    expect(rhymeIssue?.slotIndex).toBe(19);
    expect(rhymeIssue?.message).toContain('十一尤');
    expect(rhymeIssue?.message).toContain('二冬');
  });

  it('把未收录字作为提醒，而不是硬判错误', () => {
    const layout = buildLayout(wujue, 'standard');
    const draft = makeDraft('白日依山尽黄河入海流欲穷千里目更上一星楼', layout);
    draft.chars[18] = '龘';
    const result = analyzePoem(draft, layout, 'pingshui');
    const unknown = result.issues.find((issue) => issue.kind === 'unknown');
    expect(unknown?.severity).toBe('warning');
    expect(result.errorCount).toBe(0);
  });

  it('标准模式允许常见一三不论，逐字模式会指出差异', () => {
    const standard = buildLayout(wujue, 'standard');
    const strict = buildLayout(wujue, 'strict');
    // 首句“白日依山尽”第一字“白”为仄，恰合仄起；换成平声“青”可验证首字从宽。
    const text = '青日依山尽黄河入海流欲穷千里目更上一层楼';
    expect(analyzePoem(makeDraft(text, standard), standard, 'pingshui').meterErrorCount).toBe(0);
    // 除首字外，第三句首字“欲”（入声）也属于逐字谱与例作之间的从宽处。
    expect(analyzePoem(makeDraft(text, strict), strict, 'pingshui').meterErrorCount).toBe(2);
  });
});

describe('词的押韵与换韵', () => {
  it('接受范仲淹《苏幕遮·怀旧》的平仄与词林正韵', () => {
    const selection: Selection = { genre: 'ci', cipai: '苏幕遮' };
    const layout = buildLayout(selection, 'standard');
    const chars = Array.from('碧云天黄叶地秋色连波波上寒烟翠山映斜阳天接水芳草无情更在斜阳外黯乡魂追旅思夜夜除非好梦留人睡明月楼高休独倚酒入愁肠化作相思泪');
    const draft: Draft = {
      title: '',
      chars,
      punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
    };
    const result = analyzePoem(draft, layout, 'cilin');
    expect(result.complete).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.verdict).toBe('passed');
    expect(result.rhymeFeet.every((foot) => foot.groupLabels.includes('第三部'))).toBe(true);
  });

  it('清平乐上阕仄韵、下阕平韵分别成组，不把换韵误判为出韵', () => {
    const selection: Selection = { genre: 'ci', cipai: '清平乐' };
    const layout = buildLayout(selection, 'standard');
    const chars = Array.from('禁庭春昼莺羽披新绣百草巧求花下斗只赌珠玑满斗日晚却理残妆御前闲舞霓裳谁道腰肢窈窕折旋笑得君王');
    const draft: Draft = {
      title: '',
      chars,
      punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
    };
    const result = analyzePoem(draft, layout, 'cilin');
    expect(result.rhymeErrorCount).toBe(0);
    expect(new Set(result.rhymeFeet.map((foot) => foot.run)).size).toBe(2);
  });

  it('《如梦令》的叠韵仍须与全篇同部', () => {
    const selection: Selection = { genre: 'ci', cipai: '如梦令' };
    const layout = buildLayout(selection, 'standard');
    const chars = Array.from('昨夜雨疏风骤浓睡不消残酒试问卷帘人却道海棠依旧知否知否应是绿肥红瘦');
    const draft: Draft = {
      title: '',
      chars,
      punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
    };
    const result = analyzePoem(draft, layout, 'cilin');
    expect(result.rhymeErrorCount).toBe(0);
    expect(result.issues.filter((issue) => issue.kind === 'duplicate-rhyme')).toHaveLength(0);
  });
});
