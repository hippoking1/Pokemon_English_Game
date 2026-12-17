export type DevicePlatform =
  | 'ios'
  | 'ipados'
  | 'android'
  | 'desktop-safari'
  | 'desktop';

export type InstallState = 'installed' | 'prompt-ready' | 'manual-guide';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'updating'
  | 'update-available'
  | 'up-to-date'
  | 'offline';

export interface RemoteVersionInfo {
  readonly version: string;
  readonly buildId: string;
  readonly builtAt?: string;
}

export interface PwaSnapshot {
  readonly currentVersion: string;
  readonly currentBuildId: string;
  readonly currentBuiltAt: string;
  readonly remoteVersion: RemoteVersionInfo | null;
  readonly platform: DevicePlatform;
  readonly isInAppBrowser: boolean;
  readonly isStandalone: boolean;
  readonly installState: InstallState;
  readonly updateStatus: UpdateStatus;
  readonly lastCheckedAt: string | null;
}

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: readonly string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaManagerOptions {
  readonly currentVersion?: string;
  readonly currentBuildId?: string;
  readonly currentBuiltAt?: string;
  readonly baseUrl?: string;
  readonly isDev?: boolean;
  readonly fetchFn?: typeof fetch;
  readonly reloadFn?: () => void;
  readonly resumeCheckCooldownMs?: number;
}

type SnapshotListener = (snapshot: PwaSnapshot) => void;

const RELOAD_GUARD_KEY = 'pokeenglish_reloaded_build';
const SHELL_CACHE_PREFIX = 'pokeenglish-shell-';

function safeGlobal(name: '__APP_VERSION__' | '__APP_BUILD_ID__' | '__APP_BUILT_AT__', fallback: string): string {
  try {
    if (name === '__APP_VERSION__' && typeof __APP_VERSION__ === 'string') return __APP_VERSION__;
    if (name === '__APP_BUILD_ID__' && typeof __APP_BUILD_ID__ === 'string') return __APP_BUILD_ID__;
    if (name === '__APP_BUILT_AT__' && typeof __APP_BUILT_AT__ === 'string') return __APP_BUILT_AT__;
  } catch {
    // ignore in non-Vite test environments
  }
  return fallback;
}

export function detectDevicePlatform(
  nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator,
): { platform: DevicePlatform; isInAppBrowser: boolean } {
  const ua = nav.userAgent || '';
  const navPlatform = nav.platform || '';
  const touchPoints = nav.maxTouchPoints ?? 0;

  const isIPad =
    /iPad/i.test(ua) || (navPlatform === 'MacIntel' && touchPoints > 1);
  const isIPhoneOrPod = /iPhone|iPod/i.test(ua);

  if (isIPad || isIPhoneOrPod) {
    // On iOS/iPadOS only Safari natively supports "Add to Home Screen" smoothly
    // (Chrome/Edge/Firefox on iOS use CriOS/EdgiOS/FxiOS; in-app browsers use FBAN/Line/etc.)
    const isNonSafariIos =
      /CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua) ||
      !/Safari/i.test(ua);
    return {
      platform: isIPad ? 'ipados' : 'ios',
      isInAppBrowser: isNonSafariIos,
    };
  }

  if (/Android/i.test(ua)) {
    const isInApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|wv\)/i.test(ua);
    return { platform: 'android', isInAppBrowser: isInApp };
  }

  if (
    /Macintosh/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|Chromium|Edg|OPR|Firefox/i.test(ua)
  ) {
    return { platform: 'desktop-safari', isInAppBrowser: false };
  }

  return { platform: 'desktop', isInAppBrowser: false };
}

export function detectStandaloneMode(
  win: Window = window,
  nav: Navigator = navigator,
): boolean {
  try {
    if (win.matchMedia?.('(display-mode: standalone)').matches) return true;
    if (win.matchMedia?.('(display-mode: window-controls-overlay)').matches) return true;
    if ((nav as Navigator & { standalone?: boolean }).standalone === true) return true;
  } catch {
    // ignore
  }
  return false;
}

function normalizeBaseUrl(raw?: string): string {
  const base = raw ?? import.meta.env.BASE_URL ?? './';
  return base.endsWith('/') ? base : `${base}/`;
}

export class PwaManager {
  private readonly currentVersion: string;
  private readonly currentBuildId: string;
  private readonly currentBuiltAt: string;
  private readonly baseUrl: string;
  private readonly isDev: boolean;
  private readonly fetchFn: typeof fetch;
  private readonly reloadFn: () => void;
  private readonly resumeCheckCooldownMs: number;

  private initialized = false;
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private swRegisterPromise: Promise<ServiceWorkerRegistration | null> | null = null;
  private isStandalone = false;
  private platform: DevicePlatform = 'desktop';
  private isInAppBrowser = false;
  private updateStatus: UpdateStatus = 'idle';
  private remoteVersion: RemoteVersionInfo | null = null;
  private lastCheckedAt: string | null = null;
  private lastCheckEpochMs = 0;
  private isApplyingUpdate = false;
  private readonly listeners = new Set<SnapshotListener>();

  constructor(options: PwaManagerOptions = {}) {
    this.currentVersion = options.currentVersion ?? safeGlobal('__APP_VERSION__', '2.0.0');
    this.currentBuildId = options.currentBuildId ?? safeGlobal('__APP_BUILD_ID__', 'dev-local');
    this.currentBuiltAt = options.currentBuiltAt ?? safeGlobal('__APP_BUILT_AT__', '');
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.isDev = options.isDev ?? Boolean(import.meta.env.DEV);
    this.fetchFn = options.fetchFn ?? ((input, init) => fetch(input, init));
    this.reloadFn = options.reloadFn ?? (() => window.location.reload());
    this.resumeCheckCooldownMs = options.resumeCheckCooldownMs ?? 30_000;

    if (typeof navigator !== 'undefined' && typeof window !== 'undefined') {
      const detected = detectDevicePlatform(navigator);
      this.platform = detected.platform;
      this.isInAppBrowser = detected.isInAppBrowser;
      this.isStandalone = detectStandaloneMode(window, navigator);
    }
  }

  getSnapshot(): PwaSnapshot {
    const installState: InstallState = this.isStandalone
      ? 'installed'
      : this.deferredPrompt
        ? 'prompt-ready'
        : 'manual-guide';

    return {
      currentVersion: this.currentVersion,
      currentBuildId: this.currentBuildId,
      currentBuiltAt: this.currentBuiltAt,
      remoteVersion: this.remoteVersion,
      platform: this.platform,
      isInAppBrowser: this.isInAppBrowser,
      isStandalone: this.isStandalone,
      installState,
      updateStatus: this.updateStatus,
      lastCheckedAt: this.lastCheckedAt,
    };
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    const detected = detectDevicePlatform(navigator);
    this.platform = detected.platform;
    this.isInAppBrowser = detected.isInAppBrowser;
    this.isStandalone = detectStandaloneMode(window, navigator);

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.emit();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.isStandalone = true;
      this.emit();
    });

    const displayModeMq = window.matchMedia?.('(display-mode: standalone)');
    displayModeMq?.addEventListener?.('change', (e) => {
      this.isStandalone = e.matches || detectStandaloneMode(window, navigator);
      if (this.isStandalone) {
        this.deferredPrompt = null;
      }
      this.emit();
    });

    // Warm-resume check (e.g., reopening an installed PWA from iOS/Android/Desktop background)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void this.checkForUpdatesThrottled();
      }
    });

    window.addEventListener('pageshow', (event) => {
      if (event.persisted) {
        void this.checkForUpdatesThrottled();
      }
    });

    window.addEventListener('online', () => {
      void this.checkForUpdatesThrottled();
    });

    this.swRegisterPromise = this.registerServiceWorker();
  }

  private async ensureSwRegistration(timeoutMs: number): Promise<ServiceWorkerRegistration | null> {
    if (this.swRegistration) return this.swRegistration;
    if (!this.swRegisterPromise) return null;
    return Promise.race([
      this.swRegisterPromise,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
  }

  private async registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (this.isDev || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return null;
    }

    try {
      const swUrl = `${this.baseUrl}sw.js`;
      const reg = await navigator.serviceWorker.register(swUrl, {
        scope: this.baseUrl,
        updateViaCache: 'none',
      });
      this.swRegistration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        this.updateStatus = 'update-available';
        this.emit();
      }

      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            this.updateStatus = 'update-available';
            this.emit();
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (this.isApplyingUpdate) {
          this.reloadFn();
        }
      });

      return reg;
    } catch {
      return null;
    }
  }

  private async fetchRemoteVersion(timeoutMs: number): Promise<RemoteVersionInfo | null> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

    try {
      const url = `${this.baseUrl}version.json?t=${Date.now()}`;
      const res = await this.fetchFn(url, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
        signal: controller?.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Partial<RemoteVersionInfo>;
      if (typeof data.buildId !== 'string' || !data.buildId) return null;
      return {
        version: typeof data.version === 'string' && data.version ? data.version : this.currentVersion,
        buildId: data.buildId,
        builtAt: typeof data.builtAt === 'string' ? data.builtAt : undefined,
      };
    } catch {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private async checkForUpdatesThrottled(): Promise<void> {
    if (Date.now() - this.lastCheckEpochMs < this.resumeCheckCooldownMs) {
      return;
    }
    await this.checkForUpdates();
  }

  /**
   * 每次冷啟動時優先執行：在進入主畫面之前確認是否已有最新版本，
   * 若偵測到新版則先清除舊快取並立即切換至最新版（附防無限重載保護）。
   */
  async checkAndApplyStartupUpdate(options?: {
    timeoutMs?: number;
    onStatus?: (message: string) => void;
  }): Promise<'reloading' | 'up-to-date' | 'offline' | 'update-available'> {
    const timeoutMs = options?.timeoutMs ?? 2500;
    this.updateStatus = 'checking';
    this.emit();
    options?.onStatus?.('正在優先確認最新版本…');

    const [remote, reg] = await Promise.all([
      this.fetchRemoteVersion(timeoutMs),
      this.ensureSwRegistration(Math.min(timeoutMs, 1000)).then(async (r) => {
        if (r) {
          await r.update().catch(() => undefined);
        }
        return r;
      }),
    ]);

    this.lastCheckEpochMs = Date.now();
    this.lastCheckedAt = new Date(this.lastCheckEpochMs).toISOString();

    const activeReg = reg ?? this.swRegistration;
    const hasWaitingSw = Boolean(
      activeReg?.waiting && navigator.serviceWorker?.controller,
    );
    const hasNewRemoteBuild = Boolean(remote && remote.buildId !== this.currentBuildId);

    if (remote) {
      this.remoteVersion = remote;
    }

    if (hasNewRemoteBuild || hasWaitingSw) {
      const targetKey = remote?.buildId ?? 'sw-waiting';
      const alreadyReloadedFor = this.readReloadGuard();

      if (alreadyReloadedFor === targetKey) {
        // Guard against infinite reload loop if an upstream proxy serves stale index.html
        this.updateStatus = 'update-available';
        this.emit();
        return 'update-available';
      }

      this.writeReloadGuard(targetKey);
      this.updateStatus = 'updating';
      this.emit();
      options?.onStatus?.(
        remote?.version
          ? `發現新版本 v${remote.version}，正在更新…`
          : '發現新版本，正在切換至最新版…',
      );
      await this.applyUpdateAndReload();
      return 'reloading';
    }

    if (remote) {
      if (this.readReloadGuard() === this.currentBuildId) {
        this.clearReloadGuard();
      }
      this.updateStatus = 'up-to-date';
      this.emit();
      return 'up-to-date';
    }

    this.updateStatus = 'offline';
    this.emit();
    return 'offline';
  }

  /**
   * 背景／手動檢查更新（不會中斷正在進行的戰鬥或表單，若有新版會通知 UI 顯示更新橫幅）。
   */
  async checkForUpdates(timeoutMs = 3500): Promise<UpdateStatus> {
    if (this.updateStatus === 'updating') return 'updating';

    this.updateStatus = 'checking';
    this.emit();

    const [remote, reg] = await Promise.all([
      this.fetchRemoteVersion(timeoutMs),
      this.ensureSwRegistration(Math.min(timeoutMs, 1000)).then(async (r) => {
        if (r) {
          await r.update().catch(() => undefined);
        }
        return r;
      }),
    ]);

    this.lastCheckEpochMs = Date.now();
    this.lastCheckedAt = new Date(this.lastCheckEpochMs).toISOString();

    const activeReg = reg ?? this.swRegistration;
    const hasWaitingSw = Boolean(
      activeReg?.waiting && navigator.serviceWorker?.controller,
    );

    if (remote) {
      this.remoteVersion = remote;
      if (remote.buildId !== this.currentBuildId || hasWaitingSw) {
        this.updateStatus = 'update-available';
      } else {
        this.updateStatus = 'up-to-date';
      }
    } else if (hasWaitingSw) {
      this.updateStatus = 'update-available';
    } else {
      this.updateStatus = 'offline';
    }

    this.emit();
    return this.updateStatus;
  }

  async applyUpdateAndReload(): Promise<void> {
    if (this.isApplyingUpdate) return;
    this.isApplyingUpdate = true;
    this.updateStatus = 'updating';
    this.emit();

    // Purge versioned app-shell caches so the reload always fetches fresh index.html
    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key.startsWith(SHELL_CACHE_PREFIX))
            .map((key) => caches.delete(key)),
        );
      }
    } catch {
      // ignore cache cleanup failures
    }

    const waiting = this.swRegistration?.waiting;
    if (waiting && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const waitController = new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, 1200);
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });
      waiting.postMessage({ type: 'SKIP_WAITING' });
      await waitController;
    }

    this.reloadFn();
  }

  async promptInstall(): Promise<'accepted' | 'dismissed' | 'manual-guide'> {
    if (!this.deferredPrompt) {
      return 'manual-guide';
    }

    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    this.emit();

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        this.isStandalone = true;
        this.emit();
      }
      return choice.outcome;
    } catch {
      return 'manual-guide';
    }
  }

  private readReloadGuard(): string | null {
    try {
      return sessionStorage.getItem(RELOAD_GUARD_KEY);
    } catch {
      return null;
    }
  }

  private writeReloadGuard(buildId: string): void {
    try {
      sessionStorage.setItem(RELOAD_GUARD_KEY, buildId);
    } catch {
      // ignore
    }
  }

  private clearReloadGuard(): void {
    try {
      sessionStorage.removeItem(RELOAD_GUARD_KEY);
    } catch {
      // ignore
    }
  }
}

export const pwaManager = new PwaManager();
