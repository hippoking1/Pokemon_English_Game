import gsap from 'gsap';
import type { LanguageModule } from '../languages/types';
import type { ItemId, PokemonMoveSpec } from '../types/domain';
import { attachMoveVfxToTimeline, spawnMoveCallout } from './move-vfx';

let reduceMotion = false;
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: reduce)', () => {
    reduceMotion = true;
    return () => {
      reduceMotion = false;
    };
  });
}

export interface StageElements {
  stage: HTMLElement;
  playerSprite: HTMLElement;
  enemySprite: HTMLElement;
  playerHpFill: HTMLElement;
  playerHpTrail: HTMLElement;
  enemyHpFill: HTMLElement;
  enemyHpTrail: HTMLElement;
  fxLayer: HTMLElement;
  captureBallWrap: HTMLElement;
  captureBall: HTMLElement;
}

export const AnimationDirector = {
  killStageAnimations(stage: HTMLElement): void {
    gsap.killTweensOf(stage);
    gsap.killTweensOf(stage.querySelectorAll('*'));
  },

  /**
   * 頁面切換進場：單一克制淡入上浮，遵守 Unslop 6-12px rise
   */
  animateViewEnter(container: HTMLElement): void {
    if (reduceMotion) return;
    gsap.fromTo(
      container,
      { autoAlpha: 0, y: 8 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.28,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      },
    );
  },

  /**
   * 語言星系切換輪播彈性聚焦
   */
  animateAtlasCarousel(el: HTMLElement, direction: 'prev' | 'next'): void {
    if (reduceMotion) return;
    const fromX = direction === 'next' ? 36 : -36;
    gsap.fromTo(
      el,
      { x: fromX, scale: 0.94, autoAlpha: 0.35 },
      {
        x: 0,
        scale: 1,
        autoAlpha: 1,
        duration: 0.34,
        ease: 'back.out(1.25)',
        clearProps: 'transform,opacity,visibility',
      },
    );
  },

  /**
   * 星球躍遷轉場動畫（借鏡彩虹島嶼星球 .flyov 概念，GSAP 60fps 實作）
   */
  async playLanguageWarpTransition(
    targetLang: LanguageModule,
    onMidpoint: () => Promise<void> | void,
  ): Promise<void> {
    if (typeof document === 'undefined') {
      await onMidpoint();
      return;
    }

    if (reduceMotion) {
      await onMidpoint();
      return;
    }

    const overlay = document.createElement('div');
    overlay.className = 'warp-overlay';
    overlay.style.setProperty('--warp-sky', targetLang.theme.skyTint);
    overlay.style.setProperty('--warp-primary', targetLang.theme.planetPrimary);
    overlay.style.setProperty('--warp-secondary', targetLang.theme.planetSecondary);
    overlay.innerHTML = `
      <div class="warp-backdrop"></div>
      <div class="warp-orbit-arc" aria-hidden="true"></div>
      <div class="warp-planet">
        <span class="warp-planet-ring"></span>
        <span class="warp-planet-code mono">${targetLang.code}</span>
      </div>
      <div class="warp-caption">
        <div class="warp-realm-name">${targetLang.realmName}</div>
        <div class="warp-realm-sub">${targetLang.examSystem}</div>
      </div>
    `;
    document.body.appendChild(overlay);

    const backdrop = overlay.querySelector('.warp-backdrop')!;
    const planet = overlay.querySelector('.warp-planet')!;
    const arc = overlay.querySelector('.warp-orbit-arc')!;
    const caption = overlay.querySelector('.warp-caption')!;

    await new Promise<void>((resolve) => {
      const enterTl = gsap.timeline({ onComplete: resolve });
      enterTl
        .fromTo(backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.22, ease: 'power2.out' }, 0)
        .fromTo(
          planet,
          { scale: 0.35, y: 40, autoAlpha: 0 },
          { scale: 1.05, y: 0, autoAlpha: 1, duration: 0.34, ease: 'back.out(1.4)' },
          0.04,
        )
        .fromTo(
          arc,
          { xPercent: -80, yPercent: 55, rotation: -24, autoAlpha: 0 },
          { xPercent: 85, yPercent: -55, autoAlpha: 1, duration: 0.36, ease: 'power2.inOut' },
          0.02,
        )
        .fromTo(
          caption,
          { y: 12, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.22, ease: 'power2.out' },
          0.12,
        );
    });

    try {
      await onMidpoint();
    } finally {
      await new Promise<void>((resolve) => {
        const exitTl = gsap.timeline({
          onComplete: () => {
            overlay.remove();
            resolve();
          },
        });
        exitTl
          .to(planet, { scale: 1.35, autoAlpha: 0, duration: 0.24, ease: 'power2.in' }, 0)
          .to(caption, { y: -10, autoAlpha: 0, duration: 0.18, ease: 'power2.in' }, 0)
          .to(backdrop, { autoAlpha: 0, duration: 0.26, ease: 'power2.inOut' }, 0.06);
      });
    }
  },

  /**
   * 遭遇進場 Timeline：敵我雙側滑入 + 題目選項 stagger
   */
  playEncounterIntro(els: StageElements, optionEls: NodeListOf<Element> | Element[]): void {
    if (reduceMotion) return;
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo(
      els.enemySprite,
      { x: 48, autoAlpha: 0, scale: 0.9 },
      { x: 0, autoAlpha: 1, scale: 1, duration: 0.42 },
      0,
    ).fromTo(
      els.playerSprite,
      { x: -48, autoAlpha: 0, scale: 0.9 },
      { x: 0, autoAlpha: 1, scale: 1, duration: 0.42 },
      0.06,
    );

    if (optionEls.length > 0) {
      tl.fromTo(
        optionEls,
        { y: 8, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.26,
          stagger: 0.04,
          clearProps: 'transform,opacity,visibility',
        },
        0.14,
      );
    }
  },

  /**
   * 新題目進場 Stagger
   */
  animateQuestionSwap(questionBody: HTMLElement): void {
    if (reduceMotion) return;
    gsap.fromTo(
      questionBody,
      { y: 6, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 0.22,
        ease: 'power2.out',
        clearProps: 'transform,opacity,visibility',
      },
    );
  },

  /**
   * 角色專有招式戰鬥演出 + 延遲白條扣血 Timeline（60fps compositor-only）
   */
  playAttackSequence(
    els: StageElements,
    params: {
      attacker: 'player' | 'enemy';
      attackerName?: string;
      move?: PokemonMoveSpec;
      damage: number;
      targetHpPercent: number;
      typeColor: string;
      isCrit?: boolean;
      isUltimate?: boolean;
      tagText?: string;
    },
  ): Promise<void> {
    const isPlayerAtk = params.attacker === 'player';
    const atkEl = isPlayerAtk ? els.playerSprite : els.enemySprite;
    const defEl = isPlayerAtk ? els.enemySprite : els.playerSprite;
    const hpFill = isPlayerAtk ? els.enemyHpFill : els.playerHpFill;
    const hpTrail = isPlayerAtk ? els.enemyHpTrail : els.playerHpTrail;
    const pct = Math.max(0, Math.min(1, params.targetHpPercent / 100));

    const move: PokemonMoveSpec = params.move ?? {
      name: params.isUltimate ? '必殺強襲' : '屬性衝擊',
      vfx: 'tackle-impact',
      color: params.typeColor,
      accentColor: '#ffffff',
    };
    const attackerName = params.attackerName ?? (isPlayerAtk ? '夥伴' : '對手');

    hpFill.classList.remove('mid', 'low');
    if (params.targetHpPercent <= 25) hpFill.classList.add('low');
    else if (params.targetHpPercent <= 50) hpFill.classList.add('mid');

    if (reduceMotion) {
      const callout = spawnMoveCallout(els.fxLayer, attackerName, move, Boolean(params.isUltimate));
      gsap.set(hpFill, { scaleX: pct });
      gsap.set(hpTrail, { scaleX: pct });
      return new Promise((resolve) => {
        setTimeout(() => {
          callout.remove();
          resolve();
        }, 320);
      });
    }

    return new Promise((resolve) => {
      const stageRect = els.stage.getBoundingClientRect();
      const atkRect = atkEl.getBoundingClientRect();
      const defRect = defEl.getBoundingClientRect();

      const startX = atkRect.left - stageRect.left + atkRect.width * 0.5;
      const startY = atkRect.top - stageRect.top + atkRect.height * 0.5;
      const endX = defRect.left - stageRect.left + defRect.width * 0.5;
      const endY = defRect.top - stageRect.top + defRect.height * 0.5;

      const callout = spawnMoveCallout(els.fxLayer, attackerName, move, Boolean(params.isUltimate));
      const pop = document.createElement('div');
      pop.className = `damage-pop${params.isCrit || params.isUltimate ? ' crit' : ''}`;
      pop.textContent = `-${params.damage}${params.tagText ? ` ${params.tagText}` : ''}`;
      els.fxLayer.appendChild(pop);

      let vfxNodes: HTMLElement[] = [];
      const lungeDir = isPlayerAtk ? 1 : -1;
      const tl = gsap.timeline({
        onComplete: () => {
          callout.remove();
          pop.remove();
          vfxNodes.forEach((n) => n.remove());
          resolve();
        },
      });

      // 1. 招式宣言橫幅滑入 + 蓄力衝刺
      tl.fromTo(
        callout,
        { y: -16, autoAlpha: 0, scale: 0.94 },
        { y: 0, autoAlpha: 1, scale: 1, duration: 0.18, ease: 'back.out(1.5)' },
        0,
      )
        .to(
          atkEl,
          {
            x: -10 * lungeDir,
            scale: params.isUltimate ? 1.14 : 1.05,
            duration: 0.1,
            ease: 'power2.in',
          },
          0.02,
        )
        .to(atkEl, {
          x: 24 * lungeDir,
          duration: 0.12,
          ease: 'power3.out',
        });

      // 2. 專屬招式 SVG/GSAP 演出
      vfxNodes = attachMoveVfxToTimeline(
        tl,
        {
          fxLayer: els.fxLayer,
          stage: els.stage,
          startX,
          startY,
          endX,
          endY,
          attackerName,
          move,
          isUltimate: Boolean(params.isUltimate),
        },
        0.14,
      );

      // 3. 攻擊者復位 + 受擊震動 + 傷害數字 + 雙層 HP 條
      tl.to(atkEl, { x: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, 0.34)
        .to(
          defEl,
          {
            x: (i) => (i % 2 === 0 ? 8 : -8),
            duration: 0.055,
            repeat: 5,
            yoyo: true,
            clearProps: 'x',
          },
          0.32,
        )
        .fromTo(
          pop,
          { x: endX - 32, y: endY - 22, autoAlpha: 0, scale: 0.75 },
          {
            y: endY - 62,
            autoAlpha: 1,
            scale: 1,
            duration: 0.34,
            ease: 'back.out(1.6)',
          },
          0.32,
        )
        .to(hpFill, { scaleX: pct, duration: 0.2, ease: 'power2.out' }, 0.32)
        .to(hpTrail, { scaleX: pct, duration: 0.42, ease: 'power2.inOut' }, 0.44)
        .to(pop, { autoAlpha: 0, y: endY - 78, duration: 0.22 }, 0.68)
        .to(callout, { y: -10, autoAlpha: 0, duration: 0.2 }, 0.74);
    });
  },

  animateHeal(els: StageElements, targetHpPercent: number): void {
    const pct = Math.max(0, Math.min(1, targetHpPercent / 100));
    els.playerHpFill.classList.remove('mid', 'low');
    if (targetHpPercent <= 25) els.playerHpFill.classList.add('low');
    else if (targetHpPercent <= 50) els.playerHpFill.classList.add('mid');

    if (reduceMotion) {
      gsap.set([els.playerHpFill, els.playerHpTrail], { scaleX: pct });
      return;
    }
    gsap.to([els.playerHpFill, els.playerHpTrail], {
      scaleX: pct,
      duration: 0.35,
      ease: 'power2.out',
    });
  },

  playCaptureSequence(
    els: StageElements,
    ballId: ItemId,
    isSuccess: boolean,
    onWiggleTick?: () => void,
  ): Promise<void> {
    els.captureBall.className = `capture-ball ${ballId}`;

    if (reduceMotion) {
      gsap.set(els.enemySprite, { autoAlpha: isSuccess ? 0 : 1 });
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const tl = gsap.timeline({
        onComplete: () => {
          if (!isSuccess) {
            gsap.set(els.captureBallWrap, { autoAlpha: 0 });
            gsap.to(els.enemySprite, {
              scale: 1,
              autoAlpha: 1,
              duration: 0.3,
              ease: 'back.out(1.4)',
            });
          }
          resolve();
        },
      });

      tl.set(els.captureBallWrap, {
        x: -110,
        y: 90,
        scale: 0.55,
        rotation: 0,
        autoAlpha: 1,
      })
        .to(els.captureBallWrap, {
          x: 0,
          y: -26,
          scale: 1.05,
          rotation: 360,
          duration: 0.45,
          ease: 'power2.out',
        })
        .to(
          els.enemySprite,
          { scale: 0.1, autoAlpha: 0, duration: 0.32, ease: 'power3.in' },
          '<0.2',
        )
        .to(els.captureBallWrap, {
          y: 12,
          scale: 1,
          duration: 0.25,
          ease: 'bounce.out',
        });

      for (let i = 0; i < 3; i++) {
        tl.call(() => onWiggleTick?.(), undefined, '+=0.22')
          .to(els.captureBallWrap, {
            rotation: -18,
            x: -6,
            duration: 0.12,
            ease: 'power1.inOut',
          })
          .to(els.captureBallWrap, {
            rotation: 16,
            x: 6,
            duration: 0.14,
            ease: 'power1.inOut',
          })
          .to(els.captureBallWrap, {
            rotation: 0,
            x: 0,
            duration: 0.12,
            ease: 'power1.out',
          });
      }

      if (isSuccess) {
        tl.to(els.captureBallWrap, {
          scale: 1.15,
          duration: 0.14,
          ease: 'power2.out',
          yoyo: true,
          repeat: 1,
        });
      } else {
        tl.to(els.captureBallWrap, {
          scale: 1.35,
          autoAlpha: 0,
          duration: 0.22,
          ease: 'power2.in',
        });
      }
    });
  },

  playEvolutionSequence(spriteEl: HTMLImageElement, targetSpriteUrl: string): Promise<void> {
    if (reduceMotion) {
      spriteEl.src = targetSpriteUrl;
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const tl = gsap.timeline({ onComplete: resolve });
      tl.to(spriteEl, {
        scale: 1.16,
        autoAlpha: 0.25,
        duration: 0.18,
        repeat: 5,
        yoyo: true,
        ease: 'power1.inOut',
      })
        .call(() => {
          spriteEl.src = targetSpriteUrl;
        })
        .fromTo(
          spriteEl,
          { scale: 0.65, autoAlpha: 0 },
          { scale: 1.12, autoAlpha: 1, duration: 0.42, ease: 'back.out(1.7)' },
        )
        .to(spriteEl, { scale: 1, duration: 0.25, ease: 'power2.out' });
    });
  },
};
