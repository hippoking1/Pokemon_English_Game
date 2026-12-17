import type { VocabEntry } from '../types/domain';
import type { LanguageModule } from './types';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const DE_SPELLING_REGEX = /^[A-Za-zÄÖÜäöüß]{3,11}$/;

export const DE_LANGUAGE_MODULE: LanguageModule = {
  id: 'de',
  code: 'DE',
  name: '德語',
  nativeName: 'Deutsch',
  realmName: '阿爾卑斯德語星',
  realmTagline: '變音與三性冠詞 × Goethe A1–C1 千詞群島',
  examSystem: 'Goethe A1–C1',
  bcp47: 'de-DE',
  theme: {
    lightAccent: '#255296',
    darkAccent: '#5c93eb',
    planetPrimary: '#255296',
    planetSecondary: '#d99b26',
    skyTint: '#111b2c',
  },
  tiers: [
    { tier: 1, examBadge: 'Goethe A1', title: 'A1 基礎：Start Deutsch 前段' },
    { tier: 2, examBadge: 'Goethe A1+', title: 'A1 進階：時間場所與核心動詞' },
    { tier: 3, examBadge: 'Goethe A2', title: 'A2 基礎：起居購物與旅遊交通' },
    { tier: 4, examBadge: 'Goethe A2+', title: 'A2 進階：分離動詞與社交表達' },
    { tier: 5, examBadge: 'Goethe B1', title: 'B1 基礎：Zertifikat 職場科技' },
    { tier: 6, examBadge: 'Goethe B1+', title: 'B1 進階：環境媒體與觀點論述' },
    { tier: 7, examBadge: 'Goethe B2', title: 'B2 基礎：經濟政治與功能動詞' },
    { tier: 8, examBadge: 'Goethe B2+', title: 'B2 進階：正式書面與抽象思辨' },
    { tier: 9, examBadge: 'Goethe C1', title: 'C1 基礎：TestDaF 學術德語' },
    { tier: 10, examBadge: 'Goethe C1+', title: 'C1+ 大師：進階複合詞與論證' },
  ],
  modeLabels: {
    'en-to-zh': '德選中',
    'zh-to-en': '中選德',
    listening: '聽力辨識',
    spelling: '德語拼字',
    cloze: '情境填空',
    grammar: '格位文法',
  },
  prompts: {
    targetToZh: '請選擇正確的中文意思',
    zhToTarget: '請選出對應的德文單字',
    listeningTarget: '聆聽德語發音，選出你聽到的單字',
    listeningZh: '聆聽德語發音，選出正確的中文意思',
    spelling: '點擊字母方塊拼出正確德文單字（含變音符號）',
    cloze: '閱讀德語例句，選出最適合填入空格的單字',
    grammar: '請選擇正確的德語冠詞、格位或動詞形式',
  },
  async loadBuiltinPacks() {
    const mod = await import('../data/packs/de/index');
    return mod.DE_BUILTIN_PACKS;
  },
  async loadGrammarTemplates() {
    const mod = await import('../data/packs/de/grammar-templates');
    return mod.DE_GRAMMAR_TEMPLATES;
  },
  async loadBeginnerLessons() {
    const mod = await import('../data/beginner/de-beginner');
    return mod.DE_BEGINNER_LESSONS;
  },
  splitSpellingTokens(entry: VocabEntry) {
    const clean = entry.word.trim();
    if (!DE_SPELLING_REGEX.test(clean)) return null;
    return Array.from(clean.toLowerCase());
  },
  getSpellingAnswer(entry: VocabEntry) {
    return entry.word.trim().toLowerCase();
  },
  buildClozeMatcher(word: string) {
    const escaped = escapeRegExp(word.trim());
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
  },
  normalizeAnswer(value: string) {
    return value.trim().toLowerCase();
  },
};
