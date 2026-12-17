import { BUILTIN_NPC_OPPONENTS } from '../../data/npc-opponents';
import { TYPE_META, getPokemonById } from '../../data/pokemon';
import { toPublicSummary } from '../../engine/progression-engine';
import { getLanguageModule } from '../../languages/registry';
import type { PublicTrainerSummary } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

export function renderArenaScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();
  const activeLang = ctx.getActiveLanguage();
  const langMod = getLanguageModule(activeLang);
  let tab: 'opponents' | 'leaderboard' | 'history' = 'opponents';
  let leaderboard: PublicTrainerSummary[] = [];
  let loading = true;
  let loadError: string | null = null;

  const render = () => {
    const activeSpecies =
      getPokemonById(profile.activePokemonId) ?? getPokemonById(profile.starterId)!;
    const realOpponents = leaderboard.filter((t) => t.uid !== profile.uid);
    // 若雲端尚無其他真人訓練家（或不足 3 人），自動補上內建模擬對手確保隨時能開打
    const existingUids = new Set(realOpponents.map((o) => o.uid));
    const opponents: PublicTrainerSummary[] =
      realOpponents.length >= 3
        ? realOpponents
        : [
            ...realOpponents,
            ...BUILTIN_NPC_OPPONENTS.filter((npc) => !existingUids.has(npc.uid)),
          ];

    let tabContent = '';
    if (loading) {
      tabContent = `<div class="card" style="color:var(--text-secondary);">正在載入訓練家名冊…</div>`;
    } else if (tab === 'opponents') {
      tabContent = `
        ${
          loadError
            ? `<div class="card card-compact" style="margin-bottom:12px;border-color:var(--warn);background:var(--warn-soft);font-size:0.85rem;">
                 ${escapeHtml(loadError)}（目前顯示系統模擬對手供練習）
               </div>`
            : ''
        }
        <div class="list-stack">
          ${opponents
            .map((opp) => {
              const ace = getPokemonById(opp.acePokemonId) ?? getPokemonById('pkmn-025')!;
              const tMeta = TYPE_META[ace.type];
              const isNpc = opp.uid.startsWith('npc-');
              return `
                <div class="list-row">
                  <div style="display:flex;align-items:center;gap:12px;">
                    <img src="${ace.sprite}" alt="${ace.name}" style="width:48px;height:48px;object-fit:contain;" loading="lazy" />
                    <div>
                      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                        <span style="font-weight:500;">${escapeHtml(opp.username)}</span>
                        <span class="dex-stamp">${escapeHtml(langMod.code)} Lv.${opp.languageLevels?.[activeLang] ?? opp.level}</span>
                        <span class="type-badge" style="color:${tMeta.color};background:${tMeta.softBg};">${ace.name}</span>
                        ${isNpc ? '<span class="dex-stamp">系統模擬</span>' : ''}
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
        </div>
      `;
    } else if (tab === 'leaderboard') {
      const boardList =
        leaderboard.length > 0 ? leaderboard : [toPublicSummary(profile), ...BUILTIN_NPC_OPPONENTS];
      tabContent = `<div class="list-stack">
        ${boardList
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
                    <div class="mono" style="font-size:0.78rem;color:var(--text-secondary);">${escapeHtml(langMod.code)} Lv.${t.languageLevels?.[activeLang] ?? t.level} · 圖鑑 ${t.capturedUnique} 種 · 徽章 ${t.badgesCount}</div>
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
          <h1 class="page-title">${escapeHtml(langMod.name)}訓練家競技場</h1>
          <p class="page-subtitle">出戰夥伴：${escapeHtml(activeSpecies.name)}（${escapeHtml(activeSpecies.ultimateMove.name)}） · 個人戰績 ${profile.pvpWins} 勝 / ${profile.pvpLosses} 敗</p>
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
    loadError = null;
    render();
    try {
      // 先確保本人公開檔案已同步，避免剛註冊進競技場查無本人
      await ctx.persistProfile(true);
      leaderboard = await ctx.repo.listLeaderboard(30);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      console.error('[Arena] Failed to load leaderboard:', err);
      loadError =
        code === 'permission-denied'
          ? 'Firestore 安全規則尚未允許讀取 publicProfiles（請確認已發佈 firestore.rules）'
          : `讀取雲端排行榜失敗${code ? ` (${code})` : ''}`;
      showToast(loadError, 'warn', 3600);
    } finally {
      loading = false;
      render();
    }
  };

  AnimationDirector.animateViewEnter(container);
  void fetchData();
}
