// Genera los íconos PNG de la PWA (dos chevrones ascendentes sobre negro) sin
// dependencias nativas. Uso: node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/icons');

// Geometría en coordenadas 0..1 a escala 1; mismo dibujo que public/favicon.svg.
const CHEVRONS = [
  { points: [[0.2, 0.47], [0.5, 0.17], [0.8, 0.47]], color: [245, 245, 247] }, // blanco
  { points: [[0.2, 0.83], [0.5, 0.53], [0.8, 0.83]], color: [110, 110, 115] }, // gris
];
const STROKE = 0.13;
const BG_TOP = [44, 44, 46];
const BG_BOTTOM = [10, 10, 11];

function distanceToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function renderRGBA(size, markScale) {
  const data = Buffer.alloc(size * size * 4);
  const s = (v) => (v - 0.5) * markScale + 0.5; // escala alrededor del centro
  const chevrons = CHEVRONS.map((c) => ({ ...c, points: c.points.map(([x, y]) => [s(x), s(y)]) }));
  const half = (STROKE * markScale) / 2;
  const px = 1 / size;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      let color = mix(BG_TOP, BG_BOTTOM, ny);
      // Orden inverso: el chevron blanco queda encima del gris.
      for (const c of [...chevrons].reverse()) {
        const [a, b, d] = c.points;
        const dist = Math.min(distanceToSegment(nx, ny, a, b), distanceToSegment(nx, ny, b, d));
        const coverage = Math.max(0, Math.min(1, (half - dist) / px + 0.5)); // antialias de 1 px
        if (coverage > 0) color = mix(color, c.color, coverage);
      }
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(color[0]);
      data[idx + 1] = Math.round(color[1]);
      data[idx + 2] = Math.round(color[2]);
      data[idx + 3] = 255; // full-bleed: sin transparencia (iOS lo enmascara)
    }
  }
  return data;
}

// Codificador PNG mínimo (RGBA, color type 6)
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Cada scanline lleva un byte de filtro (0 = none) al inicio.
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const targets = [
  { file: 'icon-192.png', size: 192, scale: 0.62 },
  { file: 'icon-512.png', size: 512, scale: 0.62 },
  { file: 'maskable-512.png', size: 512, scale: 0.5 }, // más padding por la zona segura
  { file: 'apple-touch-icon-180.png', size: 180, scale: 0.62 },
  { file: 'favicon-32.png', size: 32, scale: 0.8 },
];

mkdirSync(OUT_DIR, { recursive: true });
for (const { file, size, scale } of targets) {
  const png = encodePNG(size, renderRGBA(size, scale));
  writeFileSync(resolve(OUT_DIR, file), png);
  console.log(`  ✓ ${file} (${size}×${size}, ${png.length} bytes)`);
}
console.log('Íconos generados en public/icons/');
