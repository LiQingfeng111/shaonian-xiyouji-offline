/* 从 assets/effect/ 实际文件生成 data/effect-manifest.js：
 * 只收录自身 <name>.json 存在、且递归依赖 effect 字段全部入仓的特效。
 * 用法：node tools/gen_effect_manifest.js
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'assets', 'effect');
const RESERVED = new Set(['size', 'scale', 'speed', 'loop', 'duration', 'framerate', 'events', 'isLoop', 'playSpeed']);

const have = new Set(fs.readdirSync(DIR).filter(d =>
  fs.statSync(path.join(DIR, d)).isDirectory() &&
  fs.existsSync(path.join(DIR, d, d + '.json'))
));

function directDeps(name) {
  let json;
  try { json = JSON.parse(fs.readFileSync(path.join(DIR, name, name + '.json'), 'utf8')); }
  catch (_) { return null; }
  const deps = new Set();
  for (const k of Object.keys(json || {})) {
    if (RESERVED.has(k)) continue;
    const v = json[k];
    if (v && typeof v === 'object' && v.effect) deps.add(v.effect);
  }
  return [...deps];
}

// 递归展开依赖链，并校验全部入仓
const memo = new Map();
function closure(name, stack = new Set()) {
  if (memo.has(name)) return memo.get(name);
  if (!have.has(name) || stack.has(name)) return null;
  const direct = directDeps(name);
  if (!direct) return null;
  const nextStack = new Set(stack); nextStack.add(name);
  const all = new Set();
  for (const d of direct) {
    const sub = closure(d, nextStack);
    if (!sub) return null;
    sub.forEach(x => all.add(x));
  }
  const res = [name, ...all];
  memo.set(name, res);
  return res;
}

const manifest = { available: [], deps: {} };
for (const name of [...have].sort()) {
  const c = closure(name);
  if (!c) continue;
  manifest.available.push(name);
  if (c.length > 1) manifest.deps[name] = c.slice(1).sort();
}
const out = '/* 由 tools/gen_effect_manifest.js 从 assets/effect/ 实际文件生成，勿手改 */\n' +
  'window.EFFECT_MANIFEST = ' + JSON.stringify(manifest) + ';\n';
const target = path.join(ROOT, 'data', 'effect-manifest.js');
fs.writeFileSync(target, out);
console.log('effect manifest:', manifest.available.length + '/' + have.size,
  'available,', Object.keys(manifest.deps).length, 'with deps ->', path.relative(ROOT, target));
