/* 原版 Lua 单机应用装配（P4）
 * 只装配引擎桥接与离线数据桩，所有界面、功能、动画、数值均由原版明文 Lua + 原版 CFG 驱动。
 * 不引入任何自造 Kernel，不改一行业务 Lua。
 */
(function (global) {
  'use strict';
  function boot(opts) {
    opts = opts || {};
    const stage = opts.stage || document.getElementById('stage');
    const luaBase = opts.luaBase || '../src_lua/';
    const assetBase = opts.assetBase || '../assets/';
    const csbBase = opts.csbBase || '../csb_json/';
    const rt = global.OriginalLua.create({
      base: luaBase, csbBase, assetBase,
      stubBase: opts.stubBase || '../runtime/'
    });
    // 触摸/滚动的 Lua 侧桥接必须在任何原版场景构造之前安装，否则监听器会落到空桩
    if (global.ComponentRegistry && global.ComponentRegistry.applyTouchSetup) {
      global.ComponentRegistry.applyTouchSetup(rt);
    }
    const bridge = global.LuaDomBridge.attach(rt, stage, { assetBase });
    ['src.config', 'app.MyApp', 'uf.init', 'app.global.GlobalFunc', 'app.global.GlobalVar']
      .forEach(m => rt.requireModule(m));
    rt.applyOfflineStub();

    function enterMainCity() {
      const code =
        'local M = require("app.scenes.mainCity.MainCityScene"); ' +
        'local scene = M.new(); ' +
        'cc.Director:getInstance():replaceScene(scene); ' +
        'return "ok"';
      return rt.doString(code, 'enterMainCity');
    }
    function navigate(moduleName, funcId) {
      const args = [JSON.stringify(moduleName)];
      if (funcId != null) args.push(String(funcId));
      const code =
        'local ok, M = pcall(require, ' + args[0] + '); ' +
        'if not ok then return "ERR " .. tostring(M) end; ' +
        'local scene = cc.Scene:create(); ' +
        'local layer = M.new(); ' +
        'scene:addChild(layer); ' +
        'cc.Director:getInstance():replaceScene(scene); ' +
        'return "ok"';
      return rt.doString(code, 'navigate ' + moduleName);
    }
    const r = enterMainCity();
    bridge.syncScene();
    return { rt, bridge, stage, enterMainCity, navigate, bootResult: r };
  }
  global.OriginalLuaApp = { boot };
})(window);
