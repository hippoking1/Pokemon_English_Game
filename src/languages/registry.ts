import { BUILTIN_QUESTION_PACKS } from '../data/packs';
import { GRAMMAR_TEMPLATES } from '../data/packs/grammar-templates';
import type { LanguageId } from '../types/domain';
import { DE_LANGUAGE_MODULE } from './de-module';
import { EN_LANGUAGE_MODULE } from './en-module';
import { IT_LANGUAGE_MODULE } from './it-module';
import { JA_LANGUAGE_MODULE } from './ja-module';
import type { LanguageModule, LoadedLanguageResources } from './types';

export const ALL_LANGUAGE_MODULES: readonly LanguageModule[] = [
  EN_LANGUAGE_MODULE,
  JA_LANGUAGE_MODULE,
  IT_LANGUAGE_MODULE,
  DE_LANGUAGE_MODULE,
] as const;

const MODULE_MAP: ReadonlyMap<LanguageId, LanguageModule> = new Map(
  ALL_LANGUAGE_MODULES.map((m) => [m.id, m]),
);

const resourceCache = new Map<LanguageId, LoadedLanguageResources>();
const inflightLoads = new Map<LanguageId, Promise<LoadedLanguageResources>>();

export function getLanguageModule(id: LanguageId = 'en'): LanguageModule {
  return MODULE_MAP.get(id) ?? EN_LANGUAGE_MODULE;
}

export function getTierMeta(id: LanguageId, tier: number) {
  const mod = getLanguageModule(id);
  const clamped = Math.max(1, Math.min(10, Math.round(tier)));
  return mod.tiers[clamped - 1] ?? mod.tiers[0]!;
}

/**
 * 同步取得已快取的語言資源（英語有同步預設，其餘語言需先呼叫 preloadLanguageResources）
 */
export function getCachedLanguageResources(id: LanguageId = 'en'): LoadedLanguageResources {
  const cached = resourceCache.get(id);
  if (cached) return cached;
  if (id === 'en') {
    const fallback: LoadedLanguageResources = {
      language: 'en',
      packs: BUILTIN_QUESTION_PACKS.map((p) => ({ ...p, language: 'en' as const })),
      grammarTemplates: GRAMMAR_TEMPLATES,
      beginnerLessons: [],
    };
    return fallback;
  }
  return {
    language: id,
    packs: [],
    grammarTemplates: [],
    beginnerLessons: [],
  };
}

/**
 * 懶載入並快取指定語言的檢定題庫、動態文法與入門殿堂課程
 */
export async function preloadLanguageResources(
  id: LanguageId,
): Promise<LoadedLanguageResources> {
  const cached = resourceCache.get(id);
  if (cached) return cached;

  const existingPromise = inflightLoads.get(id);
  if (existingPromise) return existingPromise;

  const mod = getLanguageModule(id);
  const promise = Promise.all([
    mod.loadBuiltinPacks(),
    mod.loadGrammarTemplates(),
    mod.loadBeginnerLessons(),
  ])
    .then(([packs, grammarTemplates, beginnerLessons]) => {
      const bundle: LoadedLanguageResources = {
        language: id,
        packs,
        grammarTemplates,
        beginnerLessons,
      };
      resourceCache.set(id, bundle);
      inflightLoads.delete(id);
      return bundle;
    })
    .catch((err) => {
      inflightLoads.delete(id);
      throw err;
    });

  inflightLoads.set(id, promise);
  return promise;
}
