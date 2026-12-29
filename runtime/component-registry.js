/* 主体 / 可插拔组件注册表
 * 主体 = 原版明文 Lua + CSB + CFG + 热更资源 + Fengari VM / Cocos 引擎桥接；
 * 组件 = 可独立启停的渲染与输入增强，全部只作用于引擎桥接层，不改业务 Lua。
 * URL 参数 ?components=touch-router,frame-render 可关闭指定组件用于 A/B 验证。
 */
(function (global) {
  'use strict';
  const CORE = [
    'vendor/fengari.js', 'data/image-size-manifest.js',
    'cocos-action.js', 'vendor/spine21.js', 'vendor/spine21-binary.js',
    'runtime/spine21-player.js', 'runtime/lua-runtime.js',
    'runtime/lua-dom-bridge.js', 'runtime/lua-app.js'
  ];
  const COMPONENTS = {
    'sprite-frame': {
      label: '原版 plist 精灵帧缓存',
      owner: 'runtime/lua-runtime.js',
      note: 'SpriteFrameCache / TexturePacker 帧子矩形，供 EffectNode 驱动 assets/effect',
      enabled: () => true
    },
    'frame-render': {
      label: 'DOM 帧图与旋转帧渲染',
      owner: 'runtime/lua-dom-bridge.js',
      note: '按图集子矩形绘制 frame，含 rotated 画布还原',
      enabled: () => true
    },
    'touch-router': {
      label: '触摸与轮盘/ScrollView 滑动路由',
      owner: 'runtime/lua-touch-router.js',
      note: 'EventListenerTouchOneByOne / ccui.Widget / ScrollView 内容偏移',
      enabled: () => !!(global.LuaTouchRouter && global.LuaTouchRouter.attach)
    },
    'offline-stub': {
      label: '离线服务端数据桩',
      owner: 'runtime/offline-stub.lua',
      note: '仅补原生/服务端返回值，界面与玩法仍由原版 Lua 驱动',
      enabled: () => true
    }
  };
  function requested() {
    const q = (global.location && global.location.search) || '';
    const m = q.match(/[?&]components=([^&]*)/);
    return m ? m[1].split(',').map(s => s.trim()).filter(Boolean) : null;
  }
  function isEnabled(name) {
    const req = requested();
    if (req && req.indexOf('none') >= 0) return false;
    if (req && req.indexOf(name) < 0) return false;
    const c = COMPONENTS[name];
    return !!(c && c.enabled());
  }
  function applyTouchSetup(rt) {
    if (!isEnabled('touch-router') || !global.LuaTouchRouter) return null;
    return rt.doString(global.LuaTouchRouter.LUA_SETUP, 'touch-router-setup');
  }
  function attachTouch(rt, bridge, stage) {
    if (!isEnabled('touch-router')) return null;
    return global.LuaTouchRouter.attach(rt, bridge, stage);
  }
  function status() {
    const out = {};
    for (const k of Object.keys(COMPONENTS)) out[k] = isEnabled(k);
    return { core: CORE, components: out };
  }
  global.ComponentRegistry = { CORE, COMPONENTS, isEnabled, applyTouchSetup, attachTouch, status };
})(window);
