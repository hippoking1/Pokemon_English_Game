import { SoundEngine } from '../../audio/sound-engine';
import { getLanguageModule } from '../../languages/registry';
import { pwaManager, type PwaSnapshot } from '../../pwa/pwa-manager';
import {
  formatPlatformLabel,
  formatUpdateStatusLabel,
  triggerInstallFlow,
} from '../../pwa/pwa-ui';
import type { LanguageId, ThemePreference } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';
import { applyTheme, getSavedTheme } from '../theme-manager';

const TTS_TEST_SAMPLE: Readonly<Record<LanguageId, string>> = {
  en: 'Hello! Welcome to PokeEnglish.',
  ja: 'こんにちは。いっしょに勉強しましょう。',
  it: 'Ciao! Benvenuto nel mondo delle lingue.',
  de: 'Hallo! Willkommen in der Sprachwelt.',
};

function formatCheckedTime(iso: string | null): string {
  if (!iso) return '尚未檢查';
  try {
    return new Date(iso).toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function renderPwaCardHtml(snap: PwaSnapshot): string {
  const isChecking = snap.updateStatus === 'checking' || snap.updateStatus === 'updating';
  const hasUpdate = snap.updateStatus === 'update-available';

  return `
    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
      <h2 class="section-title" style="margin:0;">App 下載安裝與自動更新</h2>
      <span class="dex-stamp">v${escapeHtml(snap.currentVersion)} · ${escapeHtml(snap.currentBuildId.slice(0, 14))}</span>
    </div>

    <div class="pwa-status-grid">
      <div class="pwa-status-item">
        <span class="field-label">目前裝置環境</span>
        <div style="font-weight:500;font-size:0.9rem;">
          ${escapeHtml(formatPlatformLabel(snap))} · ${snap.isStandalone ? '已安裝為獨立 App' : '網頁瀏覽模式'}
        </div>
      </div>
      <div class="pwa-status-item">
        <span class="field-label">版本檢查狀態（每次開啟優先確認）</span>
        <div style="font-weight:500;font-size:0.9rem;color:${
          hasUpdate ? 'var(--accent-ink)' : snap.updateStatus === 'up-to-date' ? 'var(--ok)' : 'var(--text-primary)'
        };">
          ${escapeHtml(formatUpdateStatusLabel(snap))}
        </div>
        <div class="mono" style="font-size:0.74rem;color:var(--text-muted);">
          上次檢查：${escapeHtml(formatCheckedTime(snap.lastCheckedAt))}
        </div>
      </div>
    </div>

    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      ${
        snap.isStandalone
          ? `
            <span class="btn btn-sm" style="pointer-events:none;color:var(--ok);border-color:var(--ok);">
              ${iconMarkup('check-circle-2')}
              <span>已安裝至本機裝置</span>
            </span>
          `
          : `
            <button type="button" id="btn-settings-install-app" class="btn btn-primary btn-sm">
              ${iconMarkup('download')}
              <span>下載並安裝至手機／平板／電腦</span>
            </button>
          `
      }

      ${
        hasUpdate
          ? `
            <button type="button" id="btn-settings-apply-update" class="btn btn-primary btn-sm">
              ${iconMarkup('arrow-up-circle')}
              <span>立即套用最新版本</span>
            </button>
          `
          : ''
      }

      <button type="button" id="btn-settings-check-update" class="btn btn-sm" ${isChecking ? 'disabled' : ''}>
        ${iconMarkup('refresh-cw')}
        <span>${isChecking ? '檢查中…' : '立即檢查最新版本'}</span>
      </button>
    </div>
  `;
}

export function renderSettingsScreen(container: HTMLElement, ctx: AppContext): () => void {
  const profile = ctx.getProfile();
  const activeLang = ctx.getActiveLanguage();
  const langMod = getLanguageModule(activeLang);
  const s = profile.settings;
  const currentTheme = getSavedTheme();
  const isFirebase = ctx.repo.mode === 'firebase';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">系統與學習設定</h1>
        <p class="page-subtitle">調整視覺主題、答題節奏、英語語音語速與帳號同步狀態</p>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr;gap:20px;max-width:720px;">
      <section class="card" style="display:flex;flex-direction:column;gap:16px;">
        <h2 class="section-title" style="margin:0;">介面與外觀</h2>
        <div class="field">
          <span class="field-label">色彩主題（支援即時切換與跨分頁同步）</span>
          <div class="segmented">
            <button type="button" class="segmented-btn ${currentTheme === 'light' ? 'active' : ''}" data-theme-pref="light">亮色手札</button>
            <button type="button" class="segmented-btn ${currentTheme === 'dark' ? 'active' : ''}" data-theme-pref="dark">深色儀器</button>
            <button type="button" class="segmented-btn ${currentTheme === 'system' ? 'active' : ''}" data-theme-pref="system">跟隨系統</button>
          </div>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:16px;">
        <h2 class="section-title" style="margin:0;">對戰節奏與語音</h2>

        <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;">
          <div>
            <div style="font-weight:500;">答對時自動前進下一題（順暢模式）</div>
            <div style="font-size:0.8125rem;color:var(--text-secondary);">答對後 0.95 秒自動切題，答錯仍會停留顯示詳細例句解析</div>
          </div>
          <input type="checkbox" id="set-auto-advance" ${s.autoAdvanceOnCorrect ? 'checked' : ''} style="width:20px;height:20px;" />
        </label>

        <label style="display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;">
          <div>
            <div style="font-weight:500;">啟用 8-bit 遊戲音效</div>
            <div style="font-size:0.8125rem;color:var(--text-secondary);">包含連擊升調、必殺技、精靈球搖晃與進化音效</div>
          </div>
          <input type="checkbox" id="set-sound" ${s.soundEnabled ? 'checked' : ''} style="width:20px;height:20px;" />
        </label>

        <div class="field">
          <label class="field-label" for="set-speech-rate">${escapeHtml(langMod.name)}發音語速（${escapeHtml(langMod.bcp47)}）</label>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <select id="set-speech-rate" class="select" style="max-width:240px;">
              <option value="0.75" ${s.speechRate === 0.75 ? 'selected' : ''}>0.75x 慢速清晰</option>
              <option value="0.9" ${s.speechRate === 0.9 ? 'selected' : ''}>0.90x 標準學習（推薦）</option>
              <option value="1.05" ${s.speechRate === 1.05 ? 'selected' : ''}>1.05x 自然流暢</option>
            </select>
            <button type="button" id="btn-test-tts" class="btn btn-sm">
              ${iconMarkup('volume-2')}
              <span>試聽${escapeHtml(langMod.name)}發音</span>
            </button>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="set-time-limit">每日學習能量上限（5 ~ 180 分鐘）</label>
          <div style="display:flex;align-items:center;gap:8px;max-width:240px;">
            <input id="set-time-limit" class="input mono" type="number" min="5" max="180" step="5" value="${s.playTimeLimitMin}" />
            <span style="font-size:0.875rem;color:var(--text-secondary);">分鐘</span>
          </div>
        </div>

        <div>
          <button type="button" id="btn-save-settings" class="btn btn-primary">
            ${iconMarkup('save')}
            <span>儲存設定</span>
          </button>
        </div>
      </section>

      <section class="card" style="display:flex;flex-direction:column;gap:14px;">
        <h2 class="section-title" style="margin:0;">雲端同步與帳號</h2>
        <div style="display:flex;align-items:center;gap:10px;font-size:0.875rem;">
          <span class="sync-dot ${isFirebase ? '' : 'local'}"></span>
          <span>${
            isFirebase
              ? 'Firebase Auth + Firestore 雲端同步運行中（支援離線快取）'
              : '目前為本機 Demo 模式（於 .env 或 GitHub Secrets 設定 Firebase 參數即可啟用雲端同步）'
          }</span>
        </div>
        <div style="font-size:0.8125rem;color:var(--text-secondary);">
          目前登入訓練家：<strong>${escapeHtml(profile.username)}</strong>（UID: <code class="mono">${escapeHtml(profile.uid)}</code>）
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" id="btn-sync-now" class="btn btn-sm">
            ${iconMarkup('cloud')}
            <span>立即儲存進度</span>
          </button>
          <button type="button" id="btn-logout-settings" class="btn btn-sm" style="color:var(--danger);">
            ${iconMarkup('log-out')}
            <span>登出帳號</span>
          </button>
        </div>
      </section>

      <section id="pwa-settings-card" class="card" style="display:flex;flex-direction:column;gap:14px;">
        ${renderPwaCardHtml(pwaManager.getSnapshot())}
      </section>
    </div>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);

  const bindPwaCardEvents = () => {
    const pwaCard = container.querySelector('#pwa-settings-card');
    if (!pwaCard) return;

    pwaCard.querySelector('#btn-settings-install-app')?.addEventListener('click', () => {
      void triggerInstallFlow(pwaManager);
    });

    pwaCard.querySelector('#btn-settings-apply-update')?.addEventListener('click', () => {
      void pwaManager.applyUpdateAndReload();
    });

    pwaCard.querySelector('#btn-settings-check-update')?.addEventListener('click', async () => {
      const status = await pwaManager.checkForUpdates();
      if (status === 'up-to-date') {
        showToast('目前已經是最新版本', 'ok');
      } else if (status === 'update-available') {
        showToast('發現新版本，可立即點擊套用更新', 'warn', 3600);
      } else if (status === 'offline') {
        showToast('目前無法連線檢查，請確認網路狀態', 'warn');
      }
    });
  };

  bindPwaCardEvents();

  const unsubscribePwa = pwaManager.subscribe((snap) => {
    const pwaCard = container.querySelector('#pwa-settings-card');
    if (!pwaCard) return;
    pwaCard.innerHTML = renderPwaCardHtml(snap);
    refreshIcons(pwaCard);
    bindPwaCardEvents();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-theme-pref]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const pref = btn.dataset.themePref as ThemePreference;
      applyTheme(pref);
      profile.settings.theme = pref;
      await ctx.persistProfile(true);
      ctx.navigate('settings');
    });
  });

  container.querySelector('#btn-test-tts')?.addEventListener('click', () => {
    const rate = Number(container.querySelector<HTMLSelectElement>('#set-speech-rate')!.value) || 0.9;
    SoundEngine.speak(TTS_TEST_SAMPLE[activeLang], {
      lang: activeLang,
      rateOverride: rate,
      userInitiated: true,
    });
  });

  container.querySelector('#btn-save-settings')?.addEventListener('click', async () => {
    const autoAdv = container.querySelector<HTMLInputElement>('#set-auto-advance')!.checked;
    const sound = container.querySelector<HTMLInputElement>('#set-sound')!.checked;
    const rate = Number(container.querySelector<HTMLSelectElement>('#set-speech-rate')!.value) || 0.9;
    const limitMin = Math.max(
      5,
      Math.min(180, Number(container.querySelector<HTMLInputElement>('#set-time-limit')!.value) || 15),
    );

    profile.settings.autoAdvanceOnCorrect = autoAdv;
    profile.settings.soundEnabled = sound;
    profile.settings.speechRate = rate;
    profile.settings.playTimeLimitMin = limitMin;
    profile.energyLeftSeconds = Math.max(0, limitMin * 60 - profile.todayPlaySeconds);

    SoundEngine.configure({ enabled: sound, speechRate: rate });
    await ctx.persistProfile(true);
    ctx.refreshChrome();
    showToast('設定已儲存並生效', 'ok');
  });

  container.querySelector('#btn-sync-now')?.addEventListener('click', async () => {
    await ctx.persistProfile(true);
    showToast(isFirebase ? '已同步至 Firebase Firestore' : '已寫入本機存檔', 'ok');
  });

  container.querySelector('#btn-logout-settings')?.addEventListener('click', () => {
    void ctx.logout();
  });

  return () => {
    unsubscribePwa();
  };
}
