import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  limit,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  applyDailyResetIfNeeded,
  createInitialTrainerProfile,
  migrateTrainerProfile,
  toPublicSummary,
} from '../engine/progression-engine';
import type {
  PublicTrainerSummary,
  QuestionPack,
  TrainerProfile,
} from '../types/domain';
import type { DataRepository } from './repository';

function getFirebaseEnvConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() ?? '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() ?? '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() ?? '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ?? '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ?? '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() ?? '',
  };
}

export function isFirebaseConfigured(): boolean {
  const cfg = getFirebaseEnvConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.appId);
}

/**
 * 將任意訓練家名稱（含中文）安全編碼成合法且穩定的 Firebase Auth 虛擬 Email，
 * 讓學生免註冊信箱也能享受 Firebase Auth 加密驗證與 Firestore Security Rules。
 */
async function trainerNameToAuthEmail(username: string): Promise<string> {
  const normalized = username.trim().toLowerCase();
  const data = new TextEncoder().encode(`poke-english-v2:${normalized}`);
  const hashBuf = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 20);
  return `t_${hex}@trainer.pokeenglish.local`;
}

/**
 * 若使用者輸入 4~5 碼簡易 PIN，自動附加固定領域前綴以滿足 Firebase Auth 6 字元下限
 */
function normalizeAuthPassword(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.length < 6 ? `PE2#${trimmed}` : trimmed;
}

export class FirebaseAdapter implements DataRepository {
  readonly mode = 'firebase' as const;
  private app: FirebaseApp | null = null;
  private auth: Auth | null = null;
  private db: Firestore | null = null;
  private currentUid: string | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingProfile: TrainerProfile | null = null;

  async init(): Promise<void> {
    if (this.app) return;
    const cfg = getFirebaseEnvConfig();
    this.app = initializeApp(cfg);
    this.auth = getAuth(this.app);
    this.db = initializeFirestore(this.app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });

    await new Promise<void>((resolve) => {
      const unsub = onAuthStateChanged(this.auth!, (user) => {
        this.currentUid = user?.uid ?? null;
        unsub();
        resolve();
      });
    });
  }

  getCurrentUid(): string | null {
    return this.currentUid;
  }

  async listLocalTrainerNames(): Promise<string[]> {
    // 雲端模式下回傳最近曾在本機登入的名稱方便快速輸入，不暴露他人帳號清單
    try {
      const raw = localStorage.getItem('pokeenglish_recent_names');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : [];
    } catch {
      return [];
    }
  }

  private rememberRecentName(name: string): void {
    try {
      const raw = localStorage.getItem('pokeenglish_recent_names');
      const prev: string[] = raw ? JSON.parse(raw) : [];
      const next = [name, ...prev.filter((n) => n !== name)].slice(0, 6);
      localStorage.setItem('pokeenglish_recent_names', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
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

    const email = await trainerNameToAuthEmail(cleanName);
    const cred = await createUserWithEmailAndPassword(
      this.auth!,
      email,
      normalizeAuthPassword(password),
    );
    this.currentUid = cred.user.uid;
    const profile = createInitialTrainerProfile(cred.user.uid, cleanName, starterId);
    await this.saveProfile(profile, true);
    this.rememberRecentName(cleanName);
    return profile;
  }

  async loginWithTrainerName(
    username: string,
    password: string,
  ): Promise<TrainerProfile> {
    const cleanName = username.trim();
    if (!cleanName) throw new Error('請輸入訓練家名稱。');
    if (!password.trim()) throw new Error('請輸入密碼。');

    const email = await trainerNameToAuthEmail(cleanName);
    const cred = await signInWithEmailAndPassword(
      this.auth!,
      email,
      normalizeAuthPassword(password),
    );
    this.currentUid = cred.user.uid;
    let profile = await this.getProfile(cred.user.uid);
    if (!profile) {
      profile = createInitialTrainerProfile(cred.user.uid, cleanName, 'pkmn-025');
      await this.saveProfile(profile, true);
    } else if (applyDailyResetIfNeeded(profile)) {
      await this.saveProfile(profile, true);
    }
    this.rememberRecentName(profile.username);
    return profile;
  }

  async loginWithGoogle(starterId: string = 'pkmn-025'): Promise<TrainerProfile> {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(this.auth!, provider);
    this.currentUid = cred.user.uid;
    let profile = await this.getProfile(cred.user.uid);
    if (!profile) {
      const displayName = (cred.user.displayName || '訓練家').slice(0, 14);
      profile = createInitialTrainerProfile(cred.user.uid, displayName, starterId);
      await this.saveProfile(profile, true);
    } else if (applyDailyResetIfNeeded(profile)) {
      await this.saveProfile(profile, true);
    }
    return profile;
  }

  async logout(): Promise<void> {
    if (this.pendingProfile) {
      await this.flushPendingSave();
    }
    if (this.auth) {
      await signOut(this.auth);
    }
    this.currentUid = null;
  }

  async getProfile(uid: string): Promise<TrainerProfile | null> {
    const ref = doc(this.db!, 'trainers', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = migrateTrainerProfile(snap.data() as TrainerProfile);
    if (applyDailyResetIfNeeded(data)) {
      await this.saveProfile(data, true);
    }
    return data;
  }

  async saveProfile(
    profile: TrainerProfile,
    immediate: boolean = false,
  ): Promise<void> {
    profile.updatedAt = Date.now();
    this.pendingProfile = profile;

    if (this.pendingTimer) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }

    if (immediate) {
      await this.flushPendingSave();
      return;
    }

    this.pendingTimer = setTimeout(() => {
      void this.flushPendingSave();
    }, 1800);
  }

  private async flushPendingSave(): Promise<void> {
    const profile = this.pendingProfile;
    if (!profile || !this.db) return;
    this.pendingProfile = null;
    const trainerRef = doc(this.db, 'trainers', profile.uid);
    const publicRef = doc(this.db, 'publicProfiles', profile.uid);
    await Promise.all([
      setDoc(trainerRef, profile, { merge: true }),
      setDoc(publicRef, toPublicSummary(profile), { merge: true }),
    ]);
  }

  async listLeaderboard(limitCount: number = 25): Promise<PublicTrainerSummary[]> {
    const colRef = collection(this.db!, 'publicProfiles');
    let docs: PublicTrainerSummary[] = [];

    try {
      // 僅使用單欄位 orderBy，避免 Firestore 要求手動建立 Composite Index 導致查詢失敗
      const q = query(colRef, orderBy('level', 'desc'), limit(Math.max(limitCount, 50)));
      const snap = await getDocs(q);
      docs = snap.docs.map((d) => d.data() as PublicTrainerSummary);
    } catch (err) {
      console.warn('[Firestore] Indexed leaderboard query fallback:', err);
      const snap = await getDocs(query(colRef, limit(50)));
      docs = snap.docs.map((d) => d.data() as PublicTrainerSummary);
    }

    docs.sort(
      (a, b) =>
        (b.level ?? 0) - (a.level ?? 0) ||
        (b.pvpWins ?? 0) - (a.pvpWins ?? 0) ||
        (b.capturedUnique ?? 0) - (a.capturedUnique ?? 0),
    );
    return docs.slice(0, limitCount);
  }

  async listOpponents(excludeUid: string): Promise<PublicTrainerSummary[]> {
    const all = await this.listLeaderboard(30);
    return all.filter((item) => item.uid !== excludeUid);
  }

  async listCustomPacks(uid: string): Promise<QuestionPack[]> {
    const [personalSnap, sharedSnap] = await Promise.all([
      getDocs(collection(this.db!, 'trainers', uid, 'customPacks')),
      getDocs(collection(this.db!, 'sharedPacks')),
    ]);
    const personal = personalSnap.docs.map((d) => d.data() as QuestionPack);
    const shared = sharedSnap.docs.map((d) => d.data() as QuestionPack);
    return [...personal, ...shared];
  }

  async saveCustomPack(uid: string, pack: QuestionPack): Promise<void> {
    const ref = doc(this.db!, 'trainers', uid, 'customPacks', pack.id);
    await setDoc(ref, pack);
  }

  async deleteCustomPack(uid: string, packId: string): Promise<void> {
    const ref = doc(this.db!, 'trainers', uid, 'customPacks', packId);
    await deleteDoc(ref);
  }
}
