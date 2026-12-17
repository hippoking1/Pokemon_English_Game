import type { NounGender, QuestionPack, VocabEntry } from '../../../types/domain';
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

interface RawItEntry {
  readonly id?: string;
  readonly word: string;
  readonly phonetic: string;
  readonly partOfSpeech: string;
  readonly gender?: string;
  readonly article?: string;
  readonly translation: string;
  readonly answer: string;
  readonly example: string;
  readonly exampleTranslation: string;
  readonly distractors?: readonly string[];
  readonly tags?: readonly string[];
}

interface RawItPack {
  readonly id?: string;
  readonly language?: string;
  readonly name: string;
  readonly description: string;
  readonly levelTier: number;
  readonly entries: readonly RawItEntry[];
}

function toNounGender(value?: string): NounGender | undefined {
  if (value === 'm' || value === 'f' || value === 'n') {
    return value;
  }
  return undefined;
}

function mapItPack(raw: RawItPack): QuestionPack {
  const entries: VocabEntry[] = raw.entries.map((item, idx) => {
    const gender = toNounGender(item.gender);
    return {
      id: item.id ?? `it-lv${raw.levelTier}-${String(idx + 1).padStart(3, '0')}`,
      word: item.word,
      phonetic: item.phonetic,
      partOfSpeech: item.partOfSpeech,
      ...(gender ? { gender } : {}),
      ...(item.article ? { article: item.article } : {}),
      translation: item.translation,
      answer: item.answer,
      example: item.example,
      exampleTranslation: item.exampleTranslation,
      ...(item.distractors ? { distractors: item.distractors } : {}),
      ...(item.tags ? { tags: item.tags } : {}),
    };
  });

  return {
    id: raw.id ?? `builtin-it-lv${raw.levelTier}`,
    language: 'it',
    name: raw.name,
    description: raw.description,
    levelTier: raw.levelTier,
    isBuiltin: true,
    enabled: true,
    createdAt: '2026-12-17',
    entries,
  };
}

const RAW_IT_PACKS: readonly RawItPack[] = [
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

export const IT_BUILTIN_PACKS: readonly QuestionPack[] = RAW_IT_PACKS.map(mapItPack);
