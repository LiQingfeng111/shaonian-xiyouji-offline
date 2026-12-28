'use strict';
// Stream-extract official hotfix patch.was (same ARM XXTEA variant as package.was).
// Usage: node tools/extract_patch_was.js <patch.was> <out_dir> [prefixFilter]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WAS = process.argv[2];
const OUT = process.argv[3];
const PREFIX = process.argv[4] || '';
const KEY = Buffer.from('27efb289-bc7f-36', 'ascii');
const DELTA = 0x9e3779b9;
const kWords = [0, 1, 2, 3].map(i => KEY.readUInt32LE(i * 4));

function xxteaDecryptArm(src) {
  const n = src.length >>> 2;
  if (n < 2) return Buffer.alloc(0);
  const v = new Uint32Array(n);
  for (let i = 0; i < n; i++) v[i] = src.readUInt32LE(i * 4);
  let sum = (DELTA * ((6 + (52 / n) | 0))) >>> 0;
  let y = v[0];
  while (sum !== 0) {
    const p = (sum >>> 2) & 3;
    for (let q = n - 1; q > 0; q--) {
      const z = v[q - 1];
      const mx = (((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
                 (((sum ^ y) + (kWords[(p ^ q) & 3] ^ z)));
      y = (v[q] - mx) >>> 0;
      v[q] = y;
    }
    const z = v[n - 1];
    const mx = (((z >>> 5) ^ (y << 2)) + ((y >>> 3) ^ (z << 4))) ^
               (((sum ^ y) + (kWords[p & 3] ^ z)));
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
  const fd = fs.openSync(WAS, 'r');
  const size = fs.fstatSync(fd).size;
  const readAt = (pos, len) => {
    const b = Buffer.allocUnsafe(len);
    let got = 0;
    while (got < len) got += fs.readSync(fd, b, got, len - got, pos + got);
    return b;
  };
  fs.mkdirSync(OUT, { recursive: true });
  let pos = 0x20, count = 0, ok = 0, fail = 0, written = 0, skipped = 0;
  const failures = [];
  const exts = {};
  while (pos + 0x20 <= size) {
    const h = readAt(pos, 0x20);
    const dataLen = h.readUInt32LE(4);
    const fc = h.readUInt32LE(12);
    const fe = h.readUInt32LE(16);
    const recSize = h.readUInt32LE(24);
    const nameLen = h.readUInt32LE(28);
    if (recSize < 0x20 + nameLen + 1 || pos + recSize > size || nameLen > 512) {
      console.error('STOP at', pos, { dataLen, fc, fe, recSize, nameLen });
      break;
    }
    const name = readAt(pos + 0x20, nameLen).toString('ascii');
    const dataStart = pos + 0x20 + nameLen + 1;
    count++;
    if (PREFIX && !name.startsWith(PREFIX)) {
      skipped++;
    } else {
      const data = readAt(dataStart, dataLen);
      try {
        let body = fe === 1 ? xxteaDecryptArm(data.slice(4)) : data;
        if (fc === 1) body = zlib.inflateSync(body);
        const dst = safeJoin(OUT, name);
        if (!dst) throw new Error('unsafe path');
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        fs.writeFileSync(dst, body);
        ok++; written += body.length;
        const ext = (name.split('.').pop() || 'none').toLowerCase();
        exts[ext] = (exts[ext] || 0) + 1;
      } catch (e) {
        fail++;
        if (failures.length < 20) failures.push({ name, err: String(e) });
      }
    }
    pos += recSize;
    if (count % 5000 === 0) console.log('progress', count, 'ok', ok, 'fail', fail);
  }
  fs.closeSync(fd);
  console.log(JSON.stringify({ count, ok, fail, skipped, written, endPos: pos, fileSize: size, exts, failures }, null, 2));
}
main();
