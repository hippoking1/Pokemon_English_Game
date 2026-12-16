import { ITEM_MAP } from '../data/items';
import {
  GYM_LEADERS,
  getPokemonById,
  getPokemonByTier,
  resolveEvolutionTarget,
} from '../data/pokemon';
import type {
  BattleMode,
  GymLeader,
  ItemId,
  PokemonSpecies,
  PublicTrainerSummary,
  QuestionPack,
  RenderedQuestion,
  TrainerProfile,
} from '../types/domain';
import {
  adjustDifficulty,
  commitEvolutionSuccess,
  getTodayDateString,
  grantXp,
  updateQuestProgress,
} from './progression-engine';
import { generateNextQuestion, updateWordMastery } from './question-engine';
import { getTypeEffectiveness, type TypeEffectiveness } from './type-chart';

export interface Combatant {
  readonly id: string;
  readonly name: string;
  readonly species: PokemonSpecies;
  readonly level: number;
  readonly maxHp: number;
  hp: number;
  readonly atk: number;
  readonly def: number;
}

export interface BattleSession {
  readonly mode: BattleMode;
  readonly levelTier: number;
  readonly player: Combatant;
  readonly enemy: Combatant;
  readonly gymLeader?: GymLeader;
  readonly opponent?: PublicTrainerSummary;
  readonly evolutionSourceId?: string;
  readonly evolutionTargetId?: string;
  currentQuestion: RenderedQuestion;
  questionStartedAt: number;
  recentWordIds: string[];
  combo: number;
  maxCombo: number;
  ultimateCharge: number; // 0..100
  ultimateArmed: boolean;
  eliminatedOptionIndices: number[];
  spellingRevealedCount: number;
  stage: 'question' | 'capture' | 'ended';
}

export interface AnswerOutcome {
  readonly isCorrect: boolean;
  readonly damageDealt: number;
  readonly damageTaken: number;
  readonly effectiveness: TypeEffectiveness;
  readonly isFastCrit: boolean;
  readonly usedUltimate: boolean;
  readonly coinsEarned: number;
  readonly xpEarned: number;
  readonly leveledUp: boolean;
  readonly difficultyShift: 'up' | 'down' | 'none';
  readonly nextStage: 'question' | 'capture' | 'victory' | 'defeat' | 'opponent_turn';
  readonly summaryBanner?: string;
}

export interface OpponentTurnOutcome {
  readonly hit: boolean;
  readonly moveName: string;
  readonly damageTaken: number;
  readonly playerDefeated: boolean;
}

export interface CaptureOutcome {
  readonly success: boolean;
  readonly ballUsed: ItemId;
  readonly coinsEarned: number;
  readonly message: string;
}

const AI_MOVES = [
  '電光一閃',
  '鐵尾突襲',
  '高速星星',
  '暗影球',
  '能量波',
  '龍息衝擊',
] as const;

export function createBattleSession(
  profile: TrainerProfile,
  customPacks: readonly QuestionPack[],
  params: {
    mode: BattleMode;
    gymTier?: number;
    opponent?: PublicTrainerSummary;
    evolutionSourceId?: string;
    rng?: () => number;
    now?: number;
  },
): BattleSession {
  const rng = params.rng ?? Math.random;
  const now = params.now ?? Date.now();

  const activeId =
    params.mode === 'evolution' && params.evolutionSourceId
      ? params.evolutionSourceId
      : profile.activePokemonId || profile.starterId;
  const playerSpecies = getPokemonById(activeId) ?? getPokemonById('pkmn-025')!;
  const training = profile.pokemonTraining[playerSpecies.id] ?? {
    hp: 0,
    atk: 0,
    def: 0,
  };
  const copiesBonus = Math.min(25, ((profile.capturedPokemons[playerSpecies.id] ?? 1) - 1) * 4);

  const playerMaxHp =
    playerSpecies.baseHp + profile.level * 5 + training.hp * 12 + copiesBonus;
  const player: Combatant = {
    id: playerSpecies.id,
    name: playerSpecies.name,
    species: playerSpecies,
    level: profile.level,
    maxHp: playerMaxHp,
    hp: playerMaxHp,
    atk: playerSpecies.baseAtk + training.atk * 3,
    def: playerSpecies.baseDef + training.def * 2,
  };

  let levelTier = profile.difficultyLevel || 1;
  let enemySpecies: PokemonSpecies;
  let enemyName: string;
  let enemyLevel: number;
  let enemyMaxHp: number;
  let enemyAtk: number;
  let enemyDef: number;
  let gymLeader: GymLeader | undefined;
  let evolutionTargetId: string | undefined;

  if (params.mode === 'gym') {
    const tier = Math.max(1, Math.min(10, params.gymTier ?? levelTier));
    levelTier = tier;
    gymLeader = GYM_LEADERS.find((g) => g.levelTier === tier) ?? GYM_LEADERS[0]!;
    enemySpecies = getPokemonById(gymLeader.acePokemonId) ?? getPokemonById('pkmn-095')!;
    enemyName = `${gymLeader.name}的${enemySpecies.name}`;
    enemyLevel = tier * 5 + 3;
    enemyMaxHp = 135 + tier * 15;
    enemyAtk = 26 + tier * 2;
    enemyDef = 6 + tier;
  } else if (params.mode === 'evolution' && params.evolutionSourceId) {
    const target = resolveEvolutionTarget(params.evolutionSourceId, rng);
    if (!target) {
      throw new Error('Selected Pokemon cannot evolve.');
    }
    evolutionTargetId = target.id;
    levelTier = Math.min(10, target.levelTier);
    enemySpecies = target;
    enemyName = `進化試煉・${target.name}`;
    enemyLevel = target.levelTier * 5 + 2;
    enemyMaxHp = 115 + target.levelTier * 10;
    enemyAtk = 25 + target.levelTier * 2;
    enemyDef = 5 + target.levelTier;
  } else if (params.mode === 'arena' && params.opponent) {
    const opp = params.opponent;
    enemySpecies = getPokemonById(opp.acePokemonId) ?? getPokemonById('pkmn-025')!;
    enemyName = `${opp.username}的${enemySpecies.name}`;
    enemyLevel = opp.level;
    enemyMaxHp =
      enemySpecies.baseHp + opp.level * 5 + (opp.aceTraining?.hp ?? 0) * 12;
    enemyAtk = enemySpecies.baseAtk + (opp.aceTraining?.atk ?? 0) * 3;
    enemyDef = enemySpecies.baseDef + (opp.aceTraining?.def ?? 0) * 2;
  } else {
    // adventure 或 review 模式：依難度抽野生寶可夢（已通關該道館提高遇見稀有高編號機率）
    const pool = getPokemonByTier(levelTier);
    const hasBadge = profile.badges.includes(levelTier);
    const index = hasBadge
      ? Math.min(pool.length - 1, Math.floor(Math.pow(rng(), 0.72) * pool.length))
      : Math.floor(rng() * pool.length);
    enemySpecies = pool[index] ?? getPokemonById('pkmn-025')!;
    enemyName = params.mode === 'review' ? `特訓野生 ${enemySpecies.name}` : `野生 ${enemySpecies.name}`;
    enemyLevel = (levelTier - 1) * 4 + Math.floor(rng() * 4) + 1;
    enemyMaxHp = 100 + (levelTier - 1) * 8;
    enemyAtk = 22 + levelTier * 2;
    enemyDef = 4 + Math.floor(levelTier * 0.8);
  }

  const enemy: Combatant = {
    id: enemySpecies.id,
    name: enemyName,
    species: enemySpecies,
    level: enemyLevel,
    maxHp: enemyMaxHp,
    hp: enemyMaxHp,
    atk: enemyAtk,
    def: enemyDef,
  };

  const firstQuestion = generateNextQuestion({
    levelTier,
    masteryMap: profile.masteryMap,
    customPacks,
    disabledPackIds: profile.settings.disabledPackIds,
    recentWordIds: [],
    reviewOnly: params.mode === 'review',
    now,
    rng,
  });

  return {
    mode: params.mode,
    levelTier,
    player,
    enemy,
    gymLeader,
    opponent: params.opponent,
    evolutionSourceId: params.evolutionSourceId,
    evolutionTargetId,
    currentQuestion: firstQuestion,
    questionStartedAt: now,
    recentWordIds: [firstQuestion.sourceWordId],
    combo: 0,
    maxCombo: 0,
    ultimateCharge: 0,
    ultimateArmed: false,
    eliminatedOptionIndices: [],
    spellingRevealedCount: 0,
    stage: 'question',
  };
}

export function drawNextBattleQuestion(
  session: BattleSession,
  profile: TrainerProfile,
  customPacks: readonly QuestionPack[],
  now: number = Date.now(),
  rng: () => number = Math.random,
): RenderedQuestion {
  const next = generateNextQuestion({
    levelTier:
      session.mode === 'adventure' || session.mode === 'arena'
        ? profile.difficultyLevel
        : session.levelTier,
    masteryMap: profile.masteryMap,
    customPacks,
    disabledPackIds: profile.settings.disabledPackIds,
    recentWordIds: session.recentWordIds.slice(-8),
    reviewOnly: session.mode === 'review',
    now,
    rng,
  });
  session.currentQuestion = next;
  session.questionStartedAt = now;
  session.recentWordIds.push(next.sourceWordId);
  session.eliminatedOptionIndices = [];
  session.spellingRevealedCount = 0;
  return next;
}

export function armUltimateSkill(session: BattleSession): boolean {
  if (session.ultimateCharge < 100 || session.stage !== 'question') return false;
  session.ultimateArmed = !session.ultimateArmed;
  return session.ultimateArmed;
}

export function useBattleItem(
  session: BattleSession,
  profile: TrainerProfile,
  itemId: ItemId,
): { ok: boolean; message: string } {
  const owned = profile.items[itemId] ?? 0;
  if (owned <= 0) {
    return { ok: false, message: '道具數量不足，可至商店補貨。' };
  }

  if (itemId === 'potion') {
    if (session.player.hp >= session.player.maxHp) {
      return { ok: false, message: '夥伴目前生命值已滿。' };
    }
    const heal = Math.round(session.player.maxHp * 0.5);
    session.player.hp = Math.min(session.player.maxHp, session.player.hp + heal);
    profile.items.potion = owned - 1;
    return { ok: true, message: `使用傷藥，回復了 ${heal} 點 HP。` };
  }

  if (itemId === 'hint_card') {
    const q = session.currentQuestion;
    if (q.mode === 'spelling') {
      if (session.spellingRevealedCount >= q.answer.length) {
        return { ok: false, message: '所有字母已提示完畢。' };
      }
      session.spellingRevealedCount += 1;
      profile.items.hint_card = owned - 1;
      return {
        ok: true,
        message: `已揭示前 ${session.spellingRevealedCount} 個字母：「${q.answer.slice(0, session.spellingRevealedCount)}」`,
      };
    }

    if (q.options && q.options.length > 2) {
      const wrongIndices = q.options
        .map((opt, idx) => (opt !== q.answer ? idx : -1))
        .filter((idx) => idx !== -1 && !session.eliminatedOptionIndices.includes(idx));
      if (wrongIndices.length === 0) {
        return { ok: false, message: '本題已使用過提示卡。' };
      }
      const toEliminate = wrongIndices.slice(0, 2);
      session.eliminatedOptionIndices.push(...toEliminate);
      profile.items.hint_card = owned - 1;
      return { ok: true, message: `思路提示卡生效，已排除 ${toEliminate.length} 個錯誤選項。` };
    }
  }

  return { ok: false, message: '此道具無法在目前階段使用。' };
}

export function submitBattleAnswer(
  session: BattleSession,
  profile: TrainerProfile,
  submittedAnswer: string,
  now: number = Date.now(),
): AnswerOutcome {
  const q = session.currentQuestion;
  const normalizedSubmitted = submittedAnswer.trim().toLowerCase();
  const normalizedExpected = q.answer.trim().toLowerCase();
  const isCorrect = normalizedSubmitted === normalizedExpected;
  const elapsedMs = Math.max(0, now - session.questionStartedAt);
  const effectiveness = getTypeEffectiveness(
    session.player.species.type,
    session.enemy.species.type,
  );

  profile.todayTotal += 1;
  profile.masteryMap[q.sourceWordId] = updateWordMastery(
    profile.masteryMap[q.sourceWordId],
    q.sourceWordId,
    isCorrect,
    now,
  );

  if (isCorrect) {
    profile.todayCorrect += 1;
    session.combo += 1;
    session.maxCombo = Math.max(session.maxCombo, session.combo);
    updateQuestProgress(profile, { type: 'correct', streak: session.combo });

    const isFastCrit = elapsedMs <= 5500;
    const usedUltimate = session.ultimateArmed && session.ultimateCharge >= 100;

    // 傷害公式：基礎(ATK - DEF/2) * 屬性相剋 * 連擊倍率 * 速度爆擊 * 必殺技
    const comboMult = 1 + Math.min(0.45, (session.combo - 1) * 0.1);
    const critMult = isFastCrit ? 1.25 : 1.0;
    const ultMult = usedUltimate ? 2.1 : 1.0;
    const rawDamage =
      Math.max(18, session.player.atk - Math.floor(session.enemy.def * 0.45)) *
      effectiveness.multiplier *
      comboMult *
      critMult *
      ultMult;
    const damageDealt = Math.round(rawDamage);

    if (usedUltimate) {
      session.ultimateCharge = 0;
      session.ultimateArmed = false;
    } else {
      session.ultimateCharge = Math.min(
        100,
        session.ultimateCharge + (isFastCrit ? 35 : 25),
      );
    }

    session.enemy.hp = Math.max(0, session.enemy.hp - damageDealt);

    const coinsEarned =
      (session.mode === 'arena' ? 3 : 2) + (isFastCrit ? 1 : 0) + (session.combo >= 3 ? 1 : 0);
    const xpEarned = session.mode === 'review' ? 12 : 15;
    profile.coins += coinsEarned;
    const xpRes = grantXp(profile, xpEarned);
    const diffRes = adjustDifficulty(profile, 5);

    if (session.enemy.hp <= 0) {
      if (session.mode === 'adventure' || session.mode === 'review') {
        session.stage = 'capture';
        return {
          isCorrect: true,
          damageDealt,
          damageTaken: 0,
          effectiveness,
          isFastCrit,
          usedUltimate,
          coinsEarned,
          xpEarned,
          leveledUp: xpRes.leveledUp,
          difficultyShift: diffRes.direction,
          nextStage: 'capture',
        };
      }

      session.stage = 'ended';
      const summaryBanner = settleVictoryRewards(session, profile);
      return {
        isCorrect: true,
        damageDealt,
        damageTaken: 0,
        effectiveness,
        isFastCrit,
        usedUltimate,
        coinsEarned,
        xpEarned,
        leveledUp: xpRes.leveledUp,
        difficultyShift: diffRes.direction,
        nextStage: 'victory',
        summaryBanner,
      };
    }

    return {
      isCorrect: true,
      damageDealt,
      damageTaken: 0,
      effectiveness,
      isFastCrit,
      usedUltimate,
      coinsEarned,
      xpEarned,
      leveledUp: xpRes.leveledUp,
      difficultyShift: diffRes.direction,
      nextStage: session.mode === 'arena' ? 'opponent_turn' : 'question',
    };
  }

  // 答錯
  session.combo = 0;
  session.ultimateArmed = false;
  const diffRes = adjustDifficulty(profile, -10);

  if (session.mode === 'arena') {
    return {
      isCorrect: false,
      damageDealt: 0,
      damageTaken: 0,
      effectiveness,
      isFastCrit: false,
      usedUltimate: false,
      coinsEarned: 0,
      xpEarned: 0,
      leveledUp: false,
      difficultyShift: diffRes.direction,
      nextStage: 'opponent_turn',
    };
  }

  const enemyEff = getTypeEffectiveness(
    session.enemy.species.type,
    session.player.species.type,
  );
  const damageTaken = Math.max(
    10,
    Math.round((session.enemy.atk - Math.floor(session.player.def * 0.6)) * enemyEff.multiplier),
  );
  session.player.hp = Math.max(0, session.player.hp - damageTaken);

  if (session.player.hp <= 0) {
    session.stage = 'ended';
    return {
      isCorrect: false,
      damageDealt: 0,
      damageTaken,
      effectiveness: enemyEff,
      isFastCrit: false,
      usedUltimate: false,
      coinsEarned: 0,
      xpEarned: 0,
      leveledUp: false,
      difficultyShift: diffRes.direction,
      nextStage: 'defeat',
      summaryBanner: `${session.player.name} 體力耗盡，已返回寶可夢中心休整。`,
    };
  }

  return {
    isCorrect: false,
    damageDealt: 0,
    damageTaken,
    effectiveness: enemyEff,
    isFastCrit: false,
    usedUltimate: false,
    coinsEarned: 0,
    xpEarned: 0,
    leveledUp: false,
    difficultyShift: diffRes.direction,
    nextStage: 'question',
  };
}

export function resolveOpponentTurn(
  session: BattleSession,
  profile: TrainerProfile,
  rng: () => number = Math.random,
): OpponentTurnOutcome {
  const oppLevel = session.opponent?.level ?? session.enemy.level;
  const hitChance = Math.min(0.82, 0.36 + oppLevel * 0.04);
  const moveName = AI_MOVES[Math.floor(rng() * AI_MOVES.length)] ?? '電光一閃';

  if (rng() >= hitChance) {
    return { hit: false, moveName, damageTaken: 0, playerDefeated: false };
  }

  const eff = getTypeEffectiveness(
    session.enemy.species.type,
    session.player.species.type,
  );
  const damageTaken = Math.max(
    12,
    Math.round(
      (session.enemy.atk * 0.85 - Math.floor(session.player.def * 0.5)) * eff.multiplier,
    ),
  );
  session.player.hp = Math.max(0, session.player.hp - damageTaken);

  if (session.player.hp <= 0) {
    session.stage = 'ended';
    profile.pvpLosses += 1;
    if (session.opponent) {
      profile.battleHistory.unshift({
        opponentName: session.opponent.username,
        opponentLevel: session.opponent.level,
        opponentAceId: session.opponent.acePokemonId,
        result: 'loss',
        date: getTodayDateString(),
      });
      profile.battleHistory = profile.battleHistory.slice(0, 8);
    }
    return { hit: true, moveName, damageTaken, playerDefeated: true };
  }

  return { hit: true, moveName, damageTaken, playerDefeated: false };
}

function settleVictoryRewards(
  session: BattleSession,
  profile: TrainerProfile,
): string {
  if (session.mode === 'gym' && session.gymLeader) {
    const firstClear = !profile.badges.includes(session.gymLeader.levelTier);
    if (firstClear) {
      profile.badges.push(session.gymLeader.levelTier);
      profile.badges.sort((a, b) => a - b);
    }
    const rewardCoins = firstClear
      ? session.gymLeader.rewardCoins
      : Math.round(session.gymLeader.rewardCoins * 0.4);
    const rewardXp = firstClear ? session.gymLeader.rewardXp : 25;
    profile.coins += rewardCoins;
    grantXp(profile, rewardXp);
    return firstClear
      ? `擊敗 ${session.gymLeader.name}！獲得「${session.gymLeader.badgeName}」、${rewardCoins} 金幣與 +${rewardXp} XP。`
      : `再次擊敗 ${session.gymLeader.name}！獲得 ${rewardCoins} 金幣與 +${rewardXp} XP。`;
  }

  if (session.mode === 'evolution' && session.evolutionSourceId) {
    const evo = commitEvolutionSuccess(
      profile,
      session.evolutionSourceId,
      session.evolutionTargetId,
    );
    return evo
      ? `進化試煉成功！夥伴已進化為「${evo.targetName}」，訓練加成完全繼承。`
      : '進化試煉完成。';
  }

  if (session.mode === 'arena' && session.opponent) {
    profile.pvpWins += 1;
    const baseCoins = 32;
    const ratio =
      session.opponent.level < profile.level
        ? Math.max(0.25, session.opponent.level / profile.level)
        : 1;
    const earnedCoins = Math.round(baseCoins * ratio);
    profile.coins += earnedCoins;
    grantXp(profile, 40);
    profile.battleHistory.unshift({
      opponentName: session.opponent.username,
      opponentLevel: session.opponent.level,
      opponentAceId: session.opponent.acePokemonId,
      result: 'win',
      date: getTodayDateString(),
    });
    profile.battleHistory = profile.battleHistory.slice(0, 8);
    return `競技場獲勝！擊敗 ${session.opponent.username}，獲得 ${earnedCoins} 金幣與 +40 XP。`;
  }

  return '戰鬥勝利！';
}

export function attemptCapture(
  session: BattleSession,
  profile: TrainerProfile,
  ballId: ItemId = 'pokeball',
  rng: () => number = Math.random,
): CaptureOutcome {
  const ballDef = ITEM_MAP.get(ballId);
  const effectiveBall: ItemId =
    ballDef && ballDef.category === 'ball' && (ballId === 'pokeball' || (profile.items[ballId] ?? 0) > 0)
      ? ballId
      : 'pokeball';

  if (effectiveBall !== 'pokeball') {
    profile.items[effectiveBall] = Math.max(0, (profile.items[effectiveBall] ?? 0) - 1);
  }

  const rate = ITEM_MAP.get(effectiveBall)?.captureRate ?? 0.78;
  const success = rng() < rate;

  if (success) {
    session.stage = 'ended';
    const enemyId = session.enemy.species.id;
    const isNew = !((profile.capturedPokemons[enemyId] ?? 0) > 0);
    profile.capturedPokemons[enemyId] = (profile.capturedPokemons[enemyId] ?? 0) + 1;
    const coinsEarned = isNew ? 25 : 15;
    profile.coins += coinsEarned;
    updateQuestProgress(profile, { type: 'capture' });
    profile.updatedAt = Date.now();
    return {
      success: true,
      ballUsed: effectiveBall,
      coinsEarned,
      message: isNew
        ? `成功登錄新圖鑑「${session.enemy.species.name}」！獲得 ${coinsEarned} 金幣。`
        : `再次收服「${session.enemy.species.name}」（熟練度提升），獲得 ${coinsEarned} 金幣。`,
    };
  }

  // 掙脫：恢復 40% HP 繼續作戰
  session.enemy.hp = Math.round(session.enemy.maxHp * 0.4);
  session.stage = 'question';
  return {
    success: false,
    ballUsed: effectiveBall,
    coinsEarned: 0,
    message: `${session.enemy.species.name} 掙脫了精靈球，恢復了部分體力。`,
  };
}
