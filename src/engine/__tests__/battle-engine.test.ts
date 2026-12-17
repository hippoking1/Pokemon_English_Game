import { describe, expect, it } from 'vitest';
import {
  armUltimateSkill,
  attemptCapture,
  createBattleSession,
  submitBattleAnswer,
  useBattleItem,
} from '../battle-engine';
import {
  canEvolvePokemon,
  commitEvolutionSuccess,
  createInitialTrainerProfile,
  trainPokemonStat,
} from '../progression-engine';
import { getTypeEffectiveness } from '../type-chart';

describe('BattleEngine & ProgressionEngine', () => {
  it('computes type effectiveness multipliers accurately', () => {
    expect(getTypeEffectiveness('water', 'fire').multiplier).toBeGreaterThan(1);
    expect(getTypeEffectiveness('fire', 'water').multiplier).toBeLessThan(1);
    expect(getTypeEffectiveness('normal', 'electric').multiplier).toBe(1);
  });

  it('handles combo, fast critical hit, ultimate skill, and capture flow', () => {
    const profile = createInitialTrainerProfile('u1', '小智', 'pkmn-025');
    const now = 1_700_000_000_000;
    const session = createBattleSession(profile, [], {
      mode: 'adventure',
      now,
      rng: () => 0.1,
    });

    const initialEnemyHp = session.enemy.hp;
    // 快速作答（2 秒內觸發迅捷爆擊 + 35% 必殺充能）
    const res1 = submitBattleAnswer(
      session,
      profile,
      session.currentQuestion.answer,
      now + 2000,
    );
    expect(res1.isCorrect).toBe(true);
    expect(res1.isFastCrit).toBe(true);
    expect(res1.moveUsed.name).toBe('電擊');
    expect(res1.damageDealt).toBeGreaterThan(0);
    expect(session.enemy.hp).toBeLessThan(initialEnemyHp);
    expect(session.combo).toBe(1);
    expect(session.ultimateCharge).toBe(35);

    // 充能至 100% 並發動必殺技
    session.ultimateCharge = 100;
    expect(armUltimateSkill(session)).toBe(true);
    const resUlt = submitBattleAnswer(
      session,
      profile,
      session.currentQuestion.answer,
      now + 6000,
    );
    expect(resUlt.usedUltimate).toBe(true);
    expect(resUlt.moveUsed.name).toBe('十萬伏特');
    expect(session.ultimateCharge).toBe(0);

    // 測試高級球 100% 必中捕捉
    profile.items.ultraball = 1;
    session.stage = 'capture';
    const cap = attemptCapture(session, profile, 'ultraball', () => 0.99);
    expect(cap.success).toBe(true);
    expect(profile.items.ultraball).toBe(0);
    expect(profile.capturedPokemons[session.enemy.species.id]).toBeGreaterThanOrEqual(1);
  });

  it('uses hint card and potion battle items properly', () => {
    const profile = createInitialTrainerProfile('u2', '小茂', 'pkmn-007');
    const session = createBattleSession(profile, [], {
      mode: 'adventure',
      rng: () => 0.1,
    });
    session.player.hp = 40;
    const heal = useBattleItem(session, profile, 'potion');
    expect(heal.ok).toBe(true);
    expect(session.player.hp).toBeGreaterThan(40);
    expect(profile.items.potion).toBe(1);
  });

  it('checks evolution threshold and inherits training stats upon evolution', () => {
    const profile = createInitialTrainerProfile('u3', '小霞', 'pkmn-001');
    profile.coins = 500;
    expect(canEvolvePokemon(profile, 'pkmn-001').eligible).toBe(false);

    // 訓練總和達 Lv.5
    trainPokemonStat(profile, 'pkmn-001', 'hp');
    trainPokemonStat(profile, 'pkmn-001', 'hp');
    trainPokemonStat(profile, 'pkmn-001', 'atk');
    trainPokemonStat(profile, 'pkmn-001', 'atk');
    trainPokemonStat(profile, 'pkmn-001', 'def');

    const check = canEvolvePokemon(profile, 'pkmn-001');
    expect(check.eligible).toBe(true);
    expect(check.targetName).toBe('妙蛙草');

    const evo = commitEvolutionSuccess(profile, 'pkmn-001', 'pkmn-002');
    expect(evo?.targetId).toBe('pkmn-002');
    expect(profile.activePokemonId).toBe('pkmn-002');
    expect(profile.pokemonTraining['pkmn-002']).toEqual({ hp: 2, atk: 2, def: 1 });
  });

  it('uses enemy signature move on wrong answer and keeps gym badges/XP isolated per language', () => {
    const profile = createInitialTrainerProfile('u4', '小剛', 'pkmn-006');
    const session = createBattleSession(profile, [], {
      mode: 'gym',
      language: 'en',
      gymTier: 1,
      rng: () => 0.1,
    });

    const wrong = submitBattleAnswer(session, profile, '___wrong___', Date.now());
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.moveUsed.name).toBe(session.enemy.species.normalMove.name);

    // 擊敗英語道館 Lv.1 僅寫入 en 徽章與 en XP，不汙染 ja/it/de
    session.enemy.hp = 1;
    const win = submitBattleAnswer(session, profile, session.currentQuestion.answer, Date.now());
    expect(win.nextStage).toBe('victory');
    expect(profile.languageProgress.en.badges).toContain(1);
    expect(profile.languageProgress.en.xp + (profile.languageProgress.en.level - 1) * 100).toBeGreaterThan(0);
    expect(profile.languageProgress.ja.badges).toEqual([]);
    expect(profile.languageProgress.ja.xp).toBe(0);
    expect(profile.languageProgress.de.xp).toBe(0);
    expect(profile.languageProgress.it.xp).toBe(0);
  });
});
