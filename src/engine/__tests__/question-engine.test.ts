import { describe, expect, it } from 'vitest';
import { GRAMMAR_TEMPLATES } from '../../data/packs/grammar-templates';
import {
  generateNextQuestion,
  getWrongOrDueWordIds,
  stripJsonCodeFence,
  updateWordMastery,
  validateQuestionPack,
} from '../question-engine';
import type { QuestionMode, QuestionPack, WordMastery } from '../../types/domain';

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
    for (let i = 0; i < 60; i++) {
      const q = generateNextQuestion({
        levelTier: 1,
        masteryMap: {},
        customPacks: [customPack],
        disabledPackIds: ['builtin-lv1', 'builtin-lv2'],
        preferredModes: ['en-to-zh'],
      });
      hits.add(q.sourceWordId);
    }
    expect(hits.has('custom-xylophone')).toBe(true);
  });
});
