import type { QuestionPack, VocabEntry } from '../../types/domain';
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

const RAW_MOE_BY_TIER: Readonly<Record<number, RawMoePack>> = {
  1: moeLv1,
  2: moeLv2,
  3: moeLv3,
  4: moeLv4,
  5: moeLv5,
  6: moeLv6,
};

/**
 * 將教育部 1200 基本英語字彙（Lv.1–Lv.6）去重後直接整合進既有的 Lv.1–Lv.10 內建核心題庫，
 * 讓題庫工作坊維持精簡的 10 個分級題庫包，同時保留既有 core-* wordId 與 SRS 記憶紀錄相容性。
 */
export function mergeMoeIntoBuiltinPacks(
  corePacks: readonly QuestionPack[],
): readonly QuestionPack[] {
  const existingWords = new Set<string>();
  const usedIds = new Set<string>();

  for (const pack of corePacks) {
    for (const entry of pack.entries) {
      existingWords.add(entry.word);
      usedIds.add(entry.id);
    }
  }

  return corePacks.map((pack) => {
    const rawMoe = RAW_MOE_BY_TIER[pack.levelTier];
    if (!rawMoe) return pack;

    const appended: VocabEntry[] = [];
    for (const item of rawMoe.entries) {
      if (existingWords.has(item.word)) continue;
      existingWords.add(item.word);

      const slug = item.word
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const baseId = `moe-${slug}`;
      const id = usedIds.has(baseId) ? `${baseId}-cap` : baseId;
      usedIds.add(id);

      appended.push({
        id,
        word: item.word,
        phonetic: item.phonetic,
        partOfSpeech: item.partOfSpeech,
        translation: item.translation,
        answer: item.answer,
        example: item.example,
        exampleTranslation: item.exampleTranslation,
        distractors: item.distractors,
        tags: item.tags,
      });
    }

    return {
      ...pack,
      description: `${pack.description}｜含教育部 1200 基本字彙`,
      entries: [...pack.entries, ...appended],
    };
  });
}
