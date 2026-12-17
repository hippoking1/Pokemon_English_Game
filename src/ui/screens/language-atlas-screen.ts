import { getActiveLanguageProgress } from '../../engine/progression-engine';
import { getWrongOrDueWordIds } from '../../engine/question-engine';
import { ALL_LANGUAGE_MODULES, getTierMeta } from '../../languages/registry';
import type { LanguageModule } from '../../languages/types';
import type { LanguageProgress } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons } from '../feedback';

function computeGrowthStage(lp: LanguageProgress): {
  stage: number;
  label: string;
} {
  if (lp.badges.length >= 8 || lp.level >= 10) return { stage: 4, label: '冠軍星冠' };
  if (lp.badges.length >= 5 || lp.level >= 7) return { stage: 3, label: '語言學院' };
  if (lp.badges.length >= 2 || lp.level >= 4) return { stage: 2, label: '觀星燈塔' };
  if (lp.beginnerHall.graduated || lp.level >= 2 || lp.beginnerHall.completedLessonIds.length >= 2) {
    return { stage: 1, label: '啟蒙營地' };
  }
  return { stage: 0, label: '未開拓星島' };
}

function renderPlanetSvg(mod: LanguageModule, growthStage: number): string {
  const { planetPrimary, planetSecondary } = mod.theme;
  return `
    <svg class="atlas-planet-svg" viewBox="0 0 220 220" role="img" aria-label="${escapeHtml(mod.realmName)}">
      <defs>
        <radialGradient id="grad-${mod.id}" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="${planetSecondary}" stop-opacity="0.92" />
          <stop offset="68%" stop-color="${planetPrimary}" />
          <stop offset="100%" stop-color="${mod.theme.skyTint}" />
        </radialGradient>
      </defs>

      <!-- 外層軌道環 -->
      <ellipse cx="110" cy="116" rx="94" ry="26" fill="none" stroke="${planetSecondary}" stroke-opacity="0.45" stroke-width="2" transform="rotate(-14 110 116)" />

      <!-- 星球本體 -->
      <circle cx="110" cy="112" r="68" fill="url(#grad-${mod.id})" />

      <!-- 地形輪廓 -->
      <path d="M56 122 Q86 98 118 112 T168 104 A68 68 0 0 1 56 122 Z" fill="rgba(255,255,255,0.16)" />

      <!-- 成長階段 1+：營火營地與林木 -->
      ${
        growthStage >= 1
          ? `<g transform="translate(76, 62)">
               <polygon points="10,20 18,4 26,20" fill="#fef3c7" opacity="0.92" />
               <circle cx="34" cy="16" r="6" fill="#bbf7d0" opacity="0.88" />
               <rect x="33" y="18" width="2" height="5" fill="#fef3c7" />
             </g>`
          : ''
      }

      <!-- 成長階段 2+：觀星燈塔 -->
      ${
        growthStage >= 2
          ? `<g transform="translate(124, 52)">
               <rect x="6" y="10" width="8" height="20" rx="2" fill="#ffffff" opacity="0.95" />
               <polygon points="4,10 10,3 16,10" fill="${planetSecondary}" />
               <line x1="16" y1="8" x2="36" y2="2" stroke="#fef08a" stroke-width="2.5" stroke-linecap="round" opacity="0.8" />
             </g>`
          : ''
      }

      <!-- 成長階段 3+：語言學院穹頂 -->
      ${
        growthStage >= 3
          ? `<g transform="translate(95, 42)">
               <path d="M2,18 A13,13 0 0 1 28,18 Z" fill="#ffffff" opacity="0.92" />
               <rect x="0" y="18" width="30" height="8" rx="1.5" fill="#f8fafc" />
             </g>`
          : ''
      }

      <!-- 成長階段 4：冠軍皇冠旗幟 -->
      ${
        growthStage >= 4
          ? `<g transform="translate(103, 22)">
               <polygon points="0,14 4,4 9,10 14,4 18,14" fill="#fde047" />
             </g>`
          : ''
      }

      <!-- 星球代碼徽記 -->
      <text x="110" y="124" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, monospace" font-size="28" font-weight="600" letter-spacing="2">${mod.code}</text>
      <text x="110" y="144" text-anchor="middle" fill="rgba(255,255,255,0.88)" font-size="11" font-weight="500">${escapeHtml(mod.nativeName)}</text>
    </svg>
  `;
}

export function mountLanguageAtlasScreen(
  container: HTMLElement,
  ctx: AppContext,
): () => void {
  const activeLang = ctx.getActiveLanguage();
  let focusedIdx = Math.max(
    0,
    ALL_LANGUAGE_MODULES.findIndex((m) => m.id === activeLang),
  );
  let dragStartX: number | null = null;
  let isTransitioning = false;

  const shiftFocus = (delta: -1 | 1) => {
    focusedIdx = (focusedIdx + delta + ALL_LANGUAGE_MODULES.length) % ALL_LANGUAGE_MODULES.length;
    render(delta > 0 ? 'next' : 'prev');
  };

  const launchToRealm = async (mod: LanguageModule, targetRoute: 'hub' | 'beginner') => {
    if (isTransitioning) return;
    isTransitioning = true;
    try {
      await ctx.switchLanguage(mod.id, targetRoute);
    } finally {
      isTransitioning = false;
    }
  };

  const render = (animateDir?: 'prev' | 'next') => {
    const profile = ctx.getProfile();
    const total = ALL_LANGUAGE_MODULES.length;
    const focused = ALL_LANGUAGE_MODULES[focusedIdx]!;
    const prevMod = ALL_LANGUAGE_MODULES[(focusedIdx - 1 + total) % total]!;
    const nextMod = ALL_LANGUAGE_MODULES[(focusedIdx + 1) % total]!;

    const lp = getActiveLanguageProgress(profile, focused.id);
    const tierMeta = getTierMeta(focused.id, lp.difficultyLevel);
    const growth = computeGrowthStage(lp);
    const dueCount = getWrongOrDueWordIds(lp.masteryMap).length;
    const hallDone = lp.beginnerHall.completedLessonIds.length;
    const isCurrentActive = profile.activeLanguage === focused.id;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">語言星系群島</h1>
          <p class="page-subtitle">旋轉切換英語、日語、義大利語與德語星域 · 各模式經驗值與等級獨立計算不疊加</p>
        </div>
        <span class="dex-stamp">目前停留：${escapeHtml(
          ALL_LANGUAGE_MODULES.find((m) => m.id === profile.activeLanguage)?.realmName ?? '關都英語星',
        )}</span>
      </div>

      <div class="atlas-grid">
        <section class="atlas-stage" id="atlas-stage" aria-label="語言星球切換轉盤">
          <div class="atlas-starfield" aria-hidden="true"></div>

          <div class="atlas-orbit-row">
            <button type="button" class="atlas-satellite" id="btn-atlas-prev-sat" title="切換至${escapeHtml(prevMod.realmName)}">
              <span class="atlas-sat-dot" style="background:${prevMod.theme.planetPrimary};"></span>
              <span class="mono">${prevMod.code}</span>
              <span class="atlas-sat-name">${escapeHtml(prevMod.name)}</span>
            </button>

            <div class="atlas-hero-planet" id="atlas-hero-planet">
              ${renderPlanetSvg(focused, growth.stage)}
              <div class="atlas-growth-pill">
                <span>星島演化：${escapeHtml(growth.label)}</span>
              </div>
            </div>

            <button type="button" class="atlas-satellite" id="btn-atlas-next-sat" title="切換至${escapeHtml(nextMod.realmName)}">
              <span class="atlas-sat-dot" style="background:${nextMod.theme.planetPrimary};"></span>
              <span class="mono">${nextMod.code}</span>
              <span class="atlas-sat-name">${escapeHtml(nextMod.name)}</span>
            </button>
          </div>

          <div class="atlas-controls">
            <button type="button" id="btn-atlas-prev" class="btn btn-sm">
              ${iconMarkup('chevron-left')}
              <span>上一座</span>
            </button>
            <div class="atlas-dots" role="tablist" aria-label="星球指標">
              ${ALL_LANGUAGE_MODULES.map(
                (m, idx) => `
                  <button
                    type="button"
                    class="atlas-dot ${idx === focusedIdx ? 'active' : ''}"
                    data-atlas-idx="${idx}"
                    aria-label="${escapeHtml(m.realmName)}"
                    style="${idx === focusedIdx ? `background:${m.theme.planetPrimary};` : ''}"
                  ></button>
                `,
              ).join('')}
            </div>
            <button type="button" id="btn-atlas-next" class="btn btn-sm">
              <span>下一座</span>
              ${iconMarkup('chevron-right')}
            </button>
          </div>
        </section>

        <section class="card atlas-intel-card" style="display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <span class="dex-stamp" style="color:${focused.theme.lightAccent};">${escapeHtml(focused.examSystem)}</span>
            ${isCurrentActive ? '<span class="dex-stamp">目前所在星域</span>' : '<span class="dex-stamp">切換觸發星際躍遷</span>'}
          </div>

          <div>
            <h2 style="font-size:1.5rem;margin-bottom:4px;">${escapeHtml(focused.realmName)} <span style="font-size:0.95rem;color:var(--text-muted);font-weight:400;">${escapeHtml(focused.nativeName)}</span></h2>
            <p style="font-size:0.875rem;color:var(--text-secondary);">${escapeHtml(focused.realmTagline)}</p>
          </div>

          <div class="atlas-xp-box">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.82rem;margin-bottom:6px;">
              <span style="font-weight:600;">${escapeHtml(focused.code)} 獨立等級 Lv.${lp.level}</span>
              <span class="mono" style="color:var(--text-secondary);">XP ${lp.xp} / 100（不跨語疊加）</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${Math.min(100, lp.xp)}%;background:${focused.theme.planetPrimary};"></div>
            </div>
          </div>

          <div class="atlas-metrics-grid">
            <div class="atlas-metric">
              <span class="stat-label">檢定分級</span>
              <span class="mono" style="font-weight:600;font-size:0.95rem;">${escapeHtml(tierMeta.examBadge)} · Lv.${lp.difficultyLevel}</span>
            </div>
            <div class="atlas-metric">
              <span class="stat-label">道館徽章</span>
              <span class="mono" style="font-weight:600;font-size:0.95rem;">${lp.badges.length} / 10</span>
            </div>
            <div class="atlas-metric">
              <span class="stat-label">入門殿堂</span>
              <span class="mono" style="font-weight:600;font-size:0.95rem;">${lp.beginnerHall.graduated ? '已畢業' : `${hallDone} / 4 單元`}</span>
            </div>
            <div class="atlas-metric">
              <span class="stat-label">待複習詞彙</span>
              <span class="mono" style="font-weight:600;font-size:0.95rem;">${dueCount} 題</span>
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;margin-top:auto;">
            <button type="button" id="btn-atlas-enter-hub" class="btn btn-primary btn-lg btn-block" style="background:${focused.theme.planetPrimary};border-color:${focused.theme.planetPrimary};">
              ${iconMarkup('rocket')}
              <span>${isCurrentActive ? `進入${focused.name}冒險總部` : `躍遷前往${focused.realmName}`}</span>
            </button>
            <button type="button" id="btn-atlas-enter-hall" class="btn btn-lg btn-block">
              ${iconMarkup('graduation-cap')}
              <span>零基礎必看：前往${escapeHtml(focused.name)}入門殿堂</span>
            </button>
          </div>
        </section>
      </div>

      <section style="margin-top:20px;">
        <h2 class="section-title">四星域獨立進度總覽</h2>
        <div class="atlas-summary-row">
          ${ALL_LANGUAGE_MODULES.map((m, idx) => {
            const p = getActiveLanguageProgress(profile, m.id);
            const t = getTierMeta(m.id, p.difficultyLevel);
            const isSel = idx === focusedIdx;
            return `
              <button type="button" class="atlas-summary-card ${isSel ? 'active' : ''}" data-atlas-card="${idx}">
                <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
                  <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;">
                    <span class="atlas-sat-dot" style="background:${m.theme.planetPrimary};"></span>
                    <span>${escapeHtml(m.name)}</span>
                  </span>
                  <span class="dex-stamp">Lv.${p.level}</span>
                </div>
                <div class="mono" style="font-size:0.76rem;color:var(--text-secondary);text-align:left;">
                  ${escapeHtml(t.examBadge)} · XP ${p.xp}/100 · 徽章 ${p.badges.length}/10
                </div>
                <div class="progress-track" style="width:100%;">
                  <div class="progress-fill" style="width:${Math.min(100, p.xp)}%;background:${m.theme.planetPrimary};"></div>
                </div>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    `;

    refreshIcons(container);

    const heroPlanet = container.querySelector<HTMLElement>('#atlas-hero-planet');
    if (animateDir && heroPlanet) {
      AnimationDirector.animateAtlasCarousel(heroPlanet, animateDir);
    }

    container.querySelector('#btn-atlas-prev')?.addEventListener('click', () => shiftFocus(-1));
    container.querySelector('#btn-atlas-next')?.addEventListener('click', () => shiftFocus(1));
    container.querySelector('#btn-atlas-prev-sat')?.addEventListener('click', () => shiftFocus(-1));
    container.querySelector('#btn-atlas-next-sat')?.addEventListener('click', () => shiftFocus(1));

    container.querySelectorAll<HTMLButtonElement>('[data-atlas-idx], [data-atlas-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.atlasIdx ?? btn.dataset.atlasCard);
        if (!Number.isNaN(nextIdx) && nextIdx !== focusedIdx) {
          const dir = nextIdx > focusedIdx ? 'next' : 'prev';
          focusedIdx = nextIdx;
          render(dir);
        }
      });
    });

    container.querySelector('#btn-atlas-enter-hub')?.addEventListener('click', () => {
      void launchToRealm(focused, 'hub');
    });

    container.querySelector('#btn-atlas-enter-hall')?.addEventListener('click', () => {
      void launchToRealm(focused, 'beginner');
    });

    const stage = container.querySelector<HTMLElement>('#atlas-stage');
    if (stage) {
      stage.addEventListener('pointerdown', (e) => {
        dragStartX = e.clientX;
      });
      stage.addEventListener('pointerup', (e) => {
        if (dragStartX === null) return;
        const delta = e.clientX - dragStartX;
        dragStartX = null;
        if (Math.abs(delta) >= 48) {
          shiftFocus(delta < 0 ? 1 : -1);
        }
      });
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      shiftFocus(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      shiftFocus(1);
    }
  };

  window.addEventListener('keydown', onKeyDown);
  render();
  AnimationDirector.animateViewEnter(container);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
