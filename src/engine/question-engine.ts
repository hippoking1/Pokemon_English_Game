import { BUILTIN_QUESTION_PACKS } from '../data/packs';
import {
  GRAMMAR_TEMPLATES,
  type GrammarQuestionRaw,
  type GrammarTemplate,
} from '../data/packs/grammar-templates';
import { getLanguageModule } from '../languages/registry';
import type {
  LanguageId,
  NounGender,
  QuestionMode,
  QuestionPack,
  RenderedQuestion,
  VocabEntry,
  WordMastery,
} from '../types/domain';

export interface QuestionPickOptions {
  readonly language?: LanguageId;
  readonly builtinPacks?: readonly QuestionPack[];
  readonly grammarTemplates?: readonly GrammarTemplate[];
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

export function buildClozeRegex(word: string, language: LanguageId = 'en'): RegExp {
  return getLanguageModule(language).buildClozeMatcher(word);
}

export function getAllActivePacks(
  customPacks: readonly QuestionPack[],
  disabledPackIds: readonly string[] = [],
  language: LanguageId = 'en',
  builtinPacks?: readonly QuestionPack[],
): QuestionPack[] {
  const disabled = new Set(disabledPackIds);
  const builtins =
    builtinPacks && builtinPacks.length > 0
      ? builtinPacks
      : language === 'en'
        ? BUILTIN_QUESTION_PACKS
        : [];
  const filteredCustom = customPacks.filter((p) => (p.language ?? 'en') === language);
  return [...builtins, ...filteredCustom].filter(
    (p) => p.enabled && !disabled.has(p.id) && p.entries.length > 0,
  );
}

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
  const language = options.language ?? 'en';
  const activePacks = getAllActivePacks(
    options.customPacks,
    options.disabledPackIds,
    language,
    options.builtinPacks,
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
    (t) => t.isCustom || Math.abs(t.levelTier - targetLevel) <= 1,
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
    if (item.isCustom) weight *= 2.4;
    else if (item.levelTier === targetLevel) weight *= 3.0;
    else if (item.levelTier === targetLevel - 1) weight *= 1.25;
    else weight *= 0.75;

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

function pickGrammarFromTemplates(
  templates: readonly GrammarTemplate[],
  levelTier: number,
  rng: () => number,
): GrammarQuestionRaw | null {
  if (templates.length === 0) return null;
  const clamped = Math.max(3, Math.min(10, levelTier));
  const candidates = templates.filter((t) => Math.abs(t.levelTier - clamped) <= 1);
  const pool = candidates.length > 0 ? candidates : templates;
  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0]!;
  return chosen.generate(rng);
}

function isModeEligible(
  mode: QuestionMode,
  entry: VocabEntry,
  levelTier: number,
  language: LanguageId,
  hasGrammarTemplates: boolean,
): boolean {
  const langMod = getLanguageModule(language);
  if (mode === 'grammar') return levelTier >= 3 && hasGrammarTemplates;
  if (mode === 'spelling') {
    const tokens = langMod.splitSpellingTokens(entry);
    return Boolean(tokens && tokens.length >= 2);
  }
  if (mode === 'cloze') {
    const regex = langMod.buildClozeMatcher(entry.word);
    return Boolean(entry.example && regex.test(entry.example));
  }
  return true;
}

function chooseModeForLevel(
  levelTier: number,
  entry: VocabEntry,
  language: LanguageId,
  hasGrammarTemplates: boolean,
  preferredModes: readonly QuestionMode[] | undefined,
  reviewOnly: boolean | undefined,
  rng: () => number,
): QuestionMode {
  if (preferredModes && preferredModes.length > 0) {
    const valid = preferredModes.filter((m) =>
      isModeEligible(m, entry, levelTier, language, hasGrammarTemplates),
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
    if (isModeEligible('spelling', entry, levelTier, language, hasGrammarTemplates)) {
      weighted.push({ mode: 'spelling', weight: 14 });
    }
  }
  if (levelTier >= 3 && isModeEligible('cloze', entry, levelTier, language, hasGrammarTemplates)) {
    weighted.push({ mode: 'cloze', weight: 18 });
  }
  if (!reviewOnly && levelTier >= 3 && hasGrammarTemplates) {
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

function formatEntryDisplay(entry: VocabEntry): string {
  return entry.article ? `${entry.article} ${entry.word}`.replace("l' ", "l'") : entry.word;
}

/**
 * 多語題庫核心深模組：依語言模組、等級、SRS 記憶曲線與多樣題型策略產生下一題
 */
export function generateNextQuestion(options: QuestionPickOptions): RenderedQuestion {
  const language: LanguageId = options.language ?? 'en';
  const langMod = getLanguageModule(language);
  const rng = options.rng ?? Math.random;
  const grammarTemplates =
    options.grammarTemplates ?? (language === 'en' ? GRAMMAR_TEMPLATES : []);
  const hasGrammar = grammarTemplates.length > 0;

  const pool = buildWeightedPool(options);
  const picked = pickWeightedVocab(pool, options, rng);
  const mode = chooseModeForLevel(
    options.levelTier,
    picked.entry,
    language,
    hasGrammar,
    options.preferredModes,
    options.reviewOnly,
    rng,
  );

  // 1. 動態文法填空
  if (mode === 'grammar') {
    const gram = pickGrammarFromTemplates(grammarTemplates, options.levelTier, rng);
    if (gram) {
      return {
        id: `${language}-${gram.id}-${Math.floor(rng() * 10000)}`,
        sourceWordId: gram.id,
        language,
        mode: 'grammar',
        levelTier: gram.levelTier,
        prompt: langMod.prompts.grammar,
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
  const speakWord = entry.speakTextOverride || formatEntryDisplay(entry);
  const showReading = language === 'ja' && entry.reading && entry.reading !== entry.word && options.levelTier <= 5
    ? entry.reading
    : undefined;

  // 2. 拼字／假名重組
  if (mode === 'spelling') {
    const tokens = langMod.splitSpellingTokens(entry);
    if (tokens && tokens.length >= 2) {
      const spellingAnswer = langMod.getSpellingAnswer(entry);
      const scrambled = shuffle(tokens, rng);
      if (scrambled.join('') === tokens.join('') && tokens.length > 1) {
        [scrambled[0], scrambled[scrambled.length - 1]] = [
          scrambled[scrambled.length - 1]!,
          scrambled[0]!,
        ];
      }
      const unitLabel = language === 'ja' ? '個假名' : '個字母';
      return {
        id: `spell-${entry.id}-${uidSuffix}`,
        sourceWordId: entry.id,
        language,
        mode: 'spelling',
        levelTier: picked.levelTier,
        prompt: langMod.prompts.spelling,
        headline: language === 'ja' && entry.word !== entry.reading
          ? `${entry.translation}（${entry.word}）`
          : entry.translation,
        article: entry.article,
        gender: entry.gender,
        phonetic: entry.phonetic,
        subtext: `${entry.partOfSpeech} · 共 ${tokens.length} ${unitLabel}`,
        speakText: speakWord,
        answer: spellingAnswer,
        spellingLetters: scrambled,
        spellingHint: `${tokens[0] ?? ''}${'_'.repeat(Math.max(0, tokens.length - 1))}`,
        explanation: `「${formatEntryDisplay(entry)}」${entry.reading ? `（${entry.reading}）` : ''} ${entry.phonetic} (${entry.partOfSpeech}) 意為「${entry.translation}」。`,
        example: entry.example,
        exampleTranslation: entry.exampleTranslation,
      };
    }
  }

  // 3. 情境例句挖空
  if (mode === 'cloze' && isModeEligible('cloze', entry, options.levelTier, language, hasGrammar)) {
    const regex = langMod.buildClozeMatcher(entry.word);
    const blankedSentence = entry.example.replace(regex, '_____');
    const distractors = collectDistractors(
      entry.word,
      pool,
      (e) => e.word,
      undefined,
      rng,
    );
    const optionsList = shuffle([entry.word, ...distractors], rng);
    const hints: Record<string, string> = {};
    if (options.levelTier < 6) {
      for (const opt of optionsList) {
        const match = pool.find((t) => t.entry.word === opt);
        if (match) {
          hints[opt] =
            language === 'ja' && match.entry.reading
              ? `${match.entry.reading} · ${match.entry.answer}`
              : match.entry.answer;
        }
      }
    }
    return {
      id: `cloze-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      language,
      mode: 'cloze',
      levelTier: picked.levelTier,
      prompt: langMod.prompts.cloze,
      headline: blankedSentence,
      subtext: entry.exampleTranslation,
      speakText: entry.example,
      options: optionsList,
      optionHints: Object.keys(hints).length > 0 ? hints : undefined,
      answer: entry.word,
      explanation: `空格應填「${formatEntryDisplay(entry)}」${entry.reading ? `（${entry.reading}）` : ''}（${entry.translation}）。完整例句：${entry.example}`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 4. 聽力辨識
  if (mode === 'listening') {
    const askTarget = options.levelTier >= 4;
    const correct = askTarget ? entry.word : entry.answer;
    const distractors = collectDistractors(
      correct,
      pool,
      (e) => (askTarget ? e.word : e.answer),
      askTarget ? undefined : entry.distractors,
      rng,
    );
    return {
      id: `listen-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      language,
      mode: 'listening',
      levelTier: picked.levelTier,
      prompt: askTarget ? langMod.prompts.listeningTarget : langMod.prompts.listeningZh,
      headline: `點擊喇叭聆聽${langMod.name}發音`,
      phonetic: options.levelTier < 5 ? entry.phonetic : undefined,
      speakText: speakWord,
      options: shuffle([correct, ...distractors], rng),
      answer: correct,
      explanation: `剛才朗讀的是「${formatEntryDisplay(entry)}」${entry.reading ? `（${entry.reading}）` : ''} ${entry.phonetic}，意思為「${entry.translation}」。`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 5. 中選目標語（反向記憶）
  if (mode === 'zh-to-en') {
    const distractors = collectDistractors(
      entry.word,
      pool,
      (e) => e.word,
      undefined,
      rng,
    );
    const optionsList = shuffle([entry.word, ...distractors], rng);
    const hints: Record<string, string> = {};
    if (language === 'ja' && options.levelTier <= 4) {
      for (const opt of optionsList) {
        const m = pool.find((t) => t.entry.word === opt);
        if (m?.entry.reading && m.entry.reading !== opt) hints[opt] = m.entry.reading;
      }
    } else if ((language === 'de' || language === 'it') && options.levelTier <= 4) {
      for (const opt of optionsList) {
        const m = pool.find((t) => t.entry.word === opt);
        if (m?.entry.article) hints[opt] = m.entry.article;
      }
    }
    return {
      id: `z2e-${entry.id}-${uidSuffix}`,
      sourceWordId: entry.id,
      language,
      mode: 'zh-to-en',
      levelTier: picked.levelTier,
      prompt: langMod.prompts.zhToTarget,
      headline: entry.translation,
      subtext: entry.partOfSpeech,
      options: optionsList,
      optionHints: Object.keys(hints).length > 0 ? hints : undefined,
      answer: entry.word,
      explanation: `「${entry.translation}」的${langMod.name}是「${formatEntryDisplay(entry)}」${entry.reading ? `（${entry.reading}）` : ''} ${entry.phonetic}。`,
      example: entry.example,
      exampleTranslation: entry.exampleTranslation,
    };
  }

  // 6. 預設：目標語選中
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
    language,
    mode: 'en-to-zh',
    levelTier: picked.levelTier,
    prompt: langMod.prompts.targetToZh,
    headline: entry.word,
    reading: showReading,
    article: entry.article,
    gender: entry.gender,
    phonetic: entry.phonetic,
    subtext: entry.partOfSpeech,
    speakText: speakWord,
    options: shuffle([entry.answer, ...distractors], rng),
    answer: entry.answer,
    explanation: `「${formatEntryDisplay(entry)}」${entry.reading ? `（${entry.reading}）` : ''} ${entry.phonetic} 意為「${entry.translation}」。`,
    example: entry.example,
    exampleTranslation: entry.exampleTranslation,
  };
}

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

export function validateQuestionPack(
  raw: unknown,
  defaultLanguage: LanguageId = 'en',
): PackValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['JSON 格式錯誤：根節點必須為物件。'] };
  }

  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) errors.push('缺少題庫名稱（name）。');

  const rawLang = typeof obj.language === 'string' ? obj.language.trim() : defaultLanguage;
  const language: LanguageId =
    rawLang === 'en' || rawLang === 'ja' || rawLang === 'it' || rawLang === 'de'
      ? rawLang
      : defaultLanguage;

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
      errors.push(`第 ${idx + 1} 筆缺少目標語單字（word）。`);
      return;
    }
    if (!answer) {
      errors.push(`第 ${idx + 1} 筆「${word}」缺少中文翻譯（answer / translation）。`);
      return;
    }
    const genderVal =
      row.gender === 'm' || row.gender === 'f' || row.gender === 'n'
        ? (row.gender as NounGender)
        : undefined;
    entries.push({
      id:
        typeof row.id === 'string' && row.id.trim()
          ? row.id.trim()
          : `custom-${language}-${word.toLowerCase().replace(/[^a-z0-9\u3040-\u9fff]+/g, '-')}-${idx}`,
      word,
      reading: typeof row.reading === 'string' && row.reading.trim() ? row.reading.trim() : undefined,
      phonetic: typeof row.phonetic === 'string' ? row.phonetic.trim() : '',
      partOfSpeech: typeof row.partOfSpeech === 'string' ? row.partOfSpeech.trim() : 'n.',
      gender: genderVal,
      article: typeof row.article === 'string' && row.article.trim() ? row.article.trim() : undefined,
      translation:
        typeof row.translation === 'string' && row.translation.trim()
          ? row.translation.trim()
          : answer,
      answer,
      example:
        typeof row.example === 'string' && row.example.trim()
          ? row.example.trim()
          : `${word}`,
      exampleTranslation:
        typeof row.exampleTranslation === 'string' && row.exampleTranslation.trim()
          ? row.exampleTranslation.trim()
          : `例句對應「${answer}」。`,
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
      : `custom-${language}-${Date.now().toString(36)}`;

  return {
    ok: true,
    errors: [],
    pack: {
      id,
      language,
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
