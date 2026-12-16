import { TYPE_META, getPokemonById } from '../../data/pokemon';
import type { PublicTrainerSummary } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

export function renderArenaScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();
  let tab: 'opponents' | 'leaderboard' | 'history' = 'opponents';
  let leaderboard: PublicTrainerSummary[] = [];
  let loading = true;

  const render = () => {
    const activeSpecies =
      getPokemonById(profile.activePokemonId) ?? getPokemonById(profile.starterId)!;
    const opponents = leaderboard.filter((t) => t.uid !== profile.uid);

    let tabContent = '';
    if (loading) {
      tabContent = `<div class="card" style="color:var(--text-secondary);">正在載入訓練家名冊…</div>`;
    } else if (tab === 'opponents') {
      tabContent =
        opponents.length === 0
          ? `<div class="card" style="color:var(--text-secondary);">目前尚無其他可挑戰訓練家，邀請夥伴註冊後即可於此切磋。</div>`
          : `<div class="list-stack">
              ${opponents
                .map((opp) => {
                  const ace = getPokemonById(opp.acePokemonId) ?? getPokemonById('pkmn-025')!;
                  const tMeta = TYPE_META[ace.type];
                  return `
                    <div class="list-row">
                      <div style="display:flex;align-items:center;gap:12px;">
                        <img src="${ace.sprite}" alt="${ace.name}" style="width:48px;height:48px;object-fit:contain;" loading="lazy" />
                        <div>
                          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span style="font-weight:500;">${escapeHtml(opp.username)}</span>
                            <span class="dex-stamp">Lv.${opp.level}</span>
                            <span class="type-badge" style="color:${tMeta.color};background:${tMeta.softBg};">${ace.name}</span>
                          </div>
                          <div style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px;" class="mono">
                            圖鑑 ${opp.capturedUnique} 種 · 戰績 ${opp.pvpWins} 勝 ${opp.pvpLosses} 敗 · 徽章 ${opp.badgesCount}
                          </div>
                        </div>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" data-challenge-uid="${opp.uid}">
                        ${iconMarkup('swords')}
                        <span>發起挑戰</span>
                      </button>
                    </div>
                  `;
                })
                .join('')}
            </div>`;
    } else if (tab === 'leaderboard') {
      tabContent = `<div class="list-stack">
        ${leaderboard
          .map((t, idx) => {
            const ace = getPokemonById(t.acePokemonId) ?? getPokemonById('pkmn-025')!;
            const isSelf = t.uid === profile.uid;
            return `
              <div class="list-row" style="${isSelf ? 'border-color:var(--accent);' : ''}">
                <div style="display:flex;align-items:center;gap:12px;">
                  <span class="dex-stamp" style="min-width:34px;justify-content:center;">#${idx + 1}</span>
                  <img src="${ace.sprite}" alt="${ace.name}" style="width:40px;height:40px;object-fit:contain;" loading="lazy" />
                  <div>
                    <div style="font-weight:500;">${escapeHtml(t.username)} ${isSelf ? '<span class="dex-stamp">你</span>' : ''}</div>
                    <div class="mono" style="font-size:0.78rem;color:var(--text-secondary);">Lv.${t.level} · 圖鑑 ${t.capturedUnique} 種 · 徽章 ${t.badgesCount}</div>
                  </div>
                </div>
                <div class="mono" style="font-size:0.875rem;font-weight:500;">${t.pvpWins} 勝 / ${t.pvpLosses} 敗</div>
              </div>
            `;
          })
          .join('')}
      </div>`;
    } else {
      const history = profile.battleHistory;
      tabContent =
        history.length === 0
          ? `<div class="card" style="color:var(--text-secondary);">尚未有競技場對戰紀錄。</div>`
          : `<div class="list-stack">
              ${history
                .map((h) => {
                  const ace = getPokemonById(h.opponentAceId);
                  return `
                    <div class="list-row">
                      <div style="display:flex;align-items:center;gap:10px;">
                        <span class="dex-stamp" style="color:${h.result === 'win' ? 'var(--ok)' : 'var(--danger)'};">${h.result === 'win' ? '勝利' : '戰敗'}</span>
                        <span>對戰 ${escapeHtml(h.opponentName)} (Lv.${h.opponentLevel})${ace ? ` · ${ace.name}` : ''}</span>
                      </div>
                      <span class="mono" style="font-size:0.78rem;color:var(--text-muted);">${h.date}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>`;
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">訓練家競技場</h1>
          <p class="page-subtitle">出戰夥伴：${escapeHtml(activeSpecies.name)} · 個人戰績 ${profile.pvpWins} 勝 / ${profile.pvpLosses} 敗</p>
        </div>
        <button type="button" id="btn-arena-refresh" class="btn btn-sm">
          ${iconMarkup('refresh-cw')}
          <span>重新整理名單</span>
        </button>
      </div>

      <div class="segmented" style="max-width:420px;margin-bottom:16px;">
        <button type="button" class="segmented-btn ${tab === 'opponents' ? 'active' : ''}" data-arena-tab="opponents">挑戰對手</button>
        <button type="button" class="segmented-btn ${tab === 'leaderboard' ? 'active' : ''}" data-arena-tab="leaderboard">全服排行榜</button>
        <button type="button" class="segmented-btn ${tab === 'history' ? 'active' : ''}" data-arena-tab="history">近期紀錄</button>
      </div>

      ${tabContent}
    `;

    refreshIcons(container);

    container.querySelectorAll<HTMLButtonElement>('[data-arena-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.arenaTab as 'opponents' | 'leaderboard' | 'history';
        render();
      });
    });

    container.querySelector('#btn-arena-refresh')?.addEventListener('click', () => {
      void fetchData();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-challenge-uid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (profile.energyLeftSeconds <= 0) {
          showToast('今日學習能量已耗盡，請先補充能量', 'warn');
          return;
        }
        const target = opponents.find((o) => o.uid === btn.dataset.challengeUid);
        if (target) {
          ctx.startBattle({ mode: 'arena', opponent: target });
        }
      });
    });
  };

  const fetchData = async () => {
    loading = true;
    render();
    try {
      leaderboard = await ctx.repo.listLeaderboard(30);
    } catch {
      showToast('讀取排行榜失敗，請確認網路狀態', 'warn');
    } finally {
      loading = false;
      render();
    }
  };

  AnimationDirector.animateViewEnter(container);
  void fetchData();
}
