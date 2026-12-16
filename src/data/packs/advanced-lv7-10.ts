import type { QuestionPack, VocabEntry } from '../../types/domain';
import advLv7 from './advanced/adv-lv7.json';
import advLv8 from './advanced/adv-lv8.json';
import advLv9 from './advanced/adv-lv9.json';
import advLv10 from './advanced/adv-lv10.json';

interface RawAdvEntry {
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

interface RawAdvPack {
  readonly name: string;
  readonly description: string;
  readonly levelTier: number;
  readonly entries: readonly RawAdvEntry[];
}

const RAW_ADV_BY_TIER: Readonly<Record<number, RawAdvPack>> = {
  7: advLv7,
  8: advLv8,
  9: advLv9,
  10: advLv10,
};

const ADV_DESC_SUFFIX: Readonly<Record<number, string>> = {
  7: '｜含學測／多益核心擴充',
  8: '｜含學測中高級／多益進階',
  9: '｜含分科測驗／多益金色核心',
  10: '｜含高階學術／多益 950+ 精選',
};

/**
 * 將學測／多益／高階學術擴充字彙（Lv.7–Lv.10）去重後整合進既有的 builtin-lv7 ~ builtin-lv10，
 * 讓 Lv.1–Lv.10 全系列皆維持 ~200 字等級的均衡單字量。
 */
export function mergeAdvancedIntoBuiltinPacks(
  packs: readonly QuestionPack[],
): readonly QuestionPack[] {
  const existingWords = new Set<string>();
  const usedIds = new Set<string>();

  for (const pack of packs) {
    for (const entry of pack.entries) {
      existingWords.add(entry.word.toLowerCase());
      usedIds.add(entry.id);
    }
  }

  return packs.map((pack) => {
    const rawAdv = RAW_ADV_BY_TIER[pack.levelTier];
    if (!rawAdv) return pack;

    const appended: VocabEntry[] = [];
    for (const item of rawAdv.entries) {
      const lower = item.word.toLowerCase();
      if (existingWords.has(lower)) continue;
      existingWords.add(lower);

      const slug = lower.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const id = `adv-${slug}`;
      if (usedIds.has(id)) continue;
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

    const suffix = ADV_DESC_SUFFIX[pack.levelTier] ?? '';
    return {
      ...pack,
      description: `${pack.description}${suffix}`,
      entries: [...pack.entries, ...appended],
    };
  });
}
