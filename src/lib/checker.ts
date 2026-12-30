import { getReadings, getRhymeGroupsById, getTones, RIME_BOOKS } from './rhymes';
import type {
  Analysis,
  Draft,
  Issue,
  Layout,
  Reading,
  RhymeFootResult,
  RimeBookId,
  SlotStatus,
} from './types';

const statusRank: Record<SlotStatus, number> = {
  empty: 0,
  neutral: 1,
  ok: 1,
  warning: 2,
  error: 3,
};

function raiseStatus(statuses: SlotStatus[], index: number, next: SlotStatus): void {
  if (statusRank[next] > statusRank[statuses[index]]) statuses[index] = next;
}

function describeGroups(bookId: RimeBookId, ids: Iterable<string>): string {
  const groups = getRhymeGroupsById(bookId);
  return Array.from(ids)
    .map((id) => `“${groups.get(id)?.label ?? id}”`)
    .join('、');
}

function conciseGroups(readings: Reading[]): string[] {
  return [...new Set(readings.map((reading) => reading.groupShort))];
}

export function analyzePoem(draft: Draft, layout: Layout, bookId: RimeBookId): Analysis {
  const book = RIME_BOOKS[bookId];
  const issues: Issue[] = [];
  const slotStatuses: SlotStatus[] = layout.slots.map((slot) =>
    draft.chars[slot.index] ? 'ok' : 'empty',
  );
  const readingsBySlot = new Map<number, Reading[]>();

  const addIssue = (issue: Issue) => {
    issues.push(issue);
    raiseStatus(slotStatuses, issue.slotIndex, issue.severity === 'error' ? 'error' : 'warning');
  };

  for (const slot of layout.slots) {
    const char = draft.chars[slot.index] ?? '';
    if (!char) continue;
    const readings = getReadings(char, bookId);
    readingsBySlot.set(slot.index, readings);

    if (readings.length === 0) {
      addIssue({
        id: `unknown:${slot.index}`,
        kind: 'unknown',
        severity: 'warning',
        slotIndex: slot.index,
        title: '韵书未收',
        message: `“${char}”未见于《${book.name}》，暂无法判断平仄与韵部。可自行核对异体字或换用其他韵书。`,
      });
      continue;
    }

    if (slot.expected !== '中' && !readings.some((reading) => reading.tone === slot.expected)) {
      const actual = getTones(readings).join('、');
      let message = `谱式要求${slot.expected}声，“${char}”在《${book.name}》中读${actual}声。`;
      if (slot.hint === '孤平') message += '此处从宽会犯孤平，是五言第一字、七言第三字的常见避忌。';
      if (slot.hint === '三平尾') message += '句末三字连用平声，是近体诗常见的三平尾之忌。';
      if (slot.hint === '三仄尾') message += '句末三字连用仄声，是近体诗常见的三仄尾之忌。';
      addIssue({
        id: `meter:${slot.index}`,
        kind: 'meter',
        severity: 'error',
        slotIndex: slot.index,
        title: slot.hint ?? '平仄不合',
        message,
      });
    }
  }

  const rhymeFeet: RhymeFootResult[] = [];
  const runAnchors = new Map<number, { ids: Set<string>; char: string }>();
  const seenRhymes = new Map<number, Map<string, number>>();

  for (const slot of layout.slots) {
    if (!slot.rhymeFoot) continue;
    const char = draft.chars[slot.index] ?? '';
    if (!char) {
      rhymeFeet.push({
        slotIndex: slot.index,
        char,
        expectedTone: slot.expected,
        run: slot.rhymeRun,
        groupLabels: [],
        status: 'empty',
      });
      continue;
    }

    const readings = readingsBySlot.get(slot.index) ?? getReadings(char, bookId);
    if (readings.length === 0) {
      rhymeFeet.push({
        slotIndex: slot.index,
        char,
        expectedTone: slot.expected,
        run: slot.rhymeRun,
        groupLabels: [],
        status: 'warning',
      });
      continue;
    }

    const eligible = slot.expected === '中' ? readings : readings.filter((reading) => reading.tone === slot.expected);
    if (eligible.length === 0) {
      rhymeFeet.push({
        slotIndex: slot.index,
        char,
        expectedTone: slot.expected,
        run: slot.rhymeRun,
        groupLabels: conciseGroups(readings),
        status: 'error',
      });
      continue;
    }

    const candidates = new Set(eligible.map((reading) => reading.groupId));
    const anchor = runAnchors.get(slot.rhymeRun);
    if (!anchor) {
      runAnchors.set(slot.rhymeRun, { ids: new Set(candidates), char });
    } else {
      const intersection = new Set([...candidates].filter((id) => anchor.ids.has(id)));
      if (intersection.size === 0) {
        addIssue({
          id: `rhyme:${slot.index}`,
          kind: 'rhyme',
          severity: 'error',
          slotIndex: slot.index,
          title: '出韵',
          message: `按《${book.name}》，此处应与首韵“${anchor.char}”同属${describeGroups(bookId, anchor.ids)}，但“${char}”属${describeGroups(bookId, candidates)}。`,
        });
      } else {
        anchor.ids = intersection;
      }
    }

    const seenInRun = seenRhymes.get(slot.rhymeRun) ?? new Map<string, number>();
    if (seenInRun.has(char) && slot.rhymeMarker !== '叠') {
      addIssue({
        id: `duplicate-rhyme:${slot.index}`,
        kind: 'duplicate-rhyme',
        severity: 'warning',
        slotIndex: slot.index,
        title: '重韵',
        message: `韵脚“${char}”与第 ${(seenInRun.get(char) ?? 0) + 1} 字重复。近体诗通常避重韵；词谱标明“叠”时方可叠用。`,
      });
    } else if (!seenInRun.has(char)) {
      seenInRun.set(char, slot.index);
    }
    seenRhymes.set(slot.rhymeRun, seenInRun);

    rhymeFeet.push({
      slotIndex: slot.index,
      char,
      expectedTone: slot.expected,
      run: slot.rhymeRun,
      groupLabels: conciseGroups(eligible),
      status: slotStatuses[slot.index],
    });
  }

  for (const foot of rhymeFeet) foot.status = slotStatuses[foot.slotIndex];

  issues.sort((left, right) => left.slotIndex - right.slotIndex);
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.length - errorCount;
  const filledCount = draft.chars.slice(0, layout.totalChars).filter(Boolean).length;
  const complete = filledCount === layout.totalChars;
  const verdict: Analysis['verdict'] =
    filledCount === 0 ? 'empty' : errorCount > 0 ? 'issues' : complete ? 'passed' : 'draft';

  return {
    slots: layout.slots,
    slotStatuses,
    issues,
    rhymeFeet,
    filledCount,
    totalCount: layout.totalChars,
    errorCount,
    warningCount,
    meterErrorCount: issues.filter((issue) => issue.kind === 'meter').length,
    rhymeErrorCount: issues.filter((issue) => issue.kind === 'rhyme').length,
    complete,
    verdict,
  };
}
