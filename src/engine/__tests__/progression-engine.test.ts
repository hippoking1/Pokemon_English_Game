import { describe, expect, it } from 'vitest';
import {
  adjustDifficulty,
  completeBeginnerLesson,
  createInitialTrainerProfile,
  getActiveLanguageProgress,
  grantXp,
  migrateTrainerProfile,
  switchActiveLanguage,
} from '../progression-engine';
import type { TrainerProfile } from '../../types/domain';

describe('ProgressionEngine multi-language XP isolation & migration', () => {
  it('strictly isolates XP and level across languages (never stacks XP across modes)', () => {
    const profile = createInitialTrainerProfile('u-iso', '小智', 'pkmn-025');

    // 在日語獲得 230 XP -> 日語應升至 Lv.3 (30 XP)，英／義／德必須維持 Lv.1 / 0 XP
    const resJa = grantXp(profile, 230, 'ja');
    expect(resJa.leveledUp).toBe(true);
    expect(resJa.newLevel).toBe(3);

    expect(profile.languageProgress.ja.level).toBe(3);
    expect(profile.languageProgress.ja.xp).toBe(30);
    expect(profile.languageProgress.en.level).toBe(1);
    expect(profile.languageProgress.en.xp).toBe(0);
    expect(profile.languageProgress.it.level).toBe(1);
    expect(profile.languageProgress.it.xp).toBe(0);
    expect(profile.languageProgress.de.level).toBe(1);
    expect(profile.languageProgress.de.xp).toBe(0);

    // 在德語獲得 150 XP -> 德語升至 Lv.2 (50 XP)，日語仍維持 Lv.3 (30 XP)
    grantXp(profile, 150, 'de');
    expect(profile.languageProgress.de.level).toBe(2);
    expect(profile.languageProgress.de.xp).toBe(50);
    expect(profile.languageProgress.ja.level).toBe(3);
    expect(profile.languageProgress.ja.xp).toBe(30);

    // 切換 activeLanguage 時頂層鏡像應精準同步該語獨立等級與 XP
    switchActiveLanguage(profile, 'ja');
    expect(profile.level).toBe(3);
    expect(profile.xp).toBe(30);

    switchActiveLanguage(profile, 'it');
    expect(profile.level).toBe(1);
    expect(profile.xp).toBe(0);
  });

  it('isolates adaptive difficulty and beginner hall rewards per language', () => {
    const profile = createInitialTrainerProfile('u-hall', '小霞', 'pkmn-007');

    // 德語難度晉級不影響英語與義語
    adjustDifficulty(profile, 35, 'de');
    expect(getActiveLanguageProgress(profile, 'de').difficultyLevel).toBe(2);
    expect(getActiveLanguageProgress(profile, 'en').difficultyLevel).toBe(1);
    expect(getActiveLanguageProgress(profile, 'it').difficultyLevel).toBe(1);

    // 義語入門殿堂小考獎勵 XP 僅計入義語，但金幣跨語言共用
    const coinsBefore = profile.coins;
    const hallRes = completeBeginnerLesson(profile, 'it', 'it-beg-1', 4, 30, 20, ['it-alpha-1']);
    expect(hallRes.firstClear).toBe(true);
    expect(hallRes.xpEarned).toBe(30);
    expect(profile.coins).toBe(coinsBefore + 20);
    expect(profile.languageProgress.it.xp).toBe(30);
    expect(profile.languageProgress.en.xp).toBe(0);
    expect(profile.languageProgress.ja.xp).toBe(0);
    expect(profile.languageProgress.de.xp).toBe(0);
  });

  it('migrates legacy English-only profiles cleanly without losing progress', () => {
    const legacyRaw = {
      uid: 'u-legacy',
      username: '舊版玩家',
      starterId: 'pkmn-004',
      activePokemonId: 'pkmn-006',
      level: 8,
      xp: 65,
      coins: 420,
      difficultyLevel: 6,
      difficultyScore: 72,
      capturedPokemons: { 'pkmn-006': 1 },
      pokemonTraining: { 'pkmn-006': { hp: 3, atk: 3, def: 2 } },
      items: { pokeball: 999, greatball: 2, ultraball: 1, potion: 2, hint_card: 2, energy_drink: 0 },
      badges: [1, 2, 3, 4],
      lastPlayedDate: '2026-12-17',
      todayPlaySeconds: 120,
      todayCorrect: 15,
      todayTotal: 18,
      energyLeftSeconds: 780,
      pvpWins: 5,
      pvpLosses: 1,
      battleHistory: [],
      masteryMap: {},
      dailyQuests: [],
      settings: {
        playTimeLimitMin: 15,
        soundEnabled: true,
        autoAdvanceOnCorrect: true,
        speechRate: 0.9,
        theme: 'light',
        disabledPackIds: [],
      },
      updatedAt: 1700000000000,
    } as unknown as TrainerProfile;

    const migrated = migrateTrainerProfile(legacyRaw);
    expect(migrated.activeLanguage).toBe('en');
    expect(migrated.hasSelectedInitialRealm).toBe(true);
    expect(migrated.languageProgress.en.level).toBe(8);
    expect(migrated.languageProgress.en.xp).toBe(65);
    expect(migrated.languageProgress.en.difficultyLevel).toBe(6);
    expect(migrated.languageProgress.en.badges).toEqual([1, 2, 3, 4]);

    // 新擴充的三語從 Lv.1 / 0 XP 起步
    expect(migrated.languageProgress.ja.level).toBe(1);
    expect(migrated.languageProgress.ja.xp).toBe(0);
    expect(migrated.languageProgress.it.level).toBe(1);
    expect(migrated.languageProgress.de.level).toBe(1);
  });
});
