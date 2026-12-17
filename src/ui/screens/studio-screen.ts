import { SAMPLE_CUSTOM_PACK_TEMPLATE } from '../../data/packs';
import {
  stripJsonCodeFence,
  validateQuestionPack,
} from '../../engine/question-engine';
import {
  getCachedLanguageResources,
  getLanguageModule,
  preloadLanguageResources,
} from '../../languages/registry';
import type { LanguageId, QuestionPack, VocabEntry } from '../../types/domain';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import {
  escapeHtml,
  iconMarkup,
  openModalDialog,
  refreshIcons,
  showToast,
} from '../feedback';

function buildLlmConversionPrompt(lang: LanguageId): string {
  const mod = getLanguageModule(lang);
  const extraHint =
    lang === 'ja'
      ? '\n     - reading: 假名讀音（平假名或片假名，例如 "たべる"）'
      : lang === 'de'
        ? '\n     - gender: 名詞性別（"m" / "f" / "n"）\n     - article: 德語定冠詞（"der" / "die" / "das"）'
        : lang === 'it'
          ? '\n     - gender: 名詞性別（"m" / "f"）\n     - article: 義語定冠詞（"il" / "la" / "lo" / "l\'"）'
          : '';
  return `請閱讀我上傳的${mod.name}學習檔案（PDF、Word、圖片或文字檔），擷取其中的${mod.name}單字，並嚴格轉換為下方 PokeEnglish 題庫包 JSON 格式。

【輸出規則】
1. 只輸出合法的純 JSON，不要加任何前言、結語、說明或註解。
2. 欄位規格：
   - language: "${lang}"
   - name: 題庫名稱（例如「${mod.name}單元 1」）
   - description: 一句話簡述題庫來源與範圍
   - levelTier: 1 到 10 的整數難度（對應 ${mod.examSystem}）
   - entries: 單字物件陣列，每筆包含：
     - word: ${mod.name}原形單字${extraHint}
     - phonetic: IPA 音標或羅馬拼音
     - partOfSpeech: 詞性縮寫（如 "n.", "v.", "adj.", "adv."）
     - translation: 完整繁體中文解釋
     - answer: 適合按鈕顯示的精簡繁體中文（2~8 字）
     - example: 自然實用的${mod.name}例句，**必須完整包含 word 原字**（系統會自動挖空作為填空題）
     - exampleTranslation: 該例句的繁體中文翻譯
     - distractors: 3 個與 answer 詞性相近但不重複的錯誤繁體中文干擾選項陣列
     - tags: 1~2 個主題標籤
3. 自動跳過頁碼、題號與非單字內容，並去除重複單字。`;
}

export const LLM_CONVERSION_PROMPT = buildLlmConversionPrompt('en');

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy textarea copy
    }
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  ta.remove();
  return ok;
}

export function renderStudioScreen(container: HTMLElement, ctx: AppContext): void {
  const profile = ctx.getProfile();
  const activeLang = ctx.getActiveLanguage();
  const langMod = getLanguageModule(activeLang);
  const cachedRes = getCachedLanguageResources(activeLang);
  const builtinPacks = cachedRes.packs;
  const grammarCount = cachedRes.grammarTemplates.length;
  const customPacks = ctx.getCustomPacks().filter((p) => (p.language ?? 'en') === activeLang);
  const disabledSet = new Set(profile.settings.disabledPackIds);
  const activePrompt = buildLlmConversionPrompt(activeLang);

  if (builtinPacks.length === 0) {
    container.innerHTML = `<div class="card" style="color:var(--text-secondary);">正在載入${escapeHtml(langMod.name)}檢定題庫…</div>`;
    void preloadLanguageResources(activeLang).then(() => {
      renderStudioScreen(container, ctx);
    });
    return;
  }

  const openImportDialog = () => {
    const sampleJson = JSON.stringify(
      { ...SAMPLE_CUSTOM_PACK_TEMPLATE, language: activeLang },
      null,
      2,
    );
    openModalDialog(
      '匯入 JSON 自訂題庫包',
      `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div class="card card-compact" style="background:var(--bg-raised);display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
              <span style="display:inline-flex;align-items:center;gap:6px;font-weight:500;font-size:0.875rem;">
                ${iconMarkup('bot')}
                <span>用 AI 將 PDF / Word / 考卷照片轉成 JSON</span>
              </span>
              <button type="button" id="btn-copy-llm-prompt" class="btn btn-dark btn-sm">
                ${iconMarkup('copy')}
                <span>一鍵複製 Prompt</span>
              </button>
            </div>
            <p style="font-size:0.8125rem;color:var(--text-secondary);">
              複製下方 Prompt 貼給 ChatGPT、Gemini 或 Claude，同時上傳你的 PDF、Word 檔或課本照片，再把 AI 產出的結果直接貼進下方輸入框即可（會自動清除 \`\`\`json 標記）。
            </p>
            <details>
              <summary style="cursor:pointer;font-size:0.8125rem;color:var(--text-secondary);font-weight:500;">預覽完整 AI 轉換 Prompt</summary>
              <textarea id="llm-prompt-preview" class="textarea" rows="8" readonly style="margin-top:8px;font-size:0.75rem;">${escapeHtml(activePrompt)}</textarea>
            </details>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <label class="field-label" for="import-json-input" style="margin:0;">貼上 JSON 內容或載入 .json 檔案</label>
            <label class="btn btn-sm" style="cursor:pointer;">
              ${iconMarkup('file-json')}
              <span>選擇 .json 檔</span>
              <input type="file" id="import-json-file" accept=".json,application/json" style="display:none;" />
            </label>
          </div>

          <textarea id="import-json-input" class="textarea" rows="10">${escapeHtml(sampleJson)}</textarea>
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

          dialog.querySelector('#btn-copy-llm-prompt')?.addEventListener('click', async () => {
            const ok = await copyTextToClipboard(activePrompt);
            showToast(
              ok
                ? '已複製 AI 轉檔 Prompt，貼給 ChatGPT / Gemini / Claude 並附上檔案即可'
                : '複製失敗，請展開預覽框手動複製',
              ok ? 'ok' : 'warn',
              3400,
            );
          });

          dialog.querySelector<HTMLInputElement>('#import-json-file')?.addEventListener('change', async (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;
            try {
              input.value = await file.text();
              errEl.textContent = '';
              showToast(`已載入檔案：${file.name}`, 'ok');
            } catch {
              errEl.textContent = '讀取檔案失敗，請確認檔案為 UTF-8 編碼的 JSON。';
            }
          });

          dialog.querySelector('#btn-confirm-import')?.addEventListener('click', async () => {
            try {
              const cleaned = stripJsonCodeFence(input.value);
              const parsed = JSON.parse(cleaned) as unknown;
              const result = validateQuestionPack(parsed, activeLang);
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
              errEl.textContent = 'JSON 語法解析失敗，請確認貼上的內容為完整 JSON。';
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
              id: `custom-${activeLang}-${Date.now().toString(36)}`,
              language: activeLang,
              name,
              description: `共 ${entries.length} 筆自訂${langMod.name}單字`,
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

  const totalBuiltinWords = new Set(
    builtinPacks.flatMap((p) => p.entries.map((e) => e.id)),
  ).size;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <span class="dex-stamp">${escapeHtml(langMod.realmName)}</span>
          <span class="dex-stamp">${escapeHtml(langMod.examSystem)}</span>
        </div>
        <h1 class="page-title">${escapeHtml(langMod.name)}題庫工作坊</h1>
        <p class="page-subtitle">管理 ${escapeHtml(langMod.name)} Lv.1–Lv.10 檢定題庫包，或透過 AI 轉檔匯入專屬單字表</p>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" id="btn-quick-create-pack" class="btn btn-primary btn-sm">
          ${iconMarkup('plus')}
          <span>快速建立單字集</span>
        </button>
        <button type="button" id="btn-import-json" class="btn btn-sm">
          ${iconMarkup('upload')}
          <span>匯入 JSON / AI 轉檔</span>
        </button>
      </div>
    </div>

    <section style="margin-bottom:24px;">
      <h2 class="section-title">我的${escapeHtml(langMod.name)}自訂題庫（${customPacks.length}）</h2>
      ${
        customPacks.length === 0
          ? `<div class="card" style="color:var(--text-secondary);">尚未建立${escapeHtml(langMod.name)}自訂題庫。點擊右上方「匯入 JSON / AI 轉檔」可複製專屬 Prompt，讓 AI 把 PDF 或 Word 單字表一鍵轉成可匯入題庫。</div>`
          : `<div class="list-stack">${customPacks.map(renderPackRow).join('')}</div>`
      }
    </section>

    <section>
      <h2 class="section-title">${escapeHtml(langMod.name)}內建檢定核心題庫（Lv.1 ~ Lv.10，共 ${totalBuiltinWords.toLocaleString('zh-TW')} 單字 + ${grammarCount} 組動態文法）</h2>
      <div class="list-stack">
        ${builtinPacks.map(renderPackRow).join('')}
      </div>
    </section>
  `;

  refreshIcons(container);
  AnimationDirector.animateViewEnter(container);

  container.querySelector('#btn-quick-create-pack')?.addEventListener('click', openQuickCreateDialog);
  container.querySelector('#btn-import-json')?.addEventListener('click', openImportDialog);

  const allPacks = [...customPacks, ...builtinPacks];

  container.querySelectorAll<HTMLButtonElement>('[data-toggle-pack]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.togglePack!;
      const curr = new Set(profile.settings.disabledPackIds);
      if (curr.has(id)) curr.delete(id);
      else curr.add(id);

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
