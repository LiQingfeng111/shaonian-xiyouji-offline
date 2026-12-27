'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WAS = process.argv[2] || path.join(__dirname, 'package.was');
const OUT = process.argv[3] || path.join(__dirname, 'extracted');
const LIMIT = process.argv[4] ? parseInt(process.argv[4], 10) : Infinity;
const KEY = Buffer.from('27efb289-bc7f-36', 'ascii');
const DELTA = 0x9e3779b9;
const MASK = 0xffffffff;

const keyWords = new Uint32Array(4);
for (let i = 0; i < 4; i++) keyWords[i] = KEY.readUInt32LE(i * 4);

// ARM variant: final-word key index is (sum>>2)&3, without ^(n-1)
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

function safeJoin(root, name) {
  const cleaned = name.replace(/\\/g, '/').replace(/^\/+/, '');
  const full = path.resolve(root, cleaned);
  if (!full.startsWith(path.resolve(root) + path.sep)) return null;
  return full;
}

function main() {
  const buf = fs.readFileSync(WAS);
  console.log('was bytes', buf.length, 'global header', buf.slice(0, 0x20).toString('hex'));
  fs.mkdirSync(OUT, { recursive: true });
  let pos = 0x20, count = 0, ok = 0, fail = 0, totalOut = 0;
  const exts = {};
  const failures = [];
  while (pos + 0x20 <= buf.length && count < LIMIT) {
    const selfOff = buf.readUInt32LE(pos);
    const dataLen = buf.readUInt32LE(pos + 4);
    const unpacked = buf.readUInt32LE(pos + 8);
    const flagCompress = buf.readUInt32LE(pos + 12);
    const flagEncrypt = buf.readUInt32LE(pos + 16);
    const recSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt32LE(pos + 28);
    if (recSize < 0x20 + nameLen + 1 || pos + recSize > buf.length || nameLen > 256) {
      console.error('STOP at', pos, { selfOff, dataLen, unpacked, recSize, nameLen });
      break;
    }
    const name = buf.slice(pos + 0x20, pos + 0x20 + nameLen).toString('ascii');
    const dataStart = pos + 0x20 + nameLen + 1;
    const data = buf.slice(dataStart, dataStart + dataLen);
    count++;
    try {
      let body = data;
      if (flagEncrypt === 1) {
        const enc = data.slice(4);
        body = xxteaDecryptArm(enc);
      }
      if (flagCompress === 1) body = zlib.inflateSync(body);
      const dst = safeJoin(OUT, name);
      if (!dst) throw new Error('unsafe path');
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, body);
      ok++; totalOut += body.length;
      const ext = (name.split('.').pop() || 'none').toLowerCase();
      exts[ext] = (exts[ext] || 0) + 1;
    } catch (e) {
      fail++;
      if (failures.length < 20) failures.push({ name, err: String(e), head: data.slice(0, 12).toString('hex') });
    }
    pos += recSize;
    if (count % 5000 === 0) console.log('progress', count, 'ok', ok, 'fail', fail);
  }
  console.log(JSON.stringify({ count, ok, fail, endPos: pos, fileSize: buf.length, totalOut, exts, failures }, null, 2));
}

main();
