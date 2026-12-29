/* 原版明文 Lua 运行时桥接（P0）
 * 唯一真相：rea_work/extracted 下的 7084 份原版 .luac 均为明文 Lua 源码。
 * 本文件不转译、不重写业务逻辑，只做三件事：
 *   1. 启动 Lua 5.3 VM（fengari）并补 Lua 5.1 -> 5.3 兼容垫片
 *   2. 实现 package.loaders，从原版解包目录按需加载明文 Lua
 *   3. 提供 cocos2d-x C++ 侧最小桥接桩（按原版真实报错逐项扩展）
 * 业务代码全部保持原版一字不改。
 */
(function (global, fengari) {
  'use strict';
  const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari || global.fengari;

  const BRIDGE_LUA = `
cc = cc or {}
cc.Action = cc.Action or {}
-- cocos2d-x Node 节点树桥接骨架：保留原版 Lua 构建的真实父子结构，P2 再同步到 CSB DOM
cc.Node = cc.Node or {}
-- 注意：不给 cc.Node 设通用 __index 兜底，否则未初始化字段（如 _scriptEventListeners_）
-- 会被误读成函数，导致原版 Lua 逻辑错乱；缺方法按真实报错逐项补。
tolua = setmetatable(tolua or {}, {__index = function() return function() return nil end end})
function tolua.getcfunction() return function() end end
function tolua.cast(u) return u end
function tolua.type() return 'userdata' end
function tolua.isnull() return false end
function cc.Node:create()
  return setmetatable({children = {}, parent = nil, name = '', visible = true,
    x = 0, y = 0, sx = 1, sy = 1, opacity = 255, tag = 0, z = 0,
    width = 0, height = 0, ax = 0, ay = 0}, {__index = self})
end
function cc.Node:setName(n) self.name = tostring(n or '') return self end
function cc.Node:getName() return self.name end
function cc.Node:addChild(c, z, tag)
  if c then c.parent = self; c.z = z or c.z or 0; c.tag = tag or c.tag or 0; table.insert(self.children, c) end
  return c
end
function cc.Node:removeChild(c) if c then c.parent = nil end return self end
function cc.Node:removeFromParent() if self.parent then self.parent:removeChild(self) end return self end
function cc.Node:removeAllChildren() for _, c in ipairs(self.children or {}) do c.parent = nil end self.children = {} end
function cc.Node:getChildren() return self.children or {} end
function cc.Node:getParent() return self.parent end
function cc.Node:seekNodeByName(n)
  if self.name == n then return self end
  for _, c in ipairs(self.children or {}) do
    local r = c.seekNodeByName and c:seekNodeByName(n)
    if r then return r end
  end
  return nil
end
function cc.Node:getSubNodeByName(n) return self:seekNodeByName(n) end
function cc.Node:getChildByName(n) return self:seekNodeByName(n) end
function cc.Node:setPosition(x, y) if type(x) == 'table' then self.x, self.y = x.x or 0, x.y or 0 else self.x, self.y = x or 0, y or 0 end return self end
function cc.Node:getPosition() return {x = self.x or 0, y = self.y or 0} end
function cc.Node:setPositionX(x) self.x = x or 0 return self end
function cc.Node:setPositionY(y) self.y = y or 0 return self end
function cc.Node:setAnchorPoint(a, b) if type(a) == 'table' then self.ax, self.ay = a.x or 0, a.y or 0 else self.ax, self.ay = a or 0, b or 0 end return self end
function cc.Node:setScale(s, sy) self.sx = s or 1; self.sy = sy or s or 1 return self end
function cc.Node:getScale() return self.sx or 1 end
function cc.Node:getScaleX() return self.sx or 1 end
function cc.Node:getScaleY() return self.sy or 1 end
function cc.Node:getPositionX() return self.x or 0 end
function cc.Node:getPositionY() return self.y or 0 end
function cc.Node:getRotation() return self.rotation or 0 end
function cc.Node:setScaleX(s) self.sx = s or 1 return self end
function cc.Node:setScaleY(s) self.sy = s or 1 return self end
function cc.Node:setVisible(v) self.visible = v ~= false return self end
function cc.Node:isVisible() return self.visible ~= false end
function cc.Node:setOpacity(o) self.opacity = o or 255 return self end
function cc.Node:getOpacity() return self.opacity or 255 end
function cc.Node:getColorOffset() return self._colorOffset or cc.c4f(0, 0, 0, 0) end
function cc.Node:setColorOffset(c) self._colorOffset = c return self end
function cc.Node:setContentSize(w, h) if type(w) == 'table' then self.width, self.height = w.width or 0, w.height or 0 else self.width, self.height = w or 0, h or 0 end return self end
function cc.Node:getContentSize() return {width = self.width or 0, height = self.height or 0} end
function cc.Node:setTag(t) self.tag = t or 0 return self end
function cc.Node:getTag() return self.tag or 0 end
function cc.Node:setLocalZOrder(z) self.z = z or 0 return self end
function cc.Node:setNodeEventEnabled() return self end
function cc.Node:registerScriptHandler() return self end
-- 原版 NodeExtend / UpdateNodeHelper 常用的 Label/Widget 样式方法
for _, __m in ipairs({
  'enableOutline','enableShadow','enableGlow','disableEffect','setFontName','setFontSize',
  'setFontColor','setTextColor','setColor','setTextHorizontalAlignment',
  'setTextVerticalAlignment','setString','setText','setTitleText','setTitleColor',
  'setTitleFontName','setTitleFontSize','setScale9Enabled','setCapInsets',
  'setBackGroundImage','setPressedState','setDisabledState','loadTexture','setSpriteFrame',
  'setPercent','setTouchEnabled','setSwallowTouches','addTouchEventListener',
  'addClickEventListener','addEventListener','setChecked','setSelected','setBright',
  'setLayoutParameter','setLayoutType','setClippingEnabled','setScrollBarEnabled',
  'setBounceEnabled','setDirection','setInnerContainerSize','setItemMargin',
  'setAnchorPoint','setFlippedX','setFlippedY','setRotation','setRotationSkewX','setRotationSkewY',
  'setSkewX','setSkewY','setZOrder','setGlobalZOrder','setShaderProgram',
  'setBlendFunc','setPosition3D','setScale3D','setCameraMask',
  'getCapInsets','ignoreContentAdaptWithSize','setFlipX','setFlipY',
  'setCascadeOpacityEnabled','setCascadeColorEnabled','setOpacityModifyRGB',
  'setAdditionalTransform','setNormalizedPosition','setPhysicsBody',
  'retain','release','autoretain','autorelease','getReferenceCount',
  'scheduleUpdate','unscheduleUpdate','schedule','unschedule','scheduleOnce'
}) do
  if not cc.Node[__m] then cc.Node[__m] = function(self) return self end end
end
cc.Scene = cc.Scene or setmetatable({}, {__index = cc.Node})
function cc.Scene:create() return cc.Node.create(self) end
cc.Layer = cc.Layer or setmetatable({}, {__index = cc.Node})
function cc.Layer:create() return cc.Node.create(self) end
cc.Sprite = cc.Sprite or setmetatable({}, {__index = cc.Node})
function cc.Sprite:create() return cc.Node.create(self) end
cc.SpriteLighten = cc.SpriteLighten or setmetatable({}, {__index = cc.Sprite})
function cc.SpriteLighten:createWithSpriteFrameName(name)
  local n = cc.Node.create(self); n.frameName = name; return n
end
cc.Label = cc.Label or setmetatable({}, {__index = cc.Node})
function cc.Label:createWithTTF(txt, font, size)
  local n = cc.Node.create(self); n.text = txt; n.font = font; n.fontSize = size; return n
end
function cc.Label:createWithSystemFont(txt, font, size)
  local n = cc.Node.create(self); n.text = txt; n.font = font; n.fontSize = size; return n
end
function cc.Label:createWithBMFont(txt, font)
  local n = cc.Node.create(self); n.text = txt; n.font = font; return n
end
cc.DrawNode = cc.DrawNode or setmetatable({}, {__index = cc.Node})
function cc.DrawNode:create() return cc.Node.create(self) end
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
function cc.SpriteFrameCache:addSpriteFrames(plist, image) return true end
function cc.SpriteFrameCache:removeSpriteFramesFromFile() end
function cc.SpriteFrameCache:getSpriteFrame() return nil end
cc.AnimationCache = cc.AnimationCache or {}
function cc.AnimationCache:getInstance() return self end
cc.ResolutionPolicy = cc.ResolutionPolicy or { EXACT_FIT=0, NO_BORDER=1, SHOW_ALL=2, FIXED_HEIGHT=3, FIXED_WIDTH=4, UNKNOWN=5 }
cc.GLViewImpl = cc.GLViewImpl or {}
function cc.GLViewImpl:createWithRect() return self end
function cc.GLViewImpl:getFrameSize() return {width = 640, height = 1138} end
function cc.GLViewImpl:setDesignResolutionSize() return self end
function cc.rect(x, y, w, h) return {x = x or 0, y = y or 0, width = w or 0, height = h or 0} end
sp = sp or {}
sp.SpineCache = sp.SpineCache or setmetatable({}, {__index = function() return function() end end})
function sp.SpineCache:getInstance() return self end
function sp.SpineCache:isSpineLoaded() return true end
function sp.SpineCache:addSpineAsync(path, scale, callback) if callback then callback(nil, path) end return true end
ccui = ccui or {}
for _, __cls in ipairs({
  'Widget','Button','ImageView','Text','TextAtlas','TextField','RichText','Layout',
  'ScrollView','ListView','PageView','LoadingBar','Slider','CheckBox','Scale9Sprite',
  'SingleNode','HBox','VBox','RelativeBox','AbstractButton','TextBMFont'
}) do
  ccui[__cls] = ccui[__cls] or setmetatable({}, {__index = (__cls == 'Widget' and cc.Node or ccui.Widget)})
end
ccui.TextureResType = ccui.TextureResType or { localType = 0, plistType = 1 }
ccui.Helper = ccui.Helper or {}
function ccui.Helper:doLayout() end
function ccui.Helper:seekNodeByName(root, name)
  if not root then return nil end
  if root.name == name then return root end
  for _, c in ipairs(root.children or {}) do
    local r = ccui.Helper:seekNodeByName(c, name)
    if r then return r end
  end
  return nil
end
function ccui.Widget:setSwallowTouches(v) self.swallow = v return self end
function ccui.Widget:setTouchEnabled(v) self.touchEnabled = v return self end
function ccui.Widget:addTouchEventListener(fn) self.touchListener = fn return self end
function ccui.Widget:addClickEventListener(fn) self.clickListener = fn return self end
function ccui.Widget:setEnabled(v) self.enabled = v return self end
function ccui.Widget:setTitleText(t) self.title = t return self end
function ccui.Widget:setString(t) self.text = t return self end
function ccui.Widget:loadTexture(p) self.texture = p return self end
ufhelper = ufhelper or setmetatable({}, {
  __index = function() return function() return 0 end end
})
function cc.c3b(r, g, b) return {r = r or 0, g = g or 0, b = b or 0} end
function cc.c4b(r, g, b, a) return {r = r or 0, g = g or 0, b = b or 0, a = a or 255} end
function cc.c4f(r, g, b, a) return {r = r or 0, g = g or 0, b = b or 0, a = a or 1} end
cc.PLATFORM_OS_ANDROID = 3
cc.PLATFORM_OS_WINDOWS = 1
cc.PLATFORM_OS_MAC = 2
cc.PLATFORM_OS_IPHONE = 4
cc.PLATFORM_OS_IPAD = 5
LuaJavaBridge = LuaJavaBridge or {}
-- 离线 JNI 桩：与 Android 14 真机返回一致的设备/版本/网络信息，业务 Lua 不改
local __jniValues = {
  getAppVersion = VERSION_RES or '8.8.01',
  getPackageName = 'com.uuzu.snxyj',
  getDeviceType = 'Android AVD API34',
  getDeviceMemory = '4096',
  getDeviceCpu = '8',
  getMaxCpuFreq = '2400',
  getDeviceString = '{}',
  getUsedMemory = 0,
  hasNetwork = true,
}
function LuaJavaBridge.callStaticMethod(className, methodName, args, sig)
  if methodName == 'hasNetwork' then return true, true end
  if methodName == 'getUsedMemory' then return true, 0 end
  local v = __jniValues[methodName]
  if v == nil then v = '' end
  return true, v
end
function LuaJavaBridge.callJavaStaticMethod(...) return LuaJavaBridge.callStaticMethod(...) end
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
function cc.Director:getEventDispatcher() return cc.EventDispatcher end
cc.EventDispatcher = cc.EventDispatcher or {}
function cc.EventDispatcher:addEventListenerWithFixedPriority() end
function cc.EventDispatcher:addEventListenerWithSceneGraphPriority() end
function cc.EventDispatcher:removeEventListener() end
local function __eventStub(cls)
  cls = cls or {}
  setmetatable(cls, {__index = function() return function() end end})
  function cls:create() return setmetatable({}, {__index = cls}) end
  return cls
end
cc.EventListenerKeyboard = __eventStub(cc.EventListenerKeyboard)
cc.EventListenerCustom = __eventStub(cc.EventListenerCustom)
cc.EventListenerTouchOneByOne = __eventStub(cc.EventListenerTouchOneByOne)
cc.EventListenerTouchAllAtOnce = __eventStub(cc.EventListenerTouchAllAtOnce)
function cc.Director:getWinSize() return {width = 640, height = 1138} end
function cc.Director:getVisibleSize() return {width = 640, height = 1138} end
cc.FileUtils = cc.FileUtils or {}
function cc.FileUtils:getInstance() return self end
function cc.FileUtils:setPopupNotify() end
function cc.FileUtils:isFileExist() return false end
function cc.FileUtils:isDirectoryExist() return true end
function cc.FileUtils:createDirectory() return true end
function cc.FileUtils:removeDirectory() return true end
function cc.FileUtils:removeFile() return true end
function cc.FileUtils:writeStringToFile() return true end
function cc.FileUtils:getStringFromFile() return '' end
function cc.FileUtils:getFileDataFromZip() return '' end
function cc.FileUtils:getSearchPaths() return {} end
function cc.FileUtils:setSearchPaths() end
function cc.FileUtils:addSearchPath() end
function cc.FileUtils:getWritablePath() return '' end
device = device or { platform = 'android' }
DEBUG_FPS = false
VERSION_RES = VERSION_RES or '8.8.01'
VERSION_RUN = VERSION_RUN or 1010
-- cocos2d-x 注册的 C 侧 Lua 模块（离线桩，不修改业务 Lua）
package.preload = package.preload or {}
package.preload["zlib"] = function()
  local function identity()
    return function(s, ...) return s or '' end
  end
  return { deflate = identity, inflate = identity,
           compress = function(s) return s or '' end,
           uncompress = function(s) return s or '' end }
end
package.preload["protobuf"] = function()
  return { decode = function() return nil end, encode = function() return '' end,
           register = function() end, clear = function() end }
end
-- lpeg 为 C 侧 proto 解析器依赖；离线以预注册桩跳过 .proto 编译，不修改业务 Lua
package.preload["uf.pbc.parser"] = function()
  return { registerBuffer = function() end, registerFile = function() end }
end
package.preload["uf.pbc.protobuf"] = function()
  return { decode = function() return nil end, encode = function() return '' end,
           register = function() end, clear = function() end }
end
TopLevelLayer = TopLevelLayer or {}
function TopLevelLayer:getInstance() return self end
function TopLevelLayer:getTopLevelNode() return cc.Node:create() end
-- 浏览器无本地文件系统：io.open 离线内存桩（后续可桥接 localStorage 存档）
local __vfs = {}
io = io or {}
function io.open(path, mode)
  if mode == 'r' or mode == 'rb' then
    local content = __vfs[path]
    if not content then return nil, 'file not found' end
    local pos = 1
    return {
      read = function(_, fmt)
        if fmt == '*a' then return content end
        local line = string.match(string.sub(content, pos), '^([^\\n]*)')
        pos = pos + #line + 1
        return line ~= '' and line or nil
      end,
      close = function() end,
    }
  end
  local buf = {}
  return {
    write = function(_, s) table.insert(buf, tostring(s)) end,
    close = function() __vfs[path] = table.concat(buf) end,
    flush = function() end,
  }
end
`;

  const SHIM_LUA = `
unpack = table.unpack or unpack
loadstring = load
table.getn = function(t) return #t end
string.gfind = string.gmatch
math.mod = math.fmod
math.pow = function(x, y) return x ^ y end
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
    const base = opts.base || '../src_lua/';
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const stats = { modulesLoaded: 0, modulesFailed: 0, errors: [], bridgeCalls: [], loadedModules: [] };

    function doString(src, label) {
      const st = lauxlib.luaL_dostring(L, to_luastring(src));
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : '(non-string error)';
        lua.lua_pop(L, 1);
        if (label) stats.errors.push(label + ': ' + msg);
        return { ok: false, error: msg };
      }
      return { ok: true, value: lua.lua_gettop(L) > 0 && lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : null };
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

    const readFile = opts.readFile || ((url) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : null;
    });
    const loader = (L) => {
      const mod = to_jsstring(lua.lua_tolstring(L, 1));
      const rel = mod.replace(/\./g, '/');
      let url = base + rel + '.luac';
      let src = readFile(url);
      // 解包目录将原版 src/ 前缀平铺到根，兼容 require("src.xxx")
      if (!src && rel.startsWith('src/')) {
        url = base + rel.slice(4) + '.luac';
        src = readFile(url);
      }
      if (!src) {
        lua.lua_pushfstring(L, to_luastring('\n\tno original lua file ' + url));
        return 1;
      }
      const bytes = to_luastring(src);
      const st = lauxlib.luaL_loadbuffer(L, bytes, bytes.length, to_luastring('@' + url));
      if (st !== lua.LUA_OK) {
        const msg = to_jsstring(lua.lua_tolstring(L, -1));
        lua.lua_pushfstring(L, to_luastring('\n\tcompile error in ' + url + ': ' + msg));
        return 1;
      }
      stats.modulesLoaded++;
      stats.lastModule = mod;
      stats.loadedModules.push(mod);
      return 1;
    };
    lua.lua_pushcfunction(L, loader);
    lua.lua_setglobal(L, to_luastring('__orig_lua_loader'));
    doString('package.loaders = package.loaders or package.searchers; table.insert(package.loaders, 2, __orig_lua_loader)');

    // cc.FileUtils:getStringFromFile 桥接：让原版 EffectNode/配置表读到 assets/ 原版资源
    const readAsset = opts.readAsset || ((p) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', (opts.assetBase || '../assets/') + String(p || '').replace(/^\/+/, ''), false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : '';
    });
    const __orig_read_asset = (L) => {
      const p = to_jsstring(lua.lua_tolstring(L, 2));
      lua.lua_pushstring(L, to_luastring(readAsset(p) || ''));
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_read_asset);
    lua.lua_setglobal(L, to_luastring('__orig_read_asset'));
    doString('function cc.FileUtils:getStringFromFile(p) return __orig_read_asset(self, p) end');

    // cjson 桥接（C 模块 -> JS JSON）：原版 framework/json.luac 与 280 张配置表依赖
    const T = lua;
    function luaToJs(idx) {
      const t = T.lua_type(L, idx);
      if (t === T.LUA_TNIL || t === T.LUA_TNONE) return null;
      if (t === T.LUA_TBOOLEAN) return T.lua_toboolean(L, idx) === true;
      if (t === T.LUA_TNUMBER) return T.lua_tonumber(L, idx);
      if (t === T.LUA_TSTRING) return to_jsstring(T.lua_tolstring(L, idx));
      if (t === T.LUA_TTABLE) {
        const abs = T.lua_absindex(L, idx);
        const arr = [];
        const obj = {};
        let isArray = true, count = 0;
        T.lua_pushnil(L);
        while (T.lua_next(L, abs) !== 0) {
          const kt = T.lua_type(L, -2);
          let key;
          if (kt === T.LUA_TNUMBER) {
            key = T.lua_tonumber(L, -2);
            if (key !== Math.floor(key) || key < 1) isArray = false;
            count++;
          } else { isArray = false; key = to_jsstring(T.lua_tolstring(L, -2)); }
          const val = luaToJs(-1);
          if (isArray) arr[key - 1] = val; else obj[key] = val;
          T.lua_pop(L, 1);
        }
        return isArray && count > 0 ? arr : (isArray ? [] : obj);
      }
      return null;
    }
    function jsToLua(val) {
      if (val === null || val === undefined) { lua.lua_pushnil(L); return; }
      if (typeof val === 'boolean') { lua.lua_pushboolean(L, val); return; }
      if (typeof val === 'number') { lua.lua_pushnumber(L, val); return; }
      if (typeof val === 'string') { lua.lua_pushstring(L, to_luastring(val)); return; }
      if (Array.isArray(val)) {
        lua.lua_createtable(L, val.length, 0);
        val.forEach((v, i) => { jsToLua(v); lua.lua_rawseti(L, -2, i + 1); });
      } else if (typeof val === 'object') {
        lua.lua_createtable(L, 0, Object.keys(val).length);
        for (const k of Object.keys(val)) {
          lua.lua_pushstring(L, to_luastring(k));
          jsToLua(val[k]);
          lua.lua_rawset(L, -3);
        }
      }
    }
    const __orig_cjson = {
      null: {},
      encode: (L) => {
        const v = luaToJs(1);
        lua.lua_pushstring(L, to_luastring(JSON.stringify(v)));
        return 1;
      },
      decode: (L) => {
        const s = lua.lua_isstring(L, 1) ? to_jsstring(lua.lua_tolstring(L, 1)) : '';
        try { jsToLua(JSON.parse(s)); } catch { lua.lua_pushnil(L); }
        return 1;
      }
    };
    lua.lua_pushlightuserdata(L, __orig_cjson.null);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_null'));
    lua.lua_pushcfunction(L, __orig_cjson.encode);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_encode'));
    lua.lua_pushcfunction(L, __orig_cjson.decode);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_decode'));
    doString('package.preload["cjson"] = function() return { encode = __orig_cjson_encode, decode = __orig_cjson_decode, null = __orig_cjson_null } end');

    // cc.FileUtils:getValueMapFromFile(plist)：解析原版 plist 的 frames 表供 EffectNode 使用
    const __orig_get_value_map = (L) => {
      const p = to_jsstring(lua.lua_tolstring(L, 2));
      const raw = readAsset(p) || '';
      const frames = {};
      const m = raw.match(/<key>frames<\/key>\s*<dict>([\s\S]*?)<\/dict>/);
      if (m) {
        const re = /<key>([^<]+)<\/key>/g;
        let k;
        while ((k = re.exec(m[1])) !== null) frames[k[1]] = true;
      }
      jsToLua({ frames });
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_get_value_map);
    lua.lua_setglobal(L, to_luastring('__orig_get_value_map'));
    doString('function cc.FileUtils:getValueMapFromFile(p) return __orig_get_value_map(self, p) end');

    // 原版 cc.CSLoader:createNode 桥接：直接加载 csb_json/ 的原版节点树（P2 核心）
    const readCsb = opts.readCsb || ((url) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : null;
    });
    const csbCache = new Map();
    const docCache = new Map();
    function loadCsbDoc(csbPath) {
      const key = String(csbPath || '').replace(/\\/g, '/').replace(/^csb\//, '').replace(/\.csb$/i, '');
      if (docCache.has(key)) return docCache.get(key);
      const raw = readCsb((opts.csbBase || '../csb_json/') + key + '.json');
      if (!raw) { docCache.set(key, null); return null; }
      const doc = JSON.parse(raw);
      docCache.set(key, doc);
      return doc;
    }
    function nodeToLua(n, depth) {
      depth = depth || 0;
      const o = n.options || {};
      const w = o.widgetOptions || o.nodeOptions || o;
      const pos = w.position || {}, sz = w.size || {}, sc = w.scale || {};
      const name = w.name || '';
      const kids = (n.children || []).map(c => nodeToLua(c, depth + 1));
      // Cocos Studio ProjectNode：递归展开外链 CSB（原版 MainCity/TopRoleInfo 等均依赖）
      if (o.fileName && depth < 8) {
        const ref = loadCsbDoc(o.fileName);
        if (ref && ref.n) {
          for (const c of (ref.n.children || [])) kids.push(nodeToLua(c, depth + 1));
        }
      }
      return '{name=' + JSON.stringify(name) + ',class=' + JSON.stringify(n.class || 'Node') +
        ',x=' + (pos.x || 0) + ',y=' + (pos.y || 0) +
        ',width=' + (sz.width || 0) + ',height=' + (sz.height || 0) +
        ',sx=' + (sc.scaleX == null ? 1 : sc.scaleX) + ',sy=' + (sc.scaleY == null ? 1 : sc.scaleY) +
        ',visible=' + (w.visible !== false) +
        ',children={' + kids.join(',') + '}}';
    }
    const csLoader = (L) => {
      const csbPath = to_jsstring(lua.lua_tolstring(L, 2));
      const key = String(csbPath || '').replace(/\\/g, '/').replace(/^csb\//, '').replace(/\.csb$/i, '');
      const url = (opts.csbBase || '../csb_json/') + key + '.json';
      let code = csbCache.get(key);
      if (!code) {
        const doc = loadCsbDoc(csbPath);
        if (!doc || !doc.n) {
          lua.lua_pushnil(L);
          return 1;
        }
        code = 'local __n = ' + nodeToLua(doc.n) + '\n' +
          'setmetatable(__n, {__index = ccui.Widget})\n' +
          'local __byName = {}\n' +
          'local function __walk(n) if n.name ~= "" then __byName[n.name] = n end for _, c in ipairs(n.children or {}) do setmetatable(c, {__index = ccui.Widget}); c.parent = n; __walk(c) end end\n' +
          '__walk(__n)\n' +
          'function __n:getSubNodeByName(k) return __byName[k] end\n' +
          'return __n';
        csbCache.set(key, code);
      }
      const st = lauxlib.luaL_dostring(L, to_luastring(code));
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'csb error';
        lua.lua_pop(L, 1);
        lua.lua_pushfstring(L, to_luastring('CSLoader error ' + url + ': ' + msg));
        lua.lua_error(L);
      }
      return 1;
    };
    lua.lua_pushcfunction(L, csLoader);
    lua.lua_setglobal(L, to_luastring('__orig_cs_loader'));
    doString('cc.CSLoader = cc.CSLoader or {}; function cc.CSLoader:createNode(p) return __orig_cs_loader(self, p) end');

    function requireModule(name) {
      const code = 'local ok, m = pcall(require, ' + JSON.stringify(name) + '); if ok then return type(m) else return "ERR:" .. tostring(m) end';
      const r = doString(code);
      if (!r.ok || (r.value && r.value.indexOf('ERR:') === 0)) {
        stats.modulesFailed++;
        stats.errors.push('require(' + name + '): ' + (r.error || r.value));
      }
      return r.value;
    }

    function applyOfflineStub() {
      const stubUrl = (opts.stubBase || '../runtime/') + 'offline-stub.lua';
      const code = readFile(stubUrl);
      return code ? doString(code, 'offline-stub') : { ok: false, error: 'offline stub not found' };
    }

    return { L, stats, doString, requireModule, applyOfflineStub, lua, lauxlib, to_luastring, to_jsstring };
  }

  global.OriginalLua = { create, BRIDGE_LUA, SHIM_LUA };
})(typeof window !== 'undefined' ? window : globalThis,
   typeof window === 'undefined' ? require('fengari') : null);
