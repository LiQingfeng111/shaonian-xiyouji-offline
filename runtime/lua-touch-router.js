/* 原版 Lua 触摸/滚动路由（P6 可插拔组件）
 * 把 DOM pointer 事件翻译成 Cocos2d-x 的 EventListenerTouchOneByOne / ccui.Widget 触摸 /
 * ccui.ScrollView 内容偏移，驱动原版 CircleScroll 武将轮盘、右侧专属福利滚动、
 * TableView / ListView 及所有按钮，不改一行业务 Lua。
 */
(function (global) {
  'use strict';

  const LUA_SETUP = [
    'cc.Handler = cc.Handler or {',
    '  EVENT_TOUCH_BEGAN = 1, EVENT_TOUCH_MOVED = 2, EVENT_TOUCH_ENDED = 3, EVENT_TOUCH_CANCELLED = 4,',
    '  EVENT_KEYBOARD_PRESSED = 5, EVENT_KEYBOARD_RELEASED = 6',
    '}',
    'ccui.TouchEventType = ccui.TouchEventType or {',
    '  began = 1, moved = 2, ended = 3, canceled = 4,',
    '  BEGAN = 1, MOVED = 2, ENDED = 3, CANCELED = 4',
    '}',
    'ccui.ScrollViewDir = ccui.ScrollViewDir or { none = 0, vertical = 1, horizontal = 2, both = 3 }',
    'function cc.rectContainsPoint(r, p)',
    '  if not r or not p then return false end',
    '  return p.x >= r.x and p.x <= r.x + r.width and p.y >= r.y and p.y <= r.y + r.height',
    'end',
    '__orig_touch_listeners = {}',
    'function cc.Director:getEventDispatcher() return cc.EventDispatcher end',
    'function cc.EventDispatcher:addEventListenerWithSceneGraphPriority(l, node)',
    '  if l then l._node = node; table.insert(__orig_touch_listeners, l) end; return l',
    'end',
    'function cc.EventDispatcher:addEventListenerWithFixedPriority(l, p)',
    '  if l then l._node = l._node or p; table.insert(__orig_touch_listeners, l) end; return l',
    'end',
    'function cc.EventDispatcher:removeEventListener(l)',
    '  for i = #__orig_touch_listeners, 1, -1 do',
    '    if __orig_touch_listeners[i] == l then table.remove(__orig_touch_listeners, i) end',
    '  end',
    'end',
    'function cc.EventListenerTouchOneByOne:create()',
    '  return setmetatable({ __handlers = {}, swallow = false }, { __index = cc.EventListenerTouchOneByOne })',
    'end',
    'function cc.EventListenerTouchOneByOne:registerScriptHandler(fn, evt)',
    '  self.__handlers = self.__handlers or {}; self.__handlers[evt] = fn; return self',
    'end',
    'function cc.EventListenerTouchOneByOne:setSwallowTouches(v) self.swallow = (v == true) end',
    'function cc.EventListenerTouchAllAtOnce:create()',
    '  return setmetatable({ __handlers = {}, swallow = false }, { __index = cc.EventListenerTouchAllAtOnce })',
    'end',
    'function cc.EventListenerTouchAllAtOnce:registerScriptHandler(fn, evt)',
    '  self.__handlers = self.__handlers or {}; self.__handlers[evt] = fn; return self',
    'end',
    'function cc.EventListenerTouchAllAtOnce:setSwallowTouches(v) self.swallow = (v == true) end',
    '-- 真实保存滚动/九宫格参数，供 DOM 桥接与触摸路由使用',
    'function cc.Node:setDirection(v) self.__direction = v; return self end',
    'function cc.Node:getDirection() return self.__direction or 0 end',
    'function cc.Node:setInnerContainerSize(w, h)',
    '  if type(w) == "table" then self.__innerW, self.__innerH = w.width or 0, w.height or 0',
    '  else self.__innerW, self.__innerH = w or 0, h or 0 end;',
    '  -- Cocos ccui.ScrollView 设置内容尺寸后按内容/视口关系重算默认偏移（视口未设尺寸时留到 setContentSize）',
    '  if self.__syncScrollOffset then self:__syncScrollOffset(true) end;',
    '  return self end',
    'function cc.Node:__syncScrollOffset(init)',
    '  local cls = self.class',
    '  if cls ~= "ScrollView" and cls ~= "ListView" and cls ~= "TableView" and cls ~= "PageView" then return self end',
    '  local w, h = self.width or 0, self.height or 0',
    '  if w > 0 and self.__innerW then',
    '    local minX = math.min(0, w - self.__innerW)',
    '    -- Cocos ccui.ScrollView 内容容器以左下角对齐视口左下角：默认滚动量为 0（显示最左/最上），',
    '    -- 水平页签条（如商城 TabButtonsHelper 的 scrollRect）必须从第 1 个页签开始显示',
    '    if init or self.__offsetX == nil then self.__offsetX = 0 end',
    '    if self.__offsetX < minX then self.__offsetX = minX elseif self.__offsetX > 0 then self.__offsetX = 0 end',
    '  end',
    '  if h > 0 and self.__innerH then',
    '    local minY = math.min(0, h - self.__innerH)',
    '    if init or self.__offsetY == nil then self.__offsetY = (self.__innerH > h) and minY or 0 end',
    '    if self.__offsetY < minY then self.__offsetY = minY elseif self.__offsetY > 0 then self.__offsetY = 0 end',
    '  end',
    '  return self end',
    'function cc.Node:getInnerContainerSize()',
    '  return { width = self.__innerW or self.width or 0, height = self.__innerH or self.height or 0 } end',
    'function cc.Node:setContentOffset(p)',
    '  if type(p) == "table" then self.__offsetX, self.__offsetY = p.x or 0, p.y or 0',
    '  else self.__offsetX, self.__offsetY = p or 0, 0 end; return self end',
    'function cc.Node:getContentOffset() return { x = self.__offsetX or 0, y = self.__offsetY or 0 } end',
    'function cc.Node:setClippingEnabled(v) self.__clip = (v ~= false); return self end',
    'function cc.Node:setScrollBarEnabled(v) self.__scrollBar = v; return self end',
    'function cc.Node:setBounceEnabled(v) self.__bounce = v; return self end',
    'function cc.Node:setCapInsets(r) self.__capInsets = r; return self end',
    'function cc.Node:getCapInsets() return self.__capInsets end',
    'function cc.Node:setScale9Enabled(v) self.__scale9 = (v == true); return self end',
    'function cc.Node:isScale9Enabled() return self.__scale9 == true end',
    'function cc.Node:scrollToPercentVertical(p, t)',
    '  local inner = self.__innerH or self.height or 0; local view = self.height or 0',
    '  self.__offsetY = -math.max(0, inner - view) * (1 - (p or 0)); return self end',
    'function cc.Node:scrollToPercentHorizontal(p, t)',
    '  local inner = self.__innerW or self.width or 0; local view = self.width or 0',
    '  self.__offsetX = -math.max(0, inner - view) * (p or 0); return self end'
  ].join('\n');

  function attach(rt, bridge, stage) {
    const { lua, to_luastring, to_jsstring, L } = rt;
    // Lua 侧桥接由 ComponentRegistry.applyTouchSetup 在场景构造前安装，此处不重复执行以免清空监听器
    const setup = { ok: true, value: 'already-installed' };
    const doms = bridge && bridge.doms ? bridge.doms : (global.__orig_dom_doms || new Map());
    const abs = (i) => lua.lua_absindex(L, i);
    // 以原版 Cocos2dConstants 为准（EVENT_TOUCH_BEGAN=40 等），不硬编码数值
    const H = String(rt.doString(
      'return tostring(cc.Handler.EVENT_TOUCH_BEGAN) .. "," .. tostring(cc.Handler.EVENT_TOUCH_MOVED) .. "," .. ' +
      'tostring(cc.Handler.EVENT_TOUCH_ENDED) .. "," .. tostring(cc.Handler.EVENT_TOUCH_CANCELLED)').value || '40,41,42,43'
    ).split(',').map(Number);
    const WIDGET_ENDED = Number(rt.doString(
      'return tostring(ccui.TouchEventType and (ccui.TouchEventType.ended or ccui.TouchEventType.ENDED) or 3)'
    ).value || 3);
    rt.doString(
      '__orig_touch_point = {x=0,y=0}; __orig_touch_start = {x=0,y=0}; __orig_touch_prev = {}; ' +
      '__orig_touch_event = {}; ' +
      '__orig_touch_obj = { ' +
      '  getLocation = function() return {x = __orig_touch_point.x, y = __orig_touch_point.y} end, ' +
      '  getStartLocation = function() return {x = __orig_touch_start.x, y = __orig_touch_start.y} end ' +
      '}'
    );

    function field(idx, key) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring(key));
      let v;
      const t = lua.lua_type(L, -1);
      if (t === lua.LUA_TSTRING) v = to_jsstring(lua.lua_tolstring(L, -1));
      else if (t === lua.LUA_TNUMBER) v = lua.lua_tonumber(L, -1);
      else if (t === lua.LUA_TBOOLEAN) v = lua.lua_toboolean(L, -1) === true;
      lua.lua_pop(L, 1);
      return v;
    }
    function pushNodeByUid(uid) {
      lua.lua_getglobal(L, to_luastring('__orig_dom_refs'));
      lua.lua_rawgeti(L, -1, uid);
      lua.lua_remove(L, -2);
      return abs(-1);
    }
    function callMethod(idx, method, args) {
      lua.lua_getfield(L, idx, to_luastring(method));
      if (!lua.lua_isfunction(L, -1)) { lua.lua_pop(L, 1); return null; }
      for (const a of (args || [])) {
        if (a && typeof a === 'object') {
          lua.lua_newtable(L);
          lua.lua_pushstring(L, to_luastring('x')); lua.lua_pushnumber(L, a.x || 0); lua.lua_settable(L, -3);
          lua.lua_pushstring(L, to_luastring('y')); lua.lua_pushnumber(L, a.y || 0); lua.lua_settable(L, -3);
        } else if (typeof a === 'number') lua.lua_pushnumber(L, a);
        else if (typeof a === 'boolean') lua.lua_pushboolean(L, a);
        else if (typeof a === 'string') lua.lua_pushstring(L, to_luastring(a));
        else lua.lua_pushnil(L);
      }
      const st = lua.lua_pcall(L, (args || []).length, 1, 0);
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'touch error';
        lua.lua_pop(L, 1);
        console.error('[LuaTouchRouter]', method, msg);
        return null;
      }
      const t = lua.lua_type(L, -1);
      let v;
      if (t === lua.LUA_TBOOLEAN) v = lua.lua_toboolean(L, -1) === true;
      else if (t === lua.LUA_TNUMBER) v = lua.lua_tonumber(L, -1);
      lua.lua_pop(L, 1);
      return v;
    }
    function toStage(e) {
      const r = stage.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * 640 / (r.width || 640),
        y: 1138 - (e.clientY - r.top) * 1138 / (r.height || 1138)
      };
    }
    function uidFromTarget(target) {
      if (!target || target === stage) return 0;
      const el = target.closest ? target.closest('.lua-csb-node') : null;
      return el && el.dataset && el.dataset.uid ? Number(el.dataset.uid) : 0;
    }
    // 沿 DOM 祖先链找到可滚动的 ScrollView / ListView / TableView
    function scrollAncestor(target, dir) {
      let el = target && target.closest ? target.closest('.lua-csb-node') : null;
      while (el && el !== stage) {
        const uid = Number(el.dataset.uid || 0);
        if (uid) {
          const idx = pushNodeByUid(uid);
          const cls = field(idx, 'class') || '';
          const touch = field(idx, 'touchEnabled');
          const innerW = Number(field(idx, '__innerW') || 0);
          const innerH = Number(field(idx, '__innerH') || 0);
          const w = Number(field(idx, 'width') || 0);
          const h = Number(field(idx, 'height') || 0);
          lua.lua_pop(L, 1);
          if ((cls === 'ScrollView' || cls === 'ListView' || cls === 'PageView' || cls === 'TableView')
              && touch !== false && (Math.abs(innerH - h) > 2 || Math.abs(innerW - w) > 2)) {
            return { uid, cls, w, h, innerW, innerH };
          }
        }
        el = el.parentNode;
      }
      return null;
    }
    // 透明容器或 elementFromPoint 落空时，按原版 ScrollView 矩形几何命中（舞台左下原点）
    function findScrollViewAt(p) {
      const sr = stage.getBoundingClientRect();
      for (const [uid, el] of doms) {
        if (!el.isConnected) continue;
        const idx = pushNodeByUid(uid);
        const cls = field(idx, 'class') || '';
        const innerH = Number(field(idx, '__innerH') || 0);
        const innerW = Number(field(idx, '__innerW') || 0);
        const w = Number(field(idx, 'width') || 0);
        const h = Number(field(idx, 'height') || 0);
        lua.lua_pop(L, 1);
        if ((cls !== 'ScrollView' && cls !== 'ListView' && cls !== 'TableView') ||
            !(innerH > h + 2 || innerW > w + 2)) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const left = (r.left - sr.left) * 640 / (sr.width || 640);
        const right = (r.right - sr.left) * 640 / (sr.width || 640);
        const bottom = 1138 - (r.bottom - sr.top) * 1138 / (sr.height || 1138);
        const top = 1138 - (r.top - sr.top) * 1138 / (sr.height || 1138);
        if (p.x >= left && p.x <= right && p.y >= bottom && p.y <= top) {
          return { uid, cls, w, h, innerW, innerH };
        }
      }
      return null;
    }
    function applyScroll(scroll, dx, dy) {
      const top = lua.lua_gettop(L);
      const idx = pushNodeByUid(scroll.uid);
      const curX = Number(field(idx, '__offsetX') || 0);
      const curY = Number(field(idx, '__offsetY') || 0);
      const dir = Number(field(idx, '__direction') || 1);
      const minX = Math.min(0, scroll.w - scroll.innerW);
      const minY = Math.min(0, scroll.h - scroll.innerH);
      let nx = curX, ny = curY;
      if ((dir === 1 || dir === 3) && scroll.innerH > scroll.h) ny = Math.max(minY, Math.min(0, curY + dy));
      if ((dir === 2 || dir === 3) && scroll.innerW > scroll.w) nx = Math.max(minX, Math.min(0, curX + dx));
      lua.lua_pop(L, 1); // idx
      // 通过 doString 调用原版 setter，避免 JS 回调内嵌套 lua_call 触发 Fengari JS 栈溢出
      rt.doString('local n = __orig_dom_refs[' + scroll.uid + ']; ' +
        'if n and n.setContentOffset then n:setContentOffset({x=' + nx + ',y=' + ny + '}) end');
      // 直接更新原版 ScrollView 内容层，避免事件深层触发 Lua 栈操作
      const el = doms.get(scroll.uid);
      if (el && el.__scrollContent) {
        // Cocos offsetY 为负表示内容顶部对齐；CSS 内容层以 bottom:0 为基准，需取反
        el.__scrollContent.style.transform = (nx || ny) ? 'translate(' + nx + 'px,' + (-ny) + 'px)' : '';
      }
      queueMicrotask(() => { try { bridge.syncByUid(scroll.uid); } catch (e) {} });
      if (lua.lua_gettop(L) !== top) {
        console.error('[LuaTouchRouter] stack leak', lua.lua_gettop(L) - top);
        lua.lua_settop(L, top);
      }
    }
    // 一次 Lua 执行完成全部监听器派发：避免 JS 指针回调内嵌套 lua_pcall 触发 Fengari 栈溢出
    function dispatchTouch(eventType, point, start, onlyBegan, prevFlags) {
      const code =
        'local p, s = __orig_touch_point, __orig_touch_start; ' +
        'p.x, p.y = ' + point.x + ', ' + point.y + '; ' +
        's.x, s.y = ' + (start || point).x + ', ' + (start || point).y + '; ' +
        'local t = __orig_touch_obj; local e = __orig_touch_event; ' +
        'local out = {}; ' +
        'for i = 1, #__orig_touch_listeners do ' +
        '  local ok = ' + (onlyBegan ? 'true' : '(prev[i] ~= "0")') + '; ' +
        '  local h = type(__orig_touch_listeners[i]) == "table" and rawget(__orig_touch_listeners[i], "__handlers"); ' +
        '  local fn = ok and type(h) == "table" and h[' + eventType + ']; ' +
        '  if fn then out[i] = (fn(t, e) ~= false) and "1" or "0" else out[i] = "1" end; ' +
        'end; return table.concat(out, ",")';
      const prev = prevFlags || [];
      const prevInit = prev.map((v, i) => '[' + (i + 1) + ']="' + (v ? '1' : '0') + '"').join(',');
      const r = rt.doString('local prev = {' + prevInit + '}; ' + code);
      if (!r.ok) console.error('[LuaTouchRouter dispatch]', r.error);
      const s = r.ok ? String(r.value || '') : '';
      return s ? s.split(',').map(v => v === '1') : [];
    }

    let active = null;
    stage.style.touchAction = 'none';
    // 在 window 捕获阶段监听：即使滚动/同步导致 DOM 节点重排，拖拽流也不会中断
    global.addEventListener('pointerdown', (e) => {
      if (e.target && e.target.id === 'debug-errors') return;
      const top0 = lua.lua_gettop(L);
      try { onDown(e); } finally { lua.lua_settop(L, top0); }
    }, true);
    function onDown(e) {
      const p = toStage(e);
      // stage 自身透明命中时，按屏幕坐标找最上层原版节点，保证透明区域也能拖动 ScrollView
      const target = (e.target === stage && stage.ownerDocument.elementFromPoint)
        ? (stage.ownerDocument.elementFromPoint(e.clientX, e.clientY) || stage)
        : e.target;
      const uid = uidFromTarget(target);
      const scroll = scrollAncestor(target, null) || findScrollViewAt(p);
      active = { p, start: p, uid, target, scroll, moved: false, began: [] };
      active.began = dispatchTouch(H[0], p, p, true); // EVENT_TOUCH_BEGAN
      if (uid) {
        const idx = pushNodeByUid(uid);
        callMethod(idx, 'setHighlighted', [true]);
        lua.lua_pop(L, 1);
      }
    }

    global.addEventListener('pointermove', (e) => {
      const top0 = lua.lua_gettop(L);
      try { onMove(e); } finally { lua.lua_settop(L, top0); }
    }, true);
    function onMove(e) {
      if (!active) return;
      const p = toStage(e);
      const dx = p.x - active.p.x, dy = p.y - active.p.y;
      if (Math.abs(p.x - active.start.x) > 6 || Math.abs(p.y - active.start.y) > 6) active.moved = true;
      active.p = p;
      if (active.scroll && active.moved) {
        try { applyScroll(active.scroll, dx, dy); }
        catch (err) { console.error('[LuaTouchRouter applyScroll]', err && err.stack || err); }
      }
      try { dispatchTouch(H[1], p, active.start, false, active.began); } // EVENT_TOUCH_MOVED
      catch (err) { console.error('[LuaTouchRouter move]', err && err.stack || err); }
      if (active.moved && e.cancelable) e.preventDefault();
    }

    function finish(e, cancelled) {
      const top0 = lua.lua_gettop(L);
      try { onFinish(e, cancelled); } finally { lua.lua_settop(L, top0); }
    }
    function onFinish(e, cancelled) {
      if (!active) return;
      const p = toStage(e);
      const a = active;
      active = null;
      if (a.scroll && a.moved) applyScroll(a.scroll, 0, 0);
      dispatchTouch(cancelled ? H[3] : H[2], p, a.start, false, a.began);
      if (a.uid) {
        const idx = pushNodeByUid(a.uid);
        callMethod(idx, 'setHighlighted', [false]);
        if (!a.moved && !cancelled) {
          const evtType = WIDGET_ENDED;
          const tl = lua.lua_getfield(L, idx, to_luastring('touchListener'));
          if (lua.lua_isfunction(L, -1)) {
            lua.lua_pushvalue(L, idx);
            lua.lua_pushnumber(L, evtType);
            lua.lua_pushboolean(L, false);
            if (lua.lua_pcall(L, 3, 0, 0) !== lua.LUA_OK) {
              console.error('[LuaTouchRouter widget]', lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'touch error');
              lua.lua_pop(L, 1);
            }
          } else lua.lua_pop(L, 1);
        }
        lua.lua_pop(L, 1);
      }
      if (a.moved && a.scroll) bridge.syncByUid(a.scroll.uid);
      // 拖拽结束后吞掉原生 click，避免误触按钮
      if (a.moved) {
        const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        stage.addEventListener('click', swallow, true);
        setTimeout(() => stage.removeEventListener('click', swallow, true), 60);
      }
    }
    global.addEventListener('pointerup', (e) => finish(e, false), true);
    global.addEventListener('pointercancel', (e) => finish(e, true), true);
    return { setup, get active() { return active; } };
  }

  global.LuaTouchRouter = { attach, LUA_SETUP };
})(window);
