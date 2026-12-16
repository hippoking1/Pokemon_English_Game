import type { PokemonType } from '../types/domain';

export type EffectivenessLabel = 'super' | 'neutral' | 'resist';

export interface TypeEffectiveness {
  readonly multiplier: number;
  readonly label: EffectivenessLabel;
  readonly text: string;
}

const SUPER_EFFECTIVE: Readonly<Record<PokemonType, readonly PokemonType[]>> = {
  normal: [],
  fire: ['grass', 'ice', 'bug'],
  water: ['fire', 'ground', 'rock'],
  grass: ['water', 'ground', 'rock'],
  electric: ['water', 'flying'],
  ice: ['grass', 'ground', 'flying', 'dragon'],
  fighting: ['normal', 'ice', 'rock'],
  poison: ['grass'],
  ground: ['fire', 'electric', 'poison', 'rock'],
  flying: ['grass', 'fighting', 'bug'],
  psychic: ['fighting', 'poison'],
  bug: ['grass', 'psychic'],
  rock: ['fire', 'ice', 'flying', 'bug'],
  ghost: ['psychic', 'ghost'],
  dragon: ['dragon'],
};

const RESISTED_BY: Readonly<Record<PokemonType, readonly PokemonType[]>> = {
  normal: ['rock', 'ghost'],
  fire: ['fire', 'water', 'rock', 'dragon'],
  water: ['water', 'grass', 'dragon'],
  grass: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon'],
  electric: ['electric', 'grass', 'ground', 'dragon'],
  ice: ['fire', 'water', 'ice'],
  fighting: ['poison', 'flying', 'psychic', 'bug', 'ghost'],
  poison: ['poison', 'ground', 'rock', 'ghost'],
  ground: ['grass', 'bug', 'flying'],
  flying: ['electric', 'rock'],
  psychic: ['psychic'],
  bug: ['fire', 'fighting', 'poison', 'flying', 'ghost'],
  rock: ['fighting', 'ground'],
  ghost: ['normal'],
  dragon: [],
};

export function getTypeEffectiveness(
  attacker: PokemonType,
  defender: PokemonType,
): TypeEffectiveness {
  if (SUPER_EFFECTIVE[attacker].includes(defender)) {
    return { multiplier: 1.35, label: 'super', text: '效果絕佳' };
  }
  if (RESISTED_BY[attacker].includes(defender)) {
    return { multiplier: 0.78, label: 'resist', text: '效果不太好' };
  }
  return { multiplier: 1.0, label: 'neutral', text: '' };
}
