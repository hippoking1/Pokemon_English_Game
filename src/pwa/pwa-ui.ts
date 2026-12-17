import { escapeHtml, iconMarkup, openModalDialog, refreshIcons, showToast } from '../ui/feedback';
import type { PwaManager, PwaSnapshot } from './pwa-manager';

export function formatPlatformLabel(snap: PwaSnapshot): string {
  switch (snap.platform) {
    case 'ios':
      return 'iPhone（iOS）';
    case 'ipados':
      return 'iPad（iPadOS）';
    case 'android':
      return 'Android 手機／平板';
    case 'desktop-safari':
      return 'macOS Safari';
    default:
      return '電腦桌面瀏覽器';
  }
}

export function formatUpdateStatusLabel(snap: PwaSnapshot): string {
  switch (snap.updateStatus) {
    case 'checking':
      return '正在檢查最新版本…';
    case 'updating':
      return '正在套用最新版本…';
    case 'update-available':
      return snap.remoteVersion
        ? `發現新版本 v${snap.remoteVersion.version}`
        : '發現新版本可更新';
    case 'up-to-date':
      return '已是最新版本';
    case 'offline':
      return '目前離線（使用本機快取版本）';
    default:
      return '尚未檢查';
  }
}

function buildManualStepsHtml(snap: PwaSnapshot): string {
  if (snap.platform === 'ios' || snap.platform === 'ipados') {
    const shareLocation =
      snap.platform === 'ipados'
        ? '點擊畫面<strong>右上角網址列旁</strong>的「分享」圖示'
        : '點擊畫面<strong>正下方工具列</strong>的「分享」圖示';

    const inAppNotice = snap.isInAppBrowser
      ? `
        <div class="pwa-notice-warn">
          偵測到您目前在非 Safari 瀏覽器（或 App 內建瀏覽器）中開啟。請先點擊「在 Safari 中開啟」，才能將 App 加入主畫面。
        </div>
      `
      : '';

    return `
      ${inAppNotice}
      <ol class="pwa-install-steps">
        <li>
          <span class="pwa-step-num">1</span>
          <div>${shareLocation} ${iconMarkup('share')}</div>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <div>在選單中向下滑動，點選<strong>「加入主畫面」</strong></div>
        </li>
        <li>
          <span class="pwa-step-num">3</span>
          <div>點擊右上角<strong>「新增」</strong>，即可在主畫面像原生 App 一樣啟動</div>
        </li>
      </ol>
    `;
  }

  if (snap.platform === 'desktop-safari') {
    return `
      <ol class="pwa-install-steps">
        <li>
          <span class="pwa-step-num">1</span>
          <div>點擊 Safari 上方選單列<strong>「檔案 → 加入 Dock…」</strong>（或點擊網址列右側分享按鈕）</div>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <div>確認名稱為 <strong>PokeEnglish</strong> 後點擊<strong>「加入」</strong></div>
        </li>
        <li>
          <span class="pwa-step-num">3</span>
          <div>即可從 Dock 或啟動台直接以獨立視窗開啟</div>
        </li>
      </ol>
    `;
  }

  if (snap.platform === 'android') {
    return `
      ${
        snap.isInAppBrowser
          ? `<div class="pwa-notice-warn">建議先點擊右上角選單並選擇「使用 Chrome 開啟」，即可直接一鍵安裝。</div>`
          : ''
      }
      <ol class="pwa-install-steps">
        <li>
          <span class="pwa-step-num">1</span>
          <div>點擊瀏覽器右上角<strong>「⋮」選單</strong></div>
        </li>
        <li>
          <span class="pwa-step-num">2</span>
          <div>點選<strong>「安裝應用程式」</strong>或<strong>「加到主畫面」</strong></div>
        </li>
        <li>
          <span class="pwa-step-num">3</span>
          <div>確認安裝後，桌面將出現 PokeEnglish 圖示，且支援全螢幕運作</div>
        </li>
      </ol>
    `;
  }

  return `
    <ol class="pwa-install-steps">
      <li>
        <span class="pwa-step-num">1</span>
        <div>在 <strong>Chrome / Edge</strong> 網址列最右側找到<strong>「安裝」</strong>圖示 ${iconMarkup('download')}</div>
      </li>
      <li>
        <span class="pwa-step-num">2</span>
        <div>或開啟瀏覽器右上角選單 → <strong>「儲存與分享 → 安裝 PokeEnglish」</strong></div>
      </li>
      <li>
        <span class="pwa-step-num">3</span>
        <div>安裝後會建立桌面捷徑，以獨立視窗運行且每次開啟優先確認最新版</div>
      </li>
    </ol>
  `;
}

export async function triggerInstallFlow(manager: PwaManager): Promise<void> {
  const snap = manager.getSnapshot();

  if (snap.isStandalone) {
    showToast('PokeEnglish 已安裝為獨立 App 運行中', 'ok');
    return;
  }

  if (snap.installState === 'prompt-ready') {
    const outcome = await manager.promptInstall();
    if (outcome === 'accepted') {
      showToast('PokeEnglish 已安裝至您的裝置！', 'ok', 3400);
      return;
    }
    if (outcome === 'dismissed') {
      showToast('已取消安裝，隨時可由設定或選單再次安裝', 'default');
      return;
    }
  }

  openInstallGuideDialog(manager);
}

export function openInstallGuideDialog(manager: PwaManager): void {
  const snap = manager.getSnapshot();
  const canPrompt = snap.installState === 'prompt-ready';

  const bodyHtml = `
    <div style="display:flex;flex-direction:column;gap:14px;">
      <div class="pwa-device-summary">
        <span class="dex-stamp">${escapeHtml(formatPlatformLabel(snap))}</span>
        <span style="font-size:0.8125rem;color:var(--text-secondary);">
          支援手機、平板、電腦離線啟動，並於每次開啟優先確認最新版本
        </span>
      </div>

      ${
        canPrompt
          ? `
            <p style="font-size:0.9rem;color:var(--text-secondary);">
              您的瀏覽器支援一鍵安裝。點擊下方按鈕即可將 <strong>PokeEnglish</strong> 安裝至桌面或主畫面：
            </p>
            <button type="button" id="btn-dlg-native-install" class="btn btn-primary btn-lg btn-block">
              ${iconMarkup('download')}
              <span>立即下載並安裝 PokeEnglish</span>
            </button>
          `
          : buildManualStepsHtml(snap)
      }

      <div class="dialog-actions">
        <form method="dialog">
          <button type="submit" value="close" class="btn">我知道了</button>
        </form>
      </div>
    </div>
  `;

  openModalDialog('下載與安裝 PokeEnglish App', bodyHtml, {
    onMount: (dialog) => {
      dialog.querySelector('#btn-dlg-native-install')?.addEventListener('click', async () => {
        dialog.close('install');
        const outcome = await manager.promptInstall();
        if (outcome === 'accepted') {
          showToast('PokeEnglish 已安裝至您的裝置！', 'ok', 3400);
        }
      });
    },
  });
}

/**
 * 掛載或更新頂部「發現新版本」橫幅（非侵入式，不中斷戰鬥與輸入）
 */
export function syncUpdateBanner(
  manager: PwaManager,
  dismissedBuildRef: { value: string | null },
): void {
  const snap = manager.getSnapshot();
  const targetBuild = snap.remoteVersion?.buildId ?? 'sw-waiting';
  const shouldShow =
    snap.updateStatus === 'update-available' && dismissedBuildRef.value !== targetBuild;

  let banner = document.getElementById('pwa-update-banner');

  if (!shouldShow) {
    banner?.remove();
    return;
  }

  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'pwa-update-banner';
    banner.className = 'pwa-update-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    document.body.prepend(banner);
  }

  const verText = snap.remoteVersion
    ? `發現新版本 v${escapeHtml(snap.remoteVersion.version)}`
    : '發現最新版本';

  banner.innerHTML = `
    <div class="pwa-update-banner-inner">
      <div class="pwa-update-banner-text">
        ${iconMarkup('arrow-up-circle')}
        <span><strong>${verText}</strong>，點擊立即套用最新內容與修正</span>
      </div>
      <div class="pwa-update-banner-actions">
        <button type="button" id="btn-pwa-apply-update" class="btn btn-primary btn-sm">
          立即更新
        </button>
        <button type="button" id="btn-pwa-dismiss-update" class="btn btn-ghost btn-sm" aria-label="稍後提醒">
          稍後
        </button>
      </div>
    </div>
  `;

  // Re-bind buttons cleanly on every render
  refreshIcons(banner);
  banner.querySelector('#btn-pwa-apply-update')?.addEventListener('click', () => {
    void manager.applyUpdateAndReload();
  });

  banner.querySelector('#btn-pwa-dismiss-update')?.addEventListener('click', () => {
    dismissedBuildRef.value = targetBuild;
    banner?.remove();
  });
}
