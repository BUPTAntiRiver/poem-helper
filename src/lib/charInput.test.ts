import { describe, expect, it } from 'vitest';
import { getInsertedHanCharacters } from './charInput';

describe('多字输入拆分', () => {
  it('空字格一次输入多个汉字时全部保留顺序', () => {
    expect(getInsertedHanCharacters('白日依山', '')).toEqual(['白', '日', '依', '山']);
  });

  it('已有字格追加输入时剥离旧字，只顺延本次新输入', () => {
    expect(getInsertedHanCharacters('白青天', '白')).toEqual(['青', '天']);
  });

  it('已有字格直接输入新字时视为替换，不顺延', () => {
    expect(getInsertedHanCharacters('月', '白')).toEqual(['月']);
    expect(getInsertedHanCharacters('明月', '白')).toEqual(['明', '月']);
  });

  it('一次输入只有一个新字时维持单字替换行为', () => {
    expect(getInsertedHanCharacters('白青', '白')).toEqual(['青']);
    expect(getInsertedHanCharacters('白', '白')).toEqual([]);
  });

  it('忽略拼音组合期间的字母与标点', () => {
    expect(getInsertedHanCharacters('白qing天，', '白')).toEqual(['天']);
    expect(getInsertedHanCharacters('qing', '')).toEqual([]);
  });

  it('支持扩展区汉字，不会拆坏代理对', () => {
    expect(getInsertedHanCharacters('𠀀𠀁', '')).toEqual(['𠀀', '𠀁']);
  });
});
