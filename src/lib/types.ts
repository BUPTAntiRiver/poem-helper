export type Tone = '平' | '仄' | '中';
export type KnownTone = Exclude<Tone, '中'>;
export type Genre = 'shi' | 'ci';
export type RimeBookId = 'pingshui' | 'cilin' | 'xinyun';
export type CheckMode = 'standard' | 'strict';

export interface RimeEntry {
  tone: KnownTone;
  section: string;
  chars: string[];
}

export interface RimeGroup {
  id: string;
  label: string;
  short: string;
  entries: RimeEntry[];
}

export interface RimeBook {
  name: string;
  fullName: string;
  unit: string;
  description: string;
  groups: RimeGroup[];
}

export interface Reading {
  tone: KnownTone;
  groupId: string;
  groupLabel: string;
  groupShort: string;
  section: string;
}

export interface TemplateSegment {
  tones: Tone[];
  rhyme: boolean;
  marker: string;
  defaultPunctuation: string;
}

export interface LayoutSlot {
  index: number;
  segmentIndex: number;
  offset: number;
  expected: Tone;
  rhymeFoot: boolean;
  rhymeMarker: string;
  rhymeRun: number;
  hint?: '孤平' | '三平尾' | '三仄尾';
}

export interface Layout {
  id: string;
  genre: Genre;
  name: string;
  variantName: string;
  displayName: string;
  summary: string;
  source: string;
  stanzas: TemplateSegment[][];
  slots: LayoutSlot[];
  totalChars: number;
  totalSegments: number;
  rhymeFeet: number[];
  notes: string[];
}

export type ShiFormId = 'wujue' | 'qijue' | 'wulv' | 'qilu';
export type ShiVariantId = 'ze-start-no-rhyme' | 'ze-start-rhyme' | 'ping-start-no-rhyme' | 'ping-start-rhyme';

export type Selection =
  | { genre: 'shi'; form: ShiFormId; variant: ShiVariantId }
  | { genre: 'ci'; cipai: string };

export interface CipaiJsonSegment {
  tones: string;
  rhyme: boolean;
  marker: string;
  punctuation: string;
}

export interface CipaiJson {
  id: string;
  name: string;
  author: string;
  summary: string;
  stanzas: CipaiJsonSegment[][];
}

export interface Draft {
  title: string;
  chars: string[];
  punctuation: string[];
}

export type SlotStatus = 'empty' | 'ok' | 'warning' | 'error' | 'neutral';

export interface Issue {
  id: string;
  kind: 'meter' | 'rhyme' | 'unknown' | 'duplicate-rhyme';
  severity: 'error' | 'warning';
  slotIndex: number;
  title: string;
  message: string;
}

export interface RhymeFootResult {
  slotIndex: number;
  char: string;
  expectedTone: Tone;
  run: number;
  groupLabels: string[];
  status: SlotStatus;
}

export interface Analysis {
  slots: LayoutSlot[];
  slotStatuses: SlotStatus[];
  issues: Issue[];
  rhymeFeet: RhymeFootResult[];
  filledCount: number;
  totalCount: number;
  errorCount: number;
  warningCount: number;
  meterErrorCount: number;
  rhymeErrorCount: number;
  complete: boolean;
  verdict: 'empty' | 'draft' | 'issues' | 'passed';
}
