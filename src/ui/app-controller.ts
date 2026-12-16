import { SoundEngine } from '../audio/sound-engine';
import { getPokemonById } from '../data/pokemon';
import type { DataRepository } from '../storage/repository';
import type { QuestionPack, TrainerProfile } from '../types/domain';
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
import { renderHubScreen } from './screens/hub-screen';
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
  { route: 'hub', label: '冒險總部', icon: 'compass', mobile: true },
  { route: 'pokedex', label: '圖鑑養成', icon: 'book-open', mobile: true },
  { route: 'arena', label: '競技場', icon: 'swords', mobile: true },
  { route: 'shop', label: '商店', icon: 'shopping-bag', mobile: true },
  { route: 'studio', label: '題庫工作坊', icon: 'layers', mobile: false },
  { route: 'settings', label: '設定', icon: 'sliders-horizontal', mobile: true },
];

export class AppController {
  private profile: TrainerProfile | null = null;
  private customPacks: QuestionPack[] = [];
  private unmountCurrentView: (() => void) | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly repo: DataRepository,
  ) {}

  async start(): Promise<void> {
    this.root.innerHTML = `<div class="auth-layout"><p style="color:var(--text-secondary);">正在初始化 PokeEnglish…</p></div>`;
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
    this.profile = null;
    this.customPacks = [];
    renderAuthScreen(this.root, this.repo, (profile) => {
      void this.enterApp(profile);
    });
  }

  private async enterApp(profile: TrainerProfile): Promise<void> {
    this.profile = profile;
    SoundEngine.configure({
      enabled: profile.settings.soundEnabled,
      speechRate: profile.settings.speechRate,
    });
    if (profile.settings.theme) {
      applyTheme(profile.settings.theme);
    }
    try {
      this.customPacks = await this.repo.listCustomPacks(profile.uid);
    } catch {
      this.customPacks = [];
    }
    this.renderShell();
    this.navigate('hub');
  }

  private cleanupActiveView(): void {
    if (this.unmountCurrentView) {
      this.unmountCurrentView();
      this.unmountCurrentView = null;
    }
  }

  private buildContext(): AppContext {
    return {
      repo: this.repo,
      getProfile: () => this.profile!,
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
      startBattle: (req) => this.startBattle(req),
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

          <div class="sidebar-trainer-card">
            <div class="sidebar-trainer-top">
              <img id="chrome-avatar" class="sidebar-avatar" alt="現役夥伴" />
              <div style="min-inline-size:0;flex:1;">
                <div id="chrome-username" style="font-weight:500;font-size:0.9375rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
                <div style="display:flex;gap:8px;font-size:0.78rem;color:var(--text-secondary);" class="mono">
                  <span id="chrome-level">Lv.1</span>
                  <span id="chrome-coins">0 金幣</span>
                </div>
              </div>
            </div>
            <div class="progress-track">
              <div id="chrome-xp-bar" class="progress-fill" style="width:0%"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);" class="mono">
              <span id="chrome-xp-text">XP 0/100</span>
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
            <button type="button" id="btn-sidebar-logout" class="sidebar-nav-btn">
              ${iconMarkup('log-out')}
              <span>登出</span>
            </button>
          </div>
        </aside>

        <main class="app-main" id="app-main">
          <header class="mobile-topbar" id="mobile-topbar">
            <div class="brand-mark" style="font-size:1rem;">
              <span class="brand-dot" aria-hidden="true"></span>
              <span id="mobile-username">PokeEnglish</span>
            </div>
            <div class="mobile-topbar-metrics mono">
              <span id="mobile-coins">0 金幣</span>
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

    this.root.querySelector('#btn-sidebar-theme')?.addEventListener('click', handleThemeToggle);
    this.root.querySelector('#btn-mobile-theme')?.addEventListener('click', handleThemeToggle);
    this.root.querySelector('#btn-mobile-studio')?.addEventListener('click', () => {
      this.navigate('studio');
    });
    this.root.querySelector('#btn-sidebar-logout')?.addEventListener('click', () => {
      void this.buildContext().logout();
    });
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

    if (avatar) {
      avatar.src = activeSpecies.sprite;
      avatar.alt = activeSpecies.name;
    }
    if (nameEl) nameEl.textContent = this.profile.username;
    if (mobName) mobName.innerHTML = escapeHtml(this.profile.username);
    if (lvlEl) lvlEl.textContent = `Lv.${this.profile.level}`;
    if (coinsEl) coinsEl.textContent = `${this.profile.coins} 金幣`;
    if (mobCoins) mobCoins.textContent = `${this.profile.coins} 金幣`;
    if (xpBar) xpBar.style.width = `${Math.min(100, this.profile.xp)}%`;
    if (xpText) xpText.textContent = `XP ${this.profile.xp}/100`;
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
      case 'hub':
        renderHubScreen(outlet, ctx);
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
        renderSettingsScreen(outlet, ctx);
        break;
      default:
        renderHubScreen(outlet, ctx);
    }
  }

  private startBattle(req: StartBattleRequest): void {
    if (!this.profile) return;
    if (this.profile.energyLeftSeconds <= 0) {
      showToast('今日學習能量已耗盡，請先前往商店或總部補充能量', 'warn');
      return;
    }

    this.cleanupActiveView();
    this.setActiveNav('battle');

    const outlet = this.root.querySelector<HTMLElement>('#view-outlet');
    if (!outlet) return;
    this.unmountCurrentView = mountBattleScreen(outlet, this.buildContext(), req);
  }
}
