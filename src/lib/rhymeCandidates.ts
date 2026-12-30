import { getReadings, RIME_BOOKS } from './rhymes';
import type { Draft, KnownTone, Layout, Reading, RimeBookId, Tone } from './types';

export interface RhymeCandidateGroup {
  groupId: string;
  label: string;
  short: string;
  chars: string[];
  usedChars: string[];
}

function eligibleReadings(char: string, bookId: RimeBookId, expected: Tone): Reading[] {
  if (!char) return [];
  const readings = getReadings(char, bookId);
  return expected === '中' ? readings : readings.filter((reading) => reading.tone === expected);
}

/**
 * 返回当前韵脚应参照的韵部。若同韵段已有其他韵脚，先取它们的共同韵部，
 * 这样即使当前字填错，也会直接给出应改到的韵部字表。
 */
export function getTargetRimeGroupIds(
  layout: Layout,
  draft: Draft,
  bookId: RimeBookId,
  slotIndex: number,
): string[] {
  const slot = layout.slots[slotIndex];
  if (!slot?.rhymeFoot) return [];

  const otherFeet = layout.slots.filter(
    (candidate) => candidate.rhymeFoot && candidate.rhymeRun === slot.rhymeRun && candidate.index !== slot.index,
  );
  let firstOther: string[] | null = null;
  let common: Set<string> | null = null;

  for (const foot of otherFeet) {
    const readings = eligibleReadings(draft.chars[foot.index] ?? '', bookId, foot.expected);
    const groups = [...new Set(readings.map((reading) => reading.groupId))];
    if (groups.length === 0) continue;
    if (!firstOther) firstOther = groups;
    const next = new Set(groups);
    if (!common) common = next;
    else {
      const current: Set<string> = common;
      common = new Set([...current].filter((groupId) => next.has(groupId)));
    }
  }

  if (common && common.size > 0) return [...common];
  if (firstOther) return firstOther;

  const own = eligibleReadings(draft.chars[slot.index] ?? '', bookId, slot.expected);
  return [...new Set(own.map((reading) => reading.groupId))];
}

export function getRhymeCandidateGroups(
  layout: Layout,
  draft: Draft,
  bookId: RimeBookId,
  slotIndex: number,
): RhymeCandidateGroup[] {
  const slot = layout.slots[slotIndex];
  if (!slot?.rhymeFoot) return [];
  const book = RIME_BOOKS[bookId];
  const targetIds = getTargetRimeGroupIds(layout, draft, bookId, slotIndex);
  const expected: KnownTone | null = slot.expected === '中' ? null : slot.expected;
  const usedInRun = new Set(
    layout.slots
      .filter((candidate) => candidate.rhymeFoot && candidate.rhymeRun === slot.rhymeRun && candidate.index !== slot.index)
      .map((candidate) => draft.chars[candidate.index] ?? '')
      .filter(Boolean),
  );

  return targetIds.flatMap((groupId) => {
    const group = book.groups.find((candidate) => candidate.id === groupId);
    if (!group) return [];
    const chars = [
      ...new Set(
        group.entries
          .filter((entry) => expected === null || entry.tone === expected)
          .flatMap((entry) => entry.chars),
      ),
    ];
    return [{
      groupId: group.id,
      label: group.label,
      short: group.short,
      chars,
      usedChars: chars.filter((char) => usedInRun.has(char)),
    }];
  });
}
