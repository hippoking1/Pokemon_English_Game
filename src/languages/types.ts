import type { GrammarTemplate } from '../data/packs/grammar-templates';
import type {
  LanguageId,
  NounGender,
  QuestionMode,
  QuestionPack,
  VocabEntry,
} from '../types/domain';

export interface BeginnerItem {
  readonly id: string;
  readonly symbol: string;
  readonly secondary?: string;
  readonly reading: string;
  readonly tip: string;
  readonly speakText: string;
  readonly sampleWord: string;
  readonly sampleMeaning: string;
  readonly group?: string;
  readonly gender?: NounGender;
  readonly article?: string;
}

export interface BeginnerLesson {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly kind: 'script-grid' | 'phonics-rules' | 'gender-basics' | 'survival-phrases';
  readonly items: readonly BeginnerItem[];
  readonly xpReward: number;
  readonly coinReward: number;
}

export interface TierMeta {
  readonly tier: number;
  readonly examBadge: string;
  readonly title: string;
}

export interface LanguageThemeSpec {
  readonly lightAccent: string;
  readonly darkAccent: string;
  readonly planetPrimary: string;
  readonly planetSecondary: string;
  readonly skyTint: string;
}

export interface LanguageModule {
  readonly id: LanguageId;
  readonly code: string;
  readonly name: string;
  readonly nativeName: string;
  readonly realmName: string;
  readonly realmTagline: string;
  readonly examSystem: string;
  readonly bcp47: string;
  readonly theme: LanguageThemeSpec;
  readonly tiers: readonly TierMeta[];
  readonly modeLabels: Readonly<Record<QuestionMode, string>>;
  readonly prompts: {
    readonly targetToZh: string;
    readonly zhToTarget: string;
    readonly listeningTarget: string;
    readonly listeningZh: string;
    readonly spelling: string;
    readonly cloze: string;
    readonly grammar: string;
  };
  loadBuiltinPacks(): Promise<readonly QuestionPack[]>;
  loadGrammarTemplates(): Promise<readonly GrammarTemplate[]>;
  loadBeginnerLessons(): Promise<readonly BeginnerLesson[]>;
  splitSpellingTokens(entry: VocabEntry): readonly string[] | null;
  getSpellingAnswer(entry: VocabEntry): string;
  buildClozeMatcher(word: string): RegExp;
  normalizeAnswer(value: string): string;
}

export interface LoadedLanguageResources {
  readonly language: LanguageId;
  readonly packs: readonly QuestionPack[];
  readonly grammarTemplates: readonly GrammarTemplate[];
  readonly beginnerLessons: readonly BeginnerLesson[];
}
