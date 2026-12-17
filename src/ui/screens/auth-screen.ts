import { STARTER_IDS, TYPE_META, getPokemonById } from '../../data/pokemon';
import { pwaManager } from '../../pwa/pwa-manager';
import { triggerInstallFlow } from '../../pwa/pwa-ui';
import type { DataRepository } from '../../storage/repository';
import type { TrainerProfile } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';
import { getEffectiveTheme, toggleQuickTheme } from '../theme-manager';

export function renderAuthScreen(
  root: HTMLElement,
  repo: DataRepository,
  onAuthenticated: (profile: TrainerProfile) => void,
): void {
  let mode: 'login' | 'register' = 'login';
  let selectedStarter: string = STARTER_IDS[0];
  let recentNames: string[] = [];

  const starters = STARTER_IDS.map((id) => getPokemonById(id)!);

  const render = () => {
    const isDark = getEffectiveTheme() === 'dark';
    const isFirebase = repo.mode === 'firebase';
    const pwaSnap = pwaManager.getSnapshot();

    root.innerHTML = `
      <main class="auth-layout">
        <div class="auth-shell">
          <section class="auth-hero">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
              <div class="brand-mark">
                <span class="brand-dot" aria-hidden="true"></span>
                <span>PokeEnglish</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                ${
                  pwaSnap.isStandalone
                    ? ''
                    : `
                      <button type="button" id="btn-auth-install" class="btn btn-sm" aria-label="下載安裝 App">
                        ${iconMarkup('download')}
                        <span>安裝 App</span>
                      </button>
                    `
                }
                <button type="button" id="btn-auth-theme" class="btn btn-sm" aria-label="切換亮暗主題">
                  ${iconMarkup(isDark ? 'sun' : 'moon')}
                  <span>${isDark ? '亮色模式' : '深色模式'}</span>
                </button>
              </div>
            </div>

            <h1 class="auth-headline">收集圖鑑的同時，把英語變成實戰反應</h1>
            <p class="auth-lead">
              涵蓋 150 隻初代夥伴、6 種動態題型與間隔重複記憶法。每一次答題都驅動屬性相剋攻擊、連擊必殺技與進化試煉。
            </p>

            <div class="auth-showcase" aria-label="初始夥伴預覽">
              ${starters
                .map(
                  (p) => `
                  <div class="showcase-chip">
                    <img src="${p.sprite}" alt="${p.name}" loading="eager" />
                    <span>${p.name}</span>
                  </div>`,
                )
                .join('')}
            </div>

            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:0.8125rem;color:var(--text-muted);">
              <span class="sync-dot ${isFirebase ? '' : 'local'}"></span>
              <span>${
                isFirebase
                  ? 'Firebase 雲端同步已啟用'
                  : '本機 Demo 模式（填入 .env Firebase 設定即啟用雲端同步）'
              }</span>
              <span class="dex-stamp">v${escapeHtml(pwaSnap.currentVersion)}</span>
            </div>
          </section>

          <section class="auth-card" aria-label="訓練家驗證">
            <div class="segmented" role="tablist">
              <button type="button" role="tab" id="tab-auth-login" class="segmented-btn ${mode === 'login' ? 'active' : ''}" aria-selected="${mode === 'login'}">
                訓練家登入
              </button>
              <button type="button" role="tab" id="tab-auth-register" class="segmented-btn ${mode === 'register' ? 'active' : ''}" aria-selected="${mode === 'register'}">
                建立新訓練家
              </button>
            </div>

            <form id="auth-form" style="display:flex;flex-direction:column;gap:14px;">
              <div class="field">
                <label class="field-label" for="auth-username">訓練家名稱</label>
                <input
                  id="auth-username"
                  class="input"
                  type="text"
                  maxlength="14"
                  autocomplete="username"
                  list="recent-trainers"
                  placeholder="輸入訓練家名稱"
                  required
                />
                <datalist id="recent-trainers">
                  ${recentNames.map((n) => `<option value="${escapeHtml(n)}"></option>`).join('')}
                </datalist>
              </div>

              <div class="field">
                <label class="field-label" for="auth-password">登入密碼（4~16 碼）</label>
                <div style="display:flex;gap:8px;">
                  <input
                    id="auth-password"
                    class="input"
                    type="password"
                    minlength="4"
                    maxlength="16"
                    autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"
                    placeholder="${mode === 'login' ? '輸入密碼' : '設定 4~16 碼密碼'}"
                    required
                  />
                  <button type="button" id="btn-toggle-pw" class="btn btn-sm" aria-label="顯示或隱藏密碼">
                    ${iconMarkup('eye')}
                  </button>
                </div>
              </div>

              ${
                mode === 'register'
                  ? `
                <div class="field">
                  <span class="field-label">選擇初始出戰夥伴</span>
                  <div class="starter-grid">
                    ${starters
                      .map((p) => {
                        const meta = TYPE_META[p.type];
                        return `
                          <button
                            type="button"
                            class="starter-opt ${selectedStarter === p.id ? 'selected' : ''}"
                            data-starter="${p.id}"
                          >
                            <img src="${p.sprite}" alt="${p.name}" />
                            <span style="font-size:0.8125rem;font-weight:500;">${p.name}</span>
                            <span style="font-size:0.7rem;color:${meta.color};">${meta.label}屬性</span>
                          </button>
                        `;
                      })
                      .join('')}
                  </div>
                </div>
              `
                  : ''
              }

              <button type="submit" id="btn-auth-submit" class="btn btn-primary btn-lg btn-block">
                ${iconMarkup(mode === 'login' ? 'log-in' : 'user-plus')}
                <span>${mode === 'login' ? '進入冒險世界' : '建立角色並出發'}</span>
              </button>
            </form>

            <div style="display:flex;align-items:center;gap:10px;color:var(--text-muted);font-size:0.78rem;">
              <span style="flex:1;height:1px;background:var(--border-hairline);"></span>
              <span>或</span>
              <span style="flex:1;height:1px;background:var(--border-hairline);"></span>
            </div>

            <button type="button" id="btn-google-login" class="btn btn-block">
              ${iconMarkup(isFirebase ? 'globe' : 'play')}
              <span>${isFirebase ? '使用 Google 帳號一鍵登入' : '免註冊快速體驗（本機訪客）'}</span>
            </button>
          </section>
        </div>
      </main>
    `;

    refreshIcons(root);
    AnimationDirector.animateViewEnter(root.querySelector('.auth-card')!);

    root.querySelector('#btn-auth-install')?.addEventListener('click', () => {
      void triggerInstallFlow(pwaManager);
    });

    root.querySelector('#btn-auth-theme')?.addEventListener('click', () => {
      toggleQuickTheme();
      render();
    });

    root.querySelector('#tab-auth-login')?.addEventListener('click', () => {
      mode = 'login';
      render();
    });

    root.querySelector('#tab-auth-register')?.addEventListener('click', () => {
      mode = 'register';
      render();
    });

    root.querySelectorAll<HTMLButtonElement>('[data-starter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedStarter = btn.dataset.starter ?? STARTER_IDS[0];
        root.querySelectorAll('.starter-opt').forEach((el) => el.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    const pwInput = root.querySelector<HTMLInputElement>('#auth-password');
    root.querySelector('#btn-toggle-pw')?.addEventListener('click', () => {
      if (!pwInput) return;
      pwInput.type = pwInput.type === 'password' ? 'text' : 'password';
    });

    const form = root.querySelector<HTMLFormElement>('#auth-form');
    const submitBtn = root.querySelector<HTMLButtonElement>('#btn-auth-submit');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username =
        root.querySelector<HTMLInputElement>('#auth-username')?.value.trim() ?? '';
      const password = pwInput?.value ?? '';
      if (!submitBtn) return;

      submitBtn.disabled = true;
      try {
        const profile =
          mode === 'login'
            ? await repo.loginWithTrainerName(username, password)
            : await repo.registerWithTrainerName(username, password, selectedStarter);
        showToast(
          mode === 'login' ? `歡迎回來，${profile.username}` : `訓練家 ${profile.username} 建立完成`,
          'ok',
        );
        unsubscribePwa();
        onAuthenticated(profile);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '驗證失敗，請重試。';
        showToast(msg, 'danger', 3600);
      } finally {
        submitBtn.disabled = false;
      }
    });

    const googleBtn = root.querySelector<HTMLButtonElement>('#btn-google-login');
    googleBtn?.addEventListener('click', async () => {
      googleBtn.disabled = true;
      try {
        const profile = await repo.loginWithGoogle(selectedStarter);
        showToast(`已登入：${profile.username}`, 'ok');
        unsubscribePwa();
        onAuthenticated(profile);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '登入失敗，請稍後再試。';
        showToast(msg, 'danger', 3600);
      } finally {
        googleBtn.disabled = false;
      }
    });
  };

  const syncAuthInstallBtn = () => {
    const btn = root.querySelector('#btn-auth-install');
    if (btn) {
      btn.classList.toggle('pwa-install-btn-hidden', pwaManager.getSnapshot().isStandalone);
    }
  };
  const unsubscribePwa = pwaManager.subscribe(syncAuthInstallBtn);

  void repo.listLocalTrainerNames().then((names) => {
    recentNames = names;
    render();
  });
}
