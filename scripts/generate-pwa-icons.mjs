/**
 * Zero-dependency PWA icon generator (4x MSAA SDF -> RGBA PNG + SVG)
 * Produces crisp, anti-aliased PokeEnglish icons for iOS, iPadOS, Android, and Desktop.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/icons');

// Palette aligned with src/styles/tokens.css
const COLOR_BG_LIGHT = [247, 244, 238, 255]; // #f7f4ee Warm Field Guide
const COLOR_CRIMSON = [200, 38, 38, 255]; // #c82626 Pokédex Crimson
const COLOR_CRIMSON_HI = [224, 68, 68, 255]; // top specular tint
const COLOR_INK = [31, 27, 22, 255]; // #1f1b16 Ink Graphite
const COLOR_WHITE = [253, 251, 247, 255]; // #fdfbf7 Surface White
const COLOR_RING_GLOW = [241, 236, 226, 255]; // #f1ece2 Subtle inner ring

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  return (
    Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
  );
}

/**
 * Sample normalized coordinate (nx, ny) in [-1, 1]
 */
function samplePixel(nx, ny, { maskable, opaque }) {
  // Outer badge mask (full-bleed for maskable / apple-touch-icon, rounded squircle for standard)
  if (!maskable && !opaque) {
    const boxD = sdRoundedBox(nx, ny, 0.94, 0.94, 0.32);
    if (boxD > 0) return [0, 0, 0, 0];
  }

  // Subtle top-left to bottom-right warm field-guide gradient
  const gradT = Math.max(0, Math.min(1, (nx + ny + 2) * 0.25));
  let r = COLOR_BG_LIGHT[0] - gradT * 10;
  let g = COLOR_BG_LIGHT[1] - gradT * 10;
  let b = COLOR_BG_LIGHT[2] - gradT * 12;

  // Inner Pokédex subtle frame ring (standard icons only)
  if (!maskable) {
    const frameD = sdRoundedBox(nx, ny, 0.84, 0.84, 0.24);
    if (frameD > -0.018 && frameD < 0.0) {
      r = r * 0.86 + COLOR_INK[0] * 0.14;
      g = g * 0.86 + COLOR_INK[1] * 0.14;
      b = b * 0.86 + COLOR_INK[2] * 0.14;
    }
  }

  // Pokéball emblem scale: safe-zone 0.56 for maskable (Android adaptive icon), 0.64 for standard
  const ballR = maskable ? 0.54 : 0.62;
  const dist = Math.hypot(nx, ny);
  const strokeW = ballR * 0.115;
  const bandHalf = ballR * 0.068;
  const centerOuterR = ballR * 0.31;
  const centerInnerR = ballR * 0.16;

  if (dist <= ballR) {
    // Outer ink border
    if (dist >= ballR - strokeW) {
      return COLOR_INK;
    }
    // Center button
    if (dist <= centerOuterR) {
      if (dist >= centerOuterR - strokeW * 0.88) {
        return COLOR_INK;
      }
      if (dist <= centerInnerR) {
        // Subtle crimson Pokédex sensor core
        return COLOR_CRIMSON;
      }
      return COLOR_WHITE;
    }
    // Horizontal divider band
    if (Math.abs(ny) <= bandHalf) {
      return COLOR_INK;
    }
    // Top crimson hemisphere with subtle specular highlight
    if (ny < 0) {
      const hiDist = Math.hypot(nx + ballR * 0.28, ny + ballR * 0.32);
      if (hiDist < ballR * 0.26) {
        return COLOR_CRIMSON_HI;
      }
      return COLOR_CRIMSON;
    }
    // Bottom white hemisphere with soft lower shading
    if (ny > ballR * 0.42) {
      return COLOR_RING_GLOW;
    }
    return COLOR_WHITE;
  }

  // Subtle drop shadow directly under the ball
  const shadowDist = Math.hypot(nx, (ny - ballR * 0.94) * 3.4);
  if (shadowDist < ballR * 0.72) {
    const a = (1 - shadowDist / (ballR * 0.72)) * 0.12;
    r = r * (1 - a) + COLOR_INK[0] * a;
    g = g * (1 - a) + COLOR_INK[1] * a;
    b = b * (1 - a) + COLOR_INK[2] * a;
  }

  return [Math.round(r), Math.round(g), Math.round(b), 255];
}

function renderIconPng(size, options) {
  const rgba = Buffer.alloc(size * size * 4);
  const sub = 4; // 4x4 MSAA supersampling
  const invSub = 1 / (sub * sub);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;

      for (let sy = 0; sy < sub; sy++) {
        const py = y + (sy + 0.5) / sub;
        const ny = (py / size) * 2 - 1;
        for (let sx = 0; sx < sub; sx++) {
          const px = x + (sx + 0.5) / sub;
          const nx = (px / size) * 2 - 1;
          const [cr, cg, cb, ca] = samplePixel(nx, ny, options);
          const alpha = ca / 255;
          sr += cr * alpha;
          sg += cg * alpha;
          sb += cb * alpha;
          sa += ca;
        }
      }

      const idx = (y * size + x) * 4;
      const avgA = sa * invSub;
      if (avgA > 0) {
        const norm = avgA / 255;
        rgba[idx] = Math.min(255, Math.round((sr * invSub) / norm));
        rgba[idx + 1] = Math.min(255, Math.round((sg * invSub) / norm));
        rgba[idx + 2] = Math.min(255, Math.round((sb * invSub) / norm));
        rgba[idx + 3] = Math.min(255, Math.round(avgA));
      }
    }
  }

  return encodePng(size, size, rgba);
}

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="PokeEnglish">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f7f4ee"/>
      <stop offset="100%" stop-color="#ece6d9"/>
    </linearGradient>
    <clipPath id="ballClip">
      <circle cx="256" cy="256" r="142"/>
    </clipPath>
  </defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#bg)"/>
  <rect x="40" y="40" width="432" height="432" rx="92" fill="none" stroke="#1f1b16" stroke-opacity="0.12" stroke-width="5"/>
  <ellipse cx="256" cy="408" rx="96" ry="18" fill="#1f1b16" fill-opacity="0.1"/>
  <g clip-path="url(#ballClip)">
    <rect x="100" y="100" width="312" height="156" fill="#c82626"/>
    <circle cx="212" cy="204" r="42" fill="#e04444"/>
    <rect x="100" y="256" width="312" height="156" fill="#fdfbf7"/>
    <rect x="100" y="346" width="312" height="72" fill="#f1ece2"/>
    <rect x="100" y="245" width="312" height="22" fill="#1f1b16"/>
  </g>
  <circle cx="256" cy="256" r="142" fill="none" stroke="#1f1b16" stroke-width="18"/>
  <circle cx="256" cy="256" r="46" fill="#fdfbf7" stroke="#1f1b16" stroke-width="15"/>
  <circle cx="256" cy="256" r="22" fill="#c82626"/>
</svg>
`;

mkdirSync(OUT_DIR, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, maskable: false, opaque: false },
  { file: 'icon-512.png', size: 512, maskable: false, opaque: false },
  { file: 'icon-maskable-192.png', size: 192, maskable: true, opaque: true },
  { file: 'icon-maskable-512.png', size: 512, maskable: true, opaque: true },
  { file: 'apple-touch-icon.png', size: 180, maskable: false, opaque: true },
];

for (const t of targets) {
  const png = renderIconPng(t.size, { maskable: t.maskable, opaque: t.opaque });
  writeFileSync(resolve(OUT_DIR, t.file), png);
  console.log(`Generated ${t.file} (${t.size}x${t.size}, ${png.length} bytes)`);
}

writeFileSync(resolve(OUT_DIR, 'icon.svg'), ICON_SVG, 'utf8');
console.log('Generated icon.svg');
