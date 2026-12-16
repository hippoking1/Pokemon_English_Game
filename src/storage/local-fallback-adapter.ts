import {
  applyDailyResetIfNeeded,
  createInitialTrainerProfile,
  toPublicSummary,
} from '../engine/progression-engine';
import type {
  PublicTrainerSummary,
  QuestionPack,
  TrainerProfile,
} from '../types/domain';
import type { DataRepository } from './repository';

const ACCOUNTS_KEY = 'pokeenglish_v2_accounts';
const SESSION_KEY = 'pokeenglish_v2_session_uid';
const PACKS_KEY_PREFIX = 'pokeenglish_v2_packs_';

interface StoredLocalAccount {
  uid: string;
  usernameLower: string;
  passwordHash: string;
  profile: TrainerProfile;
}

const BUILTIN_NPC_OPPONENTS: readonly PublicTrainerSummary[] = [
  {
    uid: 'npc-red',
    username: '赤紅 (模擬對手)',
    level: 8,
    xp: 65,
    pvpWins: 18,
    pvpLosses: 3,
    capturedUnique: 46,
    capturedTotal: 78,
    badgesCount: 7,
    acePokemonId: 'pkmn-006',
    aceTraining: { hp: 3, atk: 4, def: 2 },
    updatedAt: Date.now(),
  },
  {
    uid: 'npc-misty',
    username: '小霞 (模擬對手)',
    level: 4,
    xp: 40,
    pvpWins: 7,
    pvpLosses: 2,
    capturedUnique: 22,
    capturedTotal: 34,
    badgesCount: 3,
    acePokemonId: 'pkmn-121',
    aceTraining: { hp: 2, atk: 2, def: 1 },
    updatedAt: Date.now(),
  },
  {
    uid: 'npc-brock',
    username: '小剛 (模擬對手)',
    level: 2,
    xp: 20,
    pvpWins: 3,
    pvpLosses: 2,
    capturedUnique: 12,
    capturedTotal: 19,
    badgesCount: 1,
    acePokemonId: 'pkmn-095',
    aceTraining: { hp: 1, atk: 1, def: 2 },
    updatedAt: Date.now(),
  },
  {
    uid: 'npc-erika',
    username: '莉佳 (模擬對手)',
    level: 5,
    xp: 80,
    pvpWins: 10,
    pvpLosses: 4,
    capturedUnique: 31,
    capturedTotal: 49,
    badgesCount: 4,
    acePokemonId: 'pkmn-003',
    aceTraining: { hp: 2, atk: 2, def: 2 },
    updatedAt: Date.now(),
  },
  {
    uid: 'npc-lance',
    username: '阿渡 (模擬對手)',
    level: 10,
    xp: 90,
    pvpWins: 25,
    pvpLosses: 2,
    capturedUnique: 82,
    capturedTotal: 135,
    badgesCount: 9,
    acePokemonId: 'pkmn-149',
    aceTraining: { hp: 4, atk: 5, def: 3 },
    updatedAt: Date.now(),
  },
];

async function hashPassword(password: string, salt: string): Promise<string> {
  const text = `pe2-salt:${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(text),
    );
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // 非安全環境下的簡易備援雜湊（絕不存明文）
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

export class LocalFallbackAdapter implements DataRepository {
  readonly mode = 'local' as const;
  private currentUid: string | null = null;

  async init(): Promise<void> {
    this.currentUid = localStorage.getItem(SESSION_KEY);
  }

  getCurrentUid(): string | null {
    return this.currentUid;
  }

  private readAccounts(): StoredLocalAccount[] {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as StoredLocalAccount[]) : [];
    } catch {
      return [];
    }
  }

  private writeAccounts(accounts: StoredLocalAccount[]): void {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  }

  async listLocalTrainerNames(): Promise<string[]> {
    return this.readAccounts().map((a) => a.profile.username);
  }

  async registerWithTrainerName(
    username: string,
    password: string,
    starterId: string,
  ): Promise<TrainerProfile> {
    const cleanName = username.trim();
    if (!cleanName || cleanName.length > 14) {
      throw new Error('訓練家名稱需為 1 至 14 個字元。');
    }
    if (password.trim().length < 4) {
      throw new Error('密碼至少需 4 個字元。');
    }

    const accounts = this.readAccounts();
    const lower = cleanName.toLowerCase();
    if (accounts.some((a) => a.usernameLower === lower)) {
      throw new Error('此訓練家名稱已被註冊，請改用登入或更換名稱。');
    }

    const uid = `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const passwordHash = await hashPassword(password.trim(), lower);
    const profile = createInitialTrainerProfile(uid, cleanName, starterId);

    accounts.push({ uid, usernameLower: lower, passwordHash, profile });
    this.writeAccounts(accounts);
    this.currentUid = uid;
    localStorage.setItem(SESSION_KEY, uid);
    return profile;
  }

  async loginWithTrainerName(
    username: string,
    password: string,
  ): Promise<TrainerProfile> {
    const cleanName = username.trim();
    const accounts = this.readAccounts();
    const account = accounts.find(
      (a) => a.usernameLower === cleanName.toLowerCase(),
    );
    if (!account) {
      throw new Error('找不到此訓練家帳號，請確認名稱或先建立新訓練家。');
    }

    const candidateHash = await hashPassword(
      password.trim(),
      account.usernameLower,
    );
    if (candidateHash !== account.passwordHash) {
      throw new Error('密碼不正確，請重新輸入。');
    }

    applyDailyResetIfNeeded(account.profile);
    this.writeAccounts(accounts);
    this.currentUid = account.uid;
    localStorage.setItem(SESSION_KEY, account.uid);
    return structuredClone(account.profile);
  }

  async loginWithGoogle(starterId: string = 'pkmn-025'): Promise<TrainerProfile> {
    // 未設定 Firebase 時提供一鍵訪客體驗帳號
    const accounts = this.readAccounts();
    const existing = accounts.find((a) => a.uid === 'local-guest');
    if (existing) {
      applyDailyResetIfNeeded(existing.profile);
      this.writeAccounts(accounts);
      this.currentUid = existing.uid;
      localStorage.setItem(SESSION_KEY, existing.uid);
      return structuredClone(existing.profile);
    }

    const profile = createInitialTrainerProfile(
      'local-guest',
      '體驗訓練家',
      starterId,
    );
    accounts.push({
      uid: 'local-guest',
      usernameLower: '體驗訓練家',
      passwordHash: '',
      profile,
    });
    this.writeAccounts(accounts);
    this.currentUid = 'local-guest';
    localStorage.setItem(SESSION_KEY, 'local-guest');
    return structuredClone(profile);
  }

  async logout(): Promise<void> {
    this.currentUid = null;
    localStorage.removeItem(SESSION_KEY);
  }

  async getProfile(uid: string): Promise<TrainerProfile | null> {
    const accounts = this.readAccounts();
    const acc = accounts.find((a) => a.uid === uid);
    if (!acc) return null;
    if (applyDailyResetIfNeeded(acc.profile)) {
      this.writeAccounts(accounts);
    }
    return structuredClone(acc.profile);
  }

  async saveProfile(profile: TrainerProfile): Promise<void> {
    const accounts = this.readAccounts();
    const idx = accounts.findIndex((a) => a.uid === profile.uid);
    if (idx !== -1) {
      accounts[idx]!.profile = structuredClone({
        ...profile,
        updatedAt: Date.now(),
      });
      this.writeAccounts(accounts);
    }
  }

  async listLeaderboard(limitCount: number = 25): Promise<PublicTrainerSummary[]> {
    const localSummaries = this.readAccounts().map((a) =>
      toPublicSummary(a.profile),
    );
    const merged = [...localSummaries, ...BUILTIN_NPC_OPPONENTS];
    merged.sort(
      (a, b) =>
        b.level - a.level ||
        b.pvpWins - a.pvpWins ||
        b.capturedUnique - a.capturedUnique,
    );
    return merged.slice(0, limitCount);
  }

  async listOpponents(excludeUid: string): Promise<PublicTrainerSummary[]> {
    const all = await this.listLeaderboard(30);
    return all.filter((t) => t.uid !== excludeUid);
  }

  async listCustomPacks(uid: string): Promise<QuestionPack[]> {
    try {
      const raw = localStorage.getItem(`${PACKS_KEY_PREFIX}${uid}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as QuestionPack[]) : [];
    } catch {
      return [];
    }
  }

  async saveCustomPack(uid: string, pack: QuestionPack): Promise<void> {
    const packs = await this.listCustomPacks(uid);
    const idx = packs.findIndex((p) => p.id === pack.id);
    if (idx !== -1) packs[idx] = pack;
    else packs.unshift(pack);
    localStorage.setItem(`${PACKS_KEY_PREFIX}${uid}`, JSON.stringify(packs));
  }

  async deleteCustomPack(uid: string, packId: string): Promise<void> {
    const packs = await this.listCustomPacks(uid);
    const next = packs.filter((p) => p.id !== packId);
    localStorage.setItem(`${PACKS_KEY_PREFIX}${uid}`, JSON.stringify(next));
  }
}
