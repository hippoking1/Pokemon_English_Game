import { SoundEngine } from '../../audio/sound-engine';
import { TYPE_META, formatDexNumber, getPokemonById } from '../../data/pokemon';
import {
  armUltimateSkill,
  attemptCapture,
  createBattleSession,
  drawNextBattleQuestion,
  resolveOpponentTurn,
  submitBattleAnswer,
  useBattleItem,
  type BattleSession,
} from '../../engine/battle-engine';
import { getActiveLanguageProgress } from '../../engine/progression-engine';
import { getTypeEffectiveness } from '../../engine/type-chart';
import { getLanguageModule, getTierMeta } from '../../languages/registry';
import type { ItemId } from '../../types/domain';
import { AnimationDirector, type StageElements } from '../animation-director';
import {
  formatSecondsClock,
  preloadSprite,
  type AppContext,
  type StartBattleRequest,
} from '../app-context';
import { escapeHtml, iconMarkup, refreshIcons, showToast } from '../feedback';

export function mountBattleScreen(
  container: HTMLElement,
  ctx: AppContext,
  req: StartBattleRequest,
): () => void {
  const profile = ctx.getProfile();
  const activeLang = ctx.getActiveLanguage();
  const langMod = getLanguageModule(activeLang);
  const session: BattleSession = createBattleSession(
    profile,
    ctx.getCustomPacks(),
    { ...req, language: activeLang },
  );

  // 預載敵我立繪與進化目標立繪
  preloadSprite(session.player.species.sprite);
  preloadSprite(session.enemy.species.sprite);
  if (session.evolutionTargetId) {
    const evoTarget = getPokemonById(session.evolutionTargetId);
    if (evoTarget) preloadSprite(evoTarget.sprite);
  }

  let isBusy = false;
  let isUnmounted = false;
  let autoAdvanceTimer: ReturnType<typeof setTimeout> | null = null;
  let spellingPickedIndices: number[] = [];
  let pendingNextAction: (() => void) | null = null;
  let energyInterval: ReturnType<typeof setInterval> | null = null;

  const effHint = getTypeEffectiveness(
    session.player.species.type,
    session.enemy.species.type,
  );
  const playerTypeMeta = TYPE_META[session.player.species.type];
  const enemyTypeMeta = TYPE_META[session.enemy.species.type];
  const canEscape = session.mode === 'adventure' || session.mode === 'review';

  container.innerHTML = `
    <div class="battle-shell">
      <div class="battle-topbar">
        <div class="battle-meta-group">
          ${
            canEscape
              ? `<button type="button" id="btn-battle-escape" class="btn btn-sm">${iconMarkup('arrow-left')}<span>返回總部</span></button>`
              : `<span class="dex-stamp">${
                  session.mode === 'gym'
                    ? '道館正式賽'
                    : session.mode === 'evolution'
                      ? '進化試煉'
                      : '競技場對戰'
                }</span>`
          }
          <span class="dex-stamp">${escapeHtml(langMod.code)} · ${escapeHtml(getTierMeta(activeLang, session.levelTier).examBadge)}</span>
          <span class="dex-stamp" id="battle-diff-stamp">Lv.${session.levelTier}</span>
          ${
            effHint.label !== 'neutral'
              ? `<span class="dex-stamp" style="color:${effHint.label === 'super' ? 'var(--ok)' : 'var(--warn)'};">屬性：${effHint.text}</span>`
              : ''
          }
        </div>
        <div class="battle-meta-group">
          <span class="dex-stamp" id="battle-combo-stamp">Combo 0</span>
          <span class="dex-stamp" id="battle-timer-stamp">能量 ${formatSecondsClock(profile.energyLeftSeconds)}</span>
        </div>
      </div>

      <div class="battle-columns">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <section class="battle-stage ${session.mode === 'arena' ? 'is-arena' : session.mode === 'gym' ? 'is-gym' : ''}" id="battle-stage">
            <div class="fx-layer" id="fx-layer">
              <div class="capture-ball-wrap" id="capture-ball-wrap">
                <div class="capture-ball" id="capture-ball"></div>
              </div>
            </div>

            <!-- Enemy Slot -->
            <div class="combatant-row enemy">
              <div class="combatant-hud">
                <div class="combatant-hud-top">
                  <span class="combatant-name">${escapeHtml(session.enemy.name)}</span>
                  <span class="dex-stamp">Lv.${session.enemy.level}</span>
                </div>
                <div class="hp-track">
                  <div class="hp-trail" id="enemy-hp-trail"></div>
                  <div class="hp-fill" id="enemy-hp-fill"></div>
                </div>
                <div class="hp-numbers mono">
                  <span style="color:${enemyTypeMeta.color};">${enemyTypeMeta.label} · ${formatDexNumber(session.enemy.species.dexNumber)}</span>
                  <span id="enemy-hp-text">${session.enemy.hp}/${session.enemy.maxHp}</span>
                </div>
              </div>
              <div class="sprite-stage-slot">
                <div class="sprite-shadow"></div>
                <img id="enemy-sprite" class="battle-sprite-img" src="${session.enemy.species.sprite}" alt="${escapeHtml(session.enemy.name)}" />
              </div>
            </div>

            <!-- Player Slot -->
            <div class="combatant-row player">
              <div class="combatant-hud">
                <div class="combatant-hud-top">
                  <span class="combatant-name">${escapeHtml(session.player.name)}</span>
                  <span class="dex-stamp">Lv.${session.player.level}</span>
                </div>
                <div class="hp-track">
                  <div class="hp-trail" id="player-hp-trail"></div>
                  <div class="hp-fill" id="player-hp-fill"></div>
                </div>
                <div class="hp-numbers mono">
                  <span style="color:${playerTypeMeta.color};">${playerTypeMeta.label}</span>
                  <span id="player-hp-text">${session.player.hp}/${session.player.maxHp}</span>
                </div>
              </div>
              <div class="sprite-stage-slot">
                <div class="sprite-shadow"></div>
                <img id="player-sprite" class="battle-sprite-img" src="${session.player.species.sprite}" alt="${escapeHtml(session.player.name)}" />
              </div>
            </div>
          </section>

          <div class="battle-meter-bar">
            <div class="ultimate-box">
              <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-secondary);">
                <span>必殺技充能（答對累積）</span>
                <span class="mono" id="ult-percent-text">0%</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill warn" id="ult-fill" style="width:0%"></div>
              </div>
            </div>
            <div class="battle-items-bar">
              <button type="button" id="btn-arm-ult" class="btn btn-sm" disabled title="必殺奧義：${escapeHtml(session.player.species.ultimateMove.name)}">
                ${iconMarkup('flame')}
                <span>${escapeHtml(session.player.species.ultimateMove.name)}</span>
                <span class="keycap">U</span>
              </button>
              <button type="button" id="btn-use-hint" class="btn btn-sm">
                ${iconMarkup('sparkles')}
                <span>提示 (<span id="item-hint-count" class="mono">${profile.items.hint_card ?? 0}</span>)</span>
                <span class="keycap">H</span>
              </button>
              <button type="button" id="btn-use-potion" class="btn btn-sm">
                ${iconMarkup('heart-pulse')}
                <span>傷藥 (<span id="item-potion-count" class="mono">${profile.items.potion ?? 0}</span>)</span>
              </button>
            </div>
          </div>
        </div>

        <section class="question-card" id="question-panel" aria-live="polite"></section>
      </div>
    </div>
  `;

  refreshIcons(container);

  const stageEls: StageElements = {
    stage: container.querySelector('#battle-stage')!,
    playerSprite: container.querySelector('#player-sprite')!,
    enemySprite: container.querySelector('#enemy-sprite')!,
    playerHpFill: container.querySelector('#player-hp-fill')!,
    playerHpTrail: container.querySelector('#player-hp-trail')!,
    enemyHpFill: container.querySelector('#enemy-hp-fill')!,
    enemyHpTrail: container.querySelector('#enemy-hp-trail')!,
    fxLayer: container.querySelector('#fx-layer')!,
    captureBallWrap: container.querySelector('#capture-ball-wrap')!,
    captureBall: container.querySelector('#capture-ball')!,
  };

  const questionPanel = container.querySelector<HTMLElement>('#question-panel')!;

  const updateHudNumbers = () => {
    const eText = container.querySelector('#enemy-hp-text');
    const pText = container.querySelector('#player-hp-text');
    const cStamp = container.querySelector('#battle-combo-stamp');
    const dStamp = container.querySelector('#battle-diff-stamp');
    const uText = container.querySelector('#ult-percent-text');
    const uFill = container.querySelector<HTMLElement>('#ult-fill');
    const btnUlt = container.querySelector<HTMLButtonElement>('#btn-arm-ult');
    const hintCnt = container.querySelector('#item-hint-count');
    const potCnt = container.querySelector('#item-potion-count');

    const lpNow = getActiveLanguageProgress(profile, session.language);
    if (eText) eText.textContent = `${session.enemy.hp}/${session.enemy.maxHp}`;
    if (pText) pText.textContent = `${session.player.hp}/${session.player.maxHp}`;
    if (cStamp) cStamp.textContent = `Combo ${session.combo}`;
    if (dStamp) dStamp.textContent = `Lv.${lpNow.difficultyLevel}`;
    if (uText) uText.textContent = `${session.ultimateCharge}%`;
    if (uFill) uFill.style.width = `${session.ultimateCharge}%`;
    if (btnUlt) {
      btnUlt.disabled = session.ultimateCharge < 100 || session.stage !== 'question';
      btnUlt.classList.toggle('btn-primary', session.ultimateArmed);
    }
    if (hintCnt) hintCnt.textContent = String(profile.items.hint_card ?? 0);
    if (potCnt) potCnt.textContent = String(profile.items.potion ?? 0);
  };

  const clearAutoTimer = () => {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
  };

  const renderQuestionArea = (isInitial = false) => {
    const q = session.currentQuestion;
    spellingPickedIndices = [];
    pendingNextAction = null;

    if (session.stage === 'capture') {
      renderCaptureArea();
      return;
    }

    const speakBtnHtml = q.speakText
      ? `<button type="button" id="btn-q-speak" class="btn btn-sm">
           ${iconMarkup('volume-2')}
           <span>${q.mode === 'listening' ? '播放語音' : '聆聽發音'}</span>
           <span class="keycap">Space</span>
         </button>`
      : '';

    let interactiveHtml = '';
    if (q.mode === 'spelling' && q.spellingLetters) {
      const hintPrefix =
        session.spellingRevealedCount > 0
          ? `<div style="font-size:0.8125rem;color:var(--ok);">提示前綴：<span class="mono">${escapeHtml(q.answer.slice(0, session.spellingRevealedCount))}</span></div>`
          : '';
      interactiveHtml = `
        ${hintPrefix}
        <div class="spelling-slots" id="spelling-slots" aria-label="已拼出的字母"></div>
        <div class="spelling-bank" id="spelling-bank">
          ${q.spellingLetters
            .map(
              (ch, i) =>
                `<button type="button" class="letter-tile" data-letter-idx="${i}">${escapeHtml(ch)}</button>`,
            )
            .join('')}
        </div>
        <div style="display:flex;gap:8px;">
          <button type="button" id="btn-spell-clear" class="btn btn-sm">${iconMarkup('delete')}<span>清除</span></button>
          <button type="button" id="btn-spell-submit" class="btn btn-primary btn-sm" style="flex:1;" disabled>送出拼字</button>
        </div>
      `;
    } else if (q.options) {
      interactiveHtml = `
        <div class="options-grid" id="options-grid">
          ${q.options
            .map((opt, idx) => {
              const eliminated = session.eliminatedOptionIndices.includes(idx);
              const hint = q.optionHints?.[opt];
              return `
                <button
                  type="button"
                  class="option-btn ${eliminated ? 'eliminated' : ''}"
                  data-opt-idx="${idx}"
                  ${eliminated ? 'disabled' : ''}
                >
                  <span class="keycap">${idx + 1}</span>
                  <span class="option-text">
                    <span style="font-weight:500;">${escapeHtml(opt)}</span>
                    ${hint ? `<span class="option-hint">${escapeHtml(hint)}</span>` : ''}
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    }

    const articleBadgeHtml =
      q.article && q.gender
        ? `<span class="gender-chip gender-chip--${q.gender}">${escapeHtml(q.article)}</span> `
        : '';
    const headlineInnerHtml = q.reading
      ? `<ruby>${escapeHtml(q.headline)}<rt>${escapeHtml(q.reading)}</rt></ruby>`
      : `${articleBadgeHtml}${escapeHtml(q.headline)}`;

    questionPanel.innerHTML = `
      <div class="question-meta-row">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="dex-stamp">${escapeHtml(langMod.modeLabels[q.mode])}</span>
          <span style="font-size:0.8125rem;color:var(--text-secondary);">${escapeHtml(q.prompt)}</span>
        </div>
        ${speakBtnHtml}
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;" lang="${session.language}">
        ${
          q.mode === 'listening' && q.speakText
            ? `<button type="button" id="btn-q-listen-hero" class="listen-hero-btn">
                 ${iconMarkup('volume-2')}
                 <span>點擊播放${escapeHtml(langMod.name)}發音</span>
               </button>`
            : `<h2 class="question-headline">${headlineInnerHtml}</h2>`
        }
        ${
          q.phonetic || q.subtext
            ? `<div class="question-subtext">
                 ${q.phonetic ? `<span class="mono" style="margin-right:8px;">${escapeHtml(q.phonetic)}</span>` : ''}
                 ${q.subtext ? `<span>${escapeHtml(q.subtext)}</span>` : ''}
               </div>`
            : ''
        }
      </div>

      ${interactiveHtml}
      <div id="feedback-anchor"></div>
    `;

    refreshIcons(questionPanel);
    updateHudNumbers();

    if (isInitial) {
      AnimationDirector.playEncounterIntro(
        stageEls,
        questionPanel.querySelectorAll('.option-btn, .letter-tile'),
      );
    } else {
      AnimationDirector.animateQuestionSwap(questionPanel);
    }

    const speakBtn = questionPanel.querySelector<HTMLButtonElement>('#btn-q-speak');
    const listenHeroBtn = questionPanel.querySelector<HTMLButtonElement>('#btn-q-listen-hero');

    const setSpeakingState = (speaking: boolean) => {
      if (isUnmounted) return;
      speakBtn?.classList.toggle('is-speaking', speaking);
      listenHeroBtn?.classList.toggle('is-speaking', speaking);
    };

    const triggerSpeak = (userInitiated: boolean) => {
      if (!q.speakText) return;
      SoundEngine.speak(q.speakText, {
        lang: session.language,
        userInitiated,
        onStart: () => setSpeakingState(true),
        onEnd: () => setSpeakingState(false),
      });
    };

    if (q.speakText && (q.mode === 'en-to-zh' || q.mode === 'listening')) {
      triggerSpeak(false);
    }

    speakBtn?.addEventListener('click', () => triggerSpeak(true));
    listenHeroBtn?.addEventListener('click', () => triggerSpeak(true));

    // 綁定選擇題
    questionPanel.querySelectorAll<HTMLButtonElement>('[data-opt-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.optIdx);
        const value = q.options?.[idx];
        if (value !== undefined) {
          void handleSubmission(value, idx);
        }
      });
    });

    // 綁定拼字題
    if (q.mode === 'spelling' && q.spellingLetters) {
      const slotsEl = questionPanel.querySelector<HTMLElement>('#spelling-slots')!;
      const submitSpellBtn =
        questionPanel.querySelector<HTMLButtonElement>('#btn-spell-submit')!;
      const letters = q.spellingLetters;

      const syncSpellingView = () => {
        if (spellingPickedIndices.length === 0) {
          slotsEl.innerHTML =
            '<span style="font-size:0.85rem;color:var(--text-muted);">點擊下方字母依序拼字（支援鍵盤直接輸入）</span>';
        } else {
          slotsEl.innerHTML = spellingPickedIndices
            .map(
              (bankIdx, pos) =>
                `<button type="button" class="spelling-slot-char" data-slot-pos="${pos}">${escapeHtml(letters[bankIdx]!)}</button>`,
            )
            .join('');
          slotsEl.querySelectorAll<HTMLButtonElement>('[data-slot-pos]').forEach((sBtn) => {
            sBtn.addEventListener('click', () => {
              const pos = Number(sBtn.dataset.slotPos);
              spellingPickedIndices.splice(pos, 1);
              syncSpellingView();
            });
          });
        }

        questionPanel
          .querySelectorAll<HTMLButtonElement>('[data-letter-idx]')
          .forEach((tile) => {
            const bIdx = Number(tile.dataset.letterIdx);
            tile.disabled = spellingPickedIndices.includes(bIdx);
          });
        submitSpellBtn.disabled = spellingPickedIndices.length !== letters.length;
      };

      syncSpellingView();

      questionPanel
        .querySelectorAll<HTMLButtonElement>('[data-letter-idx]')
        .forEach((tile) => {
          tile.addEventListener('click', () => {
            if (isBusy) return;
            const bIdx = Number(tile.dataset.letterIdx);
            if (!spellingPickedIndices.includes(bIdx)) {
              spellingPickedIndices.push(bIdx);
              syncSpellingView();
            }
          });
        });

      questionPanel.querySelector('#btn-spell-clear')?.addEventListener('click', () => {
        spellingPickedIndices = [];
        syncSpellingView();
      });

      submitSpellBtn.addEventListener('click', () => {
        const word = spellingPickedIndices.map((i) => letters[i]!).join('');
        void handleSubmission(word);
      });
    }
  };

  const renderCaptureArea = () => {
    const greatCnt = profile.items.greatball ?? 0;
    const ultraCnt = profile.items.ultraball ?? 0;

    questionPanel.innerHTML = `
      <div class="capture-panel">
        <div class="question-meta-row">
          <span class="dex-stamp" style="color:var(--ok);">可收服狀態</span>
          <span class="mono" style="font-size:0.8rem;color:var(--text-muted);">選擇精靈球</span>
        </div>
        <h2 class="question-headline">野生 ${escapeHtml(session.enemy.species.name)} 體力耗盡</h2>
        <p class="question-subtext">投擲精靈球將牠登錄進你的寶可夢圖鑑。</p>
        <div class="capture-ball-grid">
          <button type="button" class="btn btn-primary btn-lg" data-throw-ball="pokeball">
            ${iconMarkup('circle-dot')}
            <span>精靈球（78%）</span>
          </button>
          <button type="button" class="btn btn-lg" data-throw-ball="greatball" ${greatCnt <= 0 ? 'disabled' : ''}>
            ${iconMarkup('disc')}
            <span>超級球 ×${greatCnt}（92%）</span>
          </button>
          <button type="button" class="btn btn-dark btn-lg" data-throw-ball="ultraball" ${ultraCnt <= 0 ? 'disabled' : ''}>
            ${iconMarkup('target')}
            <span>高級球 ×${ultraCnt}（100%）</span>
          </button>
        </div>
      </div>
    `;
    refreshIcons(questionPanel);

    questionPanel.querySelectorAll<HTMLButtonElement>('[data-throw-ball]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isBusy) return;
        const ballId = btn.dataset.throwBall as ItemId;
        void handleThrowBall(ballId);
      });
    });
  };

  const renderEndedPanel = (title: string, message: string, isWin: boolean) => {
    questionPanel.innerHTML = `
      <div class="feedback-strip ${isWin ? 'ok' : 'wrong'}">
        <h2 style="font-size:1.25rem;">${escapeHtml(title)}</h2>
        <p>${escapeHtml(message)}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
          ${
            session.mode === 'adventure' || session.mode === 'review'
              ? `<button type="button" id="btn-battle-again" class="btn btn-primary">${iconMarkup('rotate-cw')}<span>再戰一場</span></button>`
              : ''
          }
          <button type="button" id="btn-battle-finish" class="btn ${session.mode === 'adventure' ? '' : 'btn-primary'}">
            ${iconMarkup('home')}
            <span>${session.mode === 'arena' ? '返回競技場' : '返回冒險總部'}</span>
          </button>
        </div>
      </div>
    `;
    refreshIcons(questionPanel);

    questionPanel.querySelector('#btn-battle-again')?.addEventListener('click', () => {
      ctx.startBattle(req);
    });
    questionPanel.querySelector('#btn-battle-finish')?.addEventListener('click', () => {
      ctx.navigate(session.mode === 'arena' ? 'arena' : 'hub');
    });
  };

  const handleThrowBall = async (ballId: ItemId) => {
    isBusy = true;
    questionPanel
      .querySelectorAll<HTMLButtonElement>('button')
      .forEach((b) => (b.disabled = true));

    const outcome = attemptCapture(session, profile, ballId);
    await AnimationDirector.playCaptureSequence(stageEls, outcome.ballUsed, outcome.success, () => {
      SoundEngine.playWiggle();
    });
    if (isUnmounted) return;

    await ctx.persistProfile(true);
    ctx.refreshChrome();

    if (outcome.success) {
      SoundEngine.playCaptureSuccess();
      renderEndedPanel(`收服成功：${session.enemy.species.name}`, outcome.message, true);
    } else {
      SoundEngine.playWrong();
      showToast(outcome.message, 'warn', 2600);
      const enemyPct = Math.round((session.enemy.hp / session.enemy.maxHp) * 100);
      stageEls.enemyHpFill.style.transform = `scaleX(${enemyPct / 100})`;
      stageEls.enemyHpTrail.style.transform = `scaleX(${enemyPct / 100})`;
      drawNextBattleQuestion(session, profile, ctx.getCustomPacks());
      renderQuestionArea();
    }
    isBusy = false;
  };

  const runOpponentTurn = async () => {
    isBusy = true;
    const anchor = questionPanel.querySelector<HTMLElement>('#feedback-anchor');
    if (anchor) {
      anchor.innerHTML = `<div class="feedback-strip"><span>對手 ${escapeHtml(session.opponent?.username ?? '')} 正在反擊…</span></div>`;
    }

    await new Promise((r) => setTimeout(r, 650));
    if (isUnmounted) return;
    const oppRes = resolveOpponentTurn(session, profile);

    if (oppRes.hit) {
      SoundEngine.playMoveSfx(oppRes.moveUsed.vfx, oppRes.isUltimate);
      const playerPct = Math.round((session.player.hp / session.player.maxHp) * 100);
      await AnimationDirector.playAttackSequence(stageEls, {
        attacker: 'enemy',
        attackerName: session.enemy.name,
        move: oppRes.moveUsed,
        damage: oppRes.damageTaken,
        targetHpPercent: playerPct,
        typeColor: oppRes.moveUsed.color || enemyTypeMeta.color,
        isUltimate: oppRes.isUltimate,
        tagText: oppRes.moveName,
      });
      if (isUnmounted) return;
      updateHudNumbers();
      showToast(`對手使出「${oppRes.moveName}」，造成 ${oppRes.damageTaken} 傷害`, 'warn', 2000);
    } else {
      showToast(`對手使出「${oppRes.moveName}」，但被我方靈巧閃開`, 'ok', 1800);
    }

    await ctx.persistProfile();
    ctx.refreshChrome();

    if (oppRes.playerDefeated) {
      await ctx.persistProfile(true);
      renderEndedPanel(
        '競技場戰敗',
        `${session.player.name} 體力耗盡，強化屬性後再來雪恥。`,
        false,
      );
      isBusy = false;
      return;
    }

    drawNextBattleQuestion(session, profile, ctx.getCustomPacks());
    isBusy = false;
    renderQuestionArea();
  };

  const handleSubmission = async (submittedValue: string, selectedIdx?: number) => {
    if (isBusy || session.stage !== 'question') return;
    isBusy = true;
    clearAutoTimer();

    const q = session.currentQuestion;
    const outcome = submitBattleAnswer(session, profile, submittedValue);

    // 標記選項視覺狀態
    const optBtns = questionPanel.querySelectorAll<HTMLButtonElement>('[data-opt-idx]');
    optBtns.forEach((btn, idx) => {
      btn.disabled = true;
      const val = q.options?.[idx];
      if (val === q.answer) btn.classList.add('correct');
      else if (idx === selectedIdx && !outcome.isCorrect) btn.classList.add('wrong');
    });

    if (outcome.isCorrect) {
      SoundEngine.playMoveSfx(outcome.moveUsed.vfx, outcome.usedUltimate);
      if (outcome.usedUltimate) SoundEngine.playUltimate();
      else SoundEngine.playCorrect(session.combo);

      const tags: string[] = [];
      if (outcome.usedUltimate) tags.push(outcome.moveUsed.name);
      else if (outcome.isFastCrit) tags.push('迅捷爆擊');
      if (outcome.effectiveness.text) tags.push(outcome.effectiveness.text);

      const enemyPct = Math.round((session.enemy.hp / session.enemy.maxHp) * 100);
      await AnimationDirector.playAttackSequence(stageEls, {
        attacker: 'player',
        attackerName: session.player.name,
        move: outcome.moveUsed,
        damage: outcome.damageDealt,
        targetHpPercent: enemyPct,
        typeColor: outcome.moveUsed.color || playerTypeMeta.color,
        isCrit: outcome.isFastCrit,
        isUltimate: outcome.usedUltimate,
        tagText: tags.join('·'),
      });
    } else {
      SoundEngine.playWrong();
      if (outcome.damageTaken > 0) {
        SoundEngine.playMoveSfx(outcome.moveUsed.vfx, false);
        const playerPct = Math.round((session.player.hp / session.player.maxHp) * 100);
        await AnimationDirector.playAttackSequence(stageEls, {
          attacker: 'enemy',
          attackerName: session.enemy.name,
          move: outcome.moveUsed,
          damage: outcome.damageTaken,
          targetHpPercent: playerPct,
          typeColor: outcome.moveUsed.color || enemyTypeMeta.color,
          tagText: outcome.moveUsed.name,
        });
      }
    }

    if (isUnmounted) return;
    updateHudNumbers();
    await ctx.persistProfile(
      outcome.nextStage === 'victory' || outcome.nextStage === 'defeat',
    );
    ctx.refreshChrome();

    const lpAfter = getActiveLanguageProgress(profile, session.language);
    if (outcome.leveledUp) {
      showToast(`${langMod.name}獨立等級提升至 Lv.${lpAfter.level}`, 'ok', 2800);
    }
    if (outcome.difficultyShift === 'up') {
      const nextTierMeta = getTierMeta(session.language, lpAfter.difficultyLevel);
      showToast(`${langMod.name}難度晉級至 ${nextTierMeta.examBadge} (Lv.${lpAfter.difficultyLevel})`, 'ok', 2800);
    } else if (outcome.difficultyShift === 'down') {
      showToast(`${langMod.name}難度調整為 Lv.${lpAfter.difficultyLevel}，穩固基礎`, 'warn', 2600);
    }

    // 處理進化演出
    if (outcome.nextStage === 'victory' && session.mode === 'evolution' && session.evolutionTargetId) {
      const targetSpecies = getPokemonById(session.evolutionTargetId);
      if (targetSpecies) {
        SoundEngine.playEvolution();
        await AnimationDirector.playEvolutionSequence(
          stageEls.playerSprite as HTMLImageElement,
          targetSpecies.sprite,
        );
      }
    }

    if (outcome.nextStage === 'victory') {
      SoundEngine.playVictory();
      renderEndedPanel('對戰勝利', outcome.summaryBanner ?? '挑戰成功！', true);
      isBusy = false;
      return;
    }

    if (outcome.nextStage === 'defeat') {
      renderEndedPanel('夥伴力竭', outcome.summaryBanner ?? '返回休整後再出發。', false);
      isBusy = false;
      return;
    }

    if (outcome.nextStage === 'capture') {
      isBusy = false;
      renderCaptureArea();
      return;
    }

    const proceed = () => {
      clearAutoTimer();
      pendingNextAction = null;
      if (outcome.nextStage === 'opponent_turn') {
        void runOpponentTurn();
      } else {
        drawNextBattleQuestion(session, profile, ctx.getCustomPacks());
        isBusy = false;
        renderQuestionArea();
      }
    };

    const anchor = questionPanel.querySelector<HTMLElement>('#feedback-anchor');
    if (anchor) {
      const showContinueBtn =
        !outcome.isCorrect || !profile.settings.autoAdvanceOnCorrect;
      anchor.innerHTML = `
        <div class="feedback-strip ${outcome.isCorrect ? 'ok' : 'wrong'}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-weight:500;">${
              outcome.isCorrect
                ? `${escapeHtml(session.player.name)} 使出「${escapeHtml(outcome.moveUsed.name)}」造成 ${outcome.damageDealt} 傷害 · +${outcome.xpEarned} ${langMod.code} XP · +${outcome.coinsEarned} 金幣`
                : `正確答案：${escapeHtml(q.answer)}`
            }</strong>
            ${
              showContinueBtn
                ? `<button type="button" id="btn-next-q" class="btn btn-sm ${outcome.isCorrect ? 'btn-primary' : 'btn-dark'}">下一題 <span class="keycap">Enter</span></button>`
                : `<button type="button" id="btn-next-q" class="btn btn-ghost btn-sm">自動前進中…</button>`
            }
          </div>
          <p style="font-size:0.85rem;">${escapeHtml(q.explanation)}</p>
          ${
            !outcome.isCorrect && q.example
              ? `<p style="font-size:0.8125rem;color:var(--text-secondary);">例句：${escapeHtml(q.example)}（${escapeHtml(q.exampleTranslation ?? '')}）</p>`
              : ''
          }
        </div>
      `;
      anchor.querySelector('#btn-next-q')?.addEventListener('click', proceed);
    }

    pendingNextAction = proceed;

    // 順暢心流核心：答對且啟用自動推進時 950ms 自動換題，答錯則停留讓玩家閱讀解析
    if (outcome.isCorrect && profile.settings.autoAdvanceOnCorrect) {
      autoAdvanceTimer = setTimeout(proceed, 950);
    }
  };

  // 工具列按鈕
  container.querySelector('#btn-battle-escape')?.addEventListener('click', () => {
    ctx.navigate('hub');
  });

  container.querySelector('#btn-arm-ult')?.addEventListener('click', () => {
    const armed = armUltimateSkill(session);
    updateHudNumbers();
    if (armed) {
      showToast(
        `必殺奧義「${session.player.species.ultimateMove.name}」已就緒！下次答對將釋放 2.1× 傷害`,
        'warn',
        1800,
      );
    }
  });

  container.querySelector('#btn-use-hint')?.addEventListener('click', () => {
    if (isBusy || session.stage !== 'question') return;
    const res = useBattleItem(session, profile, 'hint_card');
    showToast(res.message, res.ok ? 'ok' : 'warn', 2200);
    if (res.ok) {
      void ctx.persistProfile();
      renderQuestionArea();
    }
  });

  container.querySelector('#btn-use-potion')?.addEventListener('click', () => {
    if (isBusy || session.stage === 'ended') return;
    const res = useBattleItem(session, profile, 'potion');
    showToast(res.message, res.ok ? 'ok' : 'warn', 2000);
    if (res.ok) {
      SoundEngine.playCorrect(2);
      const pct = Math.round((session.player.hp / session.player.maxHp) * 100);
      AnimationDirector.animateHeal(stageEls, pct);
      updateHudNumbers();
      void ctx.persistProfile();
    }
  });

  // 鍵盤快捷鍵支援（1-4 選項、Space 發音、H 提示、U 必殺、Enter 下一題、字母拼字）
  const onKeyDown = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]')) return;

    if (e.key === 'Enter' && pendingNextAction) {
      e.preventDefault();
      pendingNextAction();
      return;
    }
    if (e.code === 'Space' && session.currentQuestion.speakText) {
      e.preventDefault();
      SoundEngine.speak(session.currentQuestion.speakText, {
        lang: session.language,
        userInitiated: true,
      });
      return;
    }
    if (isBusy || session.stage !== 'question') return;

    if (session.currentQuestion.mode === 'spelling' && session.currentQuestion.spellingLetters) {
      if (e.key === 'Backspace' && spellingPickedIndices.length > 0) {
        e.preventDefault();
        spellingPickedIndices.pop();
        questionPanel.querySelector<HTMLButtonElement>('#btn-spell-clear')?.click();
        return;
      }
      if (/^\p{L}$/u.test(e.key)) {
        const target = e.key.toLowerCase();
        const letters = session.currentQuestion.spellingLetters;
        const foundIdx = letters.findIndex(
          (ch, idx) => ch.toLowerCase() === target && !spellingPickedIndices.includes(idx),
        );
        if (foundIdx !== -1) {
          questionPanel
            .querySelector<HTMLButtonElement>(`[data-letter-idx="${foundIdx}"]`)
            ?.click();
        }
        return;
      }
      if (e.key === 'Enter') {
        const submitBtn =
          questionPanel.querySelector<HTMLButtonElement>('#btn-spell-submit');
        if (submitBtn && !submitBtn.disabled) {
          e.preventDefault();
          submitBtn.click();
        }
      }
      return;
    }

    if (['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      const btn = questionPanel.querySelector<HTMLButtonElement>(`[data-opt-idx="${idx}"]`);
      if (btn && !btn.disabled) {
        e.preventDefault();
        btn.click();
      }
      return;
    }
    if (e.key.toLowerCase() === 'h') {
      container.querySelector<HTMLButtonElement>('#btn-use-hint')?.click();
    } else if (e.key.toLowerCase() === 'u') {
      container.querySelector<HTMLButtonElement>('#btn-arm-ult')?.click();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // 能量計時器（每秒扣 1 秒，非同步不卡畫面）
  energyInterval = setInterval(() => {
    if (session.stage === 'ended') return;
    if (profile.energyLeftSeconds > 0) {
      profile.energyLeftSeconds -= 1;
      profile.todayPlaySeconds += 1;
      const timerEl = container.querySelector('#battle-timer-stamp');
      if (timerEl) {
        timerEl.textContent = `能量 ${formatSecondsClock(profile.energyLeftSeconds)}`;
      }
      if (profile.energyLeftSeconds % 15 === 0) {
        void ctx.persistProfile();
      }
    } else {
      if (energyInterval) clearInterval(energyInterval);
      void ctx.persistProfile(true);
      showToast('今日學習能量已耗盡，已返回總部', 'warn', 3200);
      ctx.navigate('hub');
    }
  }, 1000);

  renderQuestionArea(true);

  return () => {
    isUnmounted = true;
    clearAutoTimer();
    SoundEngine.stopSpeech();
    if (energyInterval) clearInterval(energyInterval);
    window.removeEventListener('keydown', onKeyDown);
    AnimationDirector.killStageAnimations(stageEls.stage);
  };
}
