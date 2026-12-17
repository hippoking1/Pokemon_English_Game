import { BUILTIN_QUESTION_PACKS } from '../data/packs';
import { GRAMMAR_TEMPLATES } from '../data/packs/grammar-templates';
import type { VocabEntry } from '../types/domain';
import type { LanguageModule } from './types';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const EN_LANGUAGE_MODULE: LanguageModule = {
  id: 'en',
  code: 'EN',
  name: '英語',
  nativeName: 'English',
  realmName: '關都英語星',
  realmTagline: '教育部 1200 字彙 × 學測／多益核心實戰群島',
  examSystem: 'MOE 1200 · 學測 · 多益',
  bcp47: 'en-US',
  theme: {
    lightAccent: '#c82626',
    darkAccent: '#dc3535',
    planetPrimary: '#c82626',
    planetSecondary: '#f59e0b',
    skyTint: '#2b1818',
  },
  tiers: [
    { tier: 1, examBadge: 'MOE Lv.1', title: '啟程基礎核心字' },
    { tier: 2, examBadge: 'MOE Lv.2', title: '生活日常與校園' },
    { tier: 3, examBadge: 'MOE Lv.3', title: '城市探索與交通' },
    { tier: 4, examBadge: 'MOE Lv.4', title: '興趣活動與日常動詞' },
    { tier: 5, examBadge: 'MOE Lv.5', title: '科學自然與冒險詞彙' },
    { tier: 6, examBadge: 'MOE Lv.6', title: '進階閱讀與溝通' },
    { tier: 7, examBadge: '學測／多益', title: '科技文化與策略思維' },
    { tier: 8, examBadge: '中高級', title: '批判思考與社會議題' },
    { tier: 9, examBadge: '分科／金色', title: '學術精進與抽象概念' },
    { tier: 10, examBadge: '大師 950+', title: '冠軍大師級精選' },
  ],
  modeLabels: {
    'en-to-zh': '英選中',
    'zh-to-en': '中選英',
    listening: '聽力辨識',
    spelling: '拼字重組',
    cloze: '情境填空',
    grammar: '文法實戰',
  },
  prompts: {
    targetToZh: '請選擇正確的中文意思',
    zhToTarget: '請選出對應的英文單字',
    listeningTarget: '聆聽發音，選出你聽到的英文單字',
    listeningZh: '聆聽英文發音，選出正確的中文意思',
    spelling: '點擊字母方塊拼出正確英文單字',
    cloze: '閱讀例句，選出最適合填入空格的英文單字',
    grammar: '請選擇正確的英語文法填空',
  },
  async loadBuiltinPacks() {
    return BUILTIN_QUESTION_PACKS.map((p) => ({ ...p, language: 'en' as const }));
  },
  async loadGrammarTemplates() {
    return GRAMMAR_TEMPLATES;
  },
  async loadBeginnerLessons() {
    const mod = await import('../data/beginner/en-beginner');
    return mod.EN_BEGINNER_LESSONS;
  },
  splitSpellingTokens(entry: VocabEntry) {
    const clean = entry.word.trim();
    if (!/^[a-zA-Z]{3,10}$/.test(clean)) return null;
    return clean.toLowerCase().split('');
  },
  getSpellingAnswer(entry: VocabEntry) {
    return entry.word.trim().toLowerCase();
  },
  buildClozeMatcher(word: string) {
    const escaped = escapeRegExp(word.trim());
    return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, 'i');
  },
  normalizeAnswer(value: string) {
    return value.trim().toLowerCase();
  },
};
