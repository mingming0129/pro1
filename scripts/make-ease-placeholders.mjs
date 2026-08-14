import { crc32, deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTH = 480;
const HEIGHT = 640;

function chunk(type, data) {
  const typeBuf = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])) >>> 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function toPng(pixels) {
  const raw = Buffer.alloc((WIDTH * 3 + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    const row = y * (WIDTH * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < WIDTH; x++) {
      const src = (y * WIDTH + x) * 3;
      const dest = row + 1 + x * 3;
      raw[dest] = pixels[src];
      raw[dest + 1] = pixels[src + 1];
      raw[dest + 2] = pixels[src + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function fill(pixels, r, g, b) {
  for (let i = 0; i < pixels.length; i += 3) {
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  }
}

function setPx(pixels, x, y, r, g, b) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return;
  const i = (y * WIDTH + x) * 3;
  pixels[i] = r;
  pixels[i + 1] = g;
  pixels[i + 2] = b;
}

function fillRect(pixels, x0, y0, x1, y1, r, g, b) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) setPx(pixels, x, y, r, g, b);
  }
}

function fillCircle(pixels, cx, cy, radius, r, g, b) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) {
        setPx(pixels, x, y, r, g, b);
      }
    }
  }
}

function shirtBody(pixels) {
  fill(pixels, 247, 244, 239);
  fillRect(pixels, 90, 70, 390, 600, 196, 168, 140);
  fillRect(pixels, 90, 70, 160, 220, 196, 168, 140);
  fillRect(pixels, 320, 70, 390, 220, 196, 168, 140);
}

function drawFront() {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3);
  shirtBody(pixels);
  const ys = [220, 280, 333, 390, 450];
  for (const y of ys) fillCircle(pixels, 240, y, 14, 61, 43, 31);
  return toPng(pixels);
}

function drawBack() {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3);
  shirtBody(pixels);
  fillRect(pixels, 232, 90, 248, 520, 30, 30, 30);
  fillCircle(pixels, 240, 256, 16, 20, 20, 20);
  return toPng(pixels);
}

function drawSide() {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 3);
  fill(pixels, 247, 244, 239);
  fillRect(pixels, 160, 80, 300, 600, 196, 168, 140);
  fillRect(pixels, 140, 80, 220, 200, 196, 168, 140);
  fillCircle(pixels, 230, 70, 28, 196, 168, 140);
  return toPng(pixels);
}

const dir = join(
  dirname(fileURLToPath(import.meta.url)),
  '../public/ease/demo-jacket'
);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'front.png'), drawFront());
writeFileSync(join(dir, 'back.png'), drawBack());
writeFileSync(join(dir, 'side.png'), drawSide());
console.log('wrote', dir);
