import type {
  PublicTrainerSummary,
  QuestionPack,
  TrainerProfile,
} from '../types/domain';
import { FirebaseAdapter, isFirebaseConfigured } from './firebase-adapter';
import { LocalFallbackAdapter } from './local-fallback-adapter';

export interface DataRepository {
  readonly mode: 'firebase' | 'local';
  init(): Promise<void>;
  getCurrentUid(): string | null;
  listLocalTrainerNames(): Promise<string[]>;
  registerWithTrainerName(
    username: string,
    password: string,
    starterId: string,
  ): Promise<TrainerProfile>;
  loginWithTrainerName(
    username: string,
    password: string,
  ): Promise<TrainerProfile>;
  loginWithGoogle(starterId?: string): Promise<TrainerProfile>;
  logout(): Promise<void>;
  getProfile(uid: string): Promise<TrainerProfile | null>;
  saveProfile(profile: TrainerProfile, immediate?: boolean): Promise<void>;
  listLeaderboard(limitCount?: number): Promise<PublicTrainerSummary[]>;
  listOpponents(excludeUid: string): Promise<PublicTrainerSummary[]>;
  listCustomPacks(uid: string): Promise<QuestionPack[]>;
  saveCustomPack(uid: string, pack: QuestionPack): Promise<void>;
  deleteCustomPack(uid: string, packId: string): Promise<void>;
}

export function createRepository(): DataRepository {
  if (isFirebaseConfigured()) {
    return new FirebaseAdapter();
  }
  return new LocalFallbackAdapter();
}
