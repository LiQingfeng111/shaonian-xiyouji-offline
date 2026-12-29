/* P2 全量原版场景构造探针：逐一对 entrance-map 的真实 Lua 场景执行 M.new()
 * 只统计原版代码在现有引擎桥接下的真实构造结果，不修改任何业务 Lua。
 * 用法：node tools/lua_scenes_probe.js [--limit N] [--save]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const LUA_ROOT = path.join(ROOT, 'luac');
require(path.join(ROOT, 'runtime/lua-runtime.js'));

const mapSrc = fs.readFileSync(path.join(ROOT, 'data/entrance-map.js'), 'utf8');
const ENTRANCE = JSON.parse(mapSrc.slice(mapSrc.indexOf('{')).trim().replace(/;$/, ''));
const scenes = [...new Set(Object.values(ENTRANCE.map || {}).filter(v => v && v.luaScene).map(v => v.luaScene))].sort();

globalThis.IMAGE_SIZE_MANIFEST = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'data/image-size-manifest.js'), 'utf8').replace(/^window\.IMAGE_SIZE_MANIFEST\s*=\s*/, '').replace(/;\s*$/, ''));
function makeRuntime() {
  return globalThis.OriginalLua.create({
    base: '',
    readFile(url) {
      if (url.includes('offline-stub.lua')) {
        try { return fs.readFileSync(path.join(ROOT, 'runtime/offline-stub.lua'), 'utf8'); } catch { return null; }
      }
      try { return fs.readFileSync(path.join(LUA_ROOT, url.replace(/^\.?\//, '')), 'utf8'); } catch { return null; }
    },
    readCsb(url) {
      try { return fs.readFileSync(path.join(ROOT, url.replace(/^(\.\.\/)+/, '')), 'utf8'); } catch { return null; }
    },
    readAsset(p) {
      try { return fs.readFileSync(path.join(ROOT, 'assets', String(p || '').replace(/^\/+/, '')), 'utf8'); }
      catch { return ''; }
    }
  });
}

const rt = makeRuntime();
['src.config', 'app.MyApp', 'uf.init', 'app.global.GlobalFunc', 'app.global.GlobalVar']
  .forEach(m => rt.requireModule(m));
rt.applyOfflineStub();
rt.doString(
  '-- 按原版调用方真实传参构造个别带参 ctor，不改业务 Lua\n' +
  'local __probe_args = {\n' +
  '  ["app.scenes.oneKeyMission.OneKeyMissionScene"] = function() return {{}} end,\n' +
  '  ["app.scenes.starKnight.StarKnightChooseLayer"] = function() return {1, {}} end,\n' +
  '  ["app.scenes.weaponLoft.WeaponLoftScene"] = function() return {{}} end,\n' +
  '  ["app.scenes.shopCommon.ShopCommonScene"] = function() ' +
  'local S = require("app.const.ShopConst"); return {S.THIRTYTHREE_FIXED_SHOP or 1} end,\n' +
  '}\n' +
  'function __probe_new(m) ' +
  'local ok, mod = pcall(require, m); if not ok then return "REQ_ERR "..tostring(mod) end ' +
  'if type(mod) ~= "table" then return "NOT_TABLE "..type(mod) end ' +
  'local ctor = mod.new or mod.create; if type(ctor) ~= "function" then return "HELPER" end ' +
  'local args = __probe_args[m]; local ok2, o = xpcall(function() ' +
  'if args then return ctor(table.unpack(args())) else return ctor() end end, debug.traceback); ' +
  'if not ok2 then return "NEW_ERR "..tostring(o) end ' +
  'return type(o) end');

const args = process.argv.slice(2);
const li = args.indexOf('--limit');
const limit = li >= 0 ? Number(args[li + 1]) : scenes.length;
const results = [];
let ok = 0, fail = 0;
const buckets = new Map();
for (const name of scenes.slice(0, limit)) {
  const r = rt.doString('return __probe_new(' + JSON.stringify(name) + ')');
  const val = r.ok ? String(r.value) : 'VM_ERR ' + String(r.error);
  const isOk = val === 'table' || val === 'userdata';
  if (isOk) ok++; else fail++;
  const key = isOk ? 'OK' : val.split('\n')[0].replace(/NEW_ERR |REQ_ERR |NOT_TABLE /, '').slice(0, 120);
  buckets.set(key, (buckets.get(key) || 0) + 1);
  results.push({ name, status: isOk ? 'OK' : val });
}
console.log('SCENES total=' + Math.min(scenes.length, limit) + ' ok=' + ok + ' fail=' + fail +
  ' loaded=' + rt.stats.modulesLoaded);
console.log('--- top error buckets ---');
[...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30)
  .forEach(([k, v]) => console.log(String(v).padStart(4), k));
if (args.includes('--save')) {
  fs.writeFileSync(path.join(ROOT, '.local/lua_scenes_probe.json'), JSON.stringify(results, null, 2));
}
