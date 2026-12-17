import type { VocabEntry } from '../types/domain';
import type { LanguageModule } from './types';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const IT_SPELLING_REGEX = /^[A-Za-zÀÈÉÌÒÙàèéìòù]{3,11}$/;

export const IT_LANGUAGE_MODULE: LanguageModule = {
  id: 'it',
  code: 'IT',
  name: '義大利語',
  nativeName: 'Italiano',
  realmName: '地中海義語星',
  realmTagline: '義語拼讀旋律 × CILS / CELI A1–C2 千詞群島',
  examSystem: 'CILS · CELI A1–C2',
  bcp47: 'it-IT',
  theme: {
    lightAccent: '#1b7a56',
    darkAccent: '#3cc48d',
    planetPrimary: '#1b7a56',
    planetSecondary: '#d97742',
    skyTint: '#11241c',
  },
  tiers: [
    { tier: 1, examBadge: 'CILS A1', title: 'A1 基礎：招呼、飲食與家庭' },
    { tier: 2, examBadge: 'CILS A1+', title: 'A1 進階：時間場所與核心動詞' },
    { tier: 3, examBadge: 'CILS A2', title: 'A2 基礎：旅遊點餐與購物交通' },
    { tier: 4, examBadge: 'CILS A2+', title: 'A2 進階：日常作息與情緒敘事' },
    { tier: 5, examBadge: 'CILS B1', title: 'B1 基礎：職場學習與文化生活' },
    { tier: 6, examBadge: 'CILS B1+', title: 'B1 進階：觀點論述與環境媒體' },
    { tier: 7, examBadge: 'CILS B2', title: 'B2 基礎：時事經濟與抽象思辨' },
    { tier: 8, examBadge: 'CILS B2+', title: 'B2 進階：正式書信與藝術慣語' },
    { tier: 9, examBadge: 'CILS C1', title: 'C1 基礎：學術修辭與社會論證' },
    { tier: 10, examBadge: 'CILS C2', title: 'C2 大師：文學精粹與高階語氣' },
  ],
  modeLabels: {
    'en-to-zh': '義選中',
    'zh-to-en': '中選義',
    listening: '聽力辨識',
    spelling: '義語拼字',
    cloze: '情境填空',
    grammar: '義語文法',
  },
  prompts: {
    targetToZh: '請選擇正確的中文意思',
    zhToTarget: '請選出對應的義大利文單字',
    listeningTarget: '聆聽義語發音，選出你聽到的單字',
    listeningZh: '聆聽義語發音，選出正確的中文意思',
    spelling: '點擊字母方塊拼出正確義大利文單字',
    cloze: '閱讀義語例句，選出最適合填入空格的單字',
    grammar: '請選擇正確的義大利語冠詞或動詞變化',
  },
  async loadBuiltinPacks() {
    const mod = await import('../data/packs/it/index');
    return mod.IT_BUILTIN_PACKS;
  },
  async loadGrammarTemplates() {
    const mod = await import('../data/packs/it/grammar-templates');
    return mod.IT_GRAMMAR_TEMPLATES;
  },
  async loadBeginnerLessons() {
    const mod = await import('../data/beginner/it-beginner');
    return mod.IT_BEGINNER_LESSONS;
  },
  splitSpellingTokens(entry: VocabEntry) {
    const clean = entry.word.trim();
    if (!IT_SPELLING_REGEX.test(clean)) return null;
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
