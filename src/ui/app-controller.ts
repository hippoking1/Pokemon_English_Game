import { SoundEngine } from '../audio/sound-engine';
import { getPokemonById } from '../data/pokemon';
import {
  getActiveLanguageProgress,
  migrateTrainerProfile,
  switchActiveLanguage,
} from '../engine/progression-engine';
import {
  getLanguageModule,
  preloadLanguageResources,
} from '../languages/registry';
import { pwaManager } from '../pwa/pwa-manager';
import { triggerInstallFlow } from '../pwa/pwa-ui';
import type { DataRepository } from '../storage/repository';
import type { LanguageId, QuestionPack, TrainerProfile } from '../types/domain';
import { AnimationDirector } from './animation-director';
import {
  formatSecondsClock,
  type AppContext,
  type AppRoute,
  type StartBattleRequest,
} from './app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from './feedback';
import { renderArenaScreen } from './screens/arena-screen';
import { renderAuthScreen } from './screens/auth-screen';
import { mountBattleScreen } from './screens/battle-screen';
import { mountBeginnerHallScreen } from './screens/beginner-hall-screen';
import { renderHubScreen } from './screens/hub-screen';
import { mountLanguageAtlasScreen } from './screens/language-atlas-screen';
import { renderPokedexScreen } from './screens/pokedex-screen';
import { renderSettingsScreen } from './screens/settings-screen';
import { renderShopScreen } from './screens/shop-screen';
import { renderStudioScreen } from './screens/studio-screen';
import { applyTheme, getEffectiveTheme, toggleQuickTheme } from './theme-manager';

interface NavItem {
  readonly route: AppRoute;
  readonly label: string;
  readonly icon: string;
  readonly mobile?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { route: 'atlas', label: '語言星系', icon: 'globe', mobile: true },
  { route: 'hub', label: '冒險總部', icon: 'compass', mobile: true },
  { route: 'beginner', label: '入門殿堂', icon: 'graduation-cap', mobile: true },
  { route: 'pokedex', label: '圖鑑養成', icon: 'book-open', mobile: true },
  { route: 'arena', label: '競技場', icon: 'swords', mobile: false },
  { route: 'shop', label: '商店', icon: 'shopping-bag', mobile: false },
  { route: 'studio', label: '題庫工作坊', icon: 'layers', mobile: false },
  { route: 'settings', label: '設定', icon: 'sliders-horizontal', mobile: true },
];

export class AppController {
  private profile: TrainerProfile | null = null;
  private customPacks: QuestionPack[] = [];
  private unmountCurrentView: (() => void) | null = null;
  private unsubscribeShellPwa: (() => void) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly repo: DataRepository,
  ) {}

  async start(): Promise<void> {
    this.root.innerHTML = `<div class="auth-layout"><div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;"><div class="brand-mark"><span class="brand-dot" aria-hidden="true"></span><span>PokeEnglish</span></div><p id="boot-status-text" style="color:var(--text-secondary);font-size:0.9rem;">正在優先確認最新版本…</p></div></div>`;
    const statusEl = this.root.querySelector<HTMLElement>('#boot-status-text');

    const updateResult = await pwaManager.checkAndApplyStartupUpdate({
      onStatus: (msg) => {
        if (statusEl) statusEl.textContent = msg;
      },
    });
    if (updateResult === 'reloading') {
      return;
    }

    if (statusEl) {
      statusEl.textContent = '正在初始化 PokeEnglish 多語星系…';
    }
    await this.repo.init();
    const uid = this.repo.getCurrentUid();
    if (uid) {
      const loaded = await this.repo.getProfile(uid);
      if (loaded) {
        await this.enterApp(loaded);
        return;
      }
    }
    this.showAuth();
  }

  private showAuth(): void {
    this.cleanupActiveView();
    this.unsubscribeShellPwa?.();
    this.unsubscribeShellPwa = null;
    this.profile = null;
    this.customPacks = [];
    document.documentElement.dataset.lang = 'en';
    renderAuthScreen(this.root, this.repo, (profile) => {
      void this.enterApp(profile);
    });
  }

  private async enterApp(rawProfile: TrainerProfile): Promise<void> {
    const profile = migrateTrainerProfile(rawProfile);
    this.profile = profile;
    const activeLang = profile.activeLanguage || 'en';
    document.documentElement.dataset.lang = activeLang;

    SoundEngine.configure({
      enabled: profile.settings.soundEnabled,
      speechRate: profile.settings.speechRate,
      language: activeLang,
    });
    if (profile.settings.theme) {
      applyTheme(profile.settings.theme);
    }

    await Promise.all([
      preloadLanguageResources(activeLang).catch(() => undefined),
      this.repo
        .listCustomPacks(profile.uid)
        .then((packs) => {
          this.customPacks = packs;
        })
        .catch(() => {
          this.customPacks = [];
        }),
    ]);

    this.renderShell();
    // 新帳號首次登入引導至語言星系挑選第一座星球；老帳號直進上次語言總部
    if (!profile.hasSelectedInitialRealm) {
      this.navigate('atlas');
    } else {
      this.navigate('hub');
    }
  }

  private cleanupActiveView(): void {
    if (this.unmountCurrentView) {
      this.unmountCurrentView();
      this.unmountCurrentView = null;
    }
  }

  private async switchLanguage(
    nextLang: LanguageId,
    targetRoute: AppRoute = 'hub',
  ): Promise<void> {
    if (!this.profile) return;
    const targetMod = getLanguageModule(nextLang);
    const sameLang = this.profile.activeLanguage === nextLang;

    if (sameLang) {
      this.profile.hasSelectedInitialRealm = true;
      await preloadLanguageResources(nextLang);
      await this.repo.saveProfile(this.profile, true);
      this.updateChrome();
      this.navigate(targetRoute);
      return;
    }

    SoundEngine.playWarp();
    await AnimationDirector.playLanguageWarpTransition(targetMod, async () => {
      await preloadLanguageResources(nextLang);
      if (!this.profile) return;
      switchActiveLanguage(this.profile, nextLang);
      document.documentElement.dataset.lang = nextLang;
      SoundEngine.setLanguage(nextLang);
      await this.repo.saveProfile(this.profile, true);
      this.updateChrome();
      this.navigate(targetRoute);
    });
    showToast(`已抵達「${targetMod.realmName}」（${targetMod.examSystem}）`, 'ok', 2400);
  }

  private buildContext(): AppContext {
    return {
      repo: this.repo,
      getProfile: () => this.profile!,
      getActiveLanguage: () => this.profile?.activeLanguage ?? 'en',
      switchLanguage: (lang, targetRoute) => this.switchLanguage(lang, targetRoute),
      getCustomPacks: () => this.customPacks,
      setCustomPacks: (packs) => {
        this.customPacks = packs;
      },
      persistProfile: async (immediate = false) => {
        if (this.profile) {
          await this.repo.saveProfile(this.profile, immediate);
        }
      },
      refreshChrome: () => this.updateChrome(),
      navigate: (route) => this.navigate(route),
      startBattle: (req) => void this.startBattle(req),
      logout: async () => {
        this.cleanupActiveView();
        await this.repo.logout();
        showToast('已安全登出', 'default');
        this.showAuth();
      },
    };
  }

  private renderShell(): void {
    const mobileItems = NAV_ITEMS.filter((i) => i.mobile);
    this.root.innerHTML = `
      <div class="app-shell">
        <aside class="app-sidebar" aria-label="主導覽列">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div class="brand-mark">
              <span class="brand-dot" aria-hidden="true"></span>
              <span>PokeEnglish</span>
            </div>
            <button type="button" id="btn-sidebar-theme" class="btn btn-ghost btn-sm" aria-label="切換亮暗主題">
              ${iconMarkup(getEffectiveTheme() === 'dark' ? 'sun' : 'moon')}
            </button>
          </div>

          <button type="button" id="btn-sidebar-realm" class="realm-pill-btn" title="切換語言星系">
            <span class="realm-pill-dot" id="chrome-realm-dot"></span>
            <span style="min-inline-size:0;flex:1;text-align:left;">
              <span id="chrome-realm-name" style="display:block;font-weight:600;font-size:0.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">關都英語星</span>
              <span id="chrome-realm-exam" class="mono" style="display:block;font-size:0.7rem;color:var(--text-muted);">MOE · 學測 · 多益</span>
            </span>
            ${iconMarkup('repeat')}
          </button>

          <div class="sidebar-trainer-card">
            <div class="sidebar-trainer-top">
              <img id="chrome-avatar" class="sidebar-avatar" alt="現役夥伴" />
              <div style="min-inline-size:0;flex:1;">
                <div id="chrome-username" style="font-weight:500;font-size:0.9375rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
                <div style="display:flex;gap:8px;font-size:0.78rem;color:var(--text-secondary);" class="mono">
                  <span id="chrome-level">EN Lv.1</span>
                  <span id="chrome-coins">0 金幣</span>
                </div>
              </div>
            </div>
            <div class="progress-track">
              <div id="chrome-xp-bar" class="progress-fill" style="width:0%"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);" class="mono">
              <span id="chrome-xp-text">獨立 XP 0/100</span>
              <span id="chrome-energy">15:00</span>
            </div>
          </div>

          <nav class="sidebar-nav">
            ${NAV_ITEMS.map(
              (item) => `
                <button type="button" class="sidebar-nav-btn" data-nav-route="${item.route}">
                  ${iconMarkup(item.icon)}
                  <span>${item.label}</span>
                </button>
              `,
            ).join('')}
          </nav>

          <div class="sidebar-footer">
            <div style="display:flex;align-items:center;gap:8px;font-size:0.75rem;color:var(--text-muted);padding:0 6px;">
              <span class="sync-dot ${this.repo.mode === 'firebase' ? '' : 'local'}"></span>
              <span>${this.repo.mode === 'firebase' ? 'Firebase 雲端同步' : '本機 Demo 模式'}</span>
            </div>
            <button type="button" id="btn-sidebar-install" class="sidebar-nav-btn">
              ${iconMarkup('download')}
              <span>安裝 App</span>
            </button>
            <button type="button" id="btn-sidebar-logout" class="sidebar-nav-btn">
              ${iconMarkup('log-out')}
              <span>登出</span>
            </button>
          </div>
        </aside>

        <main class="app-main" id="app-main">
          <header class="mobile-topbar" id="mobile-topbar">
            <button type="button" id="btn-mobile-realm" class="mobile-realm-chip" aria-label="切換語言星系">
              <span class="realm-pill-dot" id="mobile-realm-dot"></span>
              <span id="mobile-realm-code" class="mono" style="font-weight:600;">EN</span>
              <span id="mobile-username" style="font-size:0.86rem;font-weight:500;"></span>
            </button>
            <div class="mobile-topbar-metrics mono">
              <span id="mobile-coins">0 金幣</span>
              <button type="button" id="btn-mobile-install" class="btn btn-sm" aria-label="下載安裝 App" title="安裝 App">
                ${iconMarkup('download')}
              </button>
              <button type="button" id="btn-mobile-arena" class="btn btn-sm" aria-label="競技場">
                ${iconMarkup('swords')}
              </button>
              <button type="button" id="btn-mobile-studio" class="btn btn-sm" aria-label="題庫工作坊">
                ${iconMarkup('layers')}
              </button>
              <button type="button" id="btn-mobile-theme" class="btn btn-sm" aria-label="切換亮暗主題">
                ${iconMarkup(getEffectiveTheme() === 'dark' ? 'sun' : 'moon')}
              </button>
            </div>
          </header>

          <div id="view-outlet"></div>
        </main>

        <nav class="bottom-nav" id="bottom-nav" aria-label="行動版導覽列">
          ${mobileItems
            .map(
              (item) => `
                <button type="button" class="bottom-nav-btn" data-nav-route="${item.route}">
                  ${iconMarkup(item.icon)}
                  <span>${item.label}</span>
                </button>
              `,
            )
            .join('')}
        </nav>
      </div>
    `;

    refreshIcons(this.root);
    this.updateChrome();

    this.root.querySelectorAll<HTMLButtonElement>('[data-nav-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const route = btn.dataset.navRoute as AppRoute;
        this.navigate(route);
      });
    });

    const handleThemeToggle = () => {
      const next = toggleQuickTheme();
      if (this.profile) {
        this.profile.settings.theme = next;
        void this.repo.saveProfile(this.profile);
      }
      this.updateThemeIcons();
    };

    this.root.querySelector('#btn-sidebar-realm')?.addEventListener('click', () => {
      this.navigate('atlas');
    });
    this.root.querySelector('#btn-mobile-realm')?.addEventListener('click', () => {
      this.navigate('atlas');
    });
    this.root.querySelector('#btn-sidebar-theme')?.addEventListener('click', handleThemeToggle);
    this.root.querySelector('#btn-mobile-theme')?.addEventListener('click', handleThemeToggle);
    this.root.querySelector('#btn-mobile-arena')?.addEventListener('click', () => {
      this.navigate('arena');
    });
    this.root.querySelector('#btn-mobile-studio')?.addEventListener('click', () => {
      this.navigate('studio');
    });
    this.root.querySelector('#btn-sidebar-install')?.addEventListener('click', () => {
      void triggerInstallFlow(pwaManager);
    });
    this.root.querySelector('#btn-mobile-install')?.addEventListener('click', () => {
      void triggerInstallFlow(pwaManager);
    });
    this.root.querySelector('#btn-sidebar-logout')?.addEventListener('click', () => {
      void this.buildContext().logout();
    });

    this.unsubscribeShellPwa?.();
    this.syncShellInstallButtons();
    this.unsubscribeShellPwa = pwaManager.subscribe(() => {
      this.syncShellInstallButtons();
    });
  }

  private syncShellInstallButtons(): void {
    const snap = pwaManager.getSnapshot();
    const hideInstall = snap.isStandalone;
    this.root
      .querySelector('#btn-sidebar-install')
      ?.classList.toggle('pwa-install-btn-hidden', hideInstall);
    this.root
      .querySelector('#btn-mobile-install')
      ?.classList.toggle('pwa-install-btn-hidden', hideInstall);
  }

  private updateThemeIcons(): void {
    const iconName = getEffectiveTheme() === 'dark' ? 'sun' : 'moon';
    const sideBtn = this.root.querySelector('#btn-sidebar-theme');
    const mobBtn = this.root.querySelector('#btn-mobile-theme');
    if (sideBtn) sideBtn.innerHTML = iconMarkup(iconName);
    if (mobBtn) mobBtn.innerHTML = iconMarkup(iconName);
    refreshIcons(this.root);
  }

  private updateChrome(): void {
    if (!this.profile) return;
    const lang = this.profile.activeLanguage || 'en';
    const langMod = getLanguageModule(lang);
    const lp = getActiveLanguageProgress(this.profile, lang);

    const activeSpecies =
      getPokemonById(this.profile.activePokemonId) ??
      getPokemonById(this.profile.starterId)!;

    const avatar = this.root.querySelector<HTMLImageElement>('#chrome-avatar');
    const nameEl = this.root.querySelector('#chrome-username');
    const mobName = this.root.querySelector('#mobile-username');
    const lvlEl = this.root.querySelector('#chrome-level');
    const coinsEl = this.root.querySelector('#chrome-coins');
    const mobCoins = this.root.querySelector('#mobile-coins');
    const xpBar = this.root.querySelector<HTMLElement>('#chrome-xp-bar');
    const xpText = this.root.querySelector('#chrome-xp-text');
    const energyEl = this.root.querySelector('#chrome-energy');

    const realmName = this.root.querySelector('#chrome-realm-name');
    const realmExam = this.root.querySelector('#chrome-realm-exam');
    const realmDot = this.root.querySelector<HTMLElement>('#chrome-realm-dot');
    const mobRealmDot = this.root.querySelector<HTMLElement>('#mobile-realm-dot');
    const mobRealmCode = this.root.querySelector('#mobile-realm-code');

    if (realmName) realmName.textContent = langMod.realmName;
    if (realmExam) realmExam.textContent = langMod.examSystem;
    if (realmDot) realmDot.style.backgroundColor = langMod.theme.planetPrimary;
    if (mobRealmDot) mobRealmDot.style.backgroundColor = langMod.theme.planetPrimary;
    if (mobRealmCode) mobRealmCode.textContent = langMod.code;

    if (avatar) {
      avatar.src = activeSpecies.sprite;
      avatar.alt = activeSpecies.name;
    }
    if (nameEl) nameEl.textContent = this.profile.username;
    if (mobName) mobName.innerHTML = escapeHtml(this.profile.username);
    if (lvlEl) lvlEl.textContent = `${langMod.code} Lv.${lp.level}`;
    if (coinsEl) coinsEl.textContent = `${this.profile.coins} 金幣`;
    if (mobCoins) mobCoins.textContent = `${this.profile.coins} 金幣`;
    if (xpBar) xpBar.style.width = `${Math.min(100, lp.xp)}%`;
    if (xpText) xpText.textContent = `${langMod.code} XP ${lp.xp}/100`;
    if (energyEl) energyEl.textContent = formatSecondsClock(this.profile.energyLeftSeconds);
  }

  private setActiveNav(route: AppRoute): void {
    const isBattle = route === 'battle';
    this.root.querySelector('#app-main')?.classList.toggle('is-battle-mode', isBattle);
    this.root.querySelector('#bottom-nav')?.classList.toggle('hidden', isBattle);

    this.root.querySelectorAll<HTMLButtonElement>('[data-nav-route]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.navRoute === route);
    });
  }

  private navigate(route: AppRoute): void {
    if (!this.profile) return;
    this.cleanupActiveView();
    this.setActiveNav(route);
    this.updateChrome();

    const outlet = this.root.querySelector<HTMLElement>('#view-outlet');
    if (!outlet) return;
    const ctx = this.buildContext();

    switch (route) {
      case 'atlas':
        this.unmountCurrentView = mountLanguageAtlasScreen(outlet, ctx);
        break;
      case 'hub':
        renderHubScreen(outlet, ctx);
        break;
      case 'beginner':
        this.unmountCurrentView = mountBeginnerHallScreen(outlet, ctx);
        break;
      case 'pokedex':
        renderPokedexScreen(outlet, ctx);
        break;
      case 'arena':
        renderArenaScreen(outlet, ctx);
        break;
      case 'shop':
        renderShopScreen(outlet, ctx);
        break;
      case 'studio':
        renderStudioScreen(outlet, ctx);
        break;
      case 'settings':
        this.unmountCurrentView = renderSettingsScreen(outlet, ctx);
        break;
      default:
        renderHubScreen(outlet, ctx);
    }
  }

  private async startBattle(req: StartBattleRequest): Promise<void> {
    if (!this.profile) return;
    if (this.profile.energyLeftSeconds <= 0) {
      showToast('今日學習能量已耗盡，請先前往商店或總部補充能量', 'warn');
      return;
    }

    const lang = this.profile.activeLanguage || 'en';
    await preloadLanguageResources(lang);

    this.cleanupActiveView();
    this.setActiveNav('battle');

    const outlet = this.root.querySelector<HTMLElement>('#view-outlet');
    if (!outlet) return;
    this.unmountCurrentView = mountBattleScreen(outlet, this.buildContext(), req);
  }
}
