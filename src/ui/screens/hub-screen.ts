import { GYM_LEADERS, TYPE_META, formatDexNumber, getPokemonById } from '../../data/pokemon';
import {
  buyShopItem,
  claimDailyQuest,
} from '../../engine/progression-engine';
import { getWrongOrDueWordIds } from '../../engine/question-engine';
import { SoundEngine } from '../../audio/sound-engine';
import { AnimationDirector } from '../animation-director';
import {
  formatSecondsClock,
  type AppContext,
} from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

export function renderHubScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();
  const activeSpecies =
    getPokemonById(profile.activePokemonId) ?? getPokemonById(profile.starterId)!;
  const activeType = TYPE_META[activeSpecies.type];
  const training = profile.pokemonTraining[activeSpecies.id] ?? { hp: 0, atk: 0, def: 0 };

  const uniqueCaptured = Object.values(profile.capturedPokemons).filter((c) => c > 0).length;
  const accuracy =
    profile.todayTotal > 0
      ? Math.round((profile.todayCorrect / profile.todayTotal) * 100)
      : 0;
  const dueReviewCount = getWrongOrDueWordIds(profile.masteryMap).length;
  const energyLow = profile.energyLeftSeconds <= 0;

  const nextGym =
    GYM_LEADERS.find((g) => !profile.badges.includes(g.levelTier)) ??
    GYM_LEADERS[GYM_LEADERS.length - 1]!;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">冒險總部</h1>
        <p class="page-subtitle">目前英語自適應難度 Lv.${profile.difficultyLevel} · 準備好與 ${escapeHtml(activeSpecies.name)} 一同探索了嗎</p>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <span class="dex-stamp">能量 ${formatSecondsClock(profile.energyLeftSeconds)}</span>
        <button type="button" id="btn-hub-energy" class="btn btn-sm">
          ${iconMarkup('zap')}
          <span>補充能量（40 金幣）</span>
        </button>
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-card">
        <span class="stat-label">今日正確率</span>
        <span class="stat-value">${accuracy}%</span>
        <span class="stat-meta">${profile.todayCorrect} / ${profile.todayTotal} 題</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">圖鑑收集</span>
        <span class="stat-value">${uniqueCaptured}/150</span>
        <span class="stat-meta">道館徽章 ${profile.badges.length}/10</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">持有金幣</span>
        <span class="stat-value">${profile.coins}</span>
        <span class="stat-meta">可用於商店與訓練</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">待複習錯題</span>
        <span class="stat-value">${dueReviewCount}</span>
        <span class="stat-meta">SRS 間隔記憶追蹤</span>
      </div>
    </div>

    <div class="hub-grid">
      <div style="display:flex;flex-direction:column;gap:20px;">
        <section class="card">
          <div class="partner-spotlight">
            <div class="partner-art-frame">
              <img src="${activeSpecies.sprite}" alt="${activeSpecies.name}" />
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span class="dex-stamp">${formatDexNumber(activeSpecies.dexNumber)}</span>
                <span class="type-badge" style="color:${activeType.color};background:${activeType.softBg};">${activeType.label}屬性</span>
                <span class="dex-stamp">現役出戰夥伴</span>
              </div>
              <h2 style="font-size:1.5rem;">${escapeHtml(activeSpecies.name)} <span style="font-size:0.9rem;color:var(--text-muted);font-weight:400;">${activeSpecies.enName}</span></h2>
              <div style="display:flex;flex-wrap:wrap;gap:12px;font-size:0.8125rem;color:var(--text-secondary);" class="mono">
                <span>HP +${training.hp * 12} (Lv.${training.hp})</span>
                <span>ATK +${training.atk * 3} (Lv.${training.atk})</span>
                <span>DEF +${training.def * 2} (Lv.${training.def})</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">
                <button type="button" id="btn-swap-partner" class="btn btn-sm">
                  ${iconMarkup('repeat')}
                  <span>更換夥伴 / 強化</span>
                </button>
              </div>
            </div>
          </div>

          <div class="action-grid">
            <button type="button" id="btn-start-adventure" class="btn btn-primary btn-lg" ${energyLow ? 'disabled' : ''}>
              ${iconMarkup('compass')}
              <span>野外冒險（Lv.${profile.difficultyLevel}）</span>
            </button>
            <button type="button" id="btn-start-gym" class="btn btn-dark btn-lg" ${energyLow ? 'disabled' : ''}>
              ${iconMarkup('shield')}
              <span>挑戰道館：${escapeHtml(nextGym.name)}</span>
            </button>
            <button type="button" id="btn-start-review" class="btn btn-lg" ${energyLow || dueReviewCount === 0 ? 'disabled' : ''}>
              ${iconMarkup('rotate-ccw')}
              <span>錯題特訓（${dueReviewCount} 題）</span>
            </button>
            <button type="button" id="btn-go-arena-hub" class="btn btn-lg">
              ${iconMarkup('swords')}
              <span>訓練家競技場</span>
            </button>
          </div>
        </section>

        <section class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
            <h2 class="section-title" style="margin:0;">關都道館挑戰</h2>
            <span class="dex-stamp">${profile.badges.length} / 10 徽章</span>
          </div>
          <div class="gym-grid">
            ${GYM_LEADERS.map((gym) => {
              const cleared = profile.badges.includes(gym.levelTier);
              const ace = getPokemonById(gym.acePokemonId)!;
              const tMeta = TYPE_META[gym.type];
              return `
                <div class="gym-card ${cleared ? 'cleared' : ''}">
                  <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span class="dex-stamp">Lv.${gym.levelTier}</span>
                    <span class="type-badge" style="color:${tMeta.color};background:${tMeta.softBg};">${tMeta.label}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <img src="${ace.sprite}" alt="${ace.name}" style="width:44px;height:44px;object-fit:contain;" loading="lazy" />
                    <div style="min-inline-size:0;">
                      <div style="font-weight:500;font-size:0.9rem;">${gym.name}</div>
                      <div style="font-size:0.75rem;color:var(--text-muted);">${gym.badgeName}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm ${cleared ? '' : 'btn-primary'}"
                    data-gym-tier="${gym.levelTier}"
                    ${energyLow ? 'disabled' : ''}
                  >
                    ${cleared ? '再次切磋' : `挑戰（${gym.rewardCoins} 金幣）`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </section>
      </div>

      <aside style="display:flex;flex-direction:column;gap:20px;">
        <section class="card">
          <h2 class="section-title">每日訓練任務</h2>
          <div class="quest-list">
            ${profile.dailyQuests
              .map((q) => {
                const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                const ready = q.progress >= q.target && !q.claimed;
                return `
                  <div class="quest-row">
                    <div class="quest-row-top">
                      <span style="font-weight:500;">${escapeHtml(q.title)}</span>
                      <span class="mono" style="font-size:0.78rem;color:var(--text-muted);">${q.progress}/${q.target}</span>
                    </div>
                    <div class="progress-track">
                      <div class="progress-fill ${q.progress >= q.target ? 'ok' : ''}" style="width:${pct}%"></div>
                    </div>
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                      <span style="font-size:0.78rem;color:var(--text-secondary);">獎勵 ${q.rewardCoins} 金幣</span>
                      ${
                        q.claimed
                          ? '<span class="dex-stamp">已領取</span>'
                          : ready
                            ? `<button type="button" class="btn btn-primary btn-sm" data-claim-quest="${q.id}">領取獎勵</button>`
                            : '<span style="font-size:0.75rem;color:var(--text-muted);">進行中</span>'
                      }
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="card">
          <h2 class="section-title">自適應英語等級</h2>
          <div style="display:flex;justify-content:space-between;font-size:0.8125rem;margin-bottom:6px;">
            <span>目前難度 Lv.${profile.difficultyLevel}</span>
            <span class="mono">${profile.difficultyScore} / 100</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ok" style="width:${profile.difficultyScore}%"></div>
          </div>
          <p style="font-size:0.8125rem;color:var(--text-secondary);margin-top:10px;">
            答對累積至 80 分自動晉級，解鎖更稀有的野生寶可夢與更豐富的進階題型。
          </p>
        </section>
      </aside>
    </div>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);

  container.querySelector('#btn-hub-energy')?.addEventListener('click', async () => {
    const res = buyShopItem(profile, 'energy_drink');
    if (!res.ok) {
      showToast(res.error ?? '無法購買', 'warn');
      return;
    }
    SoundEngine.playCorrect(2);
    await ctx.persistProfile(true);
    ctx.refreshChrome();
    renderHubScreen(container, ctx);
    showToast(res.message ?? '能量已補充', 'ok');
  });

  container.querySelector('#btn-swap-partner')?.addEventListener('click', () => {
    ctx.navigate('pokedex');
  });

  container.querySelector('#btn-start-adventure')?.addEventListener('click', () => {
    ctx.startBattle({ mode: 'adventure' });
  });

  container.querySelector('#btn-start-gym')?.addEventListener('click', () => {
    ctx.startBattle({ mode: 'gym', gymTier: nextGym.levelTier });
  });

  container.querySelector('#btn-start-review')?.addEventListener('click', () => {
    ctx.startBattle({ mode: 'review' });
  });

  container.querySelector('#btn-go-arena-hub')?.addEventListener('click', () => {
    ctx.navigate('arena');
  });

  container.querySelectorAll<HTMLButtonElement>('[data-gym-tier]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = Number(btn.dataset.gymTier);
      if (tier >= 1 && tier <= 10) {
        ctx.startBattle({ mode: 'gym', gymTier: tier });
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-claim-quest]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.claimQuest;
      if (!id) return;
      const res = claimDailyQuest(profile, id);
      if (res.ok) {
        SoundEngine.playVictory();
        await ctx.persistProfile(true);
        ctx.refreshChrome();
        renderHubScreen(container, ctx);
        showToast(`任務完成，獲得 ${res.rewardCoins} 金幣`, 'ok');
      }
    });
  });
}
