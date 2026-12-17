import { ITEM_MAP } from '../data/items';
import { getPokemonById, resolveEvolutionTarget } from '../data/pokemon';
import {
  ALL_LANGUAGE_IDS,
  type BeginnerHallProgress,
  type DailyQuest,
  type ItemId,
  type LanguageId,
  type LanguageProgress,
  type PokemonTrainingStats,
  type PublicTrainerSummary,
  type TrainerProfile,
} from '../types/domain';

export const EVOLUTION_COST_COINS = 120;
export const EVOLUTION_REQUIRED_TRAINING_TOTAL = 5;

export function getTodayDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialBeginnerProgress(): BeginnerHallProgress {
  return {
    completedLessonIds: [],
    masteredItemIds: [],
    graduated: false,
  };
}

export function createInitialLanguageProgress(): LanguageProgress {
  return {
    level: 1,
    xp: 0,
    difficultyLevel: 1,
    difficultyScore: 50,
    badges: [],
    todayCorrect: 0,
    todayTotal: 0,
    masteryMap: {},
    beginnerHall: createInitialBeginnerProgress(),
  };
}

export function createDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'quest-correct-12',
      title: '今日答對 12 題語言挑戰',
      target: 12,
      progress: 0,
      rewardCoins: 35,
      claimed: false,
    },
    {
      id: 'quest-streak-5',
      title: '單場達成 5 連擊 Combo',
      target: 5,
      progress: 0,
      rewardCoins: 30,
      claimed: false,
    },
    {
      id: 'quest-capture-2',
      title: '收服 2 隻野生寶可夢',
      target: 2,
      progress: 0,
      rewardCoins: 40,
      claimed: false,
    },
  ];
}

export function syncActiveLanguageMirror(profile: TrainerProfile): void {
  const lang = profile.activeLanguage || 'en';
  const lp = profile.languageProgress[lang];
  if (!lp) return;
  profile.level = lp.level;
  profile.xp = lp.xp;
  profile.difficultyLevel = lp.difficultyLevel;
  profile.difficultyScore = lp.difficultyScore;
  profile.badges = lp.badges;
  profile.todayCorrect = lp.todayCorrect;
  profile.todayTotal = lp.todayTotal;
  profile.masteryMap = lp.masteryMap;
}

/**
 * 零破壞向後相容遷移：舊版單英語存檔自動搬移至 languageProgress.en，
 * 並為日／義／德初始化完全獨立的 Lv.1 / 0 XP 進度槽。
 */
export function migrateTrainerProfile(raw: TrainerProfile): TrainerProfile {
  const profile = raw as TrainerProfile & {
    activeLanguage?: LanguageId;
    languageProgress?: Partial<Record<LanguageId, Partial<LanguageProgress>>>;
  };

  const isLegacy = !profile.languageProgress;
  const activeLang: LanguageId = ALL_LANGUAGE_IDS.includes(profile.activeLanguage as LanguageId)
    ? (profile.activeLanguage as LanguageId)
    : 'en';

  const normalizedMap = {} as Record<LanguageId, LanguageProgress>;

  for (const lang of ALL_LANGUAGE_IDS) {
    const existing = profile.languageProgress?.[lang];
    if (existing) {
      normalizedMap[lang] = {
        level: Number.isFinite(existing.level) && (existing.level ?? 0) >= 1 ? existing.level! : 1,
        xp: Number.isFinite(existing.xp) && (existing.xp ?? 0) >= 0 ? existing.xp! : 0,
        difficultyLevel:
          Number.isFinite(existing.difficultyLevel) && (existing.difficultyLevel ?? 0) >= 1
            ? Math.min(10, existing.difficultyLevel!)
            : 1,
        difficultyScore: Number.isFinite(existing.difficultyScore)
          ? Math.max(0, Math.min(100, existing.difficultyScore!))
          : 50,
        badges: Array.isArray(existing.badges) ? [...existing.badges] : [],
        todayCorrect: existing.todayCorrect ?? 0,
        todayTotal: existing.todayTotal ?? 0,
        masteryMap: existing.masteryMap ? { ...existing.masteryMap } : {},
        beginnerHall: {
          completedLessonIds: Array.isArray(existing.beginnerHall?.completedLessonIds)
            ? [...existing.beginnerHall!.completedLessonIds]
            : [],
          masteredItemIds: Array.isArray(existing.beginnerHall?.masteredItemIds)
            ? [...existing.beginnerHall!.masteredItemIds]
            : [],
          graduated: Boolean(existing.beginnerHall?.graduated),
        },
      };
    } else if (isLegacy && lang === 'en') {
      normalizedMap.en = {
        level: Number.isFinite(profile.level) && profile.level >= 1 ? profile.level : 1,
        xp: Number.isFinite(profile.xp) && profile.xp >= 0 ? profile.xp : 0,
        difficultyLevel:
          Number.isFinite(profile.difficultyLevel) && profile.difficultyLevel >= 1
            ? Math.min(10, profile.difficultyLevel)
            : 1,
        difficultyScore: Number.isFinite(profile.difficultyScore)
          ? Math.max(0, Math.min(100, profile.difficultyScore))
          : 50,
        badges: Array.isArray(profile.badges) ? [...profile.badges] : [],
        todayCorrect: profile.todayCorrect ?? 0,
        todayTotal: profile.todayTotal ?? 0,
        masteryMap: profile.masteryMap ? { ...profile.masteryMap } : {},
        beginnerHall: createInitialBeginnerProgress(),
      };
    } else {
      normalizedMap[lang] = createInitialLanguageProgress();
    }
  }

  profile.activeLanguage = activeLang;
  profile.languageProgress = normalizedMap;
  if (isLegacy) {
    // 既有帳號保持直接進入上次語言冒險總部的零摩擦體驗
    profile.hasSelectedInitialRealm = true;
  } else if (profile.hasSelectedInitialRealm === undefined) {
    profile.hasSelectedInitialRealm = true;
  }

  syncActiveLanguageMirror(profile as TrainerProfile);
  return profile as TrainerProfile;
}

export function getActiveLanguageProgress(
  profile: TrainerProfile,
  lang?: LanguageId,
): LanguageProgress {
  if (!profile.languageProgress) {
    migrateTrainerProfile(profile);
  }
  const target: LanguageId = lang ?? profile.activeLanguage ?? 'en';
  if (!profile.languageProgress[target]) {
    profile.languageProgress[target] = createInitialLanguageProgress();
  }
  return profile.languageProgress[target];
}

export function switchActiveLanguage(
  profile: TrainerProfile,
  nextLanguage: LanguageId,
): LanguageProgress {
  if (!profile.languageProgress) {
    migrateTrainerProfile(profile);
  }
  profile.activeLanguage = nextLanguage;
  profile.hasSelectedInitialRealm = true;
  const lp = getActiveLanguageProgress(profile, nextLanguage);
  syncActiveLanguageMirror(profile);
  profile.updatedAt = Date.now();
  return lp;
}

export function createInitialTrainerProfile(
  uid: string,
  username: string,
  starterId: string,
): TrainerProfile {
  const safeStarter = getPokemonById(starterId)?.id ?? 'pkmn-025';
  const today = getTodayDateString();

  const languageProgress: Record<LanguageId, LanguageProgress> = {
    en: createInitialLanguageProgress(),
    ja: createInitialLanguageProgress(),
    it: createInitialLanguageProgress(),
    de: createInitialLanguageProgress(),
  };

  const profile: TrainerProfile = {
    uid,
    username,
    starterId: safeStarter,
    activePokemonId: safeStarter,
    activeLanguage: 'en',
    hasSelectedInitialRealm: false, // 新帳號首次登入引導至語言星系挑選第一座星球
    languageProgress,
    level: 1,
    xp: 0,
    coins: 60, // 新手啟動資金，可體驗商店與訓練
    difficultyLevel: 1,
    difficultyScore: 50,
    capturedPokemons: { [safeStarter]: 1 },
    pokemonTraining: { [safeStarter]: { hp: 0, atk: 0, def: 0 } },
    items: {
      pokeball: 999,
      greatball: 2,
      ultraball: 0,
      potion: 2,
      hint_card: 2,
      energy_drink: 0,
    },
    badges: languageProgress.en.badges,
    lastPlayedDate: today,
    todayPlaySeconds: 0,
    todayCorrect: 0,
    todayTotal: 0,
    energyLeftSeconds: 15 * 60,
    pvpWins: 0,
    pvpLosses: 0,
    battleHistory: [],
    masteryMap: languageProgress.en.masteryMap,
    dailyQuests: createDailyQuests(),
    settings: {
      playTimeLimitMin: 15,
      soundEnabled: true,
      autoAdvanceOnCorrect: true,
      speechRate: 0.9,
      theme: 'light',
      disabledPackIds: [],
    },
    updatedAt: Date.now(),
  };

  return profile;
}

export function applyDailyResetIfNeeded(
  profile: TrainerProfile,
  today: string = getTodayDateString(),
): boolean {
  migrateTrainerProfile(profile);
  if (profile.lastPlayedDate === today) return false;
  profile.lastPlayedDate = today;
  profile.todayPlaySeconds = 0;
  profile.energyLeftSeconds = (profile.settings.playTimeLimitMin || 15) * 60;
  profile.dailyQuests = createDailyQuests();
  for (const lang of ALL_LANGUAGE_IDS) {
    const lp = profile.languageProgress[lang];
    lp.todayCorrect = 0;
    lp.todayTotal = 0;
    lp.difficultyScore = 50;
  }
  syncActiveLanguageMirror(profile);
  profile.updatedAt = Date.now();
  return true;
}

export interface DifficultyChange {
  readonly direction: 'up' | 'down' | 'none';
  readonly newLevel: number;
}

export function adjustDifficulty(
  profile: TrainerProfile,
  delta: number,
  lang?: LanguageId,
): DifficultyChange {
  const targetLang = lang ?? profile.activeLanguage ?? 'en';
  const lp = getActiveLanguageProgress(profile, targetLang);
  let score = (lp.difficultyScore ?? 50) + delta;
  let level = lp.difficultyLevel || 1;
  let direction: 'up' | 'down' | 'none' = 'none';

  if (score >= 80) {
    if (level < 10) {
      level += 1;
      score = 50;
      direction = 'up';
    } else {
      score = 100;
    }
  } else if (score <= 20) {
    if (level > 1) {
      level -= 1;
      score = 50;
      direction = 'down';
    } else {
      score = 0;
    }
  }

  lp.difficultyLevel = level;
  lp.difficultyScore = score;
  if (targetLang === profile.activeLanguage) {
    syncActiveLanguageMirror(profile);
  }
  return { direction, newLevel: level };
}

/**
 * 嚴格按語言模式發放獨立經驗值（各語言間絕不疊加計算）
 */
export function grantXp(
  profile: TrainerProfile,
  amount: number,
  lang?: LanguageId,
): { leveledUp: boolean; newLevel: number; language: LanguageId } {
  const targetLang = lang ?? profile.activeLanguage ?? 'en';
  const lp = getActiveLanguageProgress(profile, targetLang);
  lp.xp += Math.max(0, Math.round(amount));
  let leveledUp = false;
  while (lp.xp >= 100) {
    lp.xp -= 100;
    lp.level += 1;
    leveledUp = true;
  }
  if (targetLang === profile.activeLanguage) {
    syncActiveLanguageMirror(profile);
  }
  profile.updatedAt = Date.now();
  return { leveledUp, newLevel: lp.level, language: targetLang };
}

export function completeBeginnerLesson(
  profile: TrainerProfile,
  lang: LanguageId,
  lessonId: string,
  totalLessonsInLang: number,
  xpReward: number,
  coinReward: number,
  masteredItemIds: readonly string[] = [],
): {
  firstClear: boolean;
  xpEarned: number;
  coinsEarned: number;
  leveledUp: boolean;
  graduatedNow: boolean;
} {
  const lp = getActiveLanguageProgress(profile, lang);
  const firstClear = !lp.beginnerHall.completedLessonIds.includes(lessonId);
  if (firstClear) {
    lp.beginnerHall.completedLessonIds.push(lessonId);
  }

  const masteredSet = new Set(lp.beginnerHall.masteredItemIds);
  for (const id of masteredItemIds) masteredSet.add(id);
  lp.beginnerHall.masteredItemIds = Array.from(masteredSet);

  const wasGraduated = lp.beginnerHall.graduated;
  if (lp.beginnerHall.completedLessonIds.length >= totalLessonsInLang) {
    lp.beginnerHall.graduated = true;
  }
  const graduatedNow = !wasGraduated && lp.beginnerHall.graduated;

  const xpEarned = firstClear ? xpReward : Math.min(8, Math.round(xpReward * 0.25));
  const coinsEarned = firstClear ? coinReward + (graduatedNow ? 30 : 0) : 5;

  profile.coins += coinsEarned;
  const xpRes = grantXp(profile, xpEarned, lang);
  profile.updatedAt = Date.now();

  return {
    firstClear,
    xpEarned,
    coinsEarned,
    leveledUp: xpRes.leveledUp,
    graduatedNow,
  };
}

export function getTrainingCost(currentStatLevel: number): number {
  return currentStatLevel * 10 + 10;
}

export function trainPokemonStat(
  profile: TrainerProfile,
  pokemonId: string,
  stat: keyof PokemonTrainingStats,
): { ok: boolean; error?: string; cost?: number; newLevel?: number } {
  if (!profile.capturedPokemons[pokemonId]) {
    return { ok: false, error: '尚未收服此寶可夢。' };
  }
  const current = profile.pokemonTraining[pokemonId] ?? { hp: 0, atk: 0, def: 0 };
  const cost = getTrainingCost(current[stat]);
  if (profile.coins < cost) {
    return { ok: false, error: `金幣不足，本次訓練需要 ${cost} 金幣。` };
  }
  profile.coins -= cost;
  const updated: PokemonTrainingStats = { ...current, [stat]: current[stat] + 1 };
  profile.pokemonTraining[pokemonId] = updated;
  profile.updatedAt = Date.now();
  return { ok: true, cost, newLevel: updated[stat] };
}

export function canEvolvePokemon(
  profile: TrainerProfile,
  pokemonId: string,
): {
  eligible: boolean;
  reason?: string;
  totalTraining: number;
  targetName?: string;
} {
  const species = getPokemonById(pokemonId);
  if (!species || !species.evolvesTo) {
    return { eligible: false, reason: '已達最終進化形態', totalTraining: 0 };
  }
  const stats = profile.pokemonTraining[pokemonId] ?? { hp: 0, atk: 0, def: 0 };
  const totalTraining = stats.hp + stats.atk + stats.def;
  const targetPreview = Array.isArray(species.evolvesTo)
    ? '伊布隨機進化分支'
    : getPokemonById(species.evolvesTo as string)?.name ?? '下一階形態';

  if (totalTraining < EVOLUTION_REQUIRED_TRAINING_TOTAL) {
    return {
      eligible: false,
      reason: `訓練等級總和需達 Lv.${EVOLUTION_REQUIRED_TRAINING_TOTAL}（目前 Lv.${totalTraining}）`,
      totalTraining,
      targetName: targetPreview,
    };
  }
  if (profile.coins < EVOLUTION_COST_COINS) {
    return {
      eligible: false,
      reason: `需要 ${EVOLUTION_COST_COINS} 金幣發起進化試煉`,
      totalTraining,
      targetName: targetPreview,
    };
  }
  return { eligible: true, totalTraining, targetName: targetPreview };
}

export function commitEvolutionSuccess(
  profile: TrainerProfile,
  sourceId: string,
  targetId?: string,
): { targetId: string; targetName: string } | null {
  const resolved = targetId
    ? getPokemonById(targetId)
    : resolveEvolutionTarget(sourceId);
  if (!resolved) return null;

  const currentCount = profile.capturedPokemons[sourceId] ?? 0;
  if (currentCount > 1) {
    profile.capturedPokemons[sourceId] = currentCount - 1;
  } else if (sourceId !== profile.starterId) {
    delete profile.capturedPokemons[sourceId];
  }

  profile.capturedPokemons[resolved.id] =
    (profile.capturedPokemons[resolved.id] ?? 0) + 1;

  const oldStats = profile.pokemonTraining[sourceId] ?? { hp: 0, atk: 0, def: 0 };
  const existingTarget = profile.pokemonTraining[resolved.id] ?? {
    hp: 0,
    atk: 0,
    def: 0,
  };
  profile.pokemonTraining[resolved.id] = {
    hp: Math.max(oldStats.hp, existingTarget.hp),
    atk: Math.max(oldStats.atk, existingTarget.atk),
    def: Math.max(oldStats.def, existingTarget.def),
  };

  if (profile.activePokemonId === sourceId) {
    profile.activePokemonId = resolved.id;
  }
  profile.updatedAt = Date.now();
  return { targetId: resolved.id, targetName: resolved.name };
}

export function buyShopItem(
  profile: TrainerProfile,
  itemId: ItemId,
): { ok: boolean; error?: string; message?: string } {
  const def = ITEM_MAP.get(itemId);
  if (!def || def.price <= 0) {
    return { ok: false, error: '此道具無需購買。' };
  }
  if (profile.coins < def.price) {
    return { ok: false, error: `金幣不足，購買${def.name}需要 ${def.price} 金幣。` };
  }

  profile.coins -= def.price;
  if (itemId === 'energy_drink') {
    profile.energyLeftSeconds += 5 * 60;
    profile.updatedAt = Date.now();
    return { ok: true, message: '喝下活力能量飲，學習能量增加 5 分鐘。' };
  }

  profile.items[itemId] = (profile.items[itemId] ?? 0) + 1;
  profile.updatedAt = Date.now();
  return { ok: true, message: `已購買「${def.name}」×1。` };
}

export function updateQuestProgress(
  profile: TrainerProfile,
  event: { type: 'correct'; streak: number } | { type: 'capture' },
): void {
  for (const quest of profile.dailyQuests) {
    if (quest.claimed) continue;
    if (event.type === 'correct') {
      if (quest.id === 'quest-correct-12') {
        quest.progress = Math.min(quest.target, quest.progress + 1);
      } else if (quest.id === 'quest-streak-5') {
        quest.progress = Math.min(quest.target, Math.max(quest.progress, event.streak));
      }
    } else if (event.type === 'capture' && quest.id === 'quest-capture-2') {
      quest.progress = Math.min(quest.target, quest.progress + 1);
    }
  }
}

export function claimDailyQuest(
  profile: TrainerProfile,
  questId: string,
): { ok: boolean; rewardCoins?: number; error?: string } {
  const quest = profile.dailyQuests.find((q) => q.id === questId);
  if (!quest) return { ok: false, error: '找不到此任務。' };
  if (quest.claimed) return { ok: false, error: '獎勵已領取。' };
  if (quest.progress < quest.target) return { ok: false, error: '尚未達成任務目標。' };
  quest.claimed = true;
  profile.coins += quest.rewardCoins;
  profile.updatedAt = Date.now();
  return { ok: true, rewardCoins: quest.rewardCoins };
}

export function toPublicSummary(profile: TrainerProfile): PublicTrainerSummary {
  migrateTrainerProfile(profile);
  const lp = getActiveLanguageProgress(profile);
  const capturedEntries = Object.entries(profile.capturedPokemons).filter(
    ([, count]) => count > 0,
  );
  const capturedUnique = capturedEntries.length;
  const capturedTotal = capturedEntries.reduce((sum, [, c]) => sum + c, 0);
  const aceId = profile.activePokemonId || profile.starterId;
  const aceTraining = profile.pokemonTraining[aceId] ?? { hp: 0, atk: 0, def: 0 };

  return {
    uid: profile.uid,
    username: profile.username,
    activeLanguage: profile.activeLanguage,
    languageLevels: {
      en: profile.languageProgress.en.level,
      ja: profile.languageProgress.ja.level,
      it: profile.languageProgress.it.level,
      de: profile.languageProgress.de.level,
    },
    level: lp.level,
    xp: lp.xp,
    pvpWins: profile.pvpWins,
    pvpLosses: profile.pvpLosses,
    capturedUnique,
    capturedTotal,
    badgesCount: lp.badges.length,
    acePokemonId: aceId,
    aceTraining,
    updatedAt: profile.updatedAt,
  };
}
