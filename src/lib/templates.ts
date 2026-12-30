import cipaiData from '../data/cipai.json';
import type {
  CheckMode,
  CipaiJson,
  Genre,
  Layout,
  LayoutSlot,
  Selection,
  ShiFormId,
  ShiVariantId,
  TemplateSegment,
  Tone,
} from './types';

export interface ShiFormDefinition {
  id: ShiFormId;
  name: string;
  shortName: string;
  lineLength: 5 | 7;
  lineCount: 4 | 8;
  kind: '绝句' | '律诗';
}

export interface ShiVariantDefinition {
  id: ShiVariantId;
  name: string;
  shortName: string;
}

export const SHI_FORMS: ShiFormDefinition[] = [
  { id: 'wujue', name: '五言绝句', shortName: '五绝', lineLength: 5, lineCount: 4, kind: '绝句' },
  { id: 'qijue', name: '七言绝句', shortName: '七绝', lineLength: 7, lineCount: 4, kind: '绝句' },
  { id: 'wulv', name: '五言律诗', shortName: '五律', lineLength: 5, lineCount: 8, kind: '律诗' },
  { id: 'qilu', name: '七言律诗', shortName: '七律', lineLength: 7, lineCount: 8, kind: '律诗' },
];

export const SHI_VARIANTS: ShiVariantDefinition[] = [
  { id: 'ze-start-no-rhyme', name: '仄起首句不入韵', shortName: '仄起不入韵' },
  { id: 'ze-start-rhyme', name: '仄起首句入韵', shortName: '仄起入韵' },
  { id: 'ping-start-no-rhyme', name: '平起首句不入韵', shortName: '平起不入韵' },
  { id: 'ping-start-rhyme', name: '平起首句入韵', shortName: '平起入韵' },
];

export const CIPAI = cipaiData as unknown as CipaiJson[];

export const DEFAULT_SELECTION: Selection = {
  genre: 'shi',
  form: 'wujue',
  variant: 'ze-start-no-rhyme',
};

type LineKind = 'ZR' | 'PP' | 'PR' | 'ZP';

interface LinePattern {
  exact: string;
  standard: string;
  hints?: Partial<Record<number, LayoutSlot['hint']>>;
}

const FIVE_LINE_PATTERNS: Record<LineKind, LinePattern> = {
  ZR: { exact: '仄仄平平仄', standard: '中仄平平仄' },
  PP: { exact: '平平仄仄平', standard: '平平中仄平', hints: { 0: '孤平' } },
  PR: { exact: '平平平仄仄', standard: '中平平仄仄', hints: { 2: '三仄尾' } },
  ZP: { exact: '仄仄仄平平', standard: '中仄仄平平', hints: { 2: '三平尾' } },
};

const SEVEN_LINE_PATTERNS: Record<LineKind, LinePattern> = {
  ZR: { exact: '仄仄平平平仄仄', standard: '中仄中平平仄仄', hints: { 4: '三仄尾' } },
  PP: { exact: '仄仄平平仄仄平', standard: '中仄平平仄仄平', hints: { 2: '孤平' } },
  PR: { exact: '平平仄仄平平仄', standard: '中平中仄平平仄' },
  ZP: { exact: '平平仄仄仄平平', standard: '中平中仄仄平平', hints: { 4: '三平尾' } },
};

const LINE_CYCLES: Record<ShiVariantId, LineKind[]> = {
  'ze-start-no-rhyme': ['ZR', 'PP', 'PR', 'ZP'],
  'ze-start-rhyme': ['ZP', 'PP', 'PR', 'ZP'],
  'ping-start-no-rhyme': ['PR', 'ZP', 'ZR', 'PP'],
  'ping-start-rhyme': ['PP', 'ZP', 'ZR', 'PP'],
};

function buildSlots(stanzas: TemplateSegment[][]): LayoutSlot[] {
  const slots: LayoutSlot[] = [];
  let segmentIndex = 0;
  let rhymeRun = -1;
  let previousRhymeTone: Tone | null = null;
  for (const stanza of stanzas) {
    for (const segment of stanza) {
      for (let offset = 0; offset < segment.tones.length; offset += 1) {
        const expected = segment.tones[offset];
        const rhymeFoot = segment.rhyme && offset === segment.tones.length - 1;
        if (rhymeFoot) {
          if (rhymeRun === -1 || previousRhymeTone !== expected || segment.marker === '换') rhymeRun += 1;
          previousRhymeTone = expected;
        }
        slots.push({
          index: slots.length,
          segmentIndex,
          offset,
          expected,
          rhymeFoot,
          rhymeMarker: rhymeFoot ? segment.marker : '',
          rhymeRun: rhymeFoot ? rhymeRun : -1,
        });
      }
      segmentIndex += 1;
    }
  }
  return slots;
}

function finishLayout(input: Omit<Layout, 'slots' | 'totalChars' | 'totalSegments' | 'rhymeFeet'>): Layout {
  const slots = buildSlots(input.stanzas);
  return {
    ...input,
    slots,
    totalChars: slots.length,
    totalSegments: input.stanzas.reduce((sum, stanza) => sum + stanza.length, 0),
    rhymeFeet: slots.filter((slot) => slot.rhymeFoot).map((slot) => slot.index),
  };
}

interface FlattenedLine {
  tone: Tone;
  hint?: LayoutSlot['hint'];
}

function buildShiLayout(formId: ShiFormId, variantId: ShiVariantId, mode: CheckMode): Layout {
  const form = SHI_FORMS.find((item) => item.id === formId) ?? SHI_FORMS[0];
  const variant = SHI_VARIANTS.find((item) => item.id === variantId) ?? SHI_VARIANTS[0];
  const patterns = form.lineLength === 5 ? FIVE_LINE_PATTERNS : SEVEN_LINE_PATTERNS;
  const cycle = LINE_CYCLES[variantId];
  const lines: FlattenedLine[][] = [];

  for (let lineIndex = 0; lineIndex < form.lineCount; lineIndex += 1) {
    const kind = cycle[lineIndex % cycle.length];
    const pattern = patterns[kind];
    const tones = mode === 'strict' ? pattern.exact : pattern.standard;
    lines.push(
      Array.from(tones).map((tone, offset) => {
        const hint = pattern.hints?.[offset];
        return hint ? { tone: tone as Tone, hint } : { tone: tone as Tone };
      }),
    );
  }

  const stanzas: TemplateSegment[][] = [];
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 2) {
    const stanza: TemplateSegment[] = [];
    for (let pairIndex = 0; pairIndex < 2; pairIndex += 1) {
      const line = lines[lineIndex + pairIndex];
      const rhyme = line[line.length - 1].tone === '平';
      stanza.push({
        tones: line.map((item) => item.tone),
        rhyme,
        marker: rhyme ? '韵' : '句',
        defaultPunctuation: pairIndex === 1 ? '。' : '，',
      });
    }
    stanzas.push(stanza);
  }

  const layout = finishLayout({
    id: `shi:${form.id}:${variant.id}:${mode}`,
    genre: 'shi',
    name: form.name,
    variantName: variant.name,
    displayName: `${form.name} · ${variant.name}`,
    summary: `${form.lineLength} 言 ${form.lineCount} 句，共 ${form.lineLength * form.lineCount} 字。`,
    source: mode === 'strict' ? '逐字对照基础诗谱' : '通行诗谱（已纳入常见可平可仄与三平尾、孤平等避忌）',
    stanzas,
    notes: form.kind === '律诗'
      ? ['律诗中间两联通常要求对仗；工具可校验平仄与用韵，词性、语义是否相对仍需人工复核。']
      : [],
  });

  // 将行内的格律提示附加回展平后的字格。
  let cursor = 0;
  for (const line of lines) {
    for (const item of line) {
      if (item.hint) layout.slots[cursor].hint = item.hint;
      cursor += 1;
    }
  }
  return layout;
}

function buildCipaiLayout(name: string): Layout {
  const entry = CIPAI.find((item) => item.id === name) ?? CIPAI[0];
  const stanzas: TemplateSegment[][] = entry.stanzas.map((stanza) =>
    stanza.map((segment) => ({
      tones: Array.from(segment.tones) as Tone[],
      rhyme: segment.rhyme,
      marker: segment.marker,
      defaultPunctuation: segment.punctuation,
    })),
  );
  const totalChars = stanzas.flat().reduce((sum, segment) => sum + segment.tones.length, 0);
  return finishLayout({
    id: `ci:${entry.id}`,
    genre: 'ci',
    name: entry.name,
    variantName: stanzas.length > 1 ? '双调正体' : '单调正体',
    displayName: `${entry.name} · ${entry.summary.replace(/，.*$/, '')}`,
    summary: `${entry.summary}，共 ${totalChars} 字。`,
    source: `《钦定词谱》${entry.author ? ` · ${entry.author}体` : ''}`,
    stanzas,
    notes: ['词谱中的“中”表示可平可仄；同一韵部内仍须遵守该句的平仄要求。'],
  });
}

export function buildLayout(selection: Selection, mode: CheckMode): Layout {
  return selection.genre === 'shi'
    ? buildShiLayout(selection.form, selection.variant, mode)
    : buildCipaiLayout(selection.cipai);
}

export function createBlankDraft(layout: Layout): { title: string; chars: string[]; punctuation: string[] } {
  return {
    title: '',
    chars: Array.from({ length: layout.totalChars }, () => ''),
    punctuation: layout.stanzas.flat().map((segment) => segment.defaultPunctuation),
  };
}

export function getGenreOptions(genre: Genre): Array<{ value: string; label: string }> {
  if (genre === 'shi') return SHI_FORMS.map((form) => ({ value: form.id, label: `${form.name} · ${form.lineLength * form.lineCount} 字` }));
  return CIPAI.map((entry) => ({
    value: entry.id,
    label: `${entry.name} · ${entry.stanzas.flat().reduce((sum, segment) => sum + segment.tones.length, 0)} 字`,
  }));
}

export function recommendedRimeFor(genre: Genre): 'pingshui' | 'cilin' {
  return genre === 'shi' ? 'pingshui' : 'cilin';
}
