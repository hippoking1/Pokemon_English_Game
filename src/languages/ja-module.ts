import type { VocabEntry } from '../types/domain';
import type { LanguageModule } from './types';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const KANA_ONLY_REGEX = /^[\u3040-\u309F\u30A0-\u30FFー]{2,8}$/;

export const JA_LANGUAGE_MODULE: LanguageModule = {
  id: 'ja',
  code: 'JA',
  name: '日語',
  nativeName: '日本語',
  realmName: '櫻花日語星',
  realmTagline: '五十音啟蒙 × JLPT N5–N1 檢定千詞群島',
  examSystem: 'JLPT N5 – N1',
  bcp47: 'ja-JP',
  theme: {
    lightAccent: '#a22958',
    darkAccent: '#e26390',
    planetPrimary: '#b83265',
    planetSecondary: '#f4a2b8',
    skyTint: '#261420',
  },
  tiers: [
    { tier: 1, examBadge: 'JLPT N5', title: 'N5 基礎：生活名詞與數字' },
    { tier: 2, examBadge: 'JLPT N5+', title: 'N5 進階：高頻動詞與形容詞' },
    { tier: 3, examBadge: 'JLPT N4', title: 'N4 基礎：校園職場與自他動詞' },
    { tier: 4, examBadge: 'JLPT N4+', title: 'N4 進階：敬語入門與副詞接續' },
    { tier: 5, examBadge: 'JLPT N3', title: 'N3 基礎：社會生活與複合動詞' },
    { tier: 6, examBadge: 'JLPT N3+', title: 'N3 進階：抽象概念與商業基礎' },
    { tier: 7, examBadge: 'JLPT N2', title: 'N2 基礎：報章閱讀與職場實務' },
    { tier: 8, examBadge: 'JLPT N2+', title: 'N2 進階：慣用表現與書面語' },
    { tier: 9, examBadge: 'JLPT N1', title: 'N1 基礎：高階評論與學術字彙' },
    { tier: 10, examBadge: 'JLPT N1+', title: 'N1 大師：艱深漢字詞與成語' },
  ],
  modeLabels: {
    'en-to-zh': '日選中',
    'zh-to-en': '中選日',
    listening: '聽力辨識',
    spelling: '假名拼組',
    cloze: '例句填空',
    grammar: '助詞文法',
  },
  prompts: {
    targetToZh: '請選擇正確的中文意思',
    zhToTarget: '請選出對應的日文單字',
    listeningTarget: '聆聽日語發音，選出你聽到的單字',
    listeningZh: '聆聽日語發音，選出正確的中文意思',
    spelling: '點擊假名方塊拼出正確讀音',
    cloze: '閱讀日文例句，選出最適合填入空格的詞彙',
    grammar: '請選擇正確的日語助詞或句型填空',
  },
  async loadBuiltinPacks() {
    const mod = await import('../data/packs/ja/index');
    return mod.JA_BUILTIN_PACKS;
  },
  async loadGrammarTemplates() {
    const mod = await import('../data/packs/ja/grammar-templates');
    return mod.JA_GRAMMAR_TEMPLATES;
  },
  async loadBeginnerLessons() {
    const mod = await import('../data/beginner/ja-beginner');
    return mod.JA_BEGINNER_LESSONS;
  },
  splitSpellingTokens(entry: VocabEntry) {
    const target = (entry.reading || entry.word).trim();
    if (!KANA_ONLY_REGEX.test(target)) return null;
    return Array.from(target);
  },
  getSpellingAnswer(entry: VocabEntry) {
    return (entry.reading || entry.word).trim();
  },
  buildClozeMatcher(word: string) {
    // 日文句無空格分詞，直接精準匹配目標詞
    return new RegExp(escapeRegExp(word.trim()));
  },
  normalizeAnswer(value: string) {
    return value.trim().normalize('NFKC');
  },
};
