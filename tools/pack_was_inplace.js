'use strict';
/* 原地等长替换 WAS 记录：不改动任何偏移/记录长度，用 zlib level 9 + 尾部填充适配原 dataLen */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const WAS = process.argv[2] || path.join(__dirname, 'package.was');
const OUT = process.argv[3] || path.join(__dirname, 'package_inplace.was');
const SRC = process.argv[4] || path.join(__dirname, 'extracted');
const NAMES = (process.argv[5] || 'app/scenes/login/LoginScene.luac').split(',').map(s => s.trim()).filter(Boolean);

const KEY = Buffer.from('27efb289-bc7f-36', 'ascii');
const kw = new Uint32Array(4);
for (let i = 0; i < 4; i++) kw[i] = KEY.readUInt32LE(i * 4);
const DELTA = 0x9e3779b9;
function F(z, y, sum, k) {
  return ((((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
          (((sum ^ y) + (k ^ z)))) >>> 0;
}
function decryptArm(src) {
  const n = src.length >>> 2, v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  const rounds = (6 + (52 / n) | 0);
  let sum = (DELTA * rounds) >>> 0, y = v[0];
  while (sum !== 0) {
    const p = (sum >>> 2) & 3;
    for (let q = n - 1; q > 0; q--) {
      const z = v[q - 1], mx = F(z, y, sum, kw[(p ^ q) & 3]);
      y = (v[q] - mx) >>> 0; v[q] = y;
    }
    const z = v[n - 1], mx = F(z, y, sum, kw[p & 3]);
    y = (v[0] - mx) >>> 0; v[0] = y;
    sum = (sum - DELTA) >>> 0;
  }
  const o = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) o.writeUInt32LE(v[i], i * 4);
  return o;
}
function encryptArm(src) {
  const n = src.length >>> 2, v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  const rounds = (6 + (52 / n) | 0);
  for (let r = 0; r < rounds; r++) {
    const sum = (DELTA * (r + 1)) >>> 0, p = (sum >>> 2) & 3;
    v[0] = (v[0] + F(v[n - 1], v[1], sum, kw[p & 3])) >>> 0;
    for (let q = 1; q < n; q++) {
      const z = v[q - 1], y = (q === n - 1) ? v[0] : v[q + 1];
      v[q] = (v[q] + F(z, y, sum, kw[(p ^ q) & 3])) >>> 0;
    }
  }
  const o = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) o.writeUInt32LE(v[i], i * 4);
  return o;
}

const buf = Buffer.from(fs.readFileSync(WAS));
const patch = new Map();
for (const n of NAMES) {
  const p = path.join(SRC, n.replace(/\\/g, '/'));
  if (!fs.existsSync(p)) throw new Error('missing patch source: ' + p);
  patch.set(n, fs.readFileSync(p));
}
let pos = 0x20, count = 0, replaced = 0;
while (pos + 0x20 <= buf.length) {
  const dl = buf.readUInt32LE(pos + 4), fc = buf.readUInt32LE(pos + 12),
        fe = buf.readUInt32LE(pos + 16), rec = buf.readUInt32LE(pos + 24),
        nl = buf.readUInt32LE(pos + 28);
  const nm = buf.slice(pos + 0x20, pos + 0x20 + nl).toString('ascii');
  if (patch.has(nm)) {
    if (fc !== 1 || fe !== 1) throw new Error('record not compressed+encrypted: ' + nm);
    const content = patch.get(nm);
    const ds = pos + 0x20 + nl + 1;
    const encCap = dl - 4;
    const def = zlib.deflateSync(content, { level: 9 });
    if (def.length > encCap) throw new Error('deflate too large: ' + nm + ' ' + def.length + ' > ' + encCap);
    const padded = Buffer.alloc(encCap);
    def.copy(padded);
    const enc = encryptArm(padded);
    const payload = Buffer.allocUnsafe(dl);
    payload.writeUInt32LE(content.length, 0);
    enc.copy(payload, 4);
    payload.copy(buf, ds);
    buf.writeUInt32LE(content.length, pos + 8);
    replaced++;
    console.log('patched', nm, 'content', content.length, 'deflate', def.length, 'cap', encCap);
  }
  pos += rec; count++;
}
fs.writeFileSync(OUT, buf);
console.log(JSON.stringify({ count, replaced, endPos: pos, fileSize: buf.length }));
