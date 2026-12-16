import { BUILTIN_QUESTION_PACKS } from '../data/packs';
import { generateGrammarQuestion } from '../data/packs/grammar-templates';
import type {
  QuestionMode,
  QuestionPack,
  RenderedQuestion,
  VocabEntry,
  WordMastery,
} from '../types/domain';

export interface QuestionPickOptions {
  readonly levelTier: number;
  readonly masteryMap: Readonly<Record<string, WordMastery>>;
  readonly customPacks: readonly QuestionPack[];
  readonly disabledPackIds?: readonly string[];
  readonly recentWordIds?: readonly string[];
  readonly preferredModes?: readonly QuestionMode[];
  readonly reviewOnly?: boolean;
  readonly now?: number;
  readonly rng?: () => number;
}

export interface PackValidationResult {
  readonly ok: boolean;
  readonly pack?: QuestionPack;
  readonly errors: readonly string[];
}

const LEITNER_INTERVALS_MS = [
  0, // Box 0: 立即複習
  10 * 60 * 1000, // Box 1: 10 分鐘
  6 * 60 * 60 * 1000, // Box 2: 6 小時
  24 * 60 * 60 * 1000, // Box 3: 1 天
  3 * 24 * 60 * 60 * 1000, // Box 4: 3 天
  7 * 24 * 60 * 60 * 1000, // Box 5: 7 天（熟練）
] as const;

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildClozeRegex(word: string): RegExp {
  const escaped = escapeRegExp(word.trim());
  return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, 'i');
}

export function getAllActivePacks(
  customPacks: readonly QuestionPack[],
  disabledPackIds: readonly string[] = [],
): QuestionPack[] {
  const disabled = new Set(disabledPackIds);
  return [...BUILTIN_QUESTION_PACKS, ...customPacks].filter(
    (p) => p.enabled && !disabled.has(p.id) && p.entries.length > 0,
  );
}

/**
 * 依據答題結果更新 Leitner SRS 間隔重複記憶盒
 */
export function updateWordMastery(
  current: WordMastery | undefined,
  wordId: string,
  isCorrect: boolean,
  now: number = Date.now(),
): WordMastery {
  const prevBox = current?.box ?? 0;
  const nextBox = isCorrect ? Math.min(5, prevBox + 1) : 0;
  const interval = LEITNER_INTERVALS_MS[nextBox] ?? 0;

  return {
    wordId,
    box: nextBox,
    correctCount: (current?.correctCount ?? 0) + (isCorrect ? 1 : 0),
    wrongCount: (current?.wrongCount ?? 0) + (isCorrect ? 0 : 1),
    lastSeenAt: now,
    nextReviewAt: now + interval,
  };
}

export function getWrongOrDueWordIds(
  masteryMap: Readonly<Record<string, WordMastery>>,
  now: number = Date.now(),
): string[] {
  return Object.values(masteryMap)
    .filter((m) => m.wrongCount > 0 && (m.box <= 1 || m.nextReviewAt <= now))
    .sort((a, b) => a.box - b.box || b.wrongCount - a.wrongCount)
    .map((m) => m.wordId);
}

interface TaggedVocab {
  readonly entry: VocabEntry;
  readonly levelTier: number;
  readonly isCustom: boolean;
}

function buildWeightedPool(options: QuestionPickOptions): TaggedVocab[] {
  const activePacks = getAllActivePacks(
    options.customPacks,
    options.disabledPackIds,
  );
  const allEntries: TaggedVocab[] = [];
  const seen = new Set<string>();

  for (const pack of activePacks) {
    for (const entry of pack.entries) {
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        allEntries.push({
          entry,
          levelTier: pack.levelTier,
          isCustom: !pack.isBuiltin,
        });
      }
    }
  }

  if (options.reviewOnly) {
    const dueIds = new Set(getWrongOrDueWordIds(options.masteryMap, options.now));
    const reviewEntries = allEntries.filter((t) => dueIds.has(t.entry.id));
    if (reviewEntries.length > 0) return reviewEntries;
  }

  const targetLevel = Math.max(1, Math.min(10, options.levelTier));
  const layered = allEntries.filter(
    (t) =>
      t.isCustom ||
      Math.abs(t.levelTier - targetLevel) <= 1,
  );
  return layered.length > 0 ? layered : allEntries;
}

function pickWeightedVocab(
  pool: readonly TaggedVocab[],
  options: QuestionPickOptions,
  rng: () => number,
): TaggedVocab {
  const recentSet = new Set(options.recentWordIds ?? []);
  const now = options.now ?? Date.now();
  const targetLevel = options.levelTier;

  const filtered = pool.filter((item) => !recentSet.has(item.entry.id));
  const candidates = filtered.length > 0 ? filtered : pool;

  const weights = candidates.map((item) => {
    let weight = 1;
    // 分層配比：60% 當前級、25% 前一級、15% 後一級；自訂題庫加權確保優先練習
    if (item.isCustom) weight *= 2.4;
    else if (item.levelTier === targetLevel) weight *= 3.0;
    else if (item.levelTier === targetLevel - 1) weight *= 1.25;
    else weight *= 0.75;

    // SRS 權重：答錯過或到期複習大幅加權
    const mastery = options.masteryMap[item.entry.id];
    if (mastery) {
      if (mastery.box === 0 && mastery.wrongCount > 0) {
        weight *= 3.5;
      } else if (mastery.nextReviewAt <= now) {
        weight *= 2.0;
      } else if (mastery.box >= 4) {
        weight *= 0.45;
      }
    }
    return weight;
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let roll = rng() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i]!;
    if (roll <= 0) return candidates[i]!;
  }
  return candidates[candidates.length - 1]!;
}

function chooseModeForLevel(
  levelTier: number,
  entry: VocabEntry,
  preferredModes: readonly QuestionMode[] | undefined,
  reviewOnly: boolean | undefined,
  rng: () => number,
): QuestionMode {
  if (preferredModes && preferredModes.length > 0) {
    const valid = preferredModes.filter((m) =>
      isModeEligible(m, entry, levelTier),
    );
    if (valid.length > 0) {
      return valid[Math.floor(rng() * valid.length)]!;
    }
  }

  const weighted: Array<{ mode: QuestionMode; weight: number }> = [
    { mode: 'en-to-zh', weight: 32 },
    { mode: 'listening', weight: 16 },
  ];

  if (levelTier >= 2) {
    weighted.push({ mode: 'zh-to-en', weight: 20 });
    if (isModeEligible('spelling', entry, levelTier)) {
      weighted.push({ mode: 'spelling', weight: 14 });
    }
  }
  if (levelTier >= 3 && isModeEligible('cloze', entry, levelTier)) {
    weighted.push({ mode: 'cloze', weight: 18 });
  }
  if (!reviewOnly && levelTier >= 3) {
    weighted.push({ mode: 'grammar', weight: 22 });
  }

  const total = weighted.reduce((sum, w) => sum + w.weight, 0);
  let r = rng() * total;
  for (const item of weighted) {
    r -= item.weight;
    if (r <= 0) return item.mode;
  }
  return 'en-to-zh';
}

function isModeEligible(
  mode: QuestionMode,
  entry: VocabEntry,
  levelTier: number,
): boolean {
  if (mode === 'grammar') return levelTier >= 3;
  if (mode === 'spelling') {
    const clean = entry.word.trim();
    return /^[a-zA-Z]{3,10}$/.test(clean);
  }
  if (mode === 'cloze') {
    const regex = buildClozeRegex(entry.word);
    return Boolean(entry.example && regex.test(entry.example));
  }
  return true;
}

function collectDistractors(
  correctValue: string,
  allEntries: readonly TaggedVocab[],
  extractor: (e: VocabEntry) => string,
  customDistractors: readonly string[] | undefined,
  rng: () => number,
): string[] {
  const pool = new Set<string>();
  if (customDistractors) {
    for (const d of customDistractors) {
      if (d && d !== correctValue) pool.add(d);
    }
  }
  const shuffledPool = shuffle(allEntries, rng);
  for (const item of shuffledPool) {
    const val = extractor(item.entry);
    if (val && val !== correctValue) {
      pool.add(val);
      if (pool.size >= 12) break;
    }
  }
  return shuffle(Array.from(pool), rng).slice(0, 3);
}

/**
 * 題庫核心深模組：依等級、SRS 記憶曲線與多樣題型策略產生下一題
 */
export function generateNextQuestion(
  options: QuestionPickOptions,
): RenderedQuestion {
  const rng = options.rng ?? Math.random;
  const pool = buildWeightedPool(options);
  const picked = pickWeightedVocab(pool, options, rng);
  const mode = chooseModeForLevel(
    options.levelTier,
    picked.entry,
    options.preferredModes,
    options.reviewOnly,
    rng,
  );

  // 1. 動態文法填空
  if (mode === 'grammar') {
    const gram = generateGrammarQuestion(options.levelTier, rng);
    if (gram) {
      return {
        id: `${gram.id}-${Math.floor(rng() * 10000)}`,
        sourceWordId: gram.id,
        mode: 'grammar',
        levelTier: gram.levelTier,
        prompt: '請選擇正確的文法填空',
        headline: gram.question,
        subtext: gram.translation,
        options: gram.options,
        answer: gram.answer,
        explanation: gram.explanation,
      };
    }
  }

  const entry = picked.entry;
  const uidSuffix = Math.floor(rng() * 10000);

  // 2. 拼字重組（點擊打亂字母塊）
  if (mode === 'spelling' && isModeEligible('spelling', entry, options.levelTier)) {
    const chars = entry.word.toLowerCase().split('');
    let scrambled = shuffle(chars, rng);
    // 確保打亂後不完全等同原字
    if (scrambled.join('') === chars.join('') && chars.length > 1) {
      [scrambled[0], scrambled[scrambled.length - 1]] = [
        scrambled[scrambled.length - 1]!,
        scrambled[0]!,
      ];
    }
    return {
      id: `spell-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      mode: 'spelling',
      levelTier: picked.levelTier,
      prompt: '點擊字母方塊拼出正確英文單字',
      headline: entry.translation,
      phonetic: entry.phonetic,
      subtext: `${entry.partOfSpeech} · 共 ${chars.length} 個字母`,
      speakText: entry.word,
      answer: entry.word.toLowerCase(),
      spellingLetters: scrambled,
      spellingHint: `${entry.word[0]?.toLowerCase() ?? ''}${'_'.repeat(Math.max(0, chars.length - 1))}`,
      explanation: `「${entry.word}」${entry.phonetic} (${entry.partOfSpeech}) 意為「${entry.translation}」。`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 3. 情境例句挖空
  if (mode === 'cloze' && isModeEligible('cloze', entry, options.levelTier)) {
    const regex = buildClozeRegex(entry.word);
    const blankedSentence = entry.example.replace(regex, '_____');
    const distractors = collectDistractors(
      entry.word,
      pool,
      (e) => e.word,
      undefined,
      rng,
    );
    const optionsList = shuffle([entry.word, ...distractors], rng);
    // Lv.1~Lv.5 提供中文字義提示，Lv.6+ 純英文實戰
    const hints: Record<string, string> = {};
    if (options.levelTier < 6) {
      for (const opt of optionsList) {
        const match = pool.find((t) => t.entry.word === opt);
        if (match) hints[opt] = match.entry.answer;
      }
    }
    return {
      id: `cloze-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      mode: 'cloze',
      levelTier: picked.levelTier,
      prompt: '閱讀例句，選出最適合填入空格的單字',
      headline: blankedSentence,
      subtext: entry.exampleTranslation,
      speakText: entry.example,
      options: optionsList,
      optionHints: Object.keys(hints).length > 0 ? hints : undefined,
      answer: entry.word,
      explanation: `空格應填「${entry.word}」（${entry.translation}）。完整例句：${entry.example}`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 4. 聽力辨識（只播語音，選正確單字或中文）
  if (mode === 'listening') {
    const askEnglish = options.levelTier >= 4;
    const correct = askEnglish ? entry.word : entry.answer;
    const distractors = collectDistractors(
      correct,
      pool,
      (e) => (askEnglish ? e.word : e.answer),
      askEnglish ? undefined : entry.distractors,
      rng,
    );
    return {
      id: `listen-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      mode: 'listening',
      levelTier: picked.levelTier,
      prompt: askEnglish
        ? '聆聽發音，選出你聽到的英文單字'
        : '聆聽英文發音，選出正確的中文意思',
      headline: '點擊喇叭重聽發音',
      phonetic: options.levelTier < 5 ? entry.phonetic : undefined,
      speakText: entry.word,
      options: shuffle([correct, ...distractors], rng),
      answer: correct,
      explanation: `剛才朗讀的是「${entry.word}」${entry.phonetic}，意思為「${entry.translation}」。`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 5. 中選英（反向記憶）
  if (mode === 'zh-to-en') {
    const distractors = collectDistractors(
      entry.word,
      pool,
      (e) => e.word,
      undefined,
      rng,
    );
    return {
      id: `z2e-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      mode: 'zh-to-en',
      levelTier: picked.levelTier,
      prompt: '請選出對應的英文單字',
      headline: entry.translation,
      subtext: entry.partOfSpeech,
      options: shuffle([entry.word, ...distractors], rng),
      answer: entry.word,
      explanation: `「${entry.translation}」的英文是「${entry.word}」${entry.phonetic}。`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 6. 預設：英選中
  const distractors = collectDistractors(
    entry.answer,
    pool,
    (e) => e.answer,
    entry.distractors,
    rng,
  );
  return {
    id: `e2z-${entry.id}-${uidSuffix}`,
    sourceWordId: entry.id,
    mode: 'en-to-zh',
    levelTier: picked.levelTier,
    prompt: '請選擇正確的中文意思',
    headline: entry.word,
    phonetic: entry.phonetic,
    subtext: entry.partOfSpeech,
    speakText: entry.word,
    options: shuffle([entry.answer, ...distractors], rng),
    answer: entry.answer,
    explanation: `「${entry.word}」${entry.phonetic} 意為「${entry.translation}」。`,
    example: entry.example,
    exampleTranslation: entry.exampleTranslation,
  };
}

/**
 * 自動剝除 LLM 常見的 ```json ... ``` Markdown 程式碼框或前後說明文字
 */
export function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

/**
 * 驗證使用者／老師匯入的自訂 JSON 題庫包
 */
export function validateQuestionPack(raw: unknown): PackValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['JSON 格式錯誤：根節點必須為物件。'] };
  }

  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) errors.push('缺少題庫名稱（name）。');

  const levelRaw = Number(obj.levelTier ?? 1);
  const levelTier = Number.isFinite(levelRaw)
    ? Math.max(1, Math.min(10, Math.round(levelRaw)))
    : 1;

  if (!Array.isArray(obj.entries) || obj.entries.length === 0) {
    errors.push('entries 必須為至少包含 1 筆單字的陣列。');
    return { ok: false, errors };
  }

  const entries: VocabEntry[] = [];
  obj.entries.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`第 ${idx + 1} 筆資料格式錯誤。`);
      return;
    }
    const row = item as Record<string, unknown>;
    const word = typeof row.word === 'string' ? row.word.trim() : '';
    const answer =
      typeof row.answer === 'string'
        ? row.answer.trim()
        : typeof row.translation === 'string'
          ? row.translation.trim()
          : '';
    if (!word) {
      errors.push(`第 ${idx + 1} 筆缺少英文單字（word）。`);
      return;
    }
    if (!answer) {
      errors.push(`第 ${idx + 1} 筆「${word}」缺少中文翻譯（answer / translation）。`);
      return;
    }
    entries.push({
      id:
        typeof row.id === 'string' && row.id.trim()
          ? row.id.trim()
          : `custom-${word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`,
      word,
      phonetic: typeof row.phonetic === 'string' ? row.phonetic.trim() : '',
      partOfSpeech: typeof row.partOfSpeech === 'string' ? row.partOfSpeech.trim() : 'n.',
      translation:
        typeof row.translation === 'string' && row.translation.trim()
          ? row.translation.trim()
          : answer,
      answer,
      example:
        typeof row.example === 'string' && row.example.trim()
          ? row.example.trim()
          : `I learned the word ${word} today.`,
      exampleTranslation:
        typeof row.exampleTranslation === 'string' && row.exampleTranslation.trim()
          ? row.exampleTranslation.trim()
          : `我今天學會了「${answer}」這個單字。`,
      distractors: Array.isArray(row.distractors)
        ? row.distractors.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        : undefined,
      tags: Array.isArray(row.tags)
        ? row.tags.filter((t): t is string => typeof t === 'string')
        : ['custom'],
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const id =
    typeof obj.id === 'string' && obj.id.trim() && !obj.id.startsWith('builtin-')
      ? obj.id.trim()
      : `custom-${Date.now().toString(36)}`;

  return {
    ok: true,
    errors: [],
    pack: {
      id,
      name,
      description:
        typeof obj.description === 'string' ? obj.description.trim() : '自訂匯入題庫包',
      levelTier,
      isBuiltin: false,
      enabled: true,
      author: typeof obj.author === 'string' ? obj.author.trim() : '自訂作者',
      createdAt:
        typeof obj.createdAt === 'string'
          ? obj.createdAt
          : new Date().toISOString().slice(0, 10),
      entries,
    },
  };
}
