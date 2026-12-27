'use strict';
/* 重打包 package.was：仅替换 --patch 指定的文件，其余记录原样拷贝 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WAS = process.argv[2] || path.join(__dirname, 'package.was');
const OUT = process.argv[3] || path.join(__dirname, 'package_patched.was');
const PATCH_ROOT = process.argv[4] || path.join(__dirname, 'extracted');
const PATCH_LIST = (process.argv[5] || 'main.luac').split(',').map(s => s.trim()).filter(Boolean);

const KEY = Buffer.from('27efb289-bc7f-36', 'ascii');
const DELTA = 0x9e3779b9;
const keyWords = new Uint32Array(4);
for (let i = 0; i < 4; i++) keyWords[i] = KEY.readUInt32LE(i * 4);

function xxteaDecryptArm(src) {
  const n = src.length >>> 2;
  if (n < 2) return Buffer.alloc(0);
  const v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  const rounds = (6 + (52 / n) | 0);
  let sum = (DELTA * rounds) >>> 0;
  let y = v[0];
  while (sum !== 0) {
    const p = (sum >>> 2) & 3;
    for (let q = n - 1; q > 0; q--) {
      const z = v[q - 1];
      const mx = (((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
                 (((sum ^ y) + (keyWords[(p ^ q) & 3] ^ z)));
      y = (v[q] - mx) >>> 0;
      v[q] = y;
    }
    const z = v[n - 1];
    const mx = (((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
               (((sum ^ y) + (keyWords[p & 3] ^ z)));
    y = (v[0] - mx) >>> 0;
    v[0] = y;
    sum = (sum - DELTA) >>> 0;
  }
  const out = Buffer.allocUnsafe(n * 4);
  for (let i = 0; i < n; i++) out.writeUInt32LE(v[i], i * 4);
  return out;
}

function F(z, y, sum, k) {
  return ((((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
          (((sum ^ y) + (k ^ z)))) >>> 0;
}

// 精确逆序还原 xxteaDecryptArm 的每轮更新
function xxteaEncryptArm(src) {
  const n = src.length >>> 2;
  if (n < 2) throw new Error('too short');
  const v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  const rounds = (6 + (52 / n) | 0);
  for (let r = 0; r < rounds; r++) {
    const sum = (DELTA * (r + 1)) >>> 0;
    const p = (sum >>> 2) & 3;
    v[0] = (v[0] + F(v[n - 1], v[1], sum, keyWords[p & 3])) >>> 0;
    for (let q = 1; q < n; q++) {
      const z = v[q - 1];
      const y = (q === n - 1) ? v[0] : v[q + 1];
      v[q] = (v[q] + F(z, y, sum, keyWords[(p ^ q) & 3])) >>> 0;
    }
  }
  const out = Buffer.allocUnsafe(n * 4);
  for (let i = 0; i < n; i++) out.writeUInt32LE(v[i], i * 4);
  return out;
}

// 自检：对首条记录解密->加密->解密，确认完全一致
{
  const buf0 = fs.readFileSync(WAS);
  const pos = 0x20;
  const dl = buf0.readUInt32LE(pos + 4);
  const nl = buf0.readUInt32LE(pos + 28);
  const ds = pos + 0x20 + nl + 1;
  const orig = buf0.slice(ds + 4, ds + dl);
  const dec = xxteaDecryptArm(orig);
  const re = xxteaEncryptArm(dec);
  if (!re.equals(orig)) throw new Error('XXTEA ARM self-test FAILED');
  console.log('XXTEA ARM self-test OK');
}

const patchSet = new Set(PATCH_LIST);
const patches = new Map();
for (const name of patchSet) {
  const p = path.join(PATCH_ROOT, name.replace(/\\/g, '/'));
  if (!fs.existsSync(p)) { console.warn('skip missing patch:', p); continue; }
  patches.set(name, fs.readFileSync(p));
}
console.log('patches', [...patches.keys()]);

const fd = fs.openSync(OUT, 'w');
const src = fs.readFileSync(WAS);
fs.writeSync(fd, src.slice(0, 0x20));
let pos = 0x20, outPos = 0x20, count = 0, replaced = 0;
while (pos + 0x20 <= src.length) {
  const selfOff = src.readUInt32LE(pos);
  const dataLen = src.readUInt32LE(pos + 4);
  const unpacked = src.readUInt32LE(pos + 8);
  const flagCompress = src.readUInt32LE(pos + 12);
  const flagEncrypt = src.readUInt32LE(pos + 16);
  const recSize = src.readUInt32LE(pos + 24);
  const nameLen = src.readUInt32LE(pos + 28);
  if (recSize < 0x20 + nameLen + 1 || pos + recSize > src.length || nameLen > 256) break;
  const name = src.slice(pos + 0x20, pos + 0x20 + nameLen).toString('ascii');
  const ds = pos + 0x20 + nameLen + 1;
  let body = Buffer.allocUnsafe(recSize);
  src.copy(body, 0, pos, pos + recSize);

  if (patches.has(name)) {
    let content = patches.get(name);
    body.writeUInt32LE(content.length, 8); // unpacked
    const def = zlib.deflateSync(content);
    const pad = (4 - (def.length % 4)) % 4;
    const padded = pad ? Buffer.concat([def, Buffer.alloc(pad)]) : def;
    const enc = xxteaEncryptArm(padded);
    const payload = Buffer.allocUnsafe(4 + enc.length);
    payload.writeUInt32LE(content.length, 0);
    enc.copy(payload, 4);
    if (payload.length > dataLen) {
      body = Buffer.allocUnsafe(0x20 + nameLen + 1 + payload.length);
      src.copy(body, 0, pos, pos + 0x20 + nameLen + 1);
    }
    payload.copy(body, 0x20 + nameLen + 1);
    body.writeUInt32LE(outPos, 0);
    body.writeUInt32LE(payload.length, 4);
    body.writeUInt32LE(content.length, 8);
    body.writeUInt32LE(0x20 + nameLen + 1 + payload.length, 24);
    replaced++;
  } else {
    body.writeUInt32LE(outPos, 0);
  }
  fs.writeSync(fd, body);
  pos += recSize;
  outPos += body.length;
  count++;
}
fs.writeSync(fd, src.slice(pos));
fs.closeSync(fd);
console.log(JSON.stringify({ count, replaced, endPos: pos, fileSize: src.length, out: fs.statSync(OUT).size }));
