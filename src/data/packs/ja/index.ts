import type { QuestionPack, VocabEntry } from '../../../types/domain';
import lv1 from './lv1.json';
import lv2 from './lv2.json';
import lv3 from './lv3.json';
import lv4 from './lv4.json';
import lv5 from './lv5.json';
import lv6 from './lv6.json';
import lv7 from './lv7.json';
import lv8 from './lv8.json';
import lv9 from './lv9.json';
import lv10 from './lv10.json';

interface RawJaPack {
  readonly id: string;
  readonly language?: string;
  readonly name: string;
  readonly description: string;
  readonly levelTier: number;
  readonly entries: readonly VocabEntry[];
}

const RAW_JA_PACKS: readonly RawJaPack[] = [
  lv1,
  lv2,
  lv3,
  lv4,
  lv5,
  lv6,
  lv7,
  lv8,
  lv9,
  lv10,
];

export const JA_BUILTIN_PACKS: readonly QuestionPack[] = RAW_JA_PACKS.map((pack) => ({
  id: pack.id,
  language: 'ja',
  name: pack.name,
  description: pack.description,
  levelTier: pack.levelTier,
  isBuiltin: true,
  enabled: true,
  createdAt: '2026-12-17',
  entries: pack.entries,
}));
