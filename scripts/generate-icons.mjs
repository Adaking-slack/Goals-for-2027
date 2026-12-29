import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure-Node PNG writer for generating crisp LifeOS PWA icons without extra dependencies.
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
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
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter: None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedRectSdf(x, y, cx, cy, hw, hh, r) {
  const dx = Math.max(Math.abs(x - cx) - hw + r, 0);
  const dy = Math.max(Math.abs(y - cy) - hh + r, 0);
  return Math.hypot(dx, dy) - r;
}

function blend(dst, idx, srcR, srcG, srcB, alpha) {
  if (alpha <= 0) return;
  const a = Math.min(1, alpha);
  const inv = 1 - a;
  dst[idx] = Math.round(dst[idx] * inv + srcR * a);
  dst[idx + 1] = Math.round(dst[idx + 1] * inv + srcG * a);
  dst[idx + 2] = Math.round(dst[idx + 2] * inv + srcB * a);
  dst[idx + 3] = Math.round(Math.min(255, dst[idx + 3] + (255 - dst[idx + 3]) * a));
}

function renderIcon(size, { maskable = false, apple = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  // Palette matches favicon.svg and app accent: deep calm sage-forest + warm alabaster + warm brass hand
  const bg = [0x2c, 0x3e, 0x35];
  const cream = [0xf7, 0xf4, 0xee];
  const brass = [0xd8, 0xa2, 0x73];

  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.68 : 1.0;

  const ringR = size * 0.235 * scale;
  const ringStroke = size * 0.055 * scale;
  const handStroke = size * 0.052 * scale;
  const dotR = size * 0.044 * scale;

  const p1x = cx;
  const p1y = cy - ringR * 0.68;
  const p2x = cx + ringR * 0.48;
  const p2y = cy + ringR * 0.30;

  const cornerR = maskable || apple ? 0 : size * 0.25;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * size + x) * 4;

      // Background
      if (maskable || apple) {
        rgba[idx] = bg[0];
        rgba[idx + 1] = bg[1];
        rgba[idx + 2] = bg[2];
        rgba[idx + 3] = 255;
      } else {
        const dBg = roundedRectSdf(px, py, cx, cy, cx, cy, cornerR);
        const aBg = Math.max(0, Math.min(1, 0.5 - dBg));
        blend(rgba, idx, bg[0], bg[1], bg[2], aBg);
      }

      // Outer compass/horizon ring
      const dRing = Math.abs(Math.hypot(px - cx, py - cy) - ringR) - ringStroke / 2;
      const aRing = Math.max(0, Math.min(1, 0.5 - dRing));
      blend(rgba, idx, cream[0], cream[1], cream[2], aRing);

      // Clock/compass hands in warm brass
      const dHand1 = distToSegment(px, py, p1x, p1y, cx, cy) - handStroke / 2;
      const dHand2 = distToSegment(px, py, cx, cy, p2x, p2y) - handStroke / 2;
      const dHand = Math.min(dHand1, dHand2);
      const aHand = Math.max(0, Math.min(1, 0.5 - dHand));
      blend(rgba, idx, brass[0], brass[1], brass[2], aHand);

      // Center pivot dot
      const dDot = Math.hypot(px - cx, py - cy) - dotR;
      const aDot = Math.max(0, Math.min(1, 0.5 - dDot));
      blend(rgba, idx, cream[0], cream[1], cream[2], aDot);
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderIcon(192));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderIcon(512));
fs.writeFileSync(
  path.join(outDir, 'pwa-maskable-512x512.png'),
  renderIcon(512, { maskable: true }),
);
fs.writeFileSync(
  path.join(outDir, 'apple-touch-icon.png'),
  renderIcon(180, { apple: true }),
);

console.log('Generated PWA icons in public/');
