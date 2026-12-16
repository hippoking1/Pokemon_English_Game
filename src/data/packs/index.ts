import type { QuestionPack } from '../../types/domain';
import { mergeAdvancedIntoBuiltinPacks } from './advanced-lv7-10';
import { CORE_PACKS_LV1_5 } from './core-lv1-5';
import { CORE_PACKS_LV6_10 } from './core-lv6-10';
import { mergeMoeIntoBuiltinPacks } from './moe-1200';

export const BUILTIN_QUESTION_PACKS: readonly QuestionPack[] =
  mergeAdvancedIntoBuiltinPacks(
    mergeMoeIntoBuiltinPacks([...CORE_PACKS_LV1_5, ...CORE_PACKS_LV6_10]),
  );

export const SAMPLE_CUSTOM_PACK_TEMPLATE: QuestionPack = {
  id: 'custom-school-unit1',
  name: '自訂範例：校園冒險 Unit 1',
  description: '可直接修改 entries 陣列後匯入題庫工作坊',
  levelTier: 3,
  isBuiltin: false,
  enabled: true,
  author: '老師範本',
  createdAt: '2026-01-01',
  entries: [
    {
      id: 'sample-notebook',
      word: 'notebook',
      phonetic: '/ˈnoʊt.bʊk/',
      partOfSpeech: 'n.',
      translation: '筆記本',
      answer: '筆記本',
      example: 'Write the new words in your notebook.',
      exampleTranslation: '把新單字寫在你的筆記本裡。',
      tags: ['school'],
    },
    {
      id: 'sample-playground',
      word: 'playground',
      phonetic: '/ˈpleɪ.ɡraʊnd/',
      partOfSpeech: 'n.',
      translation: '操場',
      answer: '操場',
      example: 'Students play tag on the playground during recess.',
      exampleTranslation: '下課時學生們在操場玩鬼抓人。',
      tags: ['school'],
    },
  ],
};
