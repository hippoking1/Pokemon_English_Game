export type PokemonType =
  | 'normal'
  | 'fire'
  | 'water'
  | 'grass'
  | 'electric'
  | 'ice'
  | 'fighting'
  | 'poison'
  | 'ground'
  | 'flying'
  | 'psychic'
  | 'bug'
  | 'rock'
  | 'ghost'
  | 'dragon';

export type QuestionMode =
  | 'en-to-zh'
  | 'zh-to-en'
  | 'listening'
  | 'spelling'
  | 'cloze'
  | 'grammar';

export type ItemId =
  | 'pokeball'
  | 'greatball'
  | 'ultraball'
  | 'potion'
  | 'hint_card'
  | 'energy_drink';

export type BattleMode = 'adventure' | 'gym' | 'evolution' | 'arena' | 'review';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface PokemonSpecies {
  readonly id: string; // e.g. 'pkmn-025'
  readonly dexNumber: number; // 1..150
  readonly name: string;
  readonly enName: string;
  readonly type: PokemonType;
  readonly levelTier: number; // 1..10
  readonly baseHp: number;
  readonly baseAtk: number;
  readonly baseDef: number;
  readonly sprite: string;
  readonly evolvesTo?: string | readonly string[]; // 支援伊布多分支
}

export interface GymLeader {
  readonly levelTier: number; // 1..10
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly badgeName: string;
  readonly type: PokemonType;
  readonly acePokemonId: string;
  readonly rewardCoins: number;
  readonly rewardXp: number;
}

export interface VocabEntry {
  readonly id: string;
  readonly word: string;
  readonly phonetic: string;
  readonly partOfSpeech: string;
  readonly translation: string;
  readonly answer: string; // 簡短精準的標準中文選項
  readonly example: string;
  readonly exampleTranslation: string;
  readonly distractors?: readonly string[];
  readonly tags?: readonly string[];
}

export interface QuestionPack {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly levelTier: number; // 1..10
  readonly isBuiltin: boolean;
  readonly enabled: boolean;
  readonly author?: string;
  readonly createdAt: string;
  readonly entries: readonly VocabEntry[];
}

export interface RenderedQuestion {
  readonly id: string;
  readonly sourceWordId: string;
  readonly mode: QuestionMode;
  readonly levelTier: number;
  readonly prompt: string;
  readonly headline: string;
  readonly phonetic?: string;
  readonly subtext?: string;
  readonly speakText?: string;
  readonly options?: readonly string[];
  readonly optionHints?: Readonly<Record<string, string>>;
  readonly answer: string;
  readonly spellingLetters?: readonly string[];
  readonly spellingHint?: string;
  readonly explanation: string;
  readonly example?: string;
  readonly exampleTranslation?: string;
}

export interface WordMastery {
  readonly wordId: string;
  readonly box: number; // 0..5 Leitner box
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly lastSeenAt: number;
  readonly nextReviewAt: number;
}

export interface PokemonTrainingStats {
  hp: number;
  atk: number;
  def: number;
}

export interface DailyQuest {
  readonly id: string;
  readonly title: string;
  readonly target: number;
  progress: number;
  readonly rewardCoins: number;
  claimed: boolean;
}

export interface BattleHistoryEntry {
  readonly opponentName: string;
  readonly opponentLevel: number;
  readonly opponentAceId: string;
  readonly result: 'win' | 'loss';
  readonly date: string;
}

export interface TrainerSettings {
  playTimeLimitMin: number;
  soundEnabled: boolean;
  autoAdvanceOnCorrect: boolean;
  speechRate: number; // 0.75 | 0.9 | 1.05
  theme: ThemePreference;
  disabledPackIds: string[];
}

export interface TrainerProfile {
  readonly uid: string;
  username: string;
  starterId: string; // 'pkmn-025' | 'pkmn-004' | 'pkmn-001' | 'pkmn-007'
  activePokemonId: string;
  level: number;
  xp: number;
  coins: number;
  difficultyLevel: number; // 1..10
  difficultyScore: number; // 0..100
  capturedPokemons: Record<string, number>;
  pokemonTraining: Record<string, PokemonTrainingStats>;
  items: Record<ItemId, number>;
  badges: number[]; // 通關的道館 levelTier 陣列
  lastPlayedDate: string; // YYYY-MM-DD
  todayPlaySeconds: number;
  todayCorrect: number;
  todayTotal: number;
  energyLeftSeconds: number;
  pvpWins: number;
  pvpLosses: number;
  battleHistory: BattleHistoryEntry[];
  masteryMap: Record<string, WordMastery>;
  dailyQuests: DailyQuest[];
  settings: TrainerSettings;
  updatedAt: number;
}

export interface PublicTrainerSummary {
  readonly uid: string;
  readonly username: string;
  readonly level: number;
  readonly xp: number;
  readonly pvpWins: number;
  readonly pvpLosses: number;
  readonly capturedUnique: number;
  readonly capturedTotal: number;
  readonly badgesCount: number;
  readonly acePokemonId: string;
  readonly aceTraining: PokemonTrainingStats;
  readonly updatedAt: number;
}
