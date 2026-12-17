import type { PokemonMoveSpec } from '../types/domain';

export interface MoveVfxContext {
  readonly fxLayer: HTMLElement;
  readonly stage: HTMLElement;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly attackerName: string;
  readonly move: PokemonMoveSpec;
  readonly isUltimate: boolean;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(w: number, h: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.classList.add('fx-svg');
  return svg;
}

function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * 舞台頂部招式宣言橫幅（一般技俐落滑入，必殺奧義雙色強調＋微暗聚光）
 */
export function spawnMoveCallout(
  fxLayer: HTMLElement,
  attackerName: string,
  move: PokemonMoveSpec,
  isUltimate: boolean,
): HTMLElement {
  const banner = document.createElement('div');
  banner.className = `move-callout${isUltimate ? ' is-ultimate' : ''}`;
  banner.style.setProperty('--move-color', move.color);
  banner.style.setProperty('--move-accent', move.accentColor);
  banner.textContent = isUltimate
    ? `必殺奧義｜${attackerName}・${move.name}`
    : `${attackerName} 使出「${move.name}」`;
  fxLayer.appendChild(banner);
  return banner;
}

/**
 * 將 17 套專有招式 GSAP + 動態 SVG 動畫附加至主戰鬥 Timeline，並回傳需清理的 DOM 節點清單
 */
export function attachMoveVfxToTimeline(
  tl: gsap.core.Timeline,
  ctx: MoveVfxContext,
  launchAt: string | number,
): HTMLElement[] {
  const created: HTMLElement[] = [];
  const { fxLayer, stage, startX, startY, endX, endY, move, isUltimate } = ctx;
  const stageW = Math.max(260, stage.clientWidth || 420);
  const stageH = Math.max(200, stage.clientHeight || 280);
  const dx = endX - startX;
  const dy = endY - startY;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const dist = Math.max(40, Math.hypot(dx, dy));

  const svg = createSvg(stageW, stageH);
  fxLayer.appendChild(svg);
  created.push(svg as unknown as HTMLElement);

  // 必殺奧義微壓暗聚光背景層
  if (isUltimate) {
    const dim = document.createElement('div');
    dim.className = 'fx-ult-dim';
    fxLayer.appendChild(dim);
    created.push(dim);
    tl.fromTo(dim, { autoAlpha: 0 }, { autoAlpha: 0.42, duration: 0.12 }, launchAt).to(
      dim,
      { autoAlpha: 0, duration: 0.25 },
      `${typeof launchAt === 'number' ? launchAt : 0.1}+=0.32`,
    );
  }

  switch (move.vfx) {
    case 'thunderbolt': {
      const boltTop = Math.max(0, endY - 125);
      const pts = [
        `${endX - 18},${boltTop}`,
        `${endX + 12},${boltTop + 36}`,
        `${endX - 10},${boltTop + 56}`,
        `${endX + 18},${boltTop + 92}`,
        `${endX},${endY + 4}`,
      ].join(' ');
      const outer = el('polyline', {
        points: pts,
        fill: 'none',
        stroke: move.color,
        'stroke-width': isUltimate ? 10 : 6,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
      const inner = el('polyline', {
        points: pts,
        fill: 'none',
        stroke: move.accentColor,
        'stroke-width': isUltimate ? 4 : 2.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      });
      const ring = el('circle', {
        cx: endX,
        cy: endY,
        r: isUltimate ? 32 : 20,
        fill: 'none',
        stroke: move.accentColor,
        'stroke-width': 3,
      });
      svg.append(outer, inner, ring);
      tl.fromTo(
        [outer, inner],
        { strokeDasharray: 260, strokeDashoffset: 260, autoAlpha: 1 },
        { strokeDashoffset: 0, duration: 0.14, ease: 'power3.out' },
        launchAt,
      )
        .to([outer, inner], { autoAlpha: 0.2, duration: 0.05, repeat: 3, yoyo: true })
        .fromTo(
          ring,
          { scale: 0.3, autoAlpha: 0.95, transformOrigin: '50% 50%' },
          { scale: 1.9, autoAlpha: 0, duration: 0.26, ease: 'power2.out' },
          '<',
        )
        .to([outer, inner], { autoAlpha: 0, duration: 0.12 });
      break;
    }

    case 'flamethrower':
    case 'fireblast': {
      const count = isUltimate ? 9 : 6;
      const tongues: SVGCircleElement[] = [];
      for (let i = 0; i < count; i++) {
        const c = el('circle', {
          cx: startX,
          cy: startY,
          r: (isUltimate ? 14 : 9) - i * 0.5,
          fill: i % 2 === 0 ? move.color : move.accentColor,
        });
        svg.appendChild(c);
        tongues.push(c);
      }
      tl.fromTo(
        tongues,
        { x: 0, y: 0, scale: 0.5, autoAlpha: 0.95 },
        {
          x: (i) => dx + (i % 2 === 0 ? 10 : -10),
          y: (i) => dy + ((i % 3) - 1) * 12,
          scale: isUltimate ? 1.8 : 1.35,
          autoAlpha: 0,
          duration: 0.28,
          stagger: 0.025,
          ease: 'power2.out',
        },
        launchAt,
      );
      if (move.vfx === 'fireblast' || isUltimate) {
        // 大字／五芒星炙熱炎環
        const star = el('path', {
          d: `M${endX},${endY - 34} L${endX},${endY + 34} M${endX - 30},${endY - 12} L${endX + 30},${endY - 12} M${endX},${endY - 6} L${endX - 24},${endY + 30} M${endX},${endY - 6} L${endX + 24},${endY + 30}`,
          stroke: move.color,
          'stroke-width': 6,
          'stroke-linecap': 'round',
        });
        svg.appendChild(star);
        tl.fromTo(
          star,
          { scale: 0.3, rotation: -20, autoAlpha: 0, transformOrigin: '50% 50%' },
          { scale: 1.3, rotation: 8, autoAlpha: 1, duration: 0.2, ease: 'back.out(1.7)' },
          '<0.14',
        ).to(star, { scale: 1.7, autoAlpha: 0, duration: 0.22 });
      }
      break;
    }

    case 'hydro-stream': {
      const beam = el('line', {
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        stroke: move.color,
        'stroke-width': isUltimate ? 18 : 11,
        'stroke-linecap': 'round',
      });
      const core = el('line', {
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        stroke: move.accentColor,
        'stroke-width': isUltimate ? 7 : 4,
        'stroke-linecap': 'round',
      });
      const droplets: SVGCircleElement[] = [];
      for (let i = 0; i < 6; i++) {
        const d = el('circle', { cx: endX, cy: endY, r: 5, fill: move.accentColor });
        svg.appendChild(d);
        droplets.push(d);
      }
      svg.append(beam, core);
      tl.fromTo(
        [beam, core],
        { strokeDasharray: dist, strokeDashoffset: dist, autoAlpha: 0.95 },
        { strokeDashoffset: 0, duration: 0.2, ease: 'power2.in' },
        launchAt,
      )
        .fromTo(
          droplets,
          { x: 0, y: 0, scale: 0.6, autoAlpha: 1 },
          {
            x: (i) => Math.cos((i * Math.PI) / 3) * (isUltimate ? 44 : 28),
            y: (i) => Math.sin((i * Math.PI) / 3) * (isUltimate ? 44 : 28),
            scale: 0.2,
            autoAlpha: 0,
            duration: 0.26,
            ease: 'power2.out',
          },
          '<0.14',
        )
        .to([beam, core], { autoAlpha: 0, duration: 0.16 });
      break;
    }

    case 'vine-leaf': {
      const count = isUltimate ? 6 : 4;
      const leaves: SVGPathElement[] = [];
      for (let i = 0; i < count; i++) {
        const leaf = el('path', {
          d: `M${startX - 10},${startY} Q${startX},${startY - 12} ${startX + 12},${startY} Q${startX},${startY + 12} ${startX - 10},${startY} Z`,
          fill: i % 2 === 0 ? move.color : move.accentColor,
        });
        svg.appendChild(leaf);
        leaves.push(leaf);
      }
      tl.fromTo(
        leaves,
        { x: 0, y: 0, rotation: 0, scale: 0.8, autoAlpha: 1, transformOrigin: '50% 50%' },
        {
          x: (i) => dx + ((i % 2) * 16 - 8),
          y: (i) => dy + ((i % 3) - 1) * 14,
          rotation: 540,
          scale: isUltimate ? 1.4 : 1.1,
          autoAlpha: 0,
          duration: 0.28,
          stagger: 0.04,
          ease: 'power2.inOut',
        },
        launchAt,
      );
      break;
    }

    case 'solar-beam': {
      const chargeOrb = el('circle', {
        cx: startX,
        cy: startY,
        r: 18,
        fill: move.accentColor,
        stroke: move.color,
        'stroke-width': 4,
      });
      const ray = el('line', {
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        stroke: move.color,
        'stroke-width': isUltimate ? 24 : 14,
        'stroke-linecap': 'round',
      });
      const rayCore = el('line', {
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        stroke: '#ffffff',
        'stroke-width': isUltimate ? 10 : 5,
        'stroke-linecap': 'round',
      });
      svg.append(chargeOrb, ray, rayCore);
      tl.fromTo(
        chargeOrb,
        { scale: 1.4, autoAlpha: 0.9, transformOrigin: '50% 50%' },
        { scale: 0.45, autoAlpha: 1, duration: 0.14, ease: 'power2.in' },
        launchAt,
      )
        .fromTo(
          [ray, rayCore],
          { strokeDasharray: dist, strokeDashoffset: dist, autoAlpha: 1 },
          { strokeDashoffset: 0, duration: 0.16, ease: 'power3.out' },
        )
        .to([chargeOrb, ray, rayCore], { autoAlpha: 0, duration: 0.2 });
      break;
    }

    case 'blizzard': {
      const shards: SVGPolygonElement[] = [];
      const count = isUltimate ? 8 : 5;
      for (let i = 0; i < count; i++) {
        const ox = endX + (i - count / 2) * 18;
        const oy = endY - 70 - (i % 3) * 18;
        const shard = el('polygon', {
          points: `${ox},${oy - 10} ${ox + 8},${oy} ${ox},${oy + 10} ${ox - 8},${oy}`,
          fill: i % 2 === 0 ? move.color : move.accentColor,
        });
        svg.appendChild(shard);
        shards.push(shard);
      }
      tl.fromTo(
        shards,
        { x: -30, y: 0, rotation: 0, autoAlpha: 0.95, transformOrigin: '50% 50%' },
        {
          x: 16,
          y: 84,
          rotation: 180,
          scale: isUltimate ? 1.4 : 1.05,
          autoAlpha: 0,
          duration: 0.32,
          stagger: 0.03,
          ease: 'power2.in',
        },
        launchAt,
      );
      break;
    }

    case 'psychic-wave': {
      const rings: SVGCircleElement[] = [];
      for (let i = 0; i < 3; i++) {
        const r = el('circle', {
          cx: startX + (dx * (i + 1)) / 3,
          cy: startY + (dy * (i + 1)) / 3,
          r: 16 + i * 8,
          fill: 'none',
          stroke: i % 2 === 0 ? move.color : move.accentColor,
          'stroke-width': isUltimate ? 5 : 3,
        });
        svg.appendChild(r);
        rings.push(r);
      }
      tl.fromTo(
        rings,
        { scale: 0.4, autoAlpha: 0.95, transformOrigin: '50% 50%' },
        {
          scale: isUltimate ? 2.1 : 1.6,
          autoAlpha: 0,
          duration: 0.3,
          stagger: 0.06,
          ease: 'power2.out',
        },
        launchAt,
      );
      break;
    }

    case 'shadow-claw': {
      const claws: SVGLineElement[] = [];
      [-14, 0, 14].forEach((offset) => {
        const line = el('line', {
          x1: endX - 28 + offset,
          y1: endY - 26,
          x2: endX + 22 + offset,
          y2: endY + 26,
          stroke: offset === 0 ? move.accentColor : move.color,
          'stroke-width': isUltimate ? 7 : 5,
          'stroke-linecap': 'round',
        });
        svg.appendChild(line);
        claws.push(line);
      });
      tl.fromTo(
        claws,
        { strokeDasharray: 90, strokeDashoffset: 90, autoAlpha: 1 },
        { strokeDashoffset: 0, duration: 0.16, stagger: 0.04, ease: 'power3.out' },
        launchAt,
      ).to(claws, { autoAlpha: 0, duration: 0.18 });
      break;
    }

    case 'slash-rush': {
      const s1 = el('line', {
        x1: endX - 34,
        y1: endY - 28,
        x2: endX + 34,
        y2: endY + 28,
        stroke: move.accentColor,
        'stroke-width': isUltimate ? 8 : 5,
        'stroke-linecap': 'round',
      });
      const s2 = el('line', {
        x1: endX + 34,
        y1: endY - 28,
        x2: endX - 34,
        y2: endY + 28,
        stroke: move.color,
        'stroke-width': isUltimate ? 8 : 5,
        'stroke-linecap': 'round',
      });
      svg.append(s1, s2);
      tl.fromTo(
        [s1, s2],
        { strokeDasharray: 110, strokeDashoffset: 110, autoAlpha: 1 },
        { strokeDashoffset: 0, duration: 0.14, stagger: 0.07, ease: 'power4.out' },
        launchAt,
      ).to([s1, s2], { autoAlpha: 0, duration: 0.18 });
      break;
    }

    case 'rock-quake': {
      const rocks: SVGPolygonElement[] = [];
      [-24, 0, 24].forEach((ox, i) => {
        const cx = endX + ox;
        const cy = endY - 78 - i * 10;
        const poly = el('polygon', {
          points: `${cx - 12},${cy} ${cx - 4},${cy - 11} ${cx + 10},${cy - 7} ${cx + 13},${cy + 6} ${cx - 2},${cy + 11}`,
          fill: i === 1 ? move.accentColor : move.color,
        });
        svg.appendChild(poly);
        rocks.push(poly);
      });
      tl.fromTo(
        rocks,
        { y: 0, rotation: 0, autoAlpha: 1, transformOrigin: '50% 50%' },
        {
          y: 82,
          rotation: 120,
          duration: 0.22,
          stagger: 0.04,
          ease: 'power3.in',
        },
        launchAt,
      )
        .to(
          stage,
          { y: 4, duration: 0.045, repeat: 5, yoyo: true, clearProps: 'y' },
          '<0.16',
        )
        .to(rocks, { autoAlpha: 0, scale: 0.5, duration: 0.16 });
      break;
    }

    case 'poison-sludge': {
      const bubbles: SVGCircleElement[] = [];
      for (let i = 0; i < 6; i++) {
        const b = el('circle', {
          cx: endX + ((i % 3) - 1) * 18,
          cy: endY + (i < 3 ? 6 : -8),
          r: isUltimate ? 11 : 7,
          fill: i % 2 === 0 ? move.color : move.accentColor,
        });
        svg.appendChild(b);
        bubbles.push(b);
      }
      tl.fromTo(
        bubbles,
        { scale: 0.2, y: 12, autoAlpha: 0 },
        {
          scale: 1.35,
          y: -18,
          autoAlpha: 0.9,
          duration: 0.24,
          stagger: 0.035,
          ease: 'power2.out',
        },
        launchAt,
      ).to(bubbles, { scale: 1.7, autoAlpha: 0, duration: 0.18 });
      break;
    }

    case 'gust-dive': {
      const arcs: SVGPathElement[] = [];
      [-16, 0, 16].forEach((offset, i) => {
        const path = el('path', {
          d: `M${startX},${startY + offset} Q${(startX + endX) / 2},${(startY + endY) / 2 - 28 + offset} ${endX},${endY + offset}`,
          fill: 'none',
          stroke: i === 1 ? move.accentColor : move.color,
          'stroke-width': isUltimate ? 6 : 3.5,
          'stroke-linecap': 'round',
        });
        svg.appendChild(path);
        arcs.push(path);
      });
      tl.fromTo(
        arcs,
        { strokeDasharray: dist + 40, strokeDashoffset: dist + 40, autoAlpha: 0.95 },
        { strokeDashoffset: 0, duration: 0.22, stagger: 0.035, ease: 'power2.out' },
        launchAt,
      ).to(arcs, { autoAlpha: 0, duration: 0.16 });
      break;
    }

    case 'martial-combo': {
      const bursts: SVGCircleElement[] = [];
      [
        [-18, -10],
        [14, -4],
        [0, 12],
      ].forEach(([ox, oy], i) => {
        const c = el('circle', {
          cx: endX + ox!,
          cy: endY + oy!,
          r: isUltimate ? 18 : 12,
          fill: 'none',
          stroke: i === 2 ? move.accentColor : move.color,
          'stroke-width': isUltimate ? 6 : 4,
        });
        svg.appendChild(c);
        bursts.push(c);
      });
      tl.fromTo(
        bursts,
        { scale: 0.2, autoAlpha: 1, transformOrigin: '50% 50%' },
        { scale: 1.8, autoAlpha: 0, duration: 0.2, stagger: 0.07, ease: 'power2.out' },
        launchAt,
      );
      break;
    }

    case 'dragon-meteor': {
      const meteors: SVGCircleElement[] = [];
      const count = isUltimate ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const m = el('circle', {
          cx: endX - 65 + i * 28,
          cy: Math.max(8, endY - 95 - i * 12),
          r: isUltimate ? 13 : 9,
          fill: i % 2 === 0 ? move.color : move.accentColor,
        });
        svg.appendChild(m);
        meteors.push(m);
      }
      tl.fromTo(
        meteors,
        { x: 0, y: 0, scale: 0.7, autoAlpha: 1 },
        {
          x: 60,
          y: 95,
          scale: isUltimate ? 1.8 : 1.3,
          autoAlpha: 0,
          duration: 0.28,
          stagger: 0.06,
          ease: 'power3.in',
        },
        launchAt,
      );
      break;
    }

    case 'sing-notes': {
      const notes: SVGTextElement[] = [];
      ['♪', '♫', '♪'].forEach((glyph, i) => {
        const t = el('text', {
          x: startX,
          y: startY + (i - 1) * 14,
          fill: i === 1 ? move.accentColor : move.color,
          'font-size': isUltimate ? '28' : '22',
          'font-weight': '700',
        });
        t.textContent = glyph;
        svg.appendChild(t);
        notes.push(t);
      });
      tl.fromTo(
        notes,
        { x: 0, y: 0, scale: 0.6, autoAlpha: 1 },
        {
          x: dx,
          y: (i) => dy + (i % 2 === 0 ? -18 : 18),
          scale: 1.3,
          autoAlpha: 0,
          duration: 0.36,
          stagger: 0.06,
          ease: 'sine.inOut',
        },
        launchAt,
      );
      break;
    }

    case 'tackle-impact':
    default: {
      const impact = el('circle', {
        cx: endX,
        cy: endY,
        r: isUltimate ? 28 : 18,
        fill: 'none',
        stroke: move.color,
        'stroke-width': isUltimate ? 7 : 5,
      });
      const streak = el('line', {
        x1: startX,
        y1: startY,
        x2: endX,
        y2: endY,
        stroke: move.accentColor,
        'stroke-width': 4,
        'stroke-dasharray': '10 8',
        transform: `rotate(0 ${startX} ${startY})`,
      });
      streak.setAttribute('data-angle', String(Math.round(angleDeg)));
      svg.append(streak, impact);
      tl.fromTo(streak, { autoAlpha: 0.9 }, { autoAlpha: 0, duration: 0.18 }, launchAt).fromTo(
        impact,
        { scale: 0.3, autoAlpha: 1, transformOrigin: '50% 50%' },
        { scale: 1.9, autoAlpha: 0, duration: 0.24, ease: 'power2.out' },
        '<0.06',
      );
      break;
    }
  }

  return created;
}
