import { describe, expect, it } from 'vitest';
import { POKEMON_LIST } from '../pokemon';
import { POKEMON_MOVES_MAP } from '../pokemon-moves';
import type { MoveVfxStyle } from '../../types/domain';

const VALID_VFX: ReadonlySet<MoveVfxStyle> = new Set([
  'thunderbolt',
  'flamethrower',
  'fireblast',
  'hydro-stream',
  'vine-leaf',
  'solar-beam',
  'blizzard',
  'psychic-wave',
  'shadow-claw',
  'slash-rush',
  'rock-quake',
  'poison-sludge',
  'gust-dive',
  'martial-combo',
  'dragon-meteor',
  'tackle-impact',
  'sing-notes',
]);

describe('Pokemon Gen-1 150 signature moves table', () => {
  it('assigns distinct normalMove and ultimateMove with valid VFX to all 150 Pokemon', () => {
    expect(POKEMON_LIST.length).toBe(150);
    expect(POKEMON_MOVES_MAP.size).toBe(150);

    const usedVfx = new Set<MoveVfxStyle>();
    for (const species of POKEMON_LIST) {
      expect(POKEMON_MOVES_MAP.has(species.id)).toBe(true);
      expect(species.normalMove.name.trim().length).toBeGreaterThanOrEqual(2);
      expect(species.ultimateMove.name.trim().length).toBeGreaterThanOrEqual(2);
      expect(species.normalMove.name).not.toBe(species.ultimateMove.name);
      expect(VALID_VFX.has(species.normalMove.vfx)).toBe(true);
      expect(VALID_VFX.has(species.ultimateMove.vfx)).toBe(true);
      usedVfx.add(species.normalMove.vfx);
      usedVfx.add(species.ultimateMove.vfx);
    }

    // 確認 17 種特效風格皆有角色實際使用
    expect(usedVfx.size).toBe(VALID_VFX.size);
  });
});
