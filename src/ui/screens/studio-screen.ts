import {
  BUILTIN_QUESTION_PACKS,
  SAMPLE_CUSTOM_PACK_TEMPLATE,
} from '../../data/packs';
import { validateQuestionPack } from '../../engine/question-engine';
import type { QuestionPack, VocabEntry } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import {
  escapeHtml,
  iconMarkup,
  openModalDialog,
  refreshIcons,
  showToast,
} from '../feedback';

export function renderStudioScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();
  const customPacks = ctx.getCustomPacks();
  const disabledSet = new Set(profile.settings.disabledPackIds);

  const openImportDialog = () => {
    const sampleJson = JSON.stringify(SAMPLE_CUSTOM_PACK_TEMPLATE, null, 2);
    openModalDialog(
      '匯入 JSON 自訂題庫包',
      `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <p style="font-size:0.85rem;color:var(--text-secondary);">
            貼上符合格式的 JSON，或直接修改下方範例。系統會自動為每個單字衍生出英選中、中選英、聽力、拼字與例句挖空題型。
          </p>
          <textarea id="import-json-input" class="textarea" rows="12">${escapeHtml(sampleJson)}</textarea>
          <div id="import-error" style="font-size:0.8125rem;color:var(--danger);"></div>
          <div class="dialog-actions">
            <form method="dialog"><button type="submit" value="cancel" class="btn">取消</button></form>
            <button type="button" id="btn-confirm-import" class="btn btn-primary">驗證並儲存題庫包</button>
          </div>
        </div>
      `,
      {
        onMount: (dialog) => {
          const input = dialog.querySelector<HTMLTextAreaElement>('#import-json-input')!;
          const errEl = dialog.querySelector<HTMLElement>('#import-error')!;
          dialog.querySelector('#btn-confirm-import')?.addEventListener('click', async () => {
            try {
              const parsed = JSON.parse(input.value) as unknown;
              const result = validateQuestionPack(parsed);
              if (!result.ok || !result.pack) {
                errEl.textContent = result.errors.join(' ');
                return;
              }
              await ctx.repo.saveCustomPack(profile.uid, result.pack);
              const nextPacks = [
                result.pack,
                ...ctx.getCustomPacks().filter((p) => p.id !== result.pack!.id),
              ];
              ctx.setCustomPacks(nextPacks);
              dialog.close('saved');
              showToast(`已匯入「${result.pack.name}」（${result.pack.entries.length} 題）`, 'ok');
              renderStudioScreen(container, ctx);
            } catch {
              errEl.textContent = 'JSON 語法解析失敗，請檢查括號與逗號格式。';
            }
          });
        },
      },
    );
  };

  const openQuickCreateDialog = () => {
    openModalDialog(
      '快速新增自訂單字集',
      `
        <form id="quick-pack-form" style="display:flex;flex-direction:column;gap:12px;">
          <div class="field">
            <label class="field-label" for="qp-name">題庫名稱</label>
            <input id="qp-name" class="input" type="text" placeholder="例如：五年級期中考單字" required />
          </div>
          <div class="field">
            <label class="field-label" for="qp-level">對應難度等級 (1-10)</label>
            <input id="qp-level" class="input" type="number" min="1" max="10" value="${profile.difficultyLevel}" required />
          </div>
          <div class="field">
            <label class="field-label" for="qp-lines">單字列表（每行格式：英文, 中文翻譯, 例句[選填]）</label>
            <textarea id="qp-lines" class="textarea" rows="7" placeholder="notebook, 筆記本, Write new words in your notebook.&#10;library, 圖書館, We read quietly in the library." required></textarea>
          </div>
          <div class="dialog-actions">
            <button type="button" id="qp-cancel" class="btn">取消</button>
            <button type="submit" class="btn btn-primary">建立題庫包</button>
          </div>
        </form>
      `,
      {
        onMount: (dialog) => {
          dialog.querySelector('#qp-cancel')?.addEventListener('click', () => dialog.close());
          dialog.querySelector('#quick-pack-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = dialog.querySelector<HTMLInputElement>('#qp-name')!.value.trim();
            const levelTier = Number(dialog.querySelector<HTMLInputElement>('#qp-level')!.value) || 1;
            const lines = dialog
              .querySelector<HTMLTextAreaElement>('#qp-lines')!
              .value.split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean);

            const entries: VocabEntry[] = [];
            lines.forEach((line, idx) => {
              const parts = line.split(/[,，]/).map((s) => s.trim());
              const word = parts[0] ?? '';
              const answer = parts[1] ?? '';
              const example = parts[2] || `I practiced the word ${word} today.`;
              if (word && answer) {
                entries.push({
                  id: `custom-${Date.now().toString(36)}-${idx}`,
                  word,
                  phonetic: '',
                  partOfSpeech: 'n.',
                  translation: answer,
                  answer,
                  example,
                  exampleTranslation: `例句對應「${answer}」。`,
                  tags: ['custom'],
                });
              }
            });

            if (entries.length === 0) {
              showToast('請至少輸入一筆「英文, 中文」單字資料', 'warn');
              return;
            }

            const pack: QuestionPack = {
              id: `custom-${Date.now().toString(36)}`,
              name,
              description: `共 ${entries.length} 筆自訂單字`,
              levelTier: Math.max(1, Math.min(10, levelTier)),
              isBuiltin: false,
              enabled: true,
              author: profile.username,
              createdAt: new Date().toISOString().slice(0, 10),
              entries,
            };

            await ctx.repo.saveCustomPack(profile.uid, pack);
            ctx.setCustomPacks([pack, ...ctx.getCustomPacks()]);
            dialog.close('created');
            showToast(`已建立題庫包「${pack.name}」`, 'ok');
            renderStudioScreen(container, ctx);
          });
        },
      },
    );
  };

  const renderPackRow = (pack: QuestionPack) => {
    const isEnabled = !disabledSet.has(pack.id);
    return `
      <div class="list-row">
        <div style="min-inline-size:0;flex:1;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-weight:500;">${escapeHtml(pack.name)}</span>
            <span class="dex-stamp">Lv.${pack.levelTier}</span>
            <span class="dex-stamp">${pack.entries.length} 單字</span>
            ${pack.isBuiltin ? '<span class="dex-stamp">內建</span>' : '<span class="dex-stamp" style="color:var(--accent-ink);">自訂</span>'}
          </div>
          <div style="font-size:0.8125rem;color:var(--text-secondary);margin-top:2px;">${escapeHtml(pack.description)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button type="button" class="btn btn-sm ${isEnabled ? 'btn-dark' : ''}" data-toggle-pack="${pack.id}">
            ${isEnabled ? '已啟用' : '已停用'}
          </button>
          <button type="button" class="btn btn-sm" data-export-pack="${pack.id}" aria-label="匯出 JSON">
            ${iconMarkup('download')}
          </button>
          ${
            !pack.isBuiltin
              ? `<button type="button" class="btn btn-sm" data-delete-pack="${pack.id}" aria-label="刪除題庫包">${iconMarkup('trash-2')}</button>`
              : ''
          }
        </div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">題庫工作坊</h1>
        <p class="page-subtitle">自由擴充老師指定單字、匯入 JSON 題庫包，系統自動生成 6 種互動題型</p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" id="btn-quick-create-pack" class="btn btn-primary btn-sm">
          ${iconMarkup('plus')}
          <span>快速建立單字集</span>
        </button>
        <button type="button" id="btn-import-json" class="btn btn-sm">
          ${iconMarkup('upload')}
          <span>匯入 JSON</span>
        </button>
      </div>
    </div>

    <section style="margin-bottom:24px;">
      <h2 class="section-title">我的自訂題庫（${customPacks.length}）</h2>
      ${
        customPacks.length === 0
          ? `<div class="card" style="color:var(--text-secondary);">尚未建立自訂題庫。可點擊右上方「快速建立單字集」或「匯入 JSON」擴充專屬考題。</div>`
          : `<div class="list-stack">${customPacks.map(renderPackRow).join('')}</div>`
      }
    </section>

    <section>
      <h2 class="section-title">內建分級核心題庫（Lv.1 ~ Lv.10，共 200 單字 + 16 組動態文法）</h2>
      <div class="list-stack">
        ${BUILTIN_QUESTION_PACKS.map(renderPackRow).join('')}
      </div>
    </section>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);

  container.querySelector('#btn-quick-create-pack')?.addEventListener('click', openQuickCreateDialog);
  container.querySelector('#btn-import-json')?.addEventListener('click', openImportDialog);

  const allPacks = [...customPacks, ...BUILTIN_QUESTION_PACKS];

  container.querySelectorAll<HTMLButtonElement>('[data-toggle-pack]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.togglePack!;
      const curr = new Set(profile.settings.disabledPackIds);
      if (curr.has(id)) curr.delete(id);
      else curr.add(id);

      // 確保至少保留一個啟用題庫
      const remainingActive = allPacks.filter((p) => !curr.has(p.id));
      if (remainingActive.length === 0) {
        showToast('至少需要保留一個啟用的題庫包', 'warn');
        return;
      }

      profile.settings.disabledPackIds = Array.from(curr);
      await ctx.persistProfile(true);
      renderStudioScreen(container, ctx);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-export-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pack = allPacks.find((p) => p.id === btn.dataset.exportPack);
      if (!pack) return;
      const blob = new Blob([JSON.stringify(pack, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pack.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`已匯出 ${pack.id}.json`, 'ok');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-delete-pack]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.deletePack!;
      await ctx.repo.deleteCustomPack(profile.uid, id);
      ctx.setCustomPacks(ctx.getCustomPacks().filter((p) => p.id !== id));
      showToast('已刪除自訂題庫包', 'ok');
      renderStudioScreen(container, ctx);
    });
  });
}
