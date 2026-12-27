'use strict';
/* 追加记录方式重打包 WAS：不改动任何已有记录偏移，仅在末尾追加覆盖同名文件 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const WAS = process.argv[2] || path.join(__dirname, 'package.was');
const OUT = process.argv[3] || path.join(__dirname, 'package_append.was');
const NAME = process.argv[4] || 'app/scenes/login/LoginScene.luac';
const SRC = process.argv[5] || path.join(__dirname, 'extracted', NAME);

function F(z, y, sum, k) {
  return ((((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
          (((sum ^ y) + (k ^ z)))) >>> 0;
}
const KEY = Buffer.from('27efb289-bc7f-36', 'ascii');
const kw = new Uint32Array(4);
for (let i = 0; i < 4; i++) kw[i] = KEY.readUInt32LE(i * 4);
const DELTA = 0x9e3779b9;

function decryptArm(src) {
  const n = src.length >>> 2;
  const v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  const rounds = (6 + (52 / n) | 0);
  let sum = (DELTA * rounds) >>> 0, y = v[0];
  while (sum !== 0) {
    const p = (sum >>> 2) & 3;
    for (let q = n - 1; q > 0; q--) {
      const z = v[q - 1];
      const mx = F(z, y, sum, kw[(p ^ q) & 3]);
      y = (v[q] - mx) >>> 0; v[q] = y;
    }
    const z = v[n - 1];
    const mx = F(z, y, sum, kw[p & 3]);
    y = (v[0] - mx) >>> 0; v[0] = y;
    sum = (sum - DELTA) >>> 0;
  }
  const o = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) o.writeUInt32LE(v[i], i * 4);
  return o;
}
function encryptArm(src) {
  const n = src.length >>> 2;
  const v = new Uint32Array(n);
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

const buf = fs.readFileSync(WAS);
let pos = 0x20, flags = null, count = 0;
while (pos + 0x20 <= buf.length) {
  const dl = buf.readUInt32LE(pos + 4), fc = buf.readUInt32LE(pos + 12),
        fe = buf.readUInt32LE(pos + 16), rec = buf.readUInt32LE(pos + 24),
        nl = buf.readUInt32LE(pos + 28);
  const nm = buf.slice(pos + 0x20, pos + 0x20 + nl).toString('ascii');
  if (nm === NAME) flags = { fc, fe };
  pos += rec; count++;
}
if (!flags) throw new Error('original record not found: ' + NAME);
console.log('original records', count, 'end', pos, 'file', buf.length, 'flags', flags);

const content = fs.readFileSync(SRC);
const def = zlib.deflateSync(content);
const pad = (4 - (def.length % 4)) % 4;
const padded = pad ? Buffer.concat([def, Buffer.alloc(pad)]) : def;
const enc = encryptArm(padded);
const payload = Buffer.allocUnsafe(4 + enc.length);
payload.writeUInt32LE(content.length, 0);
enc.copy(payload, 4);
const nameBuf = Buffer.from(NAME, 'ascii');
const rec = Buffer.allocUnsafe(0x20 + nameBuf.length + 1 + payload.length);
rec.writeUInt32LE(pos, 0);
rec.writeUInt32LE(payload.length, 4);
rec.writeUInt32LE(content.length, 8);
rec.writeUInt32LE(flags.fc, 12);
rec.writeUInt32LE(flags.fe, 16);
rec.writeUInt32LE(0, 20);
rec.writeUInt32LE(rec.length, 24);
rec.writeUInt32LE(nameBuf.length, 28);
nameBuf.copy(rec, 0x20);
payload.copy(rec, 0x20 + nameBuf.length + 1);

const out = Buffer.concat([buf, rec]);
out.writeUInt32LE(count + 1, 0x18);
fs.writeFileSync(OUT, out);
console.log('appended', NAME, 'content', content.length, 'payload', payload.length, 'total', out.length, 'count', count + 1);
