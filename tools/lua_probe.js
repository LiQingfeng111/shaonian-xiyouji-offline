/* 原版 Lua 桥接开发探针（Node 侧，秒级迭代）
 * 用法：
 *   node tools/lua_probe.js app.global.GlobalVar
 *   node tools/lua_probe.js --scan            # 扫描 108 入口对应的原版 Lua 场景模块
 *   node tools/lua_probe.js --scan --limit 20
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const LUA_ROOT = path.join(ROOT, 'luac');
globalThis.IMAGE_SIZE_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data/image-size-manifest.js'), 'utf8').replace(/^window\.IMAGE_SIZE_MANIFEST\s*=\s*/, '').replace(/;\s*$/, ''));
require(path.join(ROOT, 'runtime/lua-runtime.js'));

function makeRuntime(opts) {
  opts = opts || {};
  return globalThis.OriginalLua.create({
    base: '',
    readFile(url) {
      if (url.includes('offline-stub.lua')) {
        try { return fs.readFileSync(path.join(ROOT, 'runtime/offline-stub.lua'), 'utf8'); } catch { return null; }
      }
      const p = path.join(LUA_ROOT, url.replace(/^\.?\//, ''));
      try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
    },
    readCsb(url) {
      const p = path.join(ROOT, url.replace(/^(\.\.\/)+/, ''));
      try { return fs.readFileSync(p, 'utf8'); } catch { return null; }
    },
    readAsset(p) {
      try { return fs.readFileSync(path.join(ROOT, 'assets', String(p || '').replace(/^\/+/, '')), 'utf8'); }
      catch { return ''; }
    },
    onLog: opts.verbose ? (m) => console.log('  [lua]', m.slice(0, 200)) : undefined
  });
}

function probeModule(name, verbose) {
  const rt = makeRuntime({ verbose });
  rt.requireModule('src.config'); // 原版 main.luac:65 require("src/config")，定义 PROXY_CLASS/VERSION_RES
  rt.requireModule('app.MyApp'); // 忠实原版启动链：main.luac -> app.MyApp -> Patcher/cocos.init/framework.init/Tool/extend.init
  rt.requireModule('uf.init');   // 原版 uf 事件/网络/协议框架
  rt.requireModule('app.global.GlobalFunc'); // 原版 MyApp:run() 第一步
  rt.requireModule('app.global.GlobalVar');  // 原版 MyApp:run() 第二步（749 原版模块）
  rt.applyOfflineStub();
  const before = rt.stats.modulesLoaded;
  const r = rt.requireModule(name);
  return { name, result: r, loaded: rt.stats.modulesLoaded - before, errors: rt.stats.errors };
}

function scanEntrances(limit) {
  const text = fs.readFileSync(path.join(ROOT, 'data/entrance-map.js'), 'utf8');
  const map = JSON.parse(text.slice(text.indexOf('{')).trim().replace(/;$/, ''));
  const scenes = [];
  for (const [fn, v] of Object.entries(map.map || {})) {
    if (v && v.luaScene) scenes.push({ fn, csb: v.csb, lua: v.luaScene });
  }
  // 兜底：从 csb 名推断原版 Lua 场景（app/scenes/.../<Name>.luac）
  const csbFiles = new Set();
  function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.csb')) csbFiles.add(path.relative(path.join(LUA_ROOT, 'csb'), p).replace(/\.csb$/, '').replace(/\\/g, '/'));
    }
  }
  walk(path.join(LUA_ROOT, 'csb'));
  const rt = makeRuntime();
  ['src.config', 'app.MyApp', 'uf.init', 'app.global.GlobalFunc', 'app.global.GlobalVar']
    .forEach(m => rt.requireModule(m));
  rt.applyOfflineStub();
  let ok = 0, fail = 0;
  const errs = [];
  for (const [fn, v] of Object.entries(map.map || {})) {
    if (!v || !v.csb) continue;
    const base = v.csb.replace(/\.csb$/, '');
    const cands = [
      'app.scenes.' + base.replace(/\//g, '.'),
      'app.view.' + base.replace(/\//g, '.'),
      'app.scenes.activity.' + base.split('/').pop()
    ];
    let found = null;
    for (const c of cands) {
      const p = path.join(LUA_ROOT, c.replace(/\./g, '/') + '.luac');
      if (fs.existsSync(p)) { found = c; break; }
    }
    if (!found) continue;
    const r = rt.requireModule(found);
    if (String(r).startsWith('ERR:')) { fail++; errs.push({ fn, csb: v.csb, lua: found, err: r }); }
    else ok++;
    if (limit && ok + fail >= limit) break;
  }
  // 正式入口映射里的 luaScene / allScenes 才是原版真实场景模块，
  // 逐一 require 并把它们的传递依赖纳入闭包（避免只按 CSB 名推断漏模块）
  for (const v of Object.values(map.map || {})) {
    if (!v) continue;
    const names = [v.luaScene].concat(v.allScenes || []);
    for (const n of names) {
      if (!n) continue;
      if (!fs.existsSync(path.join(LUA_ROOT, n.replace(/\./g, '/') + '.luac'))) continue;
      rt.requireModule(n);
    }
  }
  // 主城 ctor 会额外加载原版配置/控件/特效模块，一并纳入依赖闭包
  rt.doString('local M = require("app.scenes.mainCity.MainCityLayer"); return M.new() and true or false');
  console.log('SCAN ok=' + ok + ' fail=' + fail + ' loaded=' + rt.stats.modulesLoaded);
  errs.slice(0, 25).forEach(e => console.log('  FAIL', e.fn, e.lua, '\n    ', e.err.slice(0, 300)));
  fs.mkdirSync(path.join(ROOT, '.local'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, '.local/lua_probe_scan.json'), JSON.stringify(errs, null, 2));
  const deps = Array.from(new Set(rt.stats.loadedModules)).sort();
  fs.writeFileSync(path.join(ROOT, '.local/lua_deps.json'), JSON.stringify(deps, null, 2));
  console.log('DEPS exported=' + deps.length);
}

const args = process.argv.slice(2);
if (args[0] === '--scan') {
  const li = args.indexOf('--limit');
  scanEntrances(li >= 0 ? Number(args[li + 1]) : 0);
} else if (args[0] === '--new') {
  const name = args[1] || 'app.scenes.mainCity.MainCityLayer';
  const rt = makeRuntime({ verbose: args.includes('--verbose') });
  ['src.config', 'app.MyApp', 'uf.init', 'app.global.GlobalFunc', 'app.global.GlobalVar']
    .forEach(m => rt.requireModule(m));
  rt.applyOfflineStub();
  console.log('BOOT loaded=' + rt.stats.modulesLoaded);
  const r = rt.doString('local M = require(' + JSON.stringify(name) + '); local o = M.new(); return type(o)');
  console.log('NEW', name, '=>', r.ok ? r.value : 'ERR ' + r.error);
} else {
  const name = args[0] || 'app.global.GlobalVar';
  const r = probeModule(name, args.includes('--verbose'));
  console.log('MODULE', name, '=>', r.result, 'loaded=' + r.loaded);
  r.errors.forEach(e => console.log('  ERR', e));
}
