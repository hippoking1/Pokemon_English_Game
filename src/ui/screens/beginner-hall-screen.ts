import { SoundEngine } from '../../audio/sound-engine';
import {
  completeBeginnerLesson,
  getActiveLanguageProgress,
} from '../../engine/progression-engine';
import {
  getCachedLanguageResources,
  getLanguageModule,
  preloadLanguageResources,
} from '../../languages/registry';
import type { BeginnerItem, BeginnerLesson } from '../../languages/types';
import { AnimationDirector } from '../animation-director';
import type { AppContext } from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

type HallTab = 'explore' | 'drill' | 'quiz';

interface HallQuizItem {
  readonly item: BeginnerItem;
  readonly promptType: 'listen' | 'symbol';
  readonly options: readonly string[];
  readonly answer: string;
}

function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function getOptionValue(lesson: BeginnerLesson, item: BeginnerItem, listenMode: boolean): string {
  if (listenMode) return item.symbol;
  if (lesson.kind === 'survival-phrases') return item.sampleMeaning;
  if (lesson.kind === 'gender-basics') return `${item.article ? `${item.article} · ` : ''}${item.sampleMeaning}`;
  return `${item.reading}（${item.sampleMeaning}）`;
}

function buildQuizQuestions(lesson: BeginnerLesson, count: number): HallQuizItem[] {
  const picked = shuffle(lesson.items).slice(0, Math.min(count, lesson.items.length));
  return picked.map((item, idx) => {
    const promptType: 'listen' | 'symbol' = idx % 2 === 1 ? 'listen' : 'symbol';
    const listenMode = promptType === 'listen';
    const answer = getOptionValue(lesson, item, listenMode);
    const distractors: string[] = [];
    for (const candidate of shuffle(lesson.items)) {
      if (candidate.id === item.id) continue;
      const val = getOptionValue(lesson, candidate, listenMode);
      if (val && val !== answer && !distractors.includes(val)) {
        distractors.push(val);
        if (distractors.length >= 3) break;
      }
    }
    return {
      item,
      promptType,
      options: shuffle([answer, ...distractors]),
      answer,
    };
  });
}

function renderGenderBadge(item: BeginnerItem): string {
  if (!item.gender) return '';
  const label =
    item.gender === 'm'
      ? `陽性 ${item.article ?? ''}`
      : item.gender === 'f'
        ? `陰性 ${item.article ?? ''}`
        : `中性 ${item.article ?? ''}`;
  return `<span class="gender-chip gender-chip--${item.gender}">${escapeHtml(label.trim())}</span>`;
}

export function mountBeginnerHallScreen(
  container: HTMLElement,
  ctx: AppContext,
): () => void {
  const lang = ctx.getActiveLanguage();
  const langMod = getLanguageModule(lang);
  let lessons: readonly BeginnerLesson[] = getCachedLanguageResources(lang).beginnerLessons;

  let activeLessonIdx = 0;
  let tab: HallTab = 'explore';
  let slowMode = false;
  let hideHints = false;
  let selectedItem: BeginnerItem | null = null;
  let autoPlayTimer: ReturnType<typeof setTimeout> | null = null;
  let isAutoPlaying = false;
  let isUnmounted = false;

  // Drill state
  let drillQuestion: HallQuizItem | null = null;
  let drillAnswered: { picked: string; ok: boolean } | null = null;

  // Quiz state
  let quizQuestions: HallQuizItem[] = [];
  let quizIndex = 0;
  let quizCorrect = 0;
  let quizAnswered: { picked: string; ok: boolean } | null = null;
  let quizFinished = false;
  let quizSummaryMsg = '';

  const stopAutoPlay = () => {
    isAutoPlaying = false;
    if (autoPlayTimer) {
      clearTimeout(autoPlayTimer);
      autoPlayTimer = null;
    }
    SoundEngine.stopSpeech();
  };

  const speakItem = (text: string) => {
    SoundEngine.speak(text, {
      lang,
      rateOverride: slowMode ? 0.72 : undefined,
      userInitiated: true,
    });
  };

  const startAutoPlayLesson = (items: readonly BeginnerItem[]) => {
    stopAutoPlay();
    if (items.length === 0) return;
    isAutoPlaying = true;
    let idx = 0;

    const step = () => {
      if (!isAutoPlaying || isUnmounted || idx >= items.length) {
        isAutoPlaying = false;
        render();
        return;
      }
      const cur = items[idx]!;
      selectedItem = cur;
      render();
      SoundEngine.speak(cur.speakText, {
        lang,
        rateOverride: slowMode ? 0.72 : undefined,
        userInitiated: true,
      });
      idx += 1;
      autoPlayTimer = setTimeout(step, slowMode ? 1950 : 1400);
    };

    step();
  };

  const resetDrill = () => {
    const lesson = lessons[activeLessonIdx];
    if (!lesson) return;
    drillQuestion = buildQuizQuestions(lesson, 1)[0] ?? null;
    drillAnswered = null;
  };

  const resetQuiz = () => {
    const lesson = lessons[activeLessonIdx];
    if (!lesson) return;
    quizQuestions = buildQuizQuestions(lesson, 8);
    quizIndex = 0;
    quizCorrect = 0;
    quizAnswered = null;
    quizFinished = false;
    quizSummaryMsg = '';
  };

  const renderExploreContent = (lesson: BeginnerLesson): string => {
    const groups = new Map<string, BeginnerItem[]>();
    for (const item of lesson.items) {
      const g = item.group ?? lesson.title;
      const list = groups.get(g) ?? [];
      list.push(item);
      groups.set(g, list);
    }

    const focus = selectedItem ?? lesson.items[0]!;
    const isScriptMatrix = lesson.kind === 'script-grid';

    return `
      <div class="hall-toolbar">
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" id="btn-hall-slow" class="btn btn-sm ${slowMode ? 'btn-primary' : ''}">
            ${iconMarkup('gauge')}
            <span>0.75x 慢速${slowMode ? '：開' : ''}</span>
          </button>
          <button type="button" id="btn-hall-hide" class="btn btn-sm ${hideHints ? 'btn-primary' : ''}">
            ${iconMarkup(hideHints ? 'eye-off' : 'eye')}
            <span>${hideHints ? '顯示讀音與提示' : '隱藏提示自測'}</span>
          </button>
          <button type="button" id="btn-hall-autoplay" class="btn btn-sm ${isAutoPlaying ? 'btn-dark' : ''}">
            ${iconMarkup(isAutoPlaying ? 'square' : 'play')}
            <span>${isAutoPlaying ? '停止連續朗讀' : '整組連續朗讀'}</span>
          </button>
        </div>
        <span style="font-size:0.8rem;color:var(--text-muted);">點擊任意卡片即可發音與查看口訣</span>
      </div>

      <div class="hall-focus-card" lang="${lang}">
        <div class="hall-focus-symbol">${escapeHtml(focus.symbol)}${
          focus.secondary
            ? `<span class="hall-focus-secondary">${escapeHtml(focus.secondary)}</span>`
            : ''
        }</div>
        <div style="flex:1;min-inline-size:0;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <span class="mono" style="font-weight:600;font-size:1rem;">${escapeHtml(focus.reading)}</span>
            ${renderGenderBadge(focus)}
            <span class="dex-stamp">${escapeHtml(focus.sampleWord)} · ${escapeHtml(focus.sampleMeaning)}</span>
          </div>
          <p style="font-size:0.875rem;color:var(--text-secondary);">${escapeHtml(focus.tip)}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="btn-focus-speak" class="btn btn-primary btn-sm">
            ${iconMarkup('volume-2')}
            <span>朗讀發音</span>
          </button>
          ${
            focus.sampleWord !== focus.speakText
              ? `<button type="button" id="btn-focus-sample" class="btn btn-sm">
                   ${iconMarkup('headphones')}
                   <span>聽示範詞</span>
                 </button>`
              : ''
          }
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:18px;">
        ${Array.from(groups.entries())
          .map(
            ([groupName, items]) => `
            <div>
              <div class="hall-group-title">${escapeHtml(groupName)}</div>
              <div class="${isScriptMatrix ? 'kana-matrix' : 'beginner-rule-grid'}" lang="${lang}">
                ${items
                  .map((item) => {
                    const isSelected = focus.id === item.id;
                    return `
                      <button
                        type="button"
                        class="beginner-tile ${isScriptMatrix ? 'is-compact' : ''} ${isSelected ? 'active' : ''}"
                        data-hall-item="${item.id}"
                      >
                        <div class="beginner-tile-top">
                          <span class="beginner-tile-symbol">${escapeHtml(item.symbol)}</span>
                          ${
                            item.secondary
                              ? `<span class="beginner-tile-sec">${escapeHtml(item.secondary)}</span>`
                              : renderGenderBadge(item)
                          }
                        </div>
                        <div class="beginner-tile-reading mono ${hideHints ? 'is-masked' : ''}">
                          ${escapeHtml(item.reading)}
                        </div>
                        ${
                          !isScriptMatrix
                            ? `<div class="beginner-tile-meta ${hideHints ? 'is-masked' : ''}">
                                 ${escapeHtml(item.sampleWord)} · ${escapeHtml(item.sampleMeaning)}
                               </div>`
                            : ''
                        }
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `,
          )
          .join('')}
      </div>
    `;
  };

  const renderDrillContent = (lesson: BeginnerLesson): string => {
    if (!drillQuestion) resetDrill();
    const q = drillQuestion!;
    return `
      <div class="card" style="display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="dex-stamp">無懲罰快練 · 不消耗能量</span>
          <button type="button" id="btn-drill-speak" class="btn btn-sm">
            ${iconMarkup('volume-2')}
            <span>播放發音</span>
          </button>
        </div>

        <div lang="${lang}">
          ${
            q.promptType === 'listen'
              ? `<button type="button" id="btn-drill-listen-hero" class="listen-hero-btn">
                   ${iconMarkup('volume-2')}
                   <span>點擊聆聽${escapeHtml(langMod.name)}發音，選出正確字卡</span>
                 </button>`
              : `<div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:4px;">請選出此項目的正確讀音／含義</div>
                 <div class="question-headline">${escapeHtml(q.item.symbol)} ${
                   q.item.secondary
                     ? `<span style="font-size:1rem;color:var(--text-muted);">(${escapeHtml(q.item.secondary)})</span>`
                     : ''
                 }</div>`
          }
        </div>

        <div class="options-grid" lang="${q.promptType === 'listen' ? lang : 'zh-Hant'}">
          ${q.options
            .map((opt, i) => {
              let cls = 'option-btn';
              if (drillAnswered) {
                if (opt === q.answer) cls += ' correct';
                else if (opt === drillAnswered.picked && !drillAnswered.ok) cls += ' wrong';
              }
              return `
                <button type="button" class="${cls}" data-drill-opt="${i}" ${drillAnswered ? 'disabled' : ''}>
                  <span class="keycap">${i + 1}</span>
                  <span class="option-text"><span style="font-weight:500;">${escapeHtml(opt)}</span></span>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          drillAnswered
            ? `<div class="feedback-strip ${drillAnswered.ok ? 'ok' : 'wrong'}">
                 <div style="font-weight:600;">${drillAnswered.ok ? '答對了！' : `正解為「${escapeHtml(q.answer)}」`}</div>
                 <div style="font-size:0.875rem;">${escapeHtml(q.item.symbol)} (${escapeHtml(q.item.reading)}) — ${escapeHtml(q.item.tip)}</div>
                 <div style="font-size:0.8125rem;color:var(--text-secondary);">示範：${escapeHtml(q.item.sampleWord)}（${escapeHtml(q.item.sampleMeaning)}）</div>
                 <div style="margin-top:6px;">
                   <button type="button" id="btn-drill-next" class="btn btn-primary btn-sm">再練一題</button>
                 </div>
               </div>`
            : `<p style="font-size:0.8125rem;color:var(--text-muted);">單元：${escapeHtml(lesson.title)} — 練熟後可切到「啟蒙小考」領取印章與獨立 XP。</p>`
        }
      </div>
    `;
  };

  const renderQuizContent = (lesson: BeginnerLesson): string => {
    if (quizQuestions.length === 0) resetQuiz();

    if (quizFinished) {
      const pct = Math.round((quizCorrect / quizQuestions.length) * 100);
      const passed = pct >= 80;
      return `
        <div class="card" style="display:flex;flex-direction:column;gap:14px;align-items:flex-start;">
          <span class="dex-stamp" style="color:${passed ? 'var(--ok)' : 'var(--warn)'};">
            ${passed ? '啟蒙小考通關！' : '差一點點，再試一次'}
          </span>
          <h2 style="font-size:1.5rem;">得分 ${quizCorrect} / ${quizQuestions.length}（${pct}%）</h2>
          <p style="font-size:0.9rem;color:var(--text-secondary);">${escapeHtml(quizSummaryMsg)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;">
            <button type="button" id="btn-quiz-retry" class="btn btn-sm">重新測驗</button>
            ${
              activeLessonIdx < lessons.length - 1
                ? `<button type="button" id="btn-quiz-next-lesson" class="btn btn-primary btn-sm">前往下一單元</button>`
                : `<button type="button" id="btn-quiz-go-adventure" class="btn btn-primary btn-sm">出發 Lv.1 野外冒險</button>`
            }
          </div>
        </div>
      `;
    }

    const q = quizQuestions[quizIndex]!;
    return `
      <div class="card" style="display:flex;flex-direction:column;gap:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="dex-stamp">第 ${quizIndex + 1} / ${quizQuestions.length} 題 · 達 80% 領印章（+${lesson.xpReward} ${langMod.code} XP）</span>
          <button type="button" id="btn-quiz-speak" class="btn btn-sm">
            ${iconMarkup('volume-2')}
            <span>聆聽發音</span>
          </button>
        </div>

        <div lang="${lang}">
          ${
            q.promptType === 'listen'
              ? `<button type="button" id="btn-quiz-listen-hero" class="listen-hero-btn">
                   ${iconMarkup('volume-2')}
                   <span>點擊聆聽${escapeHtml(langMod.name)}發音作答</span>
                 </button>`
              : `<div style="font-size:0.85rem;color:var(--text-secondary);margin-bottom:4px;">請選出正確對應</div>
                 <div class="question-headline">${escapeHtml(q.item.symbol)}</div>`
          }
        </div>

        <div class="options-grid" lang="${q.promptType === 'listen' ? lang : 'zh-Hant'}">
          ${q.options
            .map((opt, i) => {
              let cls = 'option-btn';
              if (quizAnswered) {
                if (opt === q.answer) cls += ' correct';
                else if (opt === quizAnswered.picked && !quizAnswered.ok) cls += ' wrong';
              }
              return `
                <button type="button" class="${cls}" data-quiz-opt="${i}" ${quizAnswered ? 'disabled' : ''}>
                  <span class="keycap">${i + 1}</span>
                  <span class="option-text"><span style="font-weight:500;">${escapeHtml(opt)}</span></span>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          quizAnswered
            ? `<div class="feedback-strip ${quizAnswered.ok ? 'ok' : 'wrong'}">
                 <div style="font-weight:600;">${quizAnswered.ok ? '正確！' : `正解：${escapeHtml(q.answer)}`}</div>
                 <div style="font-size:0.85rem;">${escapeHtml(q.item.symbol)} (${escapeHtml(q.item.reading)}) — ${escapeHtml(q.item.tip)}</div>
                 <div style="margin-top:6px;">
                   <button type="button" id="btn-quiz-next" class="btn btn-primary btn-sm">
                     ${quizIndex + 1 >= quizQuestions.length ? '查看成績' : '下一題'}
                   </button>
                 </div>
               </div>`
            : ''
        }
      </div>
    `;
  };

  const render = () => {
    if (isUnmounted) return;
    if (lessons.length === 0) {
      container.innerHTML = `<div class="card" style="color:var(--text-secondary);">正在載入${escapeHtml(langMod.name)}入門殿堂課程…</div>`;
      return;
    }

    const profile = ctx.getProfile();
    const lp = getActiveLanguageProgress(profile, lang);
    const lesson = lessons[activeLessonIdx] ?? lessons[0]!;
    if (!selectedItem || !lesson.items.some((i) => i.id === selectedItem!.id)) {
      selectedItem = lesson.items[0] ?? null;
    }

    const completedSet = new Set(lp.beginnerHall.completedLessonIds);
    const completedCount = lessons.filter((l) => completedSet.has(l.id)).length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="dex-stamp">${escapeHtml(langMod.realmName)}</span>
            <span class="dex-stamp">${completedCount} / ${lessons.length} 啟蒙印章</span>
            ${lp.beginnerHall.graduated ? '<span class="dex-stamp" style="color:var(--ok);">已畢業</span>' : ''}
          </div>
          <h1 class="page-title">${escapeHtml(langMod.name)}入門殿堂</h1>
          <p class="page-subtitle">零基礎專用啟蒙課室：先聽會唸、無壓快練，再拿${escapeHtml(langMod.code)}專屬獨立經驗值</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="btn-hall-to-hub" class="btn btn-sm">
            ${iconMarkup('compass')}
            <span>返回冒險總部</span>
          </button>
          <button type="button" id="btn-hall-start-lv1" class="btn btn-primary btn-sm">
            ${iconMarkup('swords')}
            <span>開始 Lv.1 實戰</span>
          </button>
        </div>
      </div>

      <div class="hall-lesson-tabs">
        ${lessons
          .map((l, idx) => {
            const done = completedSet.has(l.id);
            return `
              <button type="button" class="hall-lesson-tab ${idx === activeLessonIdx ? 'active' : ''}" data-lesson-idx="${idx}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                  <span class="mono" style="font-size:0.74rem;color:var(--text-muted);">Unit ${idx + 1}</span>
                  ${done ? '<span class="dex-stamp" style="color:var(--ok);">已領章</span>' : ''}
                </div>
                <span style="font-weight:500;font-size:0.9rem;text-align:left;">${escapeHtml(l.title)}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="card card-compact" style="margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
        <div>
          <div style="font-weight:600;">${escapeHtml(lesson.title)}</div>
          <div style="font-size:0.8125rem;color:var(--text-secondary);">${escapeHtml(lesson.subtitle)}</div>
        </div>
        <div class="segmented" style="max-width:360px;">
          <button type="button" class="segmented-btn ${tab === 'explore' ? 'active' : ''}" data-hall-tab="explore">互動學習表</button>
          <button type="button" class="segmented-btn ${tab === 'drill' ? 'active' : ''}" data-hall-tab="drill">無壓快練</button>
          <button type="button" class="segmented-btn ${tab === 'quiz' ? 'active' : ''}" data-hall-tab="quiz">啟蒙小考</button>
        </div>
      </div>

      ${
        tab === 'explore'
          ? renderExploreContent(lesson)
          : tab === 'drill'
            ? renderDrillContent(lesson)
            : renderQuizContent(lesson)
      }
    `;

    refreshIcons(container);

    container.querySelector('#btn-hall-to-hub')?.addEventListener('click', () => {
      stopAutoPlay();
      ctx.navigate('hub');
    });

    container.querySelector('#btn-hall-start-lv1')?.addEventListener('click', () => {
      stopAutoPlay();
      ctx.startBattle({ mode: 'adventure' });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-lesson-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoPlay();
        activeLessonIdx = Number(btn.dataset.lessonIdx) || 0;
        selectedItem = null;
        drillQuestion = null;
        drillAnswered = null;
        quizQuestions = [];
        quizFinished = false;
        render();
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-hall-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoPlay();
        tab = btn.dataset.hallTab as HallTab;
        if (tab === 'drill') resetDrill();
        if (tab === 'quiz') resetQuiz();
        render();
      });
    });

    // Explore events
    container.querySelector('#btn-hall-slow')?.addEventListener('click', () => {
      slowMode = !slowMode;
      render();
    });

    container.querySelector('#btn-hall-hide')?.addEventListener('click', () => {
      hideHints = !hideHints;
      render();
    });

    container.querySelector('#btn-hall-autoplay')?.addEventListener('click', () => {
      if (isAutoPlaying) {
        stopAutoPlay();
        render();
      } else {
        startAutoPlayLesson(lesson.items);
      }
    });

    container.querySelector('#btn-focus-speak')?.addEventListener('click', () => {
      if (selectedItem) speakItem(selectedItem.speakText);
    });

    container.querySelector('#btn-focus-sample')?.addEventListener('click', () => {
      if (selectedItem) speakItem(selectedItem.sampleWord);
    });

    container.querySelectorAll<HTMLButtonElement>('[data-hall-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopAutoPlay();
        const found = lesson.items.find((i) => i.id === btn.dataset.hallItem);
        if (!found) return;
        selectedItem = found;
        speakItem(found.speakText);
        render();
      });
    });

    // Drill events
    const triggerDrillSpeak = () => {
      if (drillQuestion) speakItem(drillQuestion.item.speakText);
    };
    container.querySelector('#btn-drill-speak')?.addEventListener('click', triggerDrillSpeak);
    container.querySelector('#btn-drill-listen-hero')?.addEventListener('click', triggerDrillSpeak);

    container.querySelectorAll<HTMLButtonElement>('[data-drill-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!drillQuestion || drillAnswered) return;
        const picked = drillQuestion.options[Number(btn.dataset.drillOpt)] ?? '';
        const ok = picked === drillQuestion.answer;
        drillAnswered = { picked, ok };
        if (ok) SoundEngine.playCorrect(1);
        else SoundEngine.playWrong();
        speakItem(drillQuestion.item.speakText);
        render();
      });
    });

    container.querySelector('#btn-drill-next')?.addEventListener('click', () => {
      resetDrill();
      render();
    });

    // Quiz events
    const triggerQuizSpeak = () => {
      const cur = quizQuestions[quizIndex];
      if (cur) speakItem(cur.item.speakText);
    };
    container.querySelector('#btn-quiz-speak')?.addEventListener('click', triggerQuizSpeak);
    container.querySelector('#btn-quiz-listen-hero')?.addEventListener('click', triggerQuizSpeak);

    container.querySelectorAll<HTMLButtonElement>('[data-quiz-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cur = quizQuestions[quizIndex];
        if (!cur || quizAnswered) return;
        const picked = cur.options[Number(btn.dataset.quizOpt)] ?? '';
        const ok = picked === cur.answer;
        quizAnswered = { picked, ok };
        if (ok) {
          quizCorrect += 1;
          SoundEngine.playCorrect(quizCorrect);
        } else {
          SoundEngine.playWrong();
        }
        render();
      });
    });

    container.querySelector('#btn-quiz-next')?.addEventListener('click', async () => {
      if (quizIndex + 1 < quizQuestions.length) {
        quizIndex += 1;
        quizAnswered = null;
        render();
        return;
      }

      quizFinished = true;
      const pct = Math.round((quizCorrect / quizQuestions.length) * 100);
      if (pct >= 80) {
        const res = completeBeginnerLesson(
          ctx.getProfile(),
          lang,
          lesson.id,
          lessons.length,
          lesson.xpReward,
          lesson.coinReward,
          lesson.items.map((i) => i.id),
        );
        SoundEngine.playVictory();
        await ctx.persistProfile(true);
        ctx.refreshChrome();
        quizSummaryMsg = res.graduatedNow
          ? `恭喜從「${langMod.name}入門殿堂」正式畢業！獲得 +${res.xpEarned} ${langMod.code} 獨立 XP 與 ${res.coinsEarned} 金幣（含畢業獎金）。`
          : `獲得本單元啟蒙印章！入帳 +${res.xpEarned} ${langMod.code} 獨立 XP（不疊加至他語）與 ${res.coinsEarned} 金幣。`;
        if (res.leveledUp) {
          showToast(`${langMod.name}獨立等級提升！`, 'ok');
        }
      } else {
        quizSummaryMsg = '建議先回到「互動學習表」聽幾遍發音，達 80% 即可領取本單元印章與獨立 XP。';
      }
      render();
    });

    container.querySelector('#btn-quiz-retry')?.addEventListener('click', () => {
      resetQuiz();
      render();
    });

    container.querySelector('#btn-quiz-next-lesson')?.addEventListener('click', () => {
      activeLessonIdx = Math.min(lessons.length - 1, activeLessonIdx + 1);
      tab = 'explore';
      selectedItem = null;
      resetQuiz();
      render();
    });

    container.querySelector('#btn-quiz-go-adventure')?.addEventListener('click', () => {
      ctx.startBattle({ mode: 'adventure' });
    });
  };

  render();
  AnimationDirector.animateViewEnter(container);

  if (lessons.length === 0) {
    void preloadLanguageResources(lang).then((bundle) => {
      if (isUnmounted) return;
      lessons = bundle.beginnerLessons;
      render();
    });
  }

  return () => {
    isUnmounted = true;
    stopAutoPlay();
  };
}
