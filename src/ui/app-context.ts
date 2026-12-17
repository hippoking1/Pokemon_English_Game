import type { DataRepository } from '../storage/repository';
import type {
  BattleMode,
  LanguageId,
  PublicTrainerSummary,
  QuestionPack,
  TrainerProfile,
} from '../types/domain';

export type AppRoute =
  | 'atlas'
  | 'hub'
  | 'beginner'
  | 'battle'
  | 'pokedex'
  | 'arena'
  | 'shop'
  | 'studio'
  | 'settings';

export interface StartBattleRequest {
  mode: BattleMode;
  gymTier?: number;
  opponent?: PublicTrainerSummary;
  evolutionSourceId?: string;
}

export interface AppContext {
  readonly repo: DataRepository;
  getProfile(): TrainerProfile;
  getActiveLanguage(): LanguageId;
  switchLanguage(lang: LanguageId, targetRoute?: AppRoute): Promise<void>;
  getCustomPacks(): QuestionPack[];
  setCustomPacks(packs: QuestionPack[]): void;
  persistProfile(immediate?: boolean): Promise<void>;
  refreshChrome(): void;
  navigate(route: AppRoute): void;
  startBattle(req: StartBattleRequest): void;
  logout(): Promise<void>;
}

export function formatSecondsClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const preloadedUrls = new Set<string>();
export function preloadSprite(url: string): void {
  if (!url || preloadedUrls.has(url)) return;
  preloadedUrls.add(url);
  const img = new Image();
  img.src = url;
}
