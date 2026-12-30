import { describe, expect, it } from 'vitest';
import { analyzePoem } from './checker';
import { RIME_BOOKS } from './rhymes';
import { buildLayout, CIPAI, SHI_FORMS, SHI_VARIANTS } from './templates';
import type { Draft, Selection } from './types';

describe('内置模板与数据', () => {
  it('三部韵书分别包含 106 韵、19 部与 14 韵', () => {
    expect(RIME_BOOKS.pingshui.groups).toHaveLength(106);
    expect(RIME_BOOKS.cilin.groups).toHaveLength(19);
    expect(RIME_BOOKS.xinyun.groups).toHaveLength(14);
    expect(RIME_BOOKS.pingshui.groups.some((group) => group.id === '上声·三讲')).toBe(true);
  });

  it('四种诗体在通行、逐字模式下都有四套起式', () => {
    for (const form of SHI_FORMS) {
      for (const variant of SHI_VARIANTS) {
        for (const mode of ['standard', 'strict'] as const) {
          const layout = buildLayout({ genre: 'shi', form: form.id, variant: variant.id }, mode);
          expect(layout.totalChars).toBe(form.lineLength * form.lineCount);
          expect(layout.slots.every((slot) => ['平', '仄', '中'].includes(slot.expected))).toBe(true);
          expect(layout.stanzas).toHaveLength(form.lineCount / 2);
        }
      }
    }
  });

  it('十五个词牌的字数、分阕与韵脚均来自词谱且结构有效', () => {
    expect(CIPAI).toHaveLength(15);
    for (const cipai of CIPAI) {
      const layout = buildLayout({ genre: 'ci', cipai: cipai.id }, 'standard');
      expect(layout.slots.length).toBeGreaterThan(20);
      expect(layout.rhymeFeet.length).toBeGreaterThan(1);
      expect(layout.stanzas).toEqual(expect.any(Array));
      for (const slot of layout.slots) {
        if (slot.rhymeFoot) expect(['平', '仄']).toContain(slot.expected);
      }
    }
  });

  it('苏幕遮收录范仲淹正体：双调六十二字，两阕各七句四仄韵', () => {
    const layout = buildLayout({ genre: 'ci', cipai: '苏幕遮' }, 'standard');
    expect(layout.totalChars).toBe(62);
    expect(layout.stanzas.map((stanza) => stanza.map((segment) => segment.tones.length))).toEqual([
      [3, 3, 4, 5, 7, 4, 5],
      [3, 3, 4, 5, 7, 4, 5],
    ]);
    expect(layout.rhymeFeet).toHaveLength(8);
    expect(layout.rhymeFeet.every((index) => layout.slots[index].expected === '仄')).toBe(true);
  });

  it('通行模式保留防孤平、三平尾、三仄尾的关键约束', () => {
    const layout = buildLayout({ genre: 'shi', form: 'wujue', variant: 'ze-start-no-rhyme' }, 'standard');
    const draft: Draft = {
      title: '',
      chars: Array.from('白日依山尽黄河入海流欲穷千里目更上层层楼'),
      punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
    };
    expect(layout.slots[17].expected).toBe('仄');
    const result = analyzePoem(draft, layout, 'pingshui');
    expect(result.issues.some((issue) => issue.slotIndex === 17 && issue.title === '三平尾')).toBe(true);
  });
});
