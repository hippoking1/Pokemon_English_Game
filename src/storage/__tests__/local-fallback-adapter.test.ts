// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { LocalFallbackAdapter } from '../local-fallback-adapter';

describe('LocalFallbackAdapter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('hashes passwords (no plaintext), registers, logs in, and manages custom packs', async () => {
    const repo = new LocalFallbackAdapter();
    await repo.init();

    const created = await repo.registerWithTrainerName('AshKetchum', '2468', 'pkmn-025');
    expect(created.username).toBe('AshKetchum');
    expect(created.activePokemonId).toBe('pkmn-025');

    // 確認 localStorage 不含明文密碼
    const rawStored = localStorage.getItem('pokeenglish_v2_accounts') ?? '';
    expect(rawStored).not.toContain('"2468"');

    // 錯誤密碼應被拒絕
    await expect(repo.loginWithTrainerName('AshKetchum', '0000')).rejects.toThrow();

    // 正確密碼應可登入
    const loggedIn = await repo.loginWithTrainerName('AshKetchum', '2468');
    expect(loggedIn.uid).toBe(created.uid);

    // 排行榜包含模擬對手與新玩家
    const board = await repo.listLeaderboard(10);
    expect(board.length).toBeGreaterThanOrEqual(5);

    // 自訂題庫 CRUD
    await repo.saveCustomPack(created.uid, {
      id: 'custom-u1',
      name: 'My Unit',
      description: 'desc',
      levelTier: 2,
      isBuiltin: false,
      enabled: true,
      createdAt: '2026-01-01',
      entries: [],
    });
    expect((await repo.listCustomPacks(created.uid)).length).toBe(1);
    await repo.deleteCustomPack(created.uid, 'custom-u1');
    expect((await repo.listCustomPacks(created.uid)).length).toBe(0);
  });
});
