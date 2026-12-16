import type { QuestionPack, VocabEntry } from '../../types/domain';
import { CORE_PACKS_LV1_5 } from './core-lv1-5';
import { CORE_PACKS_LV6_10 } from './core-lv6-10';
import moeLv1 from './moe-1200/moe-lv1.json';
import moeLv2 from './moe-1200/moe-lv2.json';
import moeLv3 from './moe-1200/moe-lv3.json';
import moeLv4 from './moe-1200/moe-lv4.json';
import moeLv5 from './moe-1200/moe-lv5.json';
import moeLv6 from './moe-1200/moe-lv6.json';

interface RawMoeEntry {
  readonly word: string;
  readonly phonetic: string;
  readonly partOfSpeech: string;
  readonly translation: string;
  readonly answer: string;
  readonly example: string;
  readonly exampleTranslation: string;
  readonly distractors?: readonly string[];
  readonly tags?: readonly string[];
}

interface RawMoePack {
  readonly name: string;
  readonly description: string;
  readonly levelTier: number;
  readonly entries: readonly RawMoeEntry[];
}

// 與既有核心題庫共用相同 wordId，避免同時啟用時重複出題並共享 Leitner SRS 記憶紀錄
const CORE_ID_BY_WORD = new Map<string, string>();
for (const pack of [...CORE_PACKS_LV1_5, ...CORE_PACKS_LV6_10]) {
  for (const entry of pack.entries) {
    CORE_ID_BY_WORD.set(entry.word, entry.id);
  }
}

const usedMoeIds = new Set<string>();

function toBuiltinPack(id: string, raw: RawMoePack): QuestionPack {
  const entries: VocabEntry[] = raw.entries.map((item) => {
    let entryId = CORE_ID_BY_WORD.get(item.word);
    if (!entryId) {
      const slug = item.word
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const baseId = `moe-${slug}`;
      entryId = usedMoeIds.has(baseId) ? `${baseId}-cap` : baseId;
    }
    usedMoeIds.add(entryId);

    return {
      id: entryId,
      word: item.word,
      phonetic: item.phonetic,
      partOfSpeech: item.partOfSpeech,
      translation: item.translation,
      answer: item.answer,
      example: item.example,
      exampleTranslation: item.exampleTranslation,
      distractors: item.distractors,
      tags: item.tags,
    };
  });

  return {
    id,
    name: raw.name,
    description: raw.description,
    levelTier: raw.levelTier,
    isBuiltin: true,
    enabled: true,
    author: '教育部基本英語字彙 1200',
    createdAt: '2026-12-16',
    entries,
  };
}

export const MOE_1200_PACKS: readonly QuestionPack[] = [
  toBuiltinPack('builtin-moe-lv1', moeLv1),
  toBuiltinPack('builtin-moe-lv2', moeLv2),
  toBuiltinPack('builtin-moe-lv3', moeLv3),
  toBuiltinPack('builtin-moe-lv4', moeLv4),
  toBuiltinPack('builtin-moe-lv5', moeLv5),
  toBuiltinPack('builtin-moe-lv6', moeLv6),
];
