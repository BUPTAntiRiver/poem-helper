import rhymeData from '../data/rhymes.json';
import type { RimeBook, RimeBookId, RimeGroup, Reading } from './types';

export const RIME_BOOKS = rhymeData as unknown as Record<RimeBookId, RimeBook>;

export const RIME_BOOK_IDS: RimeBookId[] = ['pingshui', 'cilin', 'xinyun'];

const indexCache = new Map<RimeBookId, Map<string, Reading[]>>();

function buildIndex(book: RimeBook): Map<string, Reading[]> {
  const index = new Map<string, Reading[]>();
  for (const group of book.groups) {
    for (const entry of group.entries) {
      for (const char of entry.chars) {
        const readings = index.get(char) ?? [];
        const duplicate = readings.some(
          (item) => item.tone === entry.tone && item.groupId === group.id && item.section === entry.section,
        );
        if (!duplicate) {
          readings.push({
            tone: entry.tone,
            groupId: group.id,
            groupLabel: group.label,
            groupShort: group.short,
            section: entry.section,
          });
          index.set(char, readings);
        }
      }
    }
  }
  return index;
}

export function getRimeIndex(id: RimeBookId): Map<string, Reading[]> {
  const cached = indexCache.get(id);
  if (cached) return cached;
  const built = buildIndex(RIME_BOOKS[id]);
  indexCache.set(id, built);
  return built;
}

export function getReadings(char: string, bookId: RimeBookId): Reading[] {
  return getRimeIndex(bookId).get(char) ?? [];
}

export function getTones(readings: Reading[]): Array<'平' | '仄'> {
  const tones: Array<'平' | '仄'> = [];
  if (readings.some((reading) => reading.tone === '平')) tones.push('平');
  if (readings.some((reading) => reading.tone === '仄')) tones.push('仄');
  return tones;
}

export function getRhymeGroupsById(bookId: RimeBookId): Map<string, RimeGroup> {
  return new Map(RIME_BOOKS[bookId].groups.map((group) => [group.id, group]));
}
