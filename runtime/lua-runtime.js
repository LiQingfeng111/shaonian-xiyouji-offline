/* 原版明文 Lua 运行时桥接（P0）
 * 唯一真相：rea_work/extracted 下的 7084 份原版 .luac 均为明文 Lua 源码。
 * 本文件不转译、不重写业务逻辑，只做三件事：
 *   1. 启动 Lua 5.3 VM（fengari）并补 Lua 5.1 -> 5.3 兼容垫片
 *   2. 实现 package.loaders，从原版解包目录按需加载明文 Lua
 *   3. 提供 cocos2d-x C++ 侧最小桥接桩（按原版真实报错逐项扩展）
 * 业务代码全部保持原版一字不改。
 */
(function (global) {
  'use strict';
  const { lua, lauxlib, lualib, to_luastring, to_jsstring } = global.fengari;

  const BRIDGE_LUA = `
cc = cc or {}
cc.Action = cc.Action or {}
cc.Node = cc.Node or {}
cc.Scene = cc.Scene or {}
cc.DrawNode = cc.DrawNode or {}
cc.Layer = cc.Layer or {}
cc.SimpleAudioEngine = cc.SimpleAudioEngine or {}
function cc.SimpleAudioEngine:getInstance() return self end
function cc.SimpleAudioEngine:preloadEffect() end
function cc.SimpleAudioEngine:playEffect() return 0 end
function cc.SimpleAudioEngine:stopEffect() end
function cc.SimpleAudioEngine:playBackgroundMusic() end
function cc.SimpleAudioEngine:stopBackgroundMusic() end
cc.Sprite = cc.Sprite or {}
cc.SpriteFrameCache = cc.SpriteFrameCache or {}
function cc.SpriteFrameCache:getInstance() return self end
cc.AnimationCache = cc.AnimationCache or {}
function cc.AnimationCache:getInstance() return self end
cc.ResolutionPolicy = cc.ResolutionPolicy or { EXACT_FIT=0, NO_BORDER=1, SHOW_ALL=2, FIXED_HEIGHT=3, FIXED_WIDTH=4, UNKNOWN=5 }
cc.GLViewImpl = cc.GLViewImpl or {}
function cc.GLViewImpl:createWithRect() return self end
function cc.GLViewImpl:getFrameSize() return {width = 640, height = 1138} end
function cc.GLViewImpl:setDesignResolutionSize() return self end
function cc.rect(x, y, w, h) return {x = x or 0, y = y or 0, width = w or 0, height = h or 0} end
cc.PLATFORM_OS_ANDROID = 3
cc.PLATFORM_OS_WINDOWS = 1
cc.PLATFORM_OS_MAC = 2
cc.PLATFORM_OS_IPHONE = 4
cc.PLATFORM_OS_IPAD = 5
LuaJavaBridge = LuaJavaBridge or {}
function LuaJavaBridge.callStaticMethod() return true, '' end
function LuaJavaBridge.callJavaStaticMethod() return true, '' end
cc.Application = cc.Application or {}
function cc.Application:getInstance() return self end
function cc.Application:getVersion() return '8.8.01' end
function cc.Application:getTargetPlatform() return cc.PLATFORM_OS_ANDROID end
function cc.Application:getCurrentLanguage() return 'zh' end
cc.Director = cc.Director or {}
function cc.Director:getInstance() return self end
function cc.Director:setDisplayStats() end
function cc.Director:getTextureCache() return self end
function cc.Director:getCachedTextureInfo() return '' end
function cc.Director:getScheduler() return self end
function cc.Director:scheduleScriptFunc() end
function cc.Director:unscheduleScriptEntry() end
function cc.Director:getActionManager() return self end
function cc.Director:removeAllActionsFromTarget() end
function cc.Director:getOpenGLView() return nil end
function cc.Director:setOpenGLView() end
function cc.Director:getWinSize() return {width = 640, height = 1138} end
function cc.Director:getVisibleSize() return {width = 640, height = 1138} end
cc.FileUtils = cc.FileUtils or {}
function cc.FileUtils:getInstance() return self end
function cc.FileUtils:setPopupNotify() end
function cc.FileUtils:isFileExist() return false end
function cc.FileUtils:getSearchPaths() return {} end
function cc.FileUtils:getWritablePath() return '' end
device = device or { platform = 'android' }
DEBUG_FPS = false
VERSION_RES = VERSION_RES or '8.8.01'
VERSION_RUN = VERSION_RUN or 1010
PROXY_CLASS = PROXY_CLASS or 'upgrade.NativeProxy'
`;

  const SHIM_LUA = `
unpack = table.unpack or unpack
loadstring = load
table.getn = function(t) return #t end
string.gfind = string.gmatch
math.mod = math.fmod
module = function(name, ...)
  local m = package.loaded[name] or {}
  package.loaded[name] = m
  _G[name] = m
  for _, opt in ipairs({...}) do
    if opt == package.seeall then setmetatable(m, {__index = _G}) end
  end
  return m
end
`;

  function create(opts) {
    opts = opts || {};
    const base = opts.base || '../luac/';
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const stats = { modulesLoaded: 0, modulesFailed: 0, errors: [], bridgeCalls: [] };

    function doString(src, label) {
      const st = lauxlib.luaL_dostring(L, to_luastring(src));
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : '(non-string error)';
        lua.lua_pop(L, 1);
        if (label) stats.errors.push(label + ': ' + msg);
        return { ok: false, error: msg };
      }
      return { ok: true, value: lua.lua_gettop(L) > 0 ? to_jsstring(lua.lua_tolstring(L, -1)) : null };
    }

    const jslog = (L) => {
      const n = lua.lua_gettop(L);
      const parts = [];
      for (let i = 1; i <= n; i++) {
        parts.push(lua.lua_isstring(L, i) ? to_jsstring(lua.lua_tolstring(L, i)) : lua.lua_typename(L, lua.lua_type(L, i)));
      }
      if (opts.onLog) opts.onLog(parts.join(' '));
      return 0;
    };
    lua.lua_pushcfunction(L, jslog);
    lua.lua_setglobal(L, to_luastring('__orig_lua_log'));
    doString('print = function(...) __orig_lua_log(...) end');
    doString(SHIM_LUA, 'shim');
    doString(BRIDGE_LUA, 'bridge');

    const loader = (L) => {
      const mod = to_jsstring(lua.lua_tolstring(L, 1));
      const url = base + mod.replace(/\./g, '/') + '.luac';
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      if (xhr.status !== 200 || !xhr.responseText) {
        lua.lua_pushfstring(L, to_luastring('\n\tno original lua file ' + url));
        return 1;
      }
      const st = lauxlib.luaL_loadstring(L, to_luastring(xhr.responseText));
      if (st !== lua.LUA_OK) {
        const msg = to_jsstring(lua.lua_tolstring(L, -1));
        lua.lua_pushfstring(L, to_luastring('\n\tcompile error in ' + url + ': ' + msg));
        return 1;
      }
      stats.modulesLoaded++;
      return 1;
    };
    lua.lua_pushcfunction(L, loader);
    lua.lua_setglobal(L, to_luastring('__orig_lua_loader'));
    doString('package.loaders = package.loaders or package.searchers; table.insert(package.loaders, 2, __orig_lua_loader)');

    function requireModule(name) {
      const code = 'local ok, m = pcall(require, ' + JSON.stringify(name) + '); if ok then return type(m) else return "ERR:" .. tostring(m) end';
      const r = doString(code);
      if (!r.ok || (r.value && r.value.indexOf('ERR:') === 0)) {
        stats.modulesFailed++;
        stats.errors.push('require(' + name + '): ' + (r.error || r.value));
      }
      return r.value;
    }

    return { L, stats, doString, requireModule, lua, lauxlib, to_luastring, to_jsstring };
  }

  global.OriginalLua = { create, BRIDGE_LUA, SHIM_LUA };
})(window);
