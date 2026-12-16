import { ITEM_MAP } from '../data/items';
import { getPokemonById, resolveEvolutionTarget } from '../data/pokemon';
import type {
  DailyQuest,
  ItemId,
  PokemonTrainingStats,
  PublicTrainerSummary,
  TrainerProfile,
} from '../types/domain';

export const EVOLUTION_COST_COINS = 120;
export const EVOLUTION_REQUIRED_TRAINING_TOTAL = 5;

export function getTodayDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDailyQuests(): DailyQuest[] {
  return [
    {
      id: 'quest-correct-12',
      title: '今日答對 12 題英語挑戰',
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

export function createInitialTrainerProfile(
  uid: string,
  username: string,
  starterId: string,
): TrainerProfile {
  const safeStarter = getPokemonById(starterId)?.id ?? 'pkmn-025';
  const today = getTodayDateString();

  return {
    uid,
    username,
    starterId: safeStarter,
    activePokemonId: safeStarter,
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
    badges: [],
    lastPlayedDate: today,
    todayPlaySeconds: 0,
    todayCorrect: 0,
    todayTotal: 0,
    energyLeftSeconds: 15 * 60,
    pvpWins: 0,
    pvpLosses: 0,
    battleHistory: [],
    masteryMap: {},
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
}

export function applyDailyResetIfNeeded(
  profile: TrainerProfile,
  today: string = getTodayDateString(),
): boolean {
  if (profile.lastPlayedDate === today) return false;
  profile.lastPlayedDate = today;
  profile.todayPlaySeconds = 0;
  profile.todayCorrect = 0;
  profile.todayTotal = 0;
  profile.energyLeftSeconds = (profile.settings.playTimeLimitMin || 15) * 60;
  profile.dailyQuests = createDailyQuests();
  profile.difficultyScore = 50;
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
): DifficultyChange {
  let score = (profile.difficultyScore ?? 50) + delta;
  let level = profile.difficultyLevel || 1;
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

  profile.difficultyLevel = level;
  profile.difficultyScore = score;
  return { direction, newLevel: level };
}

export function grantXp(
  profile: TrainerProfile,
  amount: number,
): { leveledUp: boolean; newLevel: number } {
  profile.xp += amount;
  let leveledUp = false;
  while (profile.xp >= 100) {
    profile.xp -= 100;
    profile.level += 1;
    leveledUp = true;
  }
  return { leveledUp, newLevel: profile.level };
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
    level: profile.level,
    xp: profile.xp,
    pvpWins: profile.pvpWins,
    pvpLosses: profile.pvpLosses,
    capturedUnique,
    capturedTotal,
    badgesCount: profile.badges.length,
    acePokemonId: aceId,
    aceTraining,
    updatedAt: profile.updatedAt,
  };
}
