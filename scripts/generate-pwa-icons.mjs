import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const outputDirectory = resolve("public/icons");
mkdirSync(outputDirectory, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function encodePng(width, height, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  const scanlines = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    const target = y * (width * 4 + 1);
    scanlines[target] = 0;
    pixels.copy(scanlines, target + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(scanlines, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const mix = (start, end, amount) => Math.round(start + (end - start) * amount);
const roundedRect = (x, y, left, top, width, height, radius) => {
  const right = left + width;
  const bottom = top + height;
  if (x < left || x > right || y < top || y > bottom) return false;
  const nearX = Math.max(left + radius - x, 0, x - (right - radius));
  const nearY = Math.max(top + radius - y, 0, y - (bottom - radius));
  return nearX * nearX + nearY * nearY <= radius * radius;
};
const distanceToSegment = (x, y, x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / lengthSquared));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
};

function sampleIcon(x, y, size, maskable) {
  const inBackground = maskable || roundedRect(x, y, 0, 0, size, size, size * 0.22);
  if (!inBackground) return [0, 0, 0, 0];
  const gradient = Math.max(0, Math.min(1, (x + y) / (size * 2)));
  let color = [mix(37, 67, gradient), mix(99, 56, gradient), mix(235, 202, gradient), 255];
  const document = roundedRect(
    x,
    y,
    size * 0.23,
    size * 0.18,
    size * 0.54,
    size * 0.64,
    size * 0.055,
  );
  if (document) color = [255, 255, 255, 252];
  if (x >= size * 0.59 && x <= size * 0.77 && y >= size * 0.18 && y <= size * 0.36)
    color = [191, 219, 254, 255];
  const checkWidth = size * 0.04;
  if (
    distanceToSegment(x, y, size * 0.34, size * 0.43, size * 0.39, size * 0.48) <= checkWidth ||
    distanceToSegment(x, y, size * 0.39, size * 0.48, size * 0.5, size * 0.35) <= checkWidth
  )
    color = [37, 99, 235, 255];
  const bars = [
    [0.35, 0.62, 0.07, 0.1],
    [0.47, 0.54, 0.07, 0.18],
    [0.59, 0.46, 0.07, 0.26],
  ];
  for (const [left, top, width, height] of bars) {
    if (roundedRect(x, y, size * left, size * top, size * width, size * height, size * 0.018))
      color = [34, 197, 94, 255];
  }
  return color;
}

function renderIcon(size, maskable = false) {
  const pixels = Buffer.alloc(size * size * 4);
  const samples = 3;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const totals = [0, 0, 0, 0];
      for (let sampleY = 0; sampleY < samples; sampleY += 1) {
        for (let sampleX = 0; sampleX < samples; sampleX += 1) {
          const color = sampleIcon(
            x + (sampleX + 0.5) / samples,
            y + (sampleY + 0.5) / samples,
            size,
            maskable,
          );
          color.forEach((channel, index) => (totals[index] += channel));
        }
      }
      const offset = (y * size + x) * 4;
      totals.forEach((total, index) => (pixels[offset + index] = Math.round(total / samples ** 2)));
    }
  }
  return encodePng(size, size, pixels);
}

const icons = [
  ["qwaeem-192.png", 192, false],
  ["qwaeem-512.png", 512, false],
  ["qwaeem-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, true],
];

for (const [name, size, maskable] of icons) {
  const path = resolve(outputDirectory, name);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, renderIcon(size, maskable));
}

console.log(`Generated ${icons.length} PWA icons in ${outputDirectory}`);
