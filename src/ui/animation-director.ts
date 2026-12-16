import gsap from 'gsap';
import type { ItemId } from '../types/domain';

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
   * 戰鬥攻擊與延遲白條扣血 Timeline（60fps compositor-only）
   */
  playAttackSequence(
    els: StageElements,
    params: {
      attacker: 'player' | 'enemy';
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

    // 更新 HP 顏色
    hpFill.classList.remove('mid', 'low');
    if (params.targetHpPercent <= 25) hpFill.classList.add('low');
    else if (params.targetHpPercent <= 50) hpFill.classList.add('mid');

    if (reduceMotion) {
      gsap.set(hpFill, { scaleX: pct });
      gsap.set(hpTrail, { scaleX: pct });
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const stageRect = els.stage.getBoundingClientRect();
      const atkRect = atkEl.getBoundingClientRect();
      const defRect = defEl.getBoundingClientRect();

      const startX = atkRect.left - stageRect.left + atkRect.width * 0.5;
      const startY = atkRect.top - stageRect.top + atkRect.height * 0.5;
      const endX = defRect.left - stageRect.left + defRect.width * 0.5;
      const endY = defRect.top - stageRect.top + defRect.height * 0.5;

      // 建立屬性光彈與浮動傷害數字
      const orb = document.createElement('div');
      orb.className = 'fx-orb';
      orb.style.backgroundColor = params.typeColor;
      orb.style.width = params.isUltimate ? '36px' : '22px';
      orb.style.height = params.isUltimate ? '36px' : '22px';
      els.fxLayer.appendChild(orb);

      const pop = document.createElement('div');
      pop.className = `damage-pop${params.isCrit || params.isUltimate ? ' crit' : ''}`;
      pop.textContent = `-${params.damage}${params.tagText ? ` ${params.tagText}` : ''}`;
      els.fxLayer.appendChild(pop);

      const lungeDir = isPlayerAtk ? 1 : -1;
      const tl = gsap.timeline({
        onComplete: () => {
          orb.remove();
          pop.remove();
          resolve();
        },
      });

      // 1. 蓄力與衝刺
      tl.to(atkEl, {
        x: -10 * lungeDir,
        scale: params.isUltimate ? 1.12 : 1.04,
        duration: 0.1,
        ease: 'power2.in',
      })
        .to(atkEl, {
          x: 24 * lungeDir,
          duration: 0.12,
          ease: 'power3.out',
        })
        // 2. 光彈飛向對手
        .fromTo(
          orb,
          { x: startX - 11, y: startY - 11, scale: 0.6, autoAlpha: 1 },
          {
            x: endX - 11,
            y: endY - 11,
            scale: params.isUltimate ? 1.7 : 1.15,
            duration: 0.22,
            ease: 'power2.in',
          },
          '<0.02',
        )
        .to(orb, { autoAlpha: 0, scale: 2.1, duration: 0.14, ease: 'power1.out' })
        // 3. 攻擊者復位
        .to(atkEl, { x: 0, scale: 1, duration: 0.2, ease: 'power2.out' }, '<')
        // 4. 受擊震動 + 傷害數字彈跳
        .to(
          defEl,
          {
            x: (i) => (i % 2 === 0 ? 8 : -8),
            duration: 0.055,
            repeat: 5,
            yoyo: true,
            clearProps: 'x',
          },
          '<',
        )
        .fromTo(
          pop,
          { x: endX - 28, y: endY - 24, autoAlpha: 0, scale: 0.75 },
          {
            y: endY - 62,
            autoAlpha: 1,
            scale: 1,
            duration: 0.34,
            ease: 'back.out(1.6)',
          },
          '<',
        )
        // 5. HP 主條即刻扣減 + 延遲白條 0.42s 追趕
        .to(hpFill, { scaleX: pct, duration: 0.2, ease: 'power2.out' }, '<')
        .to(hpTrail, { scaleX: pct, duration: 0.42, ease: 'power2.inOut' }, '<0.14')
        .to(pop, { autoAlpha: 0, y: endY - 76, duration: 0.22 }, '>-0.1');
    });
  },

  /**
   * 更新回復藥水 HP 條動畫
   */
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

  /**
   * 精靈球拋物線投擲 -> 紅光吸入 -> 3 次懸念搖晃 -> 成功/掙脫 Timeline
   */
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

      // 1. 拋出精靈球並吸入敵方寶可夢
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

      // 2. 三次懸念搖晃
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

      // 3. 收尾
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

  /**
   * 進化試煉成功剪影閃爍蛻變演出
   */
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
