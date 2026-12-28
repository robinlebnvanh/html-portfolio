import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(scriptDir, '../apps/admin/assets/icons');
mkdirSync(outputDir, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  const result = Buffer.alloc(4);
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return result;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  return Buffer.concat([length, name, data, crc32(Buffer.concat([name, data]))]);
}

function insideRoundedSquare(x, y, size, radius) {
  const nearX = x < radius ? radius : x >= size - radius ? size - radius - 1 : x;
  const nearY = y < radius ? radius : y >= size - radius ? size - radius - 1 : y;
  return ((x - nearX) ** 2) + ((y - nearY) ** 2) <= radius ** 2;
}

function icon(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const radius = Math.round(size * 0.19);
  const margin = Math.round(size * 0.22);
  const stroke = Math.max(3, Math.round(size * 0.075));
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const offset = row + 1 + x * 4;
      const background = insideRoundedSquare(x, y, size, radius);
      let color = background ? [17, 24, 39, 255] : [0, 0, 0, 0];
      const stem = x >= margin && x < margin + stroke && y >= margin && y < size - margin;
      const top = y >= margin && y < margin + stroke && x >= margin && x < size - margin * 0.72;
      const bowlRight = x >= size - margin - stroke && x < size - margin && y >= margin && y < size * 0.52;
      const bowlBottom = y >= size * 0.45 && y < size * 0.45 + stroke && x >= margin && x < size - margin;
      const diagonal = y >= size * 0.48 && y < size - margin
        && Math.abs(x - (size * 0.43 + (y - size * 0.48) * 0.62)) < stroke * 0.62;
      if (background && (stem || top || bowlRight || bowlBottom || diagonal)) color = [45, 212, 191, 255];
      raw.set(color, offset);
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [180, 192, 512]) {
  writeFileSync(resolve(outputDir, `admin-${size}.png`), icon(size));
}

console.log(`Generated admin icons in ${outputDir}`);
