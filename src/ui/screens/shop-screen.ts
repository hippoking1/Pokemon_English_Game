import { SoundEngine } from '../../audio/sound-engine';
import { SHOP_ITEMS } from '../../data/items';
import { buyShopItem } from '../../engine/progression-engine';
import type { ItemId } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

export function renderShopScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">友好商店</h1>
        <p class="page-subtitle">使用答題與道館贏得的金幣補給精靈球、提示卡、傷藥與能量飲</p>
      </div>
      <span class="dex-stamp" style="font-size:0.9rem;">持有金幣 ${profile.coins}</span>
    </div>

    <div class="shop-grid">
      ${SHOP_ITEMS.filter((i) => i.price > 0)
        .map((item) => {
          const owned = item.id === 'energy_drink' ? null : profile.items[item.id] ?? 0;
          const affordable = profile.coins >= item.price;
          return `
            <article class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:14px;">
              <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span style="display:inline-flex;align-items:center;gap:8px;font-weight:500;">
                    ${iconMarkup(item.iconName)}
                    <span>${escapeHtml(item.name)}</span>
                  </span>
                  ${
                    owned !== null
                      ? `<span class="dex-stamp">持有 ×${owned}</span>`
                      : '<span class="dex-stamp">即時生效</span>'
                  }
                </div>
                <p style="font-size:0.85rem;color:var(--text-secondary);">${escapeHtml(item.description)}</p>
              </div>
              <button
                type="button"
                class="btn ${affordable ? 'btn-primary' : ''} btn-block"
                data-buy-item="${item.id}"
                ${affordable ? '' : 'disabled'}
              >
                購買（${item.price} 金幣）
              </button>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);

  container.querySelectorAll<HTMLButtonElement>('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const itemId = btn.dataset.buyItem as ItemId;
      const res = buyShopItem(profile, itemId);
      if (!res.ok) {
        showToast(res.error ?? '無法購買', 'warn');
        return;
      }
      SoundEngine.playCorrect(2);
      await ctx.persistProfile(true);
      ctx.refreshChrome();
      renderShopScreen(container, ctx);
      showToast(res.message ?? '購買成功', 'ok');
    });
  });
}
