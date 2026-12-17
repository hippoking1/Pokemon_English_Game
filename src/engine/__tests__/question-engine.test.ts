import { describe, expect, it } from 'vitest';
import { BUILTIN_QUESTION_PACKS } from '../../data/packs';
import { GRAMMAR_TEMPLATES } from '../../data/packs/grammar-templates';
import { preloadLanguageResources } from '../../languages/registry';
import {
  buildClozeRegex,
  generateNextQuestion,
  getWrongOrDueWordIds,
  stripJsonCodeFence,
  updateWordMastery,
  validateQuestionPack,
} from '../question-engine';
import type { LanguageId, QuestionMode, QuestionPack, WordMastery } from '../../types/domain';

describe('QuestionEngine', () => {
  it('generates valid structures across all 6 question modes without duplicate options', () => {
    const modes: QuestionMode[] = [
      'en-to-zh',
      'zh-to-en',
      'listening',
      'spelling',
      'cloze',
      'grammar',
    ];

    for (const mode of modes) {
      const q = generateNextQuestion({
        levelTier: 5,
        masteryMap: {},
        customPacks: [],
        preferredModes: [mode],
      });

      expect(q.mode).toBe(mode);
      expect(q.answer.length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(0);

      if (mode === 'spelling') {
        expect(q.spellingLetters).toBeDefined();
        expect(q.spellingLetters!.length).toBe(q.answer.length);
      } else {
        expect(q.options).toBeDefined();
        expect(q.options!.length).toBe(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options).toContain(q.answer);
      }
    }
  });

  it('produces valid non-empty options for every grammar template across Lv.3-Lv.10', () => {
    for (const tpl of GRAMMAR_TEMPLATES) {
      for (let i = 0; i < 6; i++) {
        const raw = tpl.generate();
        expect(raw.question).toContain('_____');
        expect(raw.options.length).toBe(4);
        expect(new Set(raw.options).size).toBe(4);
        expect(raw.options).toContain(raw.answer);
        expect(raw.explanation.length).toBeGreaterThan(4);
      }
    }
  });

  it('tracks SRS Leitner boxes and surfaces missed words for review', () => {
    const now = 1_700_000_000_000;
    let m: WordMastery | undefined;
    m = updateWordMastery(m, 'core-apple', true, now);
    expect(m.box).toBe(1);
    expect(m.correctCount).toBe(1);

    m = updateWordMastery(m, 'core-apple', false, now + 1000);
    expect(m.box).toBe(0);
    expect(m.wrongCount).toBe(1);

    const due = getWrongOrDueWordIds({ 'core-apple': m }, now + 2000);
    expect(due).toEqual(['core-apple']);
  });

  it('validates custom JSON question packs and rejects malformed input', () => {
    const good = validateQuestionPack({
      name: '國小五年級 Unit 3',
      levelTier: 4,
      entries: [
        { word: 'compass', answer: '指南針', example: 'Use a compass in the forest.' },
      ],
    });
    expect(good.ok).toBe(true);
    expect(good.pack?.entries.length).toBe(1);

    const bad = validateQuestionPack({ name: '', entries: [] });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThan(0);

    // 驗證能正確剝除 LLM 常見的 ```json ... ``` 程式碼框與前後廢話
    const fenced = '好的，以下是轉換後的 JSON：\n```json\n{"name":"Unit 1","levelTier":2,"entries":[{"word":"apple","answer":"蘋果"}]}\n```\n祝學習順利！';
    const parsed = JSON.parse(stripJsonCodeFence(fenced));
    expect(validateQuestionPack(parsed).ok).toBe(true);
  });

  it('prioritizes custom packs when provided', () => {
    const customPack: QuestionPack = {
      id: 'custom-test-pack',
      name: 'Test Pack',
      description: 'unit test',
      levelTier: 1,
      isBuiltin: false,
      enabled: true,
      createdAt: '2026-01-01',
      entries: [
        {
          id: 'custom-xylophone',
          word: 'xylophone',
          phonetic: '/ˈzaɪ.lə.foʊn/',
          partOfSpeech: 'n.',
          translation: '木琴',
          answer: '木琴',
          example: 'She plays the xylophone in music class.',
          exampleTranslation: '她在音樂課彈奏木琴。',
        },
      ],
    };

    const hits = new Set<string>();
    const disabledLowTier = BUILTIN_QUESTION_PACKS.filter(
      (p) => p.levelTier <= 2,
    ).map((p) => p.id);
    for (let i = 0; i < 60; i++) {
      const q = generateNextQuestion({
        levelTier: 1,
        masteryMap: {},
        customPacks: [customPack],
        disabledPackIds: disabledLowTier,
        preferredModes: ['en-to-zh'],
      });
      hits.add(q.sourceWordId);
    }
    expect(hits.has('custom-xylophone')).toBe(true);
  });

  it('supports cloze blanking for period-terminated abbreviations, hyphens, and apostrophes without false inflection matches', () => {
    const cases = [
      {
        word: 'a.m.',
        example: 'Our school bus arrives at 7:30 a.m.',
        expected: 'Our school bus arrives at 7:30 _____',
      },
      {
        word: 'p.m.',
        example: 'Our English class starts at two p.m. every Tuesday.',
        expected: 'Our English class starts at two _____ every Tuesday.',
      },
      {
        word: 'Mr.',
        example: 'Mr. Chen is our new math teacher this year.',
        expected: '_____ Chen is our new math teacher this year.',
      },
      {
        word: 'Mrs.',
        example: 'Mrs. Wang always bakes cookies for her neighbors.',
        expected: '_____ Wang always bakes cookies for her neighbors.',
      },
      {
        word: 'Ms.',
        example: 'Ms. Lin gave us a lot of helpful advice.',
        expected: '_____ Lin gave us a lot of helpful advice.',
      },
      {
        word: "o'clock",
        example: 'Our first class starts at eight o\'clock.',
        expected: 'Our first class starts at eight _____.',
      },
      {
        word: 'T-shirt',
        example: 'He wears a clean white T-shirt to school.',
        expected: 'He wears a clean white _____ to school.',
      },
    ];

    for (const c of cases) {
      const re = buildClozeRegex(c.word);
      expect(re.test(c.example)).toBe(true);
      expect(c.example.replace(re, '_____')).toBe(c.expected);
    }

    // 不可誤配對詞形變化或子字串
    expect(buildClozeRegex('run').test('She is running fast.')).toBe(false);
    expect(buildClozeRegex('a').test('Cats sleep all day.')).toBe(false);
  });

  it('consolidates all core, MOE 1200, and advanced Lv.7-Lv.10 words into unified Lv.1-Lv.10 builtin packs without duplicates', () => {
    expect(BUILTIN_QUESTION_PACKS.map((p) => p.levelTier)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);

    const allIds = new Set<string>();
    const allWords = new Set<string>();
    let total = 0;

    for (const pack of BUILTIN_QUESTION_PACKS) {
      expect(pack.isBuiltin).toBe(true);
      expect(pack.id).toBe(`builtin-lv${pack.levelTier}`);
      expect(pack.entries.length).toBeGreaterThanOrEqual(160);
      if (pack.levelTier >= 7) {
        expect(pack.entries.length).toBe(200);
      }
      for (const entry of pack.entries) {
        total += 1;
        expect(allIds.has(entry.id)).toBe(false);
        expect(allWords.has(entry.word)).toBe(false);
        allIds.add(entry.id);
        allWords.add(entry.word);
        if (entry.id.startsWith('moe-') || entry.id.startsWith('adv-')) {
          expect(buildClozeRegex(entry.word).test(entry.example)).toBe(true);
        }
      }
    }

    expect(total).toBe(2044);
  });

  it('loads 1,000 unique exam words + grammar + beginner hall for ja, it, and de and generates valid questions', async () => {
    const langs: LanguageId[] = ['ja', 'it', 'de'];

    for (const lang of langs) {
      const bundle = await preloadLanguageResources(lang);
      expect(bundle.packs.length).toBe(10);
      expect(bundle.grammarTemplates.length).toBeGreaterThanOrEqual(8);
      expect(bundle.beginnerLessons.length).toBe(4);

      const wordSet = new Set<string>();
      for (const pack of bundle.packs) {
        expect(pack.entries.length).toBe(100);
        for (const entry of pack.entries) {
          const key = entry.word.trim().toLowerCase();
          expect(wordSet.has(key)).toBe(false);
          wordSet.add(key);
          expect(buildClozeRegex(entry.word, lang).test(entry.example)).toBe(true);
        }
      }
      expect(wordSet.size).toBe(1000);

      for (const mode of ['en-to-zh', 'zh-to-en', 'listening', 'spelling', 'cloze', 'grammar'] as QuestionMode[]) {
        const q = generateNextQuestion({
          language: lang,
          builtinPacks: bundle.packs,
          grammarTemplates: bundle.grammarTemplates,
          levelTier: 4,
          masteryMap: {},
          customPacks: [],
          preferredModes: [mode],
        });
        expect(q.language).toBe(lang);
        expect(q.answer.length).toBeGreaterThan(0);
        if (mode !== 'spelling') {
          expect(q.options?.length).toBe(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.options).toContain(q.answer);
        }
      }
    }
  });
});
