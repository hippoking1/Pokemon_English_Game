import { SoundEngine } from '../../audio/sound-engine';
import {
  POKEMON_LIST,
  TYPE_META,
  formatDexNumber,
  getPokemonById,
} from '../../data/pokemon';
import {
  EVOLUTION_COST_COINS,
  canEvolvePokemon,
  getTrainingCost,
  trainPokemonStat,
} from '../../engine/progression-engine';
import type { PokemonSpecies, PokemonType } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import {
  escapeHtml,
  iconMarkup,
  openModalDialog,
  refreshIcons,
  showToast,
} from '../feedback';

export function renderPokedexScreen(container: HTMLElement, ctx: AppContext): void {
  let filterStatus: 'all' | 'owned' | 'locked' = 'all';
  let filterType: PokemonType | 'all' = 'all';
  let query = '';

  const openPokemonDialog = (species: PokemonSpecies) => {
    const profile = ctx.getProfile();
    const ownedCount = profile.capturedPokemons[species.id] ?? 0;
    if (ownedCount <= 0) return;

    const renderDialogBody = (dialog: HTMLDialogElement) => {
      const p = ctx.getProfile();
      const stats = p.pokemonTraining[species.id] ?? { hp: 0, atk: 0, def: 0 };
      const isActive = p.activePokemonId === species.id;
      const typeMeta = TYPE_META[species.type];
      const evo = canEvolvePokemon(p, species.id);

      const body = dialog.querySelector('.dialog-body')!;
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div style="display:flex;align-items:center;gap:16px;">
            <div class="partner-art-frame" style="width:112px;height:112px;margin:0;flex-shrink:0;">
              <img src="${species.sprite}" alt="${species.name}" />
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;min-inline-size:0;">
              <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
                <span class="dex-stamp">${formatDexNumber(species.dexNumber)}</span>
                <span class="type-badge" style="color:${typeMeta.color};background:${typeMeta.softBg};">${typeMeta.label}屬性</span>
                <span class="dex-stamp">收服 ×${p.capturedPokemons[species.id] ?? 0}</span>
              </div>
              <div style="font-size:1.25rem;font-weight:500;">${escapeHtml(species.name)} <span style="font-size:0.875rem;color:var(--text-muted);">${species.enName}</span></div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <span class="move-chip" style="--move-color:${species.normalMove.color};">一般技：${escapeHtml(species.normalMove.name)}</span>
                <span class="move-chip is-ult" style="--move-color:${species.ultimateMove.color};">必殺：${escapeHtml(species.ultimateMove.name)}</span>
              </div>
              <div style="font-size:0.8125rem;color:var(--text-secondary);" class="mono">持有金幣：${p.coins}</div>
            </div>
          </div>

          <div>
            <button type="button" id="dlg-set-active" class="btn ${isActive ? '' : 'btn-primary'} btn-block" ${isActive ? 'disabled' : ''}>
              ${iconMarkup('check-circle-2')}
              <span>${isActive ? '目前為現役出戰夥伴' : '設為現役出戰夥伴'}</span>
            </button>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:0.875rem;font-weight:500;">屬性強化訓練</div>
            ${(['hp', 'atk', 'def'] as const)
              .map((stat) => {
                const lv = stats[stat];
                const cost = getTrainingCost(lv);
                const label =
                  stat === 'hp'
                    ? `生命值 HP (+${lv * 12})`
                    : stat === 'atk'
                      ? `攻擊力 ATK (+${lv * 3})`
                      : `防禦力 DEF (+${lv * 2})`;
                return `
                  <div class="list-row" style="padding:10px 12px;">
                    <div>
                      <div style="font-size:0.875rem;font-weight:500;">${label}</div>
                      <div class="mono" style="font-size:0.75rem;color:var(--text-muted);">目前 Lv.${lv}</div>
                    </div>
                    <button type="button" class="btn btn-sm" data-train-stat="${stat}">
                      訓練（${cost} 金幣）
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="card card-compact" style="background:var(--bg-raised);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span style="font-weight:500;font-size:0.875rem;">進化試煉</span>
              ${evo.targetName ? `<span class="dex-stamp">目標：${escapeHtml(evo.targetName)}</span>` : ''}
            </div>
            <p style="font-size:0.8125rem;color:var(--text-secondary);margin-bottom:10px;">
              ${
                evo.eligible
                  ? `條件已達成（訓練總和 Lv.${evo.totalTraining}/5），花費 ${EVOLUTION_COST_COINS} 金幣進入進化試煉。`
                  : escapeHtml(evo.reason ?? '無法進化')
              }
            </p>
            <button type="button" id="dlg-start-evo" class="btn btn-dark btn-sm btn-block" ${evo.eligible ? '' : 'disabled'}>
              ${iconMarkup('sparkles')}
              <span>發起進化試煉（${EVOLUTION_COST_COINS} 金幣）</span>
            </button>
          </div>
        </div>
      `;

      refreshIcons(body);

      body.querySelector('#dlg-set-active')?.addEventListener('click', async () => {
        p.activePokemonId = species.id;
        await ctx.persistProfile(true);
        ctx.refreshChrome();
        showToast(`已派駐「${species.name}」為現役出戰夥伴`, 'ok');
        renderDialogBody(dialog);
        renderList();
      });

      body.querySelectorAll<HTMLButtonElement>('[data-train-stat]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const stat = btn.dataset.trainStat as 'hp' | 'atk' | 'def';
          const res = trainPokemonStat(p, species.id, stat);
          if (!res.ok) {
            showToast(res.error ?? '訓練失敗', 'warn');
            return;
          }
          SoundEngine.playCorrect(2);
          await ctx.persistProfile(true);
          ctx.refreshChrome();
          showToast(`${species.name} ${stat.toUpperCase()} 升至 Lv.${res.newLevel}`, 'ok');
          renderDialogBody(dialog);
        });
      });

      body.querySelector('#dlg-start-evo')?.addEventListener('click', async () => {
        if (p.energyLeftSeconds <= 0) {
          showToast('今日學習能量不足，請先補充能量', 'warn');
          return;
        }
        p.coins -= EVOLUTION_COST_COINS;
        await ctx.persistProfile(true);
        ctx.refreshChrome();
        dialog.close('evolve');
        ctx.startBattle({ mode: 'evolution', evolutionSourceId: species.id });
      });
    };

    openModalDialog(`${species.name} 圖鑑與養成`, '', {
      onMount: (dialog) => renderDialogBody(dialog),
    });
  };

  const renderList = () => {
    const profile = ctx.getProfile();
    const grid = container.querySelector<HTMLElement>('#pokedex-grid');
    const summary = container.querySelector<HTMLElement>('#pokedex-summary');
    if (!grid) return;

    const uniqueOwned = Object.values(profile.capturedPokemons).filter((c) => c > 0).length;
    if (summary) summary.textContent = `已登錄 ${uniqueOwned} / ${POKEMON_LIST.length} 種`;

    const normalizedQ = query.trim().toLowerCase();
    const filtered = POKEMON_LIST.filter((p) => {
      const owned = (profile.capturedPokemons[p.id] ?? 0) > 0;
      if (filterStatus === 'owned' && !owned) return false;
      if (filterStatus === 'locked' && owned) return false;
      if (filterType !== 'all' && p.type !== filterType) return false;
      if (
        normalizedQ &&
        !p.name.toLowerCase().includes(normalizedQ) &&
        !p.enName.toLowerCase().includes(normalizedQ) &&
        !String(p.dexNumber).includes(normalizedQ)
      ) {
        return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--text-secondary);">沒有符合篩選條件的寶可夢</div>`;
      return;
    }

    grid.innerHTML = filtered
      .map((p) => {
        const count = profile.capturedPokemons[p.id] ?? 0;
        const owned = count > 0;
        const isActive = profile.activePokemonId === p.id;
        const tMeta = TYPE_META[p.type];
        return `
          <button
            type="button"
            class="dex-card ${owned ? '' : 'locked'} ${isActive ? 'active-partner' : ''}"
            data-dex-id="${p.id}"
            ${owned ? '' : 'disabled'}
          >
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
              <span class="mono" style="font-size:0.72rem;color:var(--text-muted);">${formatDexNumber(p.dexNumber)}</span>
              ${
                isActive
                  ? '<span class="dex-stamp" style="color:var(--accent-ink);border-color:var(--accent);">出戰中</span>'
                  : owned
                    ? `<span class="mono" style="font-size:0.72rem;color:var(--text-secondary);">×${count}</span>`
                    : ''
              }
            </div>
            <img class="dex-card-art" src="${p.sprite}" alt="${owned ? p.name : '未登錄寶可夢'}" loading="lazy" />
            <div style="display:flex;flex-direction:column;gap:2px;width:100%;">
              <span style="font-weight:500;font-size:0.875rem;">${owned ? escapeHtml(p.name) : '未發現'}</span>
              <span style="font-size:0.72rem;color:${owned ? tMeta.color : 'var(--text-muted)'};">${owned ? `${tMeta.label} · Lv.${p.levelTier}` : `出沒 Lv.${p.levelTier}`}</span>
            </div>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll<HTMLButtonElement>('[data-dex-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const species = getPokemonById(btn.dataset.dexId ?? '');
        if (species) openPokemonDialog(species);
      });
    });
  };

  const types = Object.keys(TYPE_META) as PokemonType[];
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">圖鑑與夥伴養成</h1>
        <p class="page-subtitle">點擊任意已收服寶可夢即可更換出戰夥伴、訓練 HP / ATK / DEF 或發起進化試煉</p>
      </div>
      <span class="dex-stamp" id="pokedex-summary"></span>
    </div>

    <div class="filter-bar">
      <div class="segmented" style="max-width:260px;">
        <button type="button" class="segmented-btn active" data-f-status="all">全部</button>
        <button type="button" class="segmented-btn" data-f-status="owned">已收服</button>
        <button type="button" class="segmented-btn" data-f-status="locked">未發現</button>
      </div>

      <select id="pokedex-type-filter" class="select" style="width:auto;min-width:130px;" aria-label="依屬性篩選">
        <option value="all">全部屬性</option>
        ${types.map((t) => `<option value="${t}">${TYPE_META[t].label}屬性</option>`).join('')}
      </select>

      <input id="pokedex-search" class="input" type="search" placeholder="搜尋中文、英文或編號" style="flex:1;min-width:180px;max-width:280px;" />
    </div>

    <div class="pokedex-grid" id="pokedex-grid"></div>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);
  renderList();

  container.querySelectorAll<HTMLButtonElement>('[data-f-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filterStatus = btn.dataset.fStatus as 'all' | 'owned' | 'locked';
      container
        .querySelectorAll('[data-f-status]')
        .forEach((el) => el.classList.remove('active'));
      btn.classList.add('active');
      renderList();
    });
  });

  container
    .querySelector<HTMLSelectElement>('#pokedex-type-filter')
    ?.addEventListener('change', (e) => {
      filterType = (e.target as HTMLSelectElement).value as PokemonType | 'all';
      renderList();
    });

  container
    .querySelector<HTMLInputElement>('#pokedex-search')
    ?.addEventListener('input', (e) => {
      query = (e.target as HTMLInputElement).value;
      renderList();
    });
}
