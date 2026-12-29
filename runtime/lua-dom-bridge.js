/* 原版 Lua 节点树 -> DOM 实时桥接（P2）
 * 不修改业务 Lua：只接管 runtime 暴露的 __orig_dom_sync / __orig_dom_register 两个钩子。
 * 原版 cc.Node 的 addChild / setPosition / setScale / setString / loadTexture 等操作
 * 都会实时同步为 640x1138 舞台上的真实 DOM 节点（Cocos 左下原点）。
 *
 * 遍历采用迭代队列 + Lua 注册表引用，C 栈深度恒定，不随 CSB 树深度增长。
 */
(function (global) {
  'use strict';
  function attach(rt, stage, opts) {
    opts = opts || {};
    const assetBase = opts.assetBase || '../assets/';
    const { lua, to_luastring, to_jsstring } = rt;
    const L = rt.L;
    const UID_KEY = {};
    const doms = new Map();
    const spines = new Map(); // uid -> { sig, ctrl, canvas }
    const imgSizes = new Map(); // url -> {w,h} 或等待回调数组
    function getImageSize(url, cb) {
      const hit = imgSizes.get(url);
      if (Array.isArray(hit)) { hit.push(cb); return; }
      if (hit && hit.w) return cb(hit);
      const waiters = [cb];
      imgSizes.set(url, waiters);
      const img = new Image();
      img.onload = () => {
        const sz = { w: img.naturalWidth, h: img.naturalHeight };
        imgSizes.set(url, sz);
        for (const fn of waiters) fn(sz);
      };
      img.onerror = () => { imgSizes.set(url, { w: 0, h: 0 }); for (const fn of waiters) fn({ w: 0, h: 0 }); };
      img.src = url;
    }
    global.__orig_dom_uid_key = UID_KEY;
    global.__orig_dom_doms = doms;
    let nextUid = 1;

    lua.lua_newtable(L);
    lua.lua_setglobal(L, to_luastring('__orig_dom_refs'));
    rt.doString('function __orig_dom_errmsg(e) ' +
      'if type(e) ~= "table" then return tostring(e) end ' +
      'local o = {} for k,v in pairs(e) do table.insert(o, tostring(k).."="..tostring(v)) end ' +
      'return table.concat(o, ", ") end');

    const abs = (idx) => lua.lua_absindex(L, idx);
    function field(idx, key) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring(key));
      const t = lua.lua_type(L, -1);
      let v;
      if (t === lua.LUA_TSTRING) v = to_jsstring(lua.lua_tolstring(L, -1));
      else if (t === lua.LUA_TNUMBER) v = lua.lua_tonumber(L, -1);
      else if (t === lua.LUA_TBOOLEAN) v = lua.lua_toboolean(L, -1) === true;
      lua.lua_pop(L, 1);
      return v;
    }
    function getUid(idx) {
      const a = abs(idx);
      lua.lua_pushlightuserdata(L, UID_KEY);
      lua.lua_rawget(L, a);
      const u = lua.lua_isnumber(L, -1) ? lua.lua_tonumber(L, -1) : 0;
      lua.lua_pop(L, 1);
      return u || 0;
    }
    function setUid(idx, u) {
      const a = abs(idx);
      lua.lua_pushlightuserdata(L, UID_KEY);
      lua.lua_pushnumber(L, u);
      lua.lua_rawset(L, a);
    }
    // 把 Lua 节点表登记到注册表，返回稳定 uid；后续通过 pushNode(uid) 单槽取回
    function refNode(idx) {
      const a = abs(idx);
      let uid = getUid(a);
      if (!uid) { uid = nextUid++; setUid(a, uid); }
      lua.lua_getglobal(L, to_luastring('__orig_dom_refs'));
      lua.lua_pushvalue(L, a);
      lua.lua_rawseti(L, -2, uid);
      lua.lua_pop(L, 1);
      return uid;
    }
    function pushNode(uid) {
      lua.lua_getglobal(L, to_luastring('__orig_dom_refs'));
      lua.lua_rawgeti(L, -1, uid);
      lua.lua_remove(L, -2);
      return abs(-1); // 调用方负责 lua_pop(L, 1)
    }
    function ensureEl(uid) {
      let el = doms.get(uid);
      if (!el) {
        el = document.createElement('div');
        el.className = 'lua-csb-node';
        el.dataset.uid = String(uid);
        doms.set(uid, el);
      }
      return el;
    }
    function attachToParent(idx, el) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring('parent'));
      const hasParent = lua.lua_istable(L, -1);
      const pIdx = hasParent ? abs(-1) : 0;
      let parentEl = hasParent ? doms.get(getUid(pIdx)) : stage;
      if (hasParent && !parentEl) {
        const pUid = refNode(pIdx);
        const pel = ensureEl(pUid);
        attachToParent(pIdx, pel);
        parentEl = pel;
      }
      lua.lua_pop(L, 1);
      if (!parentEl) parentEl = stage;
      if (el.parentNode !== parentEl) parentEl.appendChild(el);
    }
    // 动作/动画同步：原版 Lua 的 runAction 会在 el.__caLuaSnapshot 记录启动瞬间的节点字段。
    // 若随后 __orig_dom_sync 被 Lua setter/CallFunc 触发，字段未变时说明当前 transform/opacity
    // 由 CocosAction 逐帧插值驱动，必须用动作态覆盖 Lua 侧未更新的旧值，避免闪回首帧；
    // 一旦 Lua 显式改动 x/y/scale/rotation/alpha，则以 Lua 为准并解除动作视觉接管。
    function actionOwnsVisual(idx, el) {
      const CA = global.CocosAction;
      if (!CA || !el.__caLuaSnapshot) return false;
      const snap = el.__caLuaSnapshot;
      const x = Number(field(idx, 'x') || 0), y = Number(field(idx, 'y') || 0);
      let sx = field(idx, 'sx') == null ? 1 : Number(field(idx, 'sx'));
      let sy = field(idx, 'sy') == null ? 1 : Number(field(idx, 'sy'));
      if (!isFinite(sx) || sx <= 0) sx = 1;
      if (!isFinite(sy) || sy <= 0) sy = 1;
      const rot = Number(field(idx, 'rotation') || 0);
      const alpha = Number(field(idx, 'alpha') == null ? 255 : field(idx, 'alpha'));
      const changed = Math.abs(x - snap.x) > 1e-4 || Math.abs(y - snap.y) > 1e-4 ||
        Math.abs(sx - snap.sx) > 1e-4 || Math.abs(sy - snap.sy) > 1e-4 ||
        Math.abs(rot - snap.rot) > 1e-4 || Math.abs(alpha - snap.alpha) > 1e-4;
      if (changed) {
        // Lua setter 显式改动节点字段：本帧以 Lua 为准，但动作继续运行（Cocos 语义）
        el.__caLuaSnapshot = { x, y, sx, sy, rot, alpha };
        return false;
      }
      return true;
    }
    function setStyle(el, key, val) {
      if (!el.__style) el.__style = {};
      if (el.__style[key] === val) return;
      el.__style[key] = val;
      el.style[key] = val;
    }
    function syncNode(uid, el, idx) {
      const a = abs(idx);
      attachToParent(a, el);

      const x = Number(field(a, 'x') || 0), y = Number(field(a, 'y') || 0);
      const w = Number(field(a, 'width') || 0), h = Number(field(a, 'height') || 0);
      const ax = Number(field(a, 'ax') || 0), ay = Number(field(a, 'ay') || 0);
      let sx = field(a, 'sx') == null ? 1 : Number(field(a, 'sx'));
      let sy = field(a, 'sy') == null ? 1 : Number(field(a, 'sy'));
      const rot = Number(field(a, 'rotation') || 0);
      const alpha = Number(field(a, 'alpha') == null ? 255 : field(a, 'alpha'));
      const visible = field(a, 'visible');
      const name = field(a, 'name') || '';
      const cls = field(a, 'class') || 'Node';
      const texture = field(a, 'texture') || '';
      const text = field(a, 'text') || '';
      const fontSize = Number(field(a, 'fontSize') || 20);
      const z = Number(field(a, 'z') || 0);
      // 增量签名：Lua 字段未变时跳过重复样式写入，既消除 O(n^2) 构造开销，
      // 也避免全树重同步覆盖 CocosAction 逐帧写入的 transform。
      const sig = [x, y, w, h, ax, ay, sx, sy, rot, alpha, visible, name, cls,
        texture, text, fontSize, z, field(a, 'spineName'), field(a, 'spineAni'),
        field(a, 'spineLoop'), field(a, 'spineTimeScale'), field(a, 'spineScale'),
        el.__luaClickUid].join('|');
      if (el.__nodeSig === sig) return;
      el.__nodeSig = sig;

      el.dataset.csbName = name;
      el.dataset.csbClass = cls;
      el.dataset.z = String(z);
      setStyle(el, 'zIndex', String(z));
      setStyle(el, 'position', 'absolute');
      setStyle(el, 'left', (x - ax * w) + 'px');
      setStyle(el, 'bottom', (y - ay * h) + 'px');
      if (w) setStyle(el, 'width', w + 'px');
      if (h) setStyle(el, 'height', h + 'px');
      const owned = actionOwnsVisual(a, el);
      setStyle(el, 'display', visible === false ? 'none' : '');
      setStyle(el, 'transformOrigin', (ax * 100) + '% ' + ((1 - ay) * 100) + '%');
      if (!owned) {
        setStyle(el, 'opacity', (alpha / 255).toFixed(3));
        if (!isFinite(sx) || sx <= 0) sx = 1;
        if (!isFinite(sy) || sy <= 0) sy = 1;
        // 仅在确有缩放/旋转时设置 transform，避免无谓创建 stacking context 破坏 z-order
        setStyle(el, 'transform', (sx !== 1 || sy !== 1 || rot)
          ? 'scale(' + sx + ',' + sy + ')' + (rot ? ' rotate(' + rot + 'deg)' : '') : '');
      }
      if (texture) {
        const url = assetBase + String(texture).replace(/^\/+/, '');
        el.__texUrl = url;
        setStyle(el, 'backgroundImage', 'url("' + url + '")');
        setStyle(el, 'backgroundRepeat', 'no-repeat');
        if (w || h) {
          setStyle(el, 'backgroundSize', '100% 100%');
        } else {
          // cc.Sprite:create(path) 无显式尺寸：按原图自然像素大小渲染，再按锚点定位
          setStyle(el, 'backgroundSize', 'auto');
          setStyle(el, 'width', '');
          setStyle(el, 'height', '');
          setStyle(el, 'left', x + 'px');
          setStyle(el, 'bottom', y + 'px');
          getImageSize(url, (sz) => {
            if (el.__texUrl !== url || !sz.w) return;
            const ew = sz.w, eh = sz.h;
            setStyle(el, 'width', ew + 'px');
            setStyle(el, 'height', eh + 'px');
            setStyle(el, 'left', (x - ax * ew) + 'px');
            setStyle(el, 'bottom', (y - ay * eh) + 'px');
            setStyle(el, 'backgroundSize', '100% 100%');
            setStyle(el, 'transformOrigin', (ax * 100) + '% ' + ((1 - ay) * 100) + '%');
          });
        }
      } else {
        el.__texUrl = '';
      }
      if (text) {
        if (!el.__textEl) {
          el.__textEl = document.createElement('span');
          el.__textEl.className = 'lua-csb-text';
          el.appendChild(el.__textEl);
        }
        el.__textEl.textContent = text;
        el.__textEl.style.fontSize = fontSize + 'px';
        el.__textEl.style.color = '#fff';
      }
      const spineName = field(a, 'spineName') || '';
      if (spineName && global.Spine21Player) syncSpine(uid, el, a, spineName, w, h);
    }
    function syncSpine(uid, el, idx, spineName, w, h) {
      let cv = el.__spineCanvas;
      if (!cv) {
        cv = document.createElement('canvas');
        cv.className = 'lua-spine-canvas';
        cv.style.position = 'absolute';
        cv.style.left = '0px';
        cv.style.bottom = '0px';
        cv.style.pointerEvents = 'none';
        el.appendChild(cv);
        el.__spineCanvas = cv;
      }
      const cw = Math.max(1, Math.min(1280, Math.round(w || 640)));
      const ch = Math.max(1, Math.min(1600, Math.round(h || 1138)));
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      const anim = field(idx, 'spineAni') || '';
      const loop = field(idx, 'spineLoop') !== false;
      const timeScale = field(idx, 'spineTimeScale');
      const canvasScale = Number(field(idx, 'spineScale') || 1);
      const sig = spineName + '|' + cw + 'x' + ch + '|' + canvasScale;
      let rec = spines.get(uid);
      if (!rec || rec.sig !== sig) {
        if (rec && rec.ctrl) rec.ctrl.stop();
        rec = { sig, canvas: cv, ctrl: null, anim, loop, scale: timeScale };
        spines.set(uid, rec);
        Spine21Player.attach(cv, spineName, {
          width: cw, height: ch, animation: anim || null, loop, once: !loop,
          canvasScale
        }).then(h => {
          if (spines.get(uid) !== rec) { h.stop(); return; }
          rec.ctrl = h;
          // 异步加载期间 Lua 可能已 setAnimation，加载完成后补用最新状态
          if (rec.anim !== anim || rec.loop !== loop) h.setAnimation(rec.anim || null, rec.loop);
          if (rec.scale != null) h.setTimeScale(rec.scale);
        }).catch(() => {});
      } else if (rec.ctrl) {
        if (rec.anim !== anim || rec.loop !== loop) {
          rec.ctrl.setAnimation(anim || null, loop);
          rec.anim = anim; rec.loop = loop;
        }
        if (rec.scale !== timeScale && timeScale != null) { rec.ctrl.setTimeScale(timeScale); rec.scale = timeScale; }
      } else {
        rec.anim = anim; rec.loop = loop;
      }
    }
    function collectChildren(idx, el) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring('children'));
      if (!lua.lua_istable(L, -1)) { lua.lua_pop(L, 1); return []; }
      const t = abs(-1);
      const items = [];
      // Fengari 的 lua_next 对数组键顺序不保证（实测逆序），
      // 必须按 1..n 索引读取以与 Cocos 的 ipairs 绘制序一致。
      const len = lua.lua_rawlen(L, t);
      for (let i = 1; i <= len; i++) {
        lua.lua_rawgeti(L, t, i);
        if (lua.lua_istable(L, -1)) {
          const z = Number(field(-1, 'z') || 0);
          const cUid = refNode(-1);
          items.push({ z, i: i - 1, uid: cUid });
        }
        lua.lua_pop(L, 1);
      }
      lua.lua_pop(L, 1); // children 表
      // Cocos 同 z-order 按加入顺序绘制（后加在上）；z 变化或子树重建时重排 DOM
      items.sort((x, y) => x.z - y.z || x.i - y.i);
      const sig = items.map(it => it.uid + ':' + it.z + ':' + it.i).join(',');
      if (el.__childSig !== sig) {
        items.forEach(it => el.appendChild(ensureEl(it.uid)));
        el.__childSig = sig;
      }
      return items;
    }
    function sync(idx) {
      const rootUid = refNode(idx);
      const stack = [rootUid];
      while (stack.length) {
        const uid = stack.pop();
        const nodeIdx = pushNode(uid);
        try {
          const el = ensureEl(uid);
          syncNode(uid, el, nodeIdx);
          // 原版 addClickEventListenerEx / addTouchEventListener 把回调存在节点字段上
          lua.lua_getfield(L, nodeIdx, to_luastring('clickListener'));
          const clickable = lua.lua_isfunction(L, -1);
          lua.lua_pop(L, 1);
          if (clickable) {
            el.__luaClickUid = uid;
            el.dataset.luaClick = '1';
            el.style.cursor = 'pointer';
            el.style.pointerEvents = 'auto';
          } else {
            el.__luaClickUid = 0;
            delete el.dataset.luaClick;
            // 透明容器不拦截下层原版按钮点击（Cocos 中仅 Widget 响应触摸）
            el.style.pointerEvents = 'none';
          }
          const kids = collectChildren(nodeIdx, el);
          for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i].uid);
        } finally {
          lua.lua_pop(L, 1); // 弹出 pushNode 的节点
        }
      }
    }
    function syncByUid(uid) {
      const idx = pushNode(uid);
      try { sync(idx); } finally { lua.lua_pop(L, 1); }
    }
    // 点击真实 DOM 节点 -> 调用原版 Lua 的 clickListener(sender) -> 重同步子树
    stage.addEventListener('click', (e) => {
      let el = e.target;
      while (el && el !== stage && !el.__luaClickUid) el = el.parentNode;
      if (!el || !el.__luaClickUid) return;
      const uid = el.__luaClickUid;
      const nodeIdx = pushNode(uid);
      lua.lua_getfield(L, nodeIdx, to_luastring('clickListener'));
      if (lua.lua_isfunction(L, -1)) {
        lua.lua_pushvalue(L, nodeIdx); // sender
        const st = lua.lua_pcall(L, 1, 0, 0);
        if (st !== lua.LUA_OK) {
          lua.lua_getglobal(L, to_luastring('__orig_dom_errmsg'));
          lua.lua_pushvalue(L, -2);
          lua.lua_call(L, 1, 1);
          const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'lua click error';
          lua.lua_pop(L, 2); // errmsg 结果与原始错误对象
          lua.lua_pop(L, 1);
          console.error('[LuaDomBridge click]', msg);
        }
      } else {
        lua.lua_pop(L, 1);
      }
      lua.lua_pop(L, 1); // pushNode 的节点
      try { syncByUid(uid); } catch (err) { console.error('[LuaDomBridge]', err.stack || err); }
    });
    // Lua setter 高频调用：合并到同一 microtask 内做一次全树同步，
    // 避免构造阶段 O(setter × nodes) 重排，同时保证 DOM 始终反映原版 Lua 最新状态。
    let dirty = false, scheduled = false;
    function scheduleSync() {
      dirty = true;
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!dirty) return;
        dirty = false;
        try { syncScene(); } catch (e) { console.error('[LuaDomBridge]', e.stack || e); }
      });
    }
    // 同步语义：setter/runAction 触发时立即同步参数 1 子树，保证 CocosAction 与 DOM 同帧
    const cb = (L) => { try { sync(1); } catch (e) { console.error('[LuaDomBridge]', e.stack || e); } return 0; };
    const regCb = (L) => { try { sync(1); } catch (e) { console.error('[LuaDomBridge register]', e.stack || e); } return 0; };
    lua.lua_pushcfunction(L, cb);
    lua.lua_setglobal(L, to_luastring('__orig_dom_sync'));
    lua.lua_pushcfunction(L, regCb);
    lua.lua_setglobal(L, to_luastring('__orig_dom_register'));
    function syncScene() {
      lua.lua_getglobal(L, to_luastring('__orig_dom_root'));
      if (lua.lua_isnil(L, -1)) { lua.lua_pop(L, 1); return; }
      const idx = abs(-1);
      try { sync(idx); } finally { lua.lua_pop(L, 1); }
    }
    const sceneCb = () => {
      try {
        clear();
        // 第一参数为原版 Scene：登记为全树同步根，不依赖 C 栈布局
        lua.lua_pushvalue(L, 1);
        lua.lua_setglobal(L, to_luastring('__orig_dom_root'));
        syncScene();
        if (opts.onSceneChange) opts.onSceneChange();
      } catch (e) { console.error('[LuaDomBridge scene]', e.stack || e); }
      return 0;
    };
    lua.lua_pushcfunction(L, sceneCb);
    lua.lua_setglobal(L, to_luastring('__orig_scene_changed'));
    // 切换原版场景时清空旧 DOM 与 Lua 引用表，避免跨场景节点串扰
    function clear() {
      for (const rec of spines.values()) if (rec.ctrl) rec.ctrl.stop();
      spines.clear();
      doms.clear();
      stage.innerHTML = '';
      lua.lua_newtable(L);
      lua.lua_setglobal(L, to_luastring('__orig_dom_refs'));
    }
    return { doms, stage, sync, syncScene, clear, spines };
  }
  global.LuaDomBridge = { attach };
})(window);
