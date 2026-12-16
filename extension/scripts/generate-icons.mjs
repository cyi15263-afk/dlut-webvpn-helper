import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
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

function sdRoundedBox(px, py, halfW, halfH, radius) {
  const dx = Math.abs(px) - halfW + radius;
  const dy = Math.abs(py) - halfH + radius;
  const outDist = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inDist = Math.min(Math.max(dx, dy), 0);
  return outDist + inDist - radius;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom === 0 ? 0 : Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

/**
 * Signed distance to a U-shaped open link loop facing right (centered at arcCenterX, railHalfH, arcRadius).
 */
function sdOpenLinkLeft(u, v, arcCenterX, openEndX, railHalfH) {
  // Left semicircle centered at (arcCenterX, 0) with radius railHalfH
  const dArc =
    u <= arcCenterX
      ? Math.abs(Math.hypot(u - arcCenterX, v) - railHalfH)
      : 999;
  // Top and bottom straight rails from arcCenterX to openEndX
  const dTop = sdSegment(u, v, arcCenterX, -railHalfH, openEndX, -railHalfH);
  const dBot = sdSegment(u, v, arcCenterX, railHalfH, openEndX, railHalfH);
  return Math.min(dArc, dTop, dBot);
}

/**
 * Renders a crisp DLUT-blue rounded badge with a white chain-link icon using 4x4 supersampling.
 */
function renderIconRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const sub = 4;
  const invSubSq = 1 / (sub * sub);
  const scale = 64 / size;
  const strokeRadius = size <= 24 ? 2.9 : 2.35;

  // Brand DLUT blue (#004b87)
  const bgR = 0;
  const bgG = 75;
  const bgB = 135;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let bgCov = 0;
      let fgCov = 0;

      for (let sy = 0; sy < sub; sy += 1) {
        for (let sx = 0; sx < sub; sx += 1) {
          const cx = (x + (sx + 0.5) / sub) * scale - 32;
          const cy = (y + (sy + 0.5) / sub) * scale - 32;

          const badgeDist = sdRoundedBox(cx, cy, 29, 29, 14);
          if (badgeDist <= 0) {
            bgCov += 1;
          }

          // Rotate -45 deg into link local space (u along link axis, v perpendicular)
          const invSqrt2 = Math.SQRT1_2;
          const u = (cx - cy) * invSqrt2;
          const v = (cx + cy) * invSqrt2;

          const dCenter = sdSegment(u, v, -8.5, 0, 8.5, 0) - strokeRadius;
          const dLeft = sdOpenLinkLeft(u, v, -13.5, -5.5, 6.8) - strokeRadius;
          const dRight = sdOpenLinkLeft(-u, v, -13.5, -5.5, 6.8) - strokeRadius;

          const fgDist = Math.min(dCenter, dLeft, dRight);
          if (fgDist <= 0 && badgeDist <= 0) {
            fgCov += 1;
          }
        }
      }

      const alpha = bgCov * invSubSq;
      const fg = bgCov === 0 ? 0 : fgCov / bgCov;

      const r = Math.round(bgR * (1 - fg) + 255 * fg);
      const g = Math.round(bgG * (1 - fg) + 255 * fg);
      const b = Math.round(bgB * (1 - fg) + 255 * fg);
      const a = Math.round(alpha * 255);

      const idx = (y * size + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  return rgba;
}

export function generateSingleIcon(outPath, size) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const rgba = renderIconRgba(size);
  const png = encodeRgbaPng(size, size, rgba);
  fs.writeFileSync(outPath, png);
}

export function generateExtensionIcons(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  for (const size of [16, 48, 128]) {
    generateSingleIcon(path.join(outDir, `icon${size}.png`), size);
  }
}
