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
    // 已从 Lua 树显式移除（removeChild/dropSubtree）的 uid：不再因后续 setter/动作重同步重新挂回 stage，
    // 但独立构造尚无父节点的根层（如测试里 MainCityLayer.new()）仍可挂到 stage
    const detached = new Set();
    // uid -> el 的退役表：Lua 节点表在 clear()/drop 后仍持有原 uid，重新同步时必须复用同一个
    // DOM 元素，否则 CocosAction 句柄（以及 __caState/__caLuaSnapshot）绑在旧元素上，节点重挂后动作丢失
    const retired = new Map();
    function forgetEl(uid, el) {
      if (el) retired.set(uid, el);
      doms.delete(uid);
    }
    const spines = new Map(); // uid -> { sig, ctrl, canvas }
    const imgSizes = new Map(); // url -> {w,h} 或等待回调数组
    // 原版 BMFont（newui/text/glyph/*.fnt + .png 页图）解析与渲染：TextBMFont 与 Label:createWithBMFont 使用
    const bmFonts = new Map();
    function parseBmFont(txt, baseDir) {
      const f = { lineHeight: 0, base: 0, scaleW: 0, scaleH: 0, pages: [], chars: new Map(), space: 0 };
      for (const line of String(txt).split(/\r?\n/)) {
        const t = line.trim();
        if (t.startsWith('common ')) {
          const m = /lineHeight=(-?\d+)/.exec(t); if (m) f.lineHeight = +m[1];
          const b = /base=(-?\d+)/.exec(t); if (b) f.base = +b[1];
          const sw = /scaleW=(\d+)/.exec(t); if (sw) f.scaleW = +sw[1];
          const sh = /scaleH=(\d+)/.exec(t); if (sh) f.scaleH = +sh[1];
        } else if (t.startsWith('page ')) {
          const id = /id=(\d+)/.exec(t), file = /file="([^"]+)"/.exec(t);
          if (file) f.pages[id ? +id[1] : 0] = baseDir + file[1];
        } else if (t.startsWith('char ')) {
          const g = {};
          for (const k of ['id', 'x', 'y', 'width', 'height', 'xoffset', 'yoffset', 'xadvance', 'page']) {
            const m = new RegExp('(?:^|\\s)' + k + '=(-?\\d+)').exec(t);
            if (m) g[k] = +m[1];
          }
          if (g.id != null) f.chars.set(g.id, g);
        }
      }
      return f;
    }
    function loadBmFont(fontRes) {
      const key = String(fontRes || '').replace(/^\/+/, '');
      if (bmFonts.has(key)) return bmFonts.get(key);
      let f = null;
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', assetBase + key, false);
        xhr.send(null);
        if (xhr.responseText) f = parseBmFont(xhr.responseText, assetBase + key.replace(/[^/]+$/, ''));
      } catch (_) { f = null; }
      bmFonts.set(key, f);
      return f;
    }
    function paintBmFont(el, text, fontRes, elH) {
      const f = loadBmFont(fontRes);
      if (!f || !f.chars.size) return false;
      let box = el.__bmEl;
      if (!box) {
        box = document.createElement('div');
        box.className = 'lua-bmfont';
        box.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;overflow:visible;';
        el.appendChild(box);
        el.__bmEl = box;
      }
      const lineTop = Math.max(0, (Number(elH) || f.lineHeight) - f.lineHeight);
      let penX = 0;
      const parts = [];
      for (const ch of Array.from(String(text))) {
        const cp = ch.codePointAt(0);
        const g = f.chars.get(cp);
        if (!g) { if (cp <= 32) penX += Math.round((f.lineHeight || 20) * 0.4); continue; }
        const page = f.pages[g.page || 0] || f.pages[0] || '';
        parts.push('<div style="position:absolute;left:' + (penX + (g.xoffset || 0)) + 'px;top:' + (lineTop + (g.yoffset || 0)) +
          'px;width:' + g.width + 'px;height:' + g.height + 'px;background:url(&quot;' + page + '&quot;) -' + g.x + 'px -' + g.y +
          'px no-repeat;background-size:' + f.scaleW + 'px ' + f.scaleH + 'px;"></div>');
        penX += g.xadvance || g.width;
      }
      box.innerHTML = parts.join('');
      box.__sig = text + '|' + fontRes + '|' + elH;
      return true;
    }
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
    // cc.c3b / cc.c4b 颜色表 -> [r,g,b]
    function colorField(idx, key) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring(key));
      if (lua.lua_type(L, -1) !== lua.LUA_TTABLE) { lua.lua_pop(L, 1); return null; }
      const r = field(-1, 'r'), g = field(-1, 'g'), b = field(-1, 'b');
      lua.lua_pop(L, 1);
      return (r != null && g != null && b != null) ? [r, g, b] : null;
    }
    const frameImages = new Map();
    function getFrameImage(url, cb) {
      const hit = frameImages.get(url);
      if (hit instanceof HTMLImageElement) { cb(hit); return; }
      if (Array.isArray(hit)) { hit.push(cb); return; }
      const waiters = [cb];
      frameImages.set(url, waiters);
      const img = new Image();
      img.onload = () => { frameImages.set(url, img); waiters.forEach(fn => fn(img)); };
      img.onerror = () => { frameImages.set(url, null); waiters.forEach(fn => fn(null)); };
      img.src = url;
    }
    function clearFrameCanvas(el) {
      if (el.__frameCanvas) { el.__frameCanvas.remove(); el.__frameCanvas = null; }
      el.__frameKey = '';
    }
    function paintRotatedFrame(el, f, ew, eh, url, dx, dy, dw, dh) {
      let cv = el.__frameCanvas;
      if (!cv) {
        cv = document.createElement('canvas');
        cv.className = 'lua-frame-canvas';
        cv.style.cssText = 'position:absolute;left:0;bottom:0;pointer-events:none;';
        el.appendChild(cv);
        el.__frameCanvas = cv;
      }
      const key = [url, f.x, f.y, f.w, f.h, ew, eh, dx, dy, dw, dh].join('|');
      if (el.__frameKey === key) return;
      el.__frameKey = key;
      cv.width = Math.max(1, Math.round(ew)); cv.height = Math.max(1, Math.round(eh));
      setBg(el, 'backgroundImage', 'none');
      getFrameImage(url, (img) => {
        if (!img || el.__frameKey !== key) return;
        const ctx = cv.getContext('2d');
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        // Cocos 中 canvas y 向下，dy 为从顶部算的 sourceColorRect.y
        ctx.translate(dx, dy + dh);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(img, f.x, f.y, f.w, f.h, 0, 0, dh, dw);
        ctx.restore();
      });
    }
    function capInfo(idx) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring('capInsets'));
      if (!lua.lua_istable(L, -1)) { lua.lua_pop(L, 1); return null; }
      const t = abs(-1);
      const c = {
        x: Number(field(t, 'x') || 0), y: Number(field(t, 'y') || 0),
        w: Number(field(t, 'w') || 0), h: Number(field(t, 'h') || 0)
      };
      lua.lua_pop(L, 1);
      return (c.x || c.y || c.w || c.h) ? c : null;
    }
    function paintScale9(el, url, cap) {
      const m = global.IMAGE_SIZE_MANIFEST || {};
      const rel = String(url).replace(/^\/+/, '').replace(/^assets\//, '');
      const hit = m[rel] || m['assets/' + rel] || [0, 0];
      const sw = hit[0] || 100, sh = hit[1] || 100;
      const top = Math.max(0, Math.min(cap.y, Math.floor(sh / 2)));
      const bottom = Math.max(0, Math.min(cap.h, Math.floor(sh / 2)));
      const left = Math.max(0, Math.min(cap.x, Math.floor(sw / 2)));
      const right = Math.max(0, Math.min(cap.w, Math.floor(sw / 2)));
      const bw = top + 'px ' + right + 'px ' + bottom + 'px ' + left + 'px';
      el.__scale9 = true;
      el.classList.add('lua-scale9');
      setBg(el, 'backgroundImage', 'none');
      el.style.setProperty('--s9-border', bw);
      el.style.setProperty('--s9-src', 'url("' + url + '")');
      el.style.setProperty('--s9-slice', top + ' ' + right + ' ' + bottom + ' ' + left + ' fill');
    }
    function clearScale9(el) {
      if (!el.__scale9) return;
      el.__scale9 = false;
      el.classList.remove('lua-scale9');
      // 自定义属性会沿 DOM 继承：必须显式复位，否则子节点的 ::before 会继承父节点的九宫格贴图
      el.style.setProperty('--s9-border', '0');
      el.style.setProperty('--s9-src', 'none');
      el.style.setProperty('--s9-slice', '0');
    }
    function frameInfo(idx) {
      const a = abs(idx);
      lua.lua_getfield(L, a, to_luastring('frame'));
      if (!lua.lua_istable(L, -1)) { lua.lua_pop(L, 1); return null; }
      const t = abs(-1);
      const f = {
        frameName: field(t, 'frameName') || '', url: field(t, 'url') || '',
        x: Number(field(t, 'x') || 0), y: Number(field(t, 'y') || 0),
        w: Number(field(t, 'w') || 0), h: Number(field(t, 'h') || 0),
        rotated: field(t, 'rotated') === true,
        sx: Number(field(t, 'sx') || 0), sy: Number(field(t, 'sy') || 0),
        sw: Number(field(t, 'sw') || 0), sh: Number(field(t, 'sh') || 0),
        atlasW: Number(field(t, 'atlasW') || 0), atlasH: Number(field(t, 'atlasH') || 0)
      };
      lua.lua_pop(L, 1);
      return f.url ? f : null;
    }
    function getUid(idx) {
      const a = abs(idx);
      if (lua.lua_type(L, a) !== lua.LUA_TTABLE) return 0;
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
      if (lua.lua_type(L, a) !== lua.LUA_TTABLE) return 0;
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
        el = retired.get(uid);
        if (el) retired.delete(uid);
        else {
          el = document.createElement('div');
          el.className = 'lua-csb-node';
          el.dataset.uid = String(uid);
        }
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
      const uidHere = getUid(a);
      if (!hasParent) {
        // 仅当前场景根挂到 stage；脱离 Lua 树的孤儿节点（已 removeChild / 未 addChild）不渲染，
        // 否则被 drop 后又因 setter/动作重同步的旧节点（如 Effect_main_city 夜景宫殿）会重新挂到
        // stage 顶层，盖住主城入口与「大圣有礼」横幅。
        if (field(a, '__orig_dom_scene_root') !== true && (!uidHere || detached.has(uidHere))) {
          if (el.parentNode) el.parentNode.removeChild(el);
          lua.lua_pop(L, 1);
          return;
        }
      }
      else if (uidHere) detached.delete(uidHere);
      lua.lua_pop(L, 1);
      if (!parentEl) parentEl = stage;
      parentEl = parentEl.__scrollContent || parentEl.__clipInner || parentEl;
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
      const al = field(idx, 'opacity') != null ? field(idx, 'opacity') : field(idx, 'alpha');
      const alpha = Number(al == null ? 255 : al);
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
    // 节点自身纹理两种承载方式：
    //  - 普通节点（el.__bgVar 为 false）：内联 background-* 直接渲染（既有验收/探针按该约定读贴图）；
    //  - 需要 ::before 的节点（有负 zOrder 子节点，或自身视觉不透明度与 CSS 级联值不同）：
    //    纹理写入 --node-bg* 由 ::before 承载，配合 --node-bg-op 单独补偿自身视觉透明度，
    //    避免 CSS opacity 整组压暗未开启 cascadeOpacity 的子节点。
    // CSS 自定义属性沿 DOM 继承，两种模式下都要在节点上显式写回本节点的值，防止继承父节点纹理。
    function setBg(el, key, val) {
      const map = { backgroundImage: '--node-bg', backgroundSize: '--node-bg-size',
        backgroundPosition: '--node-bg-pos' };
      const prop = map[key];
      if (!prop) { setStyle(el, key, val); return; }
      if (!el.__bgVar) {
        // 从 __bgVar 模式切回内联时 __style 缓存可能与已清空的内联样式不一致，必须比对真实内联值
        if (el.style[key] !== val) { el.__style[key] = val; el.style[key] = val; }
        el.style.setProperty(prop, val);
        return;
      }
      if (el.style.backgroundImage) el.style.backgroundImage = '';
      if (el.__style[key] === val && el.style.getPropertyValue(prop) === val) return;
      el.__style[key] = val;
      el.style.setProperty(prop, val);
    }
    function syncNode(uid, el, idx) {
      const a = abs(idx);
      attachToParent(a, el);

      const x = Number(field(a, 'x') || 0), y = Number(field(a, 'y') || 0);
      const w = Number(field(a, 'width') || 0), h = Number(field(a, 'height') || 0);
      const ax = Number(field(a, 'ax') || 0), ay = Number(field(a, 'ay') || 0);
      let sx = field(a, 'sx') == null ? 1 : Number(field(a, 'sx'));
      let sy = field(a, 'sy') == null ? 1 : Number(field(a, 'sy'));
      // 原版 setFlippedX/Y（EffectNode 镜像刀剑、MissionIslandMapNode flipX 等）：镜像等价于取反缩放
      const flipX = field(a, 'flipX') === true, flipY = field(a, 'flipY') === true;
      const rot = Number(field(a, 'rotation') || 0);
      const rotY = field(a, 'rotY') == null ? rot : Number(field(a, 'rotY'));
      const al = field(a, 'opacity') != null ? field(a, 'opacity') : field(a, 'alpha');
      const alpha = Number(al == null ? 255 : al);
      const visible = field(a, 'visible');
      const name = field(a, 'name') || '';
      const cls = field(a, 'class') || 'Node';
      const texture = field(a, 'texture') || '';
      const text = field(a, 'text') || '';
      const fontRes = field(a, 'font') || '';
      const fontSize = Number(field(a, 'fontSize') || 20);
      // 原版 cc.ClippingNode（TopRoleInfo 等圆形头像）：按 stencil 贴图 alpha 做 CSS mask 裁剪
      const isClip = cls === 'ClippingNode';
      const stTex = isClip ? String(field(a, 'stencilTex') || '') : '';
      const stX = isClip ? Number(field(a, 'stencilX') || 0) : 0, stY = isClip ? Number(field(a, 'stencilY') || 0) : 0;
      const stW = isClip ? Number(field(a, 'stencilW') || 0) : 0, stH = isClip ? Number(field(a, 'stencilH') || 0) : 0;
      const stAx = isClip ? Number(field(a, 'stencilAx') || 0) : 0, stAy = isClip ? Number(field(a, 'stencilAy') || 0) : 0;
      // 原版 cc.ProgressTimer（CommonCircleLoadingBar 环形进度等）：按 percentage 做径向/条形裁剪
      const isPT = cls === 'ProgressTimer';
      const ptPct = isPT ? Number(field(a, 'percentage') || 0) : 0;
      const ptType = isPT ? Number(field(a, 'progressType') == null ? 1 : field(a, 'progressType')) : 1;
      const ptRev = isPT && field(a, 'reverseDir') === true;
      // 原版 ccui.LoadingBar：percent 0..100 由 setPercent 写入（顶栏经验条等）
      const isLB = cls === 'LoadingBar';
      const lbPct = isLB ? Math.max(0, Math.min(100, Number(field(a, 'percent') == null ? 100 : field(a, 'percent')))) : 100;
      // 原版 ccui.RichText：分段富文本（文字颜色/字号/描边由 pushBackElement 写入 rtJson）
      const rtJson = cls === 'RichText' ? String(field(a, 'rtJson') || '') : '';
      const z = Number(field(a, 'z') || 0);
      // 增量签名：Lua 字段未变时跳过重复样式写入，既消除 O(n^2) 构造开销，
      // 也避免全树重同步覆盖 CocosAction 逐帧写入的 transform。
      const frame = frameInfo(a);
      const scale9 = field(a, 'scale9') === true;
      const cap = scale9 ? capInfo(a) : null;
      const sig = [x, y, w, h, ax, ay, sx, sy, flipX, flipY, rot, rotY, alpha, visible, name, cls,
        texture, text, fontRes, fontSize, z, colorField(a, 'textColor'), colorField(a, 'outlineColor'),
        field(a, 'outlineSize'), field(a, 'lineHeight'), field(a, 'textAuto'), field(a, 'hAlign'), stTex, stX, stY, stW, stH, stAx, stAy,
        ptPct, ptType, ptRev, lbPct, rtJson,
        field(a, 'spineName'), field(a, 'spineAni'),
        field(a, 'spineLoop'), field(a, 'spineTimeScale'), field(a, 'spineScale'),
        frame && [frame.frameName, frame.x, frame.y, frame.w, frame.h, frame.sx, frame.sy, frame.sw, frame.sh, frame.rotated].join(','),
        cap && [cap.x, cap.y, cap.w, cap.h].join(','),
        field(a, '__offsetX'), field(a, '__offsetY'),
        el.__luaClickUid].join('|');
      if (el.__nodeSig === sig) return;
      el.__nodeSig = sig;

      el.dataset.csbName = name;
      el.dataset.csbClass = cls;
      el.dataset.z = String(z);
      setStyle(el, 'zIndex', String(z));
      el.__bgVar = (el.__hasNegZ === true);
      setStyle(el, 'position', 'absolute');
      setStyle(el, 'left', (x - ax * w) + 'px');
      setStyle(el, 'bottom', (y - ay * h) + 'px');
      if (w) setStyle(el, 'width', w + 'px');
      if (h) setStyle(el, 'height', h + 'px');
      if (isClip) {
        if (!el.__clipInner) {
          el.__clipInner = document.createElement('div');
          el.__clipInner.style.cssText = 'position:absolute;left:0;bottom:0;width:0;height:0;';
          el.appendChild(el.__clipInner);
        }
        const L = stX - stAx * stW, B = stY - stAy * stH;
        setStyle(el, 'left', (x + L) + 'px');
        setStyle(el, 'bottom', (y + B) + 'px');
        setStyle(el, 'width', stW + 'px');
        setStyle(el, 'height', stH + 'px');
        el.__clipInner.style.left = (-L) + 'px';
        el.__clipInner.style.bottom = (-B) + 'px';
        // 裁剪节点自身旋转/缩放应绕其局部原点（节点 position）而非 stencil 包围盒左下角：
        // 否则 setScale(0.92) 会把 stencil 原点与子节点一起挪偏（主城头像偏移约 6px）
        if (stW > 0 && stH > 0) {
          el.__clipOrigin = ((-L) / stW * 100).toFixed(4) + '% ' + ((stH + B) / stH * 100).toFixed(4) + '%';
        }
        const stUrl = stTex ? assetBase + String(stTex).replace(/^\/+/, '') : '';
        const maskCss = stUrl ? 'url("' + stUrl + '")' : 'none';
        setStyle(el, 'webkitMaskImage', maskCss); setStyle(el, 'maskImage', maskCss);
        setStyle(el, 'webkitMaskRepeat', 'no-repeat'); setStyle(el, 'maskRepeat', 'no-repeat');
        setStyle(el, 'webkitMaskSize', '100% 100%'); setStyle(el, 'maskSize', '100% 100%');
        setStyle(el, 'webkitMaskPosition', '0 0'); setStyle(el, 'maskPosition', '0 0');
      }
      const owned = actionOwnsVisual(a, el);
      setStyle(el, 'display', visible === false ? 'none' : '');
      setStyle(el, 'transformOrigin', (isClip && el.__clipOrigin) ? el.__clipOrigin : ((ax * 100) + '% ' + ((1 - ay) * 100) + '%'));
      if (!owned) {
        // 原版 Cocos 不透明度级联：disp(n) = real(n) * (cascade(parent) ? disp(parent) : 255) / 255；
        // 未开启 cascadeOpacity 的父节点不会压暗子节点（如浮岛 _holder 138 只压暗锁与提示文字，
        // 岛体贴图保持原色）。CSS opacity 会整组压暗后代，故把“后代需要的最大不透明度”留在元素
        // 累积值里，节点自身视觉（::before 纹理 / 文字 / 画布）再按 --node-bg-op 等单独补偿。
        const opi = opPassMap ? opPassMap.get(uid) : null;
        const ownV = Math.max(0, Math.min(1, (opi ? opi.disp : alpha) / 255));
        const needV = Math.max(ownV, Math.min(1, (opi ? opi.need : alpha) / 255));
        let cParent = 1;
        for (let pe = el.parentElement; pe && pe !== stage; pe = pe.parentElement) {
          if (pe.__cssCum != null) { cParent = pe.__cssCum; break; }
        }
        const cHere = Math.max(ownV, Math.min(cParent, needV));
        const cssOp = cParent > 1e-6 ? Math.max(0, Math.min(1, cHere / cParent)) : 1;
        const fSelf = cHere > 1e-6 ? Math.max(0, Math.min(1, ownV / cHere)) : 1;
        el.__cssCum = cHere; el.__fSelf = fSelf;
        if (fSelf < 0.9995) el.__bgVar = true;
        setStyle(el, 'opacity', cssOp >= 0.9995 ? '1' : cssOp.toFixed(4));
        // 注意：setProperty(name, '') 等价于删除属性并继承父节点值，必须显式写 '1'
        el.style.setProperty('--node-bg-op', fSelf >= 0.9995 ? '1' : fSelf.toFixed(4));
        if (!isFinite(sx)) sx = 1;
        if (!isFinite(sy)) sy = 1;
        if (flipX) sx = -sx;
        if (flipY) sy = -sy;
        // 仅在确有缩放/旋转时设置 transform，避免无谓创建 stacking context 破坏 z-order
        // 原版 Node 用 rotationSkewX/Y 两个角度构成斜切矩阵（X==Y 即纯旋转，X!=Y 为剪切），
        // 例如 CSB 里 BitmapFontLabel_power 仅 rotationSkewX=12° → 字形保持水平基线的前倾，而非整行旋转
        let tf = '';
        if (Math.abs(rot - rotY) < 1e-4) {
          tf = (sx !== 1 || sy !== 1 || rot)
            ? 'scale(' + sx + ',' + sy + ')' + (rot ? ' rotate(' + rot + 'deg)' : '') : '';
        } else {
          const rx = rot * Math.PI / 180, ry = rotY * Math.PI / 180;
          const a11 = sx * Math.cos(ry), a21 = sx * Math.sin(ry);
          const a12 = -sy * Math.sin(rx), a22 = sy * Math.cos(rx);
          tf = 'matrix(' + a11.toFixed(6) + ',' + a21.toFixed(6) + ',' + a12.toFixed(6) + ',' + a22.toFixed(6) + ',0,0)';
        }
        setStyle(el, 'transform', tf);
      }
      el.classList.toggle('lua-bg-before', !!el.__bgVar);
      // --node-bg* 与 --s9-* 是 CSS 自定义属性会沿 DOM 继承：每个节点先重置自身纹理变量，防止继承父节点贴图/九宫格
      setBg(el, 'backgroundImage', 'none');
      setBg(el, 'backgroundSize', '100% 100%');
      setBg(el, 'backgroundPosition', '0 0');
      if (!el.__scale9) {
        el.style.setProperty('--s9-border', '0');
        el.style.setProperty('--s9-src', 'none');
        el.style.setProperty('--s9-slice', '0');
      }
      if (frame) {
        // 原版 plist 精灵帧：严格按 Cocos SpriteFrame 语义渲染
        // 节点尺寸 = sourceSize（或显式 contentSize），图集子矩形按 1:1 落在 sourceColorRect 处，
        // 不再把 frame 拉伸到 sourceSize（否则建筑/人物/图标会变形、偏移半块）
        clearScale9(el);
        const url = frame.url || (assetBase + String(texture).replace(/^\/+/, ''));
        el.__texUrl = url;
        const ew = w || frame.sw || frame.w;
        const eh = h || frame.sh || frame.h;
        const kx = frame.sw ? ew / frame.sw : 1;
        const ky = frame.sh ? eh / frame.sh : 1;
        const dx = (frame.sx || 0) * kx;
        const dy = (frame.sy || 0) * ky;
        const dw = frame.w * kx;
        const dh = frame.h * ky;
        setStyle(el, 'width', ew + 'px');
        setStyle(el, 'height', eh + 'px');
        setStyle(el, 'left', (x - ax * ew) + 'px');
        setStyle(el, 'bottom', (y - ay * eh) + 'px');
        if (frame.rotated) {
          paintRotatedFrame(el, frame, ew, eh, url, dx, dy, dw, dh);
        } else {
          clearFrameCanvas(el);
          setBg(el, 'backgroundImage', 'url("' + url + '")');
          setStyle(el, 'backgroundRepeat', 'no-repeat');
          // 图集原始尺寸从 IMAGE_SIZE_MANIFEST 获取，避免异步自然尺寸延迟导致帧错位
          const m = global.IMAGE_SIZE_MANIFEST || {};
          const rel = String(url).replace(/^\/+/, '').replace(/^assets\//, '');
          const hit = m[rel] || m['assets/' + rel] || [frame.x + frame.w, frame.y + frame.h];
          setBg(el, 'backgroundSize', (hit[0] * kx) + 'px ' + (hit[1] * ky) + 'px');
          setBg(el, 'backgroundPosition', (dx - frame.x * kx) + 'px ' + (dy - frame.y * ky) + 'px');
        }
      } else if (texture) {
        clearFrameCanvas(el);
        const url = assetBase + String(texture).replace(/^\/+/, '');
        el.__texUrl = url;
        if (cap) {
          paintScale9(el, url, cap);
        } else {
          clearScale9(el);
          setBg(el, 'backgroundImage', 'url("' + url + '")');
          setStyle(el, 'backgroundRepeat', 'no-repeat');
        }
        if (w || h) {
          setBg(el, 'backgroundSize', '100% 100%');
        } else {
          // cc.Sprite:create(path) 无显式尺寸：按原图自然像素大小渲染，再按锚点定位
          setBg(el, 'backgroundSize', 'auto');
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
            setBg(el, 'backgroundSize', '100% 100%');
            setStyle(el, 'transformOrigin', (ax * 100) + '% ' + ((1 - ay) * 100) + '%');
          });
        }
      } else {
        el.__texUrl = '';
        clearFrameCanvas(el);
        clearScale9(el);
      }
      if (isPT) {
        el.__ptType = ptType; el.__ptRev = ptRev;
        el.__applyProgress = function (pct) {
          pct = Math.max(0, Math.min(100, Number(pct) || 0));
          el.__progress = pct;
          if (el.__ptType === 0) {
            const cut = el.__ptRev ? (100 - pct) : pct;
            const right = el.__ptRev ? (100 - cut) : (100 - pct);
            setStyle(el, 'clipPath', 'inset(0 ' + right + '% 0 0)');
            setStyle(el, 'webkitMaskImage', 'none'); setStyle(el, 'maskImage', 'none');
          } else {
            const deg = (pct * 3.6);
            const from = el.__ptRev ? (360 - deg) : 0;
            const to = el.__ptRev ? 360 : deg;
            const g = 'conic-gradient(from ' + from + 'deg, #000 0deg ' + (to - from) + 'deg, transparent ' + (to - from) + 'deg 360deg)';
            setStyle(el, 'webkitMaskImage', g); setStyle(el, 'maskImage', g);
            setStyle(el, 'webkitMaskRepeat', 'no-repeat'); setStyle(el, 'maskRepeat', 'no-repeat');
            setStyle(el, 'clipPath', '');
          }
        };
        el.__applyProgress(ptPct);
      }
      if (isLB) {
        // 顶栏经验条等 LoadingBar：按 percent 从左到右裁出可见宽度
        setStyle(el, 'clipPath', lbPct >= 100 ? '' : ('inset(0 ' + (100 - lbPct) + '% 0 0)'));
      }
      if (text) {
        const fr = String(fontRes || '');
        // TextBMFont / Label:createWithBMFont：font 为 .fnt 位图字体路径，按原版 BMFont 逐字排版
        const bmOk = /\.fnt$/i.test(fr) ? paintBmFont(el, text, fr, h) : false;
        if (el.__bmEl) el.__bmEl.style.display = bmOk ? '' : 'none';
        if (bmOk) {
          if (el.__textEl) el.__textEl.style.display = 'none';
        } else if (rtJson) {
          // 原版 ccui.RichText：每个 RichElementText 渲染为独立 span（各自颜色/字号/描边）
          let spans = null;
          try { spans = JSON.parse(rtJson); } catch (e) { spans = null; }
          if (spans && spans.length) {
            if (!el.__textEl) {
              el.__textEl = document.createElement('span');
              el.__textEl.className = 'lua-csb-text';
              el.appendChild(el.__textEl);
            }
            el.__textEl.style.display = '';
            el.__textEl.style.position = '';
            el.__textEl.style.left = '';
            el.__textEl.style.bottom = '';
            el.__textEl.style.top = '';
            el.__textEl.style.transform = '';
            el.__textEl.style.textAlign = '';
            el.__textEl.style.whiteSpace = 'pre';
            el.__textEl.style.fontFamily = '"SYNormal",Arial,sans-serif';
            el.__textEl.style.color = '';
            el.__textEl.style.webkitTextStroke = '';
            if (el.__rtApplied !== rtJson) {
              el.__rtApplied = rtJson;
              el.__textEl.textContent = '';
              for (const s of spans) {
                const sp = document.createElement('span');
                sp.textContent = s.t;
                sp.style.fontSize = (s.fs || 20) + 'px';
                const c = s.c || [255, 255, 255];
                sp.style.color = 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
                if (s.oc && s.os > 0) {
                  sp.style.webkitTextStroke = (s.os * 2) + 'px rgb(' + Math.round(s.oc[0]) + ',' + Math.round(s.oc[1]) + ',' + Math.round(s.oc[2]) + ')';
                  sp.style.paintOrder = 'stroke fill';
                }
                el.__textEl.appendChild(sp);
              }
            }
          }
        } else {
        if (!el.__textEl) {
          el.__textEl = document.createElement('span');
          el.__textEl.className = 'lua-csb-text';
          el.appendChild(el.__textEl);
        }
        el.__textEl.style.display = '';
        const colorCss = (c) => c
          ? 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'
          : '#fff';
        el.__textEl.textContent = text;
        el.__textEl.style.fontSize = fontSize + 'px';
        // 原版字体（G_Path.getNormalFont() = fonts/Font_MNJDH.TTF）映射到 @font-face "SYNormal"
        const fam = /Font_MNJDH/i.test(fr) ? 'SYNormal' : '';
        el.__textEl.style.fontFamily = fam ? ('"SYNormal"' + (Array.from(text).some(ch => ch.codePointAt(0) > 0x2e80) ? '' : ',Arial,sans-serif')) : '';
        el.__textEl.style.color = colorCss(colorField(a, 'textColor') || colorField(a, 'color'));
        const oc = colorField(a, 'outlineColor'), os = Number(field(a, 'outlineSize') || 0);
        // Cocos enableOutline(c, size) 为字形外描边；CSS stroke 居中，按 2*size 并让 fill 压在上层（等同外描边）
        el.__textEl.style.webkitTextStroke = (oc && os > 0) ? ((os * 2) + 'px ' + colorCss(oc)) : '';
        el.__textEl.style.paintOrder = (oc && os > 0) ? 'stroke fill' : '';
        const lh = Number(field(a, 'lineHeight') || 0);
        el.__textEl.style.lineHeight = lh > 0 ? (lh + 'px') : '';
        // 原版 CSB Text（isCustomSize=false）：Label 按文字实际排版尺寸自动撑开控件并居中绘制。
        // 用自身尺寸的百分比平移把文字块中心对齐到控件内容框中心（锚点 (0.5,0.5) 即控件位置），
        // 等价于 ignoreContentAdaptWithSize(true) + labelRenderer.setPosition(contentSize/2)。
        if (field(a, 'textAuto') === true) {
          const al = Number(field(a, 'hAlign') || 0);
          el.__textEl.style.position = 'absolute';
          el.__textEl.style.whiteSpace = 'pre';
          el.__textEl.style.left = (ax * w) + 'px';
          el.__textEl.style.bottom = (ay * h) + 'px';
          el.__textEl.style.top = 'auto';
          el.__textEl.style.margin = '0';
          el.__textEl.style.transform = 'translate(' + (-ax * 100) + '%,' + (ay * 100) + '%)';
          el.__textEl.style.textAlign = al === 1 ? 'center' : (al === 2 ? 'right' : 'left');
        } else {
          el.__textEl.style.position = '';
          el.__textEl.style.left = '';
          el.__textEl.style.bottom = '';
          el.__textEl.style.top = '';
          el.__textEl.style.transform = '';
          el.__textEl.style.textAlign = '';
        }
        }
      } else {
        if (el.__bmEl) el.__bmEl.style.display = 'none';
        if (el.__textEl) el.__textEl.style.display = 'none';
      }
      const spineName = field(a, 'spineName') || '';
      if (spineName && global.Spine21Player) syncSpine(uid, el, a, spineName, w, h, ax, ay);
      // 自身视觉透明度补偿：未 cascade 时父节点压暗不得传导到子节点，但节点自身纹理/文字/画布仍按 disp 渲染
      const selfOp = (el.__fSelf != null && el.__fSelf < 0.9995) ? el.__fSelf.toFixed(4) : '';
      if (el.__textEl) el.__textEl.style.opacity = selfOp;
      if (el.__bmEl) el.__bmEl.style.opacity = selfOp;
      if (el.__frameCanvas) el.__frameCanvas.style.opacity = selfOp;
      if (el.__spineCanvas) el.__spineCanvas.style.opacity = selfOp;
      // 原版 ccui.ScrollView 内容偏移 -> 独立内容层 transform + 视口裁剪
      if (cls === 'ScrollView' || cls === 'ListView' || cls === 'TableView' || cls === 'PageView') {
        if (!el.__scrollContent) {
          const cv = document.createElement('div');
          cv.className = 'lua-scroll-content';
          cv.style.cssText = 'position:absolute;left:0;bottom:0;width:100%;height:100%;pointer-events:none;';
          el.appendChild(cv);
          el.__scrollContent = cv;
        }
        const ox = Number(field(a, '__offsetX') || 0);
        const oy = Number(field(a, '__offsetY') || 0);
        setStyle(el, 'overflow', 'hidden');
        // Cocos offsetY 为负表示内容顶部对齐；CSS 内容层以 bottom:0 为基准，需取反
        setStyle(el.__scrollContent, 'transform', (ox || oy) ? 'translate(' + ox + 'px,' + (-oy) + 'px)' : '');
      }
    }
    function syncSpine(uid, el, idx, spineName, w, h, spineAx, spineAy) {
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
      el.__spineName = spineName;
      // 锚点参与签名：spine 节点常先 setContentSize/runAction 再 setAnchorPoint，
      // 锚点变化必须重新按新锚点定位骨架根节点（否则首帧按默认 (0,0) 绘制后不再更新）
      const sig = spineName + '|' + cw + 'x' + ch + '|' + canvasScale + '|' + spineAx + ',' + spineAy;
      let rec = spines.get(uid);
      if (!rec || rec.sig !== sig) {
        if (rec && rec.ctrl) rec.ctrl.stop();
        rec = { sig, canvas: cv, ctrl: null, anim, loop, scale: timeScale };
        spines.set(uid, rec);
        Spine21Player.attach(cv, spineName, {
          width: cw, height: ch, animation: anim || null, loop, once: !loop,
          canvasScale, fitContent: true, origin: 'anchor', ax: spineAx, ay: spineAy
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
    // Lua 侧节点被 removeChild/removeAllChildren 后，同步销毁其 DOM 子树与骨骼播放器，
    // 否则已移除的 Spine 画布仍会叠在场景上（主城主角出现 3 层重复画布）
    function dropSubtree(idx) {
      if (lua.lua_type(L, abs(idx)) !== lua.LUA_TTABLE) return;
      const uid = getUid(idx);
      if (uid) {
        const rec = spines.get(uid);
        if (rec && rec.ctrl) rec.ctrl.stop();
        spines.delete(uid);
        detached.add(uid);
        const el = doms.get(uid);
        if (el && el.parentNode) el.parentNode.removeChild(el);
        forgetEl(uid, el);
      }
      lua.lua_getfield(L, abs(idx), to_luastring('children'));
      if (lua.lua_istable(L, -1)) {
        const t = abs(-1);
        const len = lua.lua_rawlen(L, t);
        for (let i = 1; i <= len; i++) {
          lua.lua_rawgeti(L, t, i);
          if (lua.lua_istable(L, -1)) dropSubtree(-1);
          lua.lua_pop(L, 1);
        }
      }
      lua.lua_pop(L, 1);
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
      const negZ = items.some(it => it.z < 0);
      if (el.__hasNegZ !== negZ) { el.__hasNegZ = negZ; el.__nodeSig = ''; el.__style = {}; }
      const sig = items.map(it => it.uid + ':' + it.z + ':' + it.i).join(',');
      if (el.__childSig !== sig) {
        const target = el.__scrollContent || el;
        items.forEach(it => target.appendChild(ensureEl(it.uid)));
        el.__childSig = sig;
      }
      // 清理已不在 Lua children 里的残留 DOM 子节点（含旧骨骼画布）
      const keep = new Set(items.map(it => String(it.uid)));
      for (const holder of [el, el.__scrollContent, el.__clipInner]) {
        if (!holder) continue;
        for (const ch of Array.from(holder.children)) {
          const cuid = ch.dataset && ch.dataset.uid;
          if (!cuid || keep.has(cuid)) continue;
          const crec = spines.get(Number(cuid));
          if (crec && crec.ctrl) crec.ctrl.stop();
          spines.delete(Number(cuid));
          forgetEl(Number(cuid), ch);
          holder.removeChild(ch);
        }
      }
      return items;
    }
    // 节点是否仍在当前登记的场景树内（沿 parent 链比对 __orig_dom_root）。
    // 切场景后旧场景的节点仍会被 onExit / 全局单例（如 SpeedHelperManager.setVisible）回调触发 setter，
    // 若照旧 ensureEl + attachToParent，会沿 parent 链把整棵旧场景树重新挂回 stage 并盖住新场景。
    function isInCurrentScene(idx) {
      const a = abs(idx);
      lua.lua_getglobal(L, to_luastring('__orig_dom_root'));
      if (lua.lua_type(L, -1) !== lua.LUA_TTABLE) { lua.lua_pop(L, 1); return true; }
      const rootIdx = abs(-1);
      lua.lua_pushvalue(L, a);
      let ok = false;
      for (let d = 0; d < 64; d++) {
        if (lua.lua_type(L, -1) !== lua.LUA_TTABLE) break;
        if (lua.lua_rawequal(L, -1, rootIdx)) { ok = true; break; }
        lua.lua_getfield(L, -1, to_luastring('parent'));
        lua.lua_remove(L, -2);
      }
      lua.lua_pop(L, 1);
      lua.lua_pop(L, 1);
      return ok;
    }
    // 每次同步前遍历一次节点树，按原版语义算出每个节点的 displayedOpacity 与子树需求最大值
    let opPassMap = null;
    function buildOpacityPass(rootIdx) {
      const map = new Map();
      const walk = (idx, parentDisp, parentCascade, depth) => {
        if (depth > 96) return 0;
        const al = field(idx, 'opacity') != null ? field(idx, 'opacity') : field(idx, 'alpha');
        let real = Number(al == null ? 255 : al);
        if (!isFinite(real)) real = 255;
        const cascade = field(idx, 'cascadeOpacity') === true;
        let disp = real * (parentCascade ? parentDisp : 255) / 255;
        if (!isFinite(disp)) disp = 255;
        disp = Math.max(0, Math.min(255, disp));
        const uid = refNode(idx) || 0;
        let need = disp;
        lua.lua_getfield(L, idx, to_luastring('children'));
        if (lua.lua_istable(L, -1)) {
          const t = abs(-1);
          const len = lua.lua_rawlen(L, t);
          for (let i = 1; i <= len; i++) {
            lua.lua_rawgeti(L, t, i);
            if (lua.lua_istable(L, -1)) {
              const cn = walk(abs(-1), disp, cascade, depth + 1);
              if (cn > need) need = cn;
            }
            lua.lua_pop(L, 1);
          }
        }
        lua.lua_pop(L, 1);
        if (uid) map.set(uid, { disp, need });
        return need;
      };
      lua.lua_checkstack(L, 400);
      walk(rootIdx, 255, false, 0);
      return map;
    }
    function sync(idx) {
      lua.lua_checkstack(L, 128);
      if (lua.lua_type(L, idx) !== lua.LUA_TTABLE) return;
      if (!isInCurrentScene(idx)) return;
      const rootUid = refNode(idx);
      if (!rootUid) return;
      opPassMap = buildOpacityPass(idx);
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
    const cb = (L) => {
      lua.lua_checkstack(L, 128);
      try { sync(1); } catch (e) { console.error('[LuaDomBridge]', e.stack || e); }
      return 0;
    };
    const regCb = (L) => {
      lua.lua_checkstack(L, 128);
      try { sync(1); } catch (e) { console.error('[LuaDomBridge register]', e.stack || e); }
      return 0;
    };
    lua.lua_pushcfunction(L, cb);
    lua.lua_setglobal(L, to_luastring('__orig_dom_sync'));
    lua.lua_pushcfunction(L, regCb);
    lua.lua_setglobal(L, to_luastring('__orig_dom_register'));
    const dropCb = (L2) => { try { dropSubtree(1); } catch (e) {} return 0; };
    lua.lua_pushcfunction(L, dropCb);
    lua.lua_setglobal(L, to_luastring('__orig_dom_drop'));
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
        lua.lua_pushstring(L, to_luastring('__orig_dom_scene_root'));
        lua.lua_pushboolean(L, true);
        lua.lua_settable(L, 1);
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
      for (const [u, e] of doms) retired.set(u, e);
      doms.clear();
      stage.innerHTML = '';
      lua.lua_newtable(L);
      lua.lua_setglobal(L, to_luastring('__orig_dom_refs'));
    }
    return { doms, stage, sync, syncScene, syncByUid, clear, spines };
  }
  global.LuaDomBridge = { attach };
})(window);
