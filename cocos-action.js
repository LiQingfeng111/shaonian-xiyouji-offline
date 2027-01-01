/* Cocos2d-x Action 解释器（Web 忠实直译）
 * 依据：rea_work/extracted/framework/cocos2dx/ActionEx.luac
 *      rea_work/extracted/app/popup/PopupAction.luac
 *      rea_work/extracted/app/common/UpdateAniHelper.luac
 *      Cocos2d-x CCActionInterval / CCActionEase.cpp 缓动公式
 *
 * 坐标约定：Cocos 左下原点 Y 向上，DOM bottom 向上；位移 dy>0 -> CSS translateY(-dy)。
 * 所有动态参数均来自原版 Lua 源码，见 data/lua-dynamics.js 的 src:line 溯源。
 */
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);

  // ---- Cocos CCActionEase.cpp 精确缓动曲线 ----
  const EASE = {
    Linear: t => t,
    EaseSineIn: t => 1 - Math.cos(t * Math.PI / 2),
    EaseSineOut: t => Math.sin(t * Math.PI / 2),
    EaseSineInOut: t => -(Math.cos(Math.PI * t) - 1) / 2,
    EaseExponentialIn: t => (t === 0 ? 0 : Math.pow(2, 10 * (t - 1))),
    EaseExponentialOut: t => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    EaseExponentialInOut: t => {
      if (t === 0 || t === 1) return t;
      return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
    },
    EaseBackIn: (t, s = 1.70158) => t * t * ((s + 1) * t - s),
    EaseBackOut: (t, s = 1.70158) => { const u = t - 1; return u * u * ((s + 1) * u + s) + 1; },
    EaseBackInOut: (t, s = 1.70158) => {
      const u = t * 2, ss = s * 1.525;
      return u < 1 ? u * u * ((ss + 1) * u - ss) / 2
        : ((u - 2) * (u - 2) * ((ss + 1) * (u - 2) + ss) + 2) / 2;
    },
    EaseBounceOut: t => {
      if (t < 1 / 2.75) return 7.5625 * t * t;
      if (t < 2 / 2.75) { const u = t - 1.5 / 2.75; return 7.5625 * u * u + 0.75; }
      if (t < 2.5 / 2.75) { const u = t - 2.25 / 2.75; return 7.5625 * u * u + 0.9375; }
      const u = t - 2.625 / 2.75; return 7.5625 * u * u + 0.984375;
    },
    EaseBounceIn: t => 1 - EASE.EaseBounceOut(1 - t),
    EaseBounceInOut: t => (t < 0.5 ? EASE.EaseBounceIn(t * 2) / 2 : EASE.EaseBounceOut(t * 2 - 1) / 2 + 0.5),
    EaseElasticOut: (t, p = 0.3) => {
      if (t === 0 || t === 1) return t;
      const s = p / 4;
      return Math.pow(2, -10 * t) * Math.sin((t - s) * TAU / p) + 1;
    },
    EaseElasticIn: (t, p = 0.3) => (t === 0 || t === 1 ? t : 1 - EASE.EaseElasticOut(1 - t, p)),
    EaseIn: (t, r = 1) => Math.pow(t, r),
    EaseOut: (t, r = 1) => 1 - Math.pow(1 - t, r),
    EaseInOut: (t, r = 1) => (t < 0.5 ? Math.pow(2 * t, r) / 2 : 1 - Math.pow(2 - 2 * t, r) / 2),
  };

  // ---- 参数归一化：原版 Lua 常用 cc.p(x,y) / cc.c3b(r,g,b) / {p1,p2,p3} 形式 ----
  function pt(x, y) {
    if (x && typeof x === 'object') return { x: num(x.x, 0), y: num(x.y, 0) };
    return { x: num(x, 0), y: num(y, 0) };
  }
  function rgb(r, g, b) {
    if (r && typeof r === 'object') return { r: num(r.r, 255), g: num(r.g, 255), b: num(r.b, 255) };
    return { r: num(r, 255), g: num(g, 255), b: num(b, 255) };
  }
  function bezierPoints(p1, p2, p3) {
    if (p1 && Array.isArray(p1)) return [pt(p1[0]), pt(p1[1]), pt(p1[2])];
    if (p1 && p1.p1) return [pt(p1.p1), pt(p1.p2), pt(p1.p3 || p1.p2)];
    return [pt(p1), pt(p2), pt(p3)];
  }

  // ---- Action 构造器（与 cc.* / cca.* 同名同参） ----
  function action(type, duration, data) {
    const a = { type, duration: duration === Infinity ? Infinity : Math.max(0, num(duration, 0)), data: data || {} };
    a.setTag = function (tag) { a.__caTag = tag; return a; };
    a.getTag = function () { return a.__caTag; };
    return a;
  }
  // 原版 cca.seq({a, b}) / cca.spawn({a, b}) 走 cc.Sequence:create(acts) 单参数数组表，
  // 与 cc.Sequence:create(a, b, c) 变参两种写法并存：统一摊平为动作数组（保持原顺序）。
  const flattenActs = (acts) => {
    const out = [];
    for (const a of acts) {
      if (!a) continue;
      if (typeof a === 'object' && !a.type) {
        const list = Array.isArray(a) ? a
          : Object.keys(a).filter(k => /^\d+$/.test(k)).sort((x, y) => x - y).map(k => a[k]);
        if (list.length) { out.push(...flattenActs(list)); continue; }
      }
      out.push(a);
    }
    return out;
  };
  const A = {
    Sequence: (...acts) => {
      const valid = flattenActs(acts);
      return action('Sequence', valid.reduce((s, a) => s + (a.duration || 0), 0), { acts: valid });
    },
    Spawn: (...acts) => {
      const valid = flattenActs(acts);
      return action('Spawn', Math.max(0, ...valid.map(a => a.duration || 0)), { acts: valid });
    },
    Repeat: (act, times) => action('Repeat', act.duration * times, { act, times: num(times, 1) }),
    RepeatForever: act => action('RepeatForever', Infinity, { act }),
    DelayTime: d => action('DelayTime', d),
    CallFunc: fn => action('CallFunc', 0, { fn }),
    CallFuncN: fn => action('CallFunc', 0, { fn, withNode: true }),
    MoveTo: (d, x, y) => { const p = pt(x, y); return action('MoveTo', d, { x: p.x, y: p.y }); },
    MoveBy: (d, x, y) => { const p = pt(x, y); return action('MoveBy', d, { x: p.x, y: p.y }); },
    ScaleTo: (d, sx, sy) => {
      const p = (sx && typeof sx === 'object') ? pt(sx) : { x: num(sx, 1), y: num(sy == null ? sx : sy, 1) };
      return action('ScaleTo', d, { sx: p.x, sy: p.y });
    },
    ScaleBy: (d, sx, sy) => {
      const p = (sx && typeof sx === 'object') ? pt(sx) : { x: num(sx, 1), y: num(sy == null ? sx : sy, 1) };
      return action('ScaleBy', d, { sx: p.x, sy: p.y });
    },
    RotateTo: (d, deg) => action('RotateTo', d, { deg: num(deg && typeof deg === 'object' ? deg.x : deg, 0) }),
    RotateBy: (d, deg) => action('RotateBy', d, { deg: num(deg && typeof deg === 'object' ? deg.x : deg, 0) }),
    SkewTo: (d, x, y) => { const p = pt(x, y); return action('SkewTo', d, { x: p.x, y: p.y }); },
    SkewBy: (d, x, y) => { const p = pt(x, y); return action('SkewBy', d, { x: p.x, y: p.y }); },
    FadeIn: d => action('FadeIn', d),
    FadeOut: d => action('FadeOut', d),
    FadeTo: (d, opacity) => action('FadeTo', d, { opacity }),
    TintTo: (d, r, g, b) => { const c = rgb(r, g, b); return action('TintTo', d, c); },
    TintBy: (d, r, g, b) => { const c = rgb(r, g, b); return action('TintTo', d, c); },
    Blink: (d, times) => action('Blink', d, { times: num(times, 1) }),
    Show: () => action('Show', 0),
    Hide: () => action('Hide', 0),
    ToggleVisibility: () => action('ToggleVisibility', 0),
    RemoveSelf: () => action('RemoveSelf', 0),
    Place: (x, y) => { const p = pt(x, y); return action('Place', 0, p); },
    BezierTo: (d, p1, p2, p3) => {
      const c = bezierPoints(p1, p2, p3);
      return action('BezierTo', d, { p1: c[0], p2: c[1], p3: c[2] });
    },
    BezierBy: (d, p1, p2, p3) => {
      const c = bezierPoints(p1, p2, p3);
      return action('BezierBy', d, { p1: c[0], p2: c[1], p3: c[2] });
    },
    JumpTo: (d, x, y, height, count) => {
      const p = pt(x, y);
      return action('JumpTo', d, { x: p.x, y: p.y, height: num(height && typeof height === 'object' ? height.x : height, 0), count });
    },
    JumpBy: (d, x, y, height, count) => {
      const p = pt(x, y);
      return action('JumpBy', d, { x: p.x, y: p.y, height: num(height && typeof height === 'object' ? height.x : height, 0), count });
    },
    ProgressFromTo: (d, from, to) => action('ProgressFromTo', d, { from, to }),
    ProgressTo: (d, to) => action('ProgressFromTo', d, { from: 0, to }),
    TargetedAction: (target, act) => action('TargetedAction', act ? act.duration : 0,
      { targetUid: typeof target === 'object' && target && target.__caUid ? target.__caUid : target, act }),
  };
  Object.keys(EASE).forEach(name => {
    if (name === 'Linear') return;
    A[name] = (act, rate) => action(name, act.duration, { act, rate });
  });
  A.EaseLinear = act => act;

  // ---- DOM 节点状态 ----
  function readState(el) {
    const cs = getComputedStyle(el);
    let sx = 1, sy = 1, rot = 0, skew = 0, x = 0, y = 0;
    const tr = el.style.transform || '';
    const mScale = tr.match(/scale\(([-\d.eE]+)[,\s]+([-\d.eE]+)\)/);
    if (mScale) { sx = Number(mScale[1]) || 1; sy = Number(mScale[2]) || 1; }
    else {
      const m = cs.transform && cs.transform.match(/matrix\(([^)]+)\)/);
      if (m) {
        const v = m[1].split(',').map(Number);
        sx = Math.hypot(v[0], v[1]) || 1;
        sy = Math.hypot(v[2], v[3]) || 1;
        rot = Math.atan2(v[1], v[0]) * 180 / Math.PI;
      }
    }
    const mRot = tr.match(/rotate\(([-\d.eE]+)deg\)/);
    if (mRot) rot = Number(mRot[1]) || 0;
    const mSkew = tr.match(/skewX\(([-\d.eE]+)deg\)/);
    if (mSkew) skew = Number(mSkew[1]) || 0;
    const mTr = tr.match(/translate\(([-\d.eE]+)px,\s*([-\d.eE]+)px\)/);
    if (mTr) { x = Number(mTr[1]) || 0; y = -(Number(mTr[2]) || 0); }
    return {
      x, y, sx, sy, rot, skew,
      opacity: parseFloat(el.style.opacity != null && el.style.opacity !== '' ? el.style.opacity : cs.opacity) || 1,
      progress: el.__progress,
      display: el.style.display, visibility: el.style.visibility,
      filter: el.style.filter || cs.filter || '',
      origin: el.style.transformOrigin || cs.transformOrigin || '50% 50%',
    };
  }
  function baseOf(el) {
    if (!el) return null;
    return readState(el);
  }
  function apply(el, st) {
    const tx = st.x, ty = -st.y;
    const tr = [];
    if (st.rot || st.skew) tr.push('rotate(' + st.rot.toFixed(3) + 'deg)');
    if (st.skew) tr.push('skewX(' + st.skew.toFixed(3) + 'deg)');
    if (st.sx !== 1 || st.sy !== 1) tr.push('scale(' + st.sx.toFixed(4) + ',' + st.sy.toFixed(4) + ')');
    if (tx || ty) tr.push('translate(' + tx.toFixed(3) + 'px,' + ty.toFixed(3) + 'px)');
    el.style.transform = tr.join(' ') || '';
    // 保留 syncNode 按 CSB 锚点写入的 transformOrigin，避免旋转/缩放中心漂移
    if (!el.style.transformOrigin) el.style.transformOrigin = st.origin || '50% 50%';
    el.style.opacity = clamp(st.opacity, 0, 1).toFixed(4);
    if (st.filter !== undefined) el.style.filter = st.filter;
    if (st.progress !== undefined && typeof el.__applyProgress === 'function') el.__applyProgress(st.progress);
    el.__caState = Object.assign({}, st);
    el.__caApplied = el.__caState;
  }
  function cloneState(el) { return readState(el); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function bezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }

  let NEXT_ID = 1;
  function idOf(act) { return act.__caId || (act.__caId = NEXT_ID++); }
  function once(act, ctx, fn) {
    const key = ctx.path + ':' + idOf(act);
    if (ctx.fired.has(key)) return;
    ctx.fired.add(key);
    fn();
  }

  // 在单帧 [0,t] 区间内顺序执行瞬时动作（Sequence 中的 CallFunc/Show/Hide）
  function runInstant(el, act, st, ctx) {
    switch (act.type) {
      case 'Sequence':
      case 'Spawn':
        for (const a of act.data.acts) if (a.duration === 0) runInstant(el, a, st, ctx);
        return;
      case 'Repeat':
        for (let i = 0; i < act.data.times; i++) runInstant(el, act.data.act, st, ctx);
        return;
      case 'CallFunc':
        once(act, ctx, () => { if (typeof act.data.fn === 'function') act.data.fn(el); });
        return;
      case 'Show':
        once(act, ctx, () => {
          el.style.visibility = 'visible';
          if (el.style.display === 'none') el.style.display = '';
        });
        return;
      case 'Hide':
        once(act, ctx, () => { el.style.visibility = 'hidden'; });
        return;
      case 'ToggleVisibility':
        once(act, ctx, () => { el.style.visibility = el.style.visibility === 'hidden' ? 'visible' : 'hidden'; });
        return;
      case 'RemoveSelf':
        once(act, ctx, () => {
          if (el.parentNode) el.parentNode.removeChild(el);
          ctx.removed = true;
        });
        return;
      case 'Place':
        st.x = num(act.data.x, 0); st.y = num(act.data.y, 0);
        return;
      default: return;
    }
  }

  // 计算某个叶子 interval action 在归一化进度 t 下的状态
  function evalInterval(el, act, st, from, t, ctx) {
    const d = act.data;
    switch (act.type) {
      case 'MoveTo': st.x = lerp(from.x, num(d.x, from.x), t); st.y = lerp(from.y, num(d.y, from.y), t); break;
      case 'MoveBy': st.x = from.x + num(d.x, 0) * t; st.y = from.y + num(d.y, 0) * t; break;
      case 'ScaleTo': st.sx = lerp(from.sx, num(d.sx, from.sx), t); st.sy = lerp(from.sy, num(d.sy == null ? d.sx : d.sy, from.sy), t); break;
      case 'ScaleBy': st.sx = from.sx * (1 + (num(d.sx, 1) - 1) * t); st.sy = from.sy * (1 + (num(d.sy == null ? d.sx : d.sy, 1) - 1) * t); break;
      case 'RotateTo': st.rot = lerp(from.rot, num(d.deg, from.rot), t); break;
      case 'RotateBy': st.rot = from.rot + num(d.deg, 0) * t; break;
      case 'SkewTo': st.skew = lerp(from.skew, num(d.x, from.skew), t); break;
      case 'SkewBy': st.skew = from.skew + num(d.x, 0) * t; break;
      case 'FadeIn': st.opacity = lerp(from.opacity, 1, t); break;
      case 'FadeOut': st.opacity = lerp(from.opacity, 0, t); break;
      case 'FadeTo': st.opacity = lerp(from.opacity, num(d.opacity, 255) / 255, t); break;
      case 'TintTo': {
        const br = (from.filter.match(/brightness\(([\d.]+)\)/) || [0, 1])[1];
        st.filter = 'brightness(' + lerp(Number(br), 0.6 + 0.4 * (num(d.r, 255) / 255), t).toFixed(3) + ')';
        break;
      }
      case 'Blink': st.opacity = (Math.floor(t * num(d.times, 1) * 2) % 2 === 0) ? 0 : from.opacity; break;
      case 'BezierTo': {
        const p0 = from, p1 = d.p1, p2 = d.p2, p3 = d.p3;
        st.x = bezier(p0.x, p1.x, p2.x, p3.x, t);
        st.y = bezier(p0.y, p1.y, p2.y, p3.y, t);
        break;
      }
      case 'BezierBy': {
        st.x = from.x + bezier(0, d.p1.x, d.p2.x, d.p3.x, t);
        st.y = from.y + bezier(0, d.p1.y, d.p2.y, d.p3.y, t);
        break;
      }
      case 'JumpTo': {
        const n = Math.max(1, num(d.count, 1));
        st.x = lerp(from.x, num(d.x, from.x), t);
        st.y = lerp(from.y, num(d.y, from.y), t) + num(d.height, 0) * Math.abs(Math.sin(t * Math.PI * n));
        break;
      }
      case 'JumpBy': {
        const n = Math.max(1, num(d.count, 1));
        st.x = from.x + num(d.x, 0) * t;
        st.y = from.y + num(d.y, 0) * t + num(d.height, 0) * Math.abs(Math.sin(t * Math.PI * n));
        break;
      }
      case 'ProgressFromTo':
        st.progress = lerp(num(d.from, 0), num(d.to, 100), t);
        break;
      default: break;
    }
  }

  function easeOf(act) {
    if (EASE[act.type]) return { fn: EASE[act.type], rate: act.data.rate };
    return null;
  }
  function unwrapEase(act) {
    let e = null, cur = act;
    while (cur && EASE[cur.type]) {
      e = e || [];
      e.push({ fn: EASE[cur.type], rate: cur.data.rate });
      cur = cur.data.act;
    }
    return { inner: cur, eases: e };
  }
  function applyEase(eases, t) {
    if (!eases) return t;
    let v = t;
    for (let i = eases.length - 1; i >= 0; i--) {
      v = eases[i].fn(clamp(v, 0, 1), eases[i].rate);
    }
    return v;
  }

  // 动作树实际修改的 DOM 状态字段（用于多动作并存时精确合并）
  function fieldsOf(tree, out) {
    out = out || new Set();
    if (!tree) return out;
    if (EASE[tree.type]) return fieldsOf(tree.data.act, out);
    switch (tree.type) {
      case 'Sequence': case 'Spawn':
        (tree.data.acts || []).forEach(a => fieldsOf(a, out)); break;
      case 'Repeat': case 'RepeatForever': case 'TargetedAction':
        fieldsOf(tree.data.act, out); break;
      case 'MoveTo': case 'MoveBy': case 'BezierTo': case 'BezierBy':
      case 'JumpTo': case 'JumpBy': case 'Place':
        out.add('x'); out.add('y'); break;
      case 'ScaleTo': case 'ScaleBy': out.add('sx'); out.add('sy'); break;
      case 'RotateTo': case 'RotateBy': out.add('rot'); break;
      case 'SkewTo': case 'SkewBy': out.add('skew'); break;
      case 'FadeIn': case 'FadeOut': case 'FadeTo': case 'Blink': out.add('opacity'); break;
      case 'TintTo': out.add('filter'); break;
      case 'ProgressFromTo': out.add('progress'); break;
      default: break;
    }
    return out;
  }

  // CCActionInterval.startWithTarget：每个子动作在进入时捕获其起始状态
  function startOf(act, st, ctx) {
    const key = ctx.path + '#' + idOf(act);
    let s = ctx.starts.get(key);
    if (!s) { s = Object.assign({}, st); ctx.starts.set(key, s); }
    return s;
  }
  function pruneStarts(ctx, prefix) {
    for (const k of ctx.starts.keys()) if (k.indexOf(prefix) === 0) ctx.starts.delete(k);
  }
  function resolveTargetEl(uid) {
    return uid && global.__orig_dom_doms ? global.__orig_dom_doms.get(uid) : null;
  }

  // 在给定全局时间 elapsed 内播放一棵 Action 树，返回是否完成
  function stepTree(el, tree, elapsed, st, ctx, baseOverride) {
    const { inner, eases } = unwrapEase(tree);
    if (inner.type === 'TargetedAction') {
      const target = resolveTargetEl(inner.data.targetUid);
      if (!target || target === el) return stepTree(el, inner.data.act, elapsed, st, ctx, baseOverride);
      const tst = cloneState(target);
      const done = stepTree(target, inner.data.act, elapsed, tst, ctx);
      apply(target, tst);
      return done;
    }
    if (inner.type === 'Sequence') {
      let rem = elapsed;
      const inst = [];
      for (const a of inner.data.acts) {
        if (a.duration === 0) { inst.push(a); continue; }
        if (rem < a.duration) {
          inst.forEach(x => runInstant(el, x, st, ctx));
          stepTree(el, a, rem, st, ctx);
          return false;
        }
        rem -= a.duration;
        // 先执行本区间之前的瞬时动作，再精确按终点求值已完成的子动作
        inst.forEach(x => runInstant(el, x, st, ctx));
        inst.length = 0;
        stepTree(el, a, a.duration, st, ctx);
      }
      inst.forEach(x => runInstant(el, x, st, ctx));
      return true;
    }
    if (inner.type === 'Spawn') {
      const base = baseOverride || startOf(inner, st, ctx);
      let done = true;
      for (const a of inner.data.acts) {
        if (a.duration === 0) { runInstant(el, a, st, ctx); continue; }
        // 各子动作均从 Spawn 起始状态求值，但只回写自身驱动的字段
        const childSt = Object.assign({}, st);
        const childDone = stepTree(el, a, Math.min(elapsed, a.duration), childSt, ctx, base);
        Object.assign(st, childSt);
        if (elapsed < a.duration || !childDone) done = false;
      }
      return done;
    }
    if (inner.type === 'Repeat' || inner.type === 'RepeatForever') {
      const a = inner.data.act;
      if (a.duration <= 0) { runInstant(el, a, st, ctx); return inner.type === 'Repeat'; }
      const times = inner.type === 'RepeatForever' ? Infinity : inner.data.times;
      const prevPath = ctx.path;
      if (elapsed >= a.duration * times) {
        for (let i = 0; i < times; i++) {
          ctx.path = prevPath + '/' + idOf(inner) + ':' + i;
          stepTree(el, a, a.duration, st, ctx);
        }
        ctx.path = prevPath;
        return true;
      }
      const cyc = Math.floor(elapsed / a.duration);
      const prefix = prevPath + '/' + idOf(inner) + ':';
      // 新一轮循环从当前目标状态重新捕获起点（CCRepeat:step 的 startWithTarget）
      for (const k of Array.from(ctx.starts.keys())) if (k.indexOf(prefix) === 0) ctx.starts.delete(k);
      for (let i = 0; i < cyc; i++) {
        ctx.path = prefix + i;
        stepTree(el, a, a.duration, st, ctx);
        if (ctx.removed) break;
      }
      if (!ctx.removed) {
        ctx.path = prefix + cyc;
        stepTree(el, a, elapsed - cyc * a.duration, st, ctx);
      }
      ctx.path = prevPath;
      return false;
    }
    if (inner.duration === 0) {
      runInstant(el, inner, st, ctx);
      return true;
    }
    const base = baseOverride || startOf(inner, st, ctx);
    const raw = applyEase(eases, clamp(elapsed / inner.duration, 0, 1));
    evalInterval(el, inner, st, base, raw, ctx);
    return elapsed >= inner.duration;
  }

  // ---- 运行时实例 ----
  const registry = new WeakMap(); // el -> Set<handle>
  let timer = null;
  const running = new Set();

  function tick(now) {
    for (const h of Array.from(running)) {
      // 节点在 runAction 时可能尚未挂入文档（构造期先 runAction 再 addChild/同步），
      // 此时不能因为未连接就丢弃动作；仅当曾经上屏、之后被移除（离开树）才停止。
      if (h.el.isConnected) h.everConnected = true;
      if (h.stopped || h.ctx.removed || (!h.el.isConnected && h.everConnected)) {
        running.delete(h);
        const set = registry.get(h.el);
        if (set) set.delete(h);
        continue;
      }
      const elapsed = (now - h.start) / 1000;
      const st = Object.assign({}, h.from);
      const done = stepTree(h.el, h.tree, elapsed, st, h.ctx);
      // 同一节点上并存多个动作时，仅合并该动作树实际驱动的字段
      const shared = h.el.__caState || (h.el.__caState = Object.assign({}, h.from));
      for (const k of h.fields) shared[k] = st[k];
      apply(h.el, shared);
      if (done) {
        running.delete(h);
        const set = registry.get(h.el);
        if (set) set.delete(h);
        h.resolve && h.resolve();
      }
    }
    if (!running.size && timer) { clearInterval(timer); timer = null; }
  }
  // 16ms 定时器驱动：与 Cocos Scheduler 同频，且在 headless 虚拟时间下同样推进
  function ensureTimer() { if (!timer && running.size) timer = setInterval(() => tick(performance.now()), 16); }

  function run(el, tree, opts) {
    if (!el || !tree) return { stop() {}, done: Promise.resolve() };
    opts = opts || {};
    if (opts.tag != null) tree.__caTag = opts.tag;
    else if (tree.__tag != null && tree.__caTag == null) tree.__caTag = tree.__tag;
    const h = {
      el, tree, from: cloneState(el), start: performance.now(),
      fields: fieldsOf(tree),
      ctx: { removed: false, progress: 0, fired: new Set(), starts: new Map(), path: '' },
      stopped: false, resolve: null,
      tag: tree.__caTag != null ? tree.__caTag : -1,
      luaId: opts.luaId != null ? opts.luaId : tree.__caLuaId,
    };
    const done = new Promise(res => { h.resolve = res; });
    h.done = done;
    h.stop = () => {
      h.stopped = true;
      running.delete(h);
      const set = registry.get(h.el);
      if (set) set.delete(h);
    };
    if (!registry.has(el)) registry.set(el, new Set());
    registry.get(el).add(h);
    running.add(h);
    ensureTimer();
    return h;
  }
  function stopAll(el) {
    const set = registry.get(el);
    if (set) { Array.from(set).forEach(h => h.stop()); set.clear(); }
  }
  function actions(el) {
    const set = registry.get(el);
    return set ? Array.from(set).filter(h => !h.stopped) : [];
  }
  function stopAction(el, actOrHandle) {
    if (!el) return false;
    let ok = false;
    for (const h of actions(el)) {
      const match = actOrHandle === h || (actOrHandle && typeof actOrHandle === 'object' &&
        (actOrHandle.__caLuaId != null && h.luaId === actOrHandle.__caLuaId ||
         actOrHandle.__caId != null && h.tree.__caId === actOrHandle.__caId));
      if (match) { h.stop(); ok = true; }
    }
    return ok;
  }
  function stopActionByTag(el, tag) {
    let ok = false;
    for (const h of actions(el)) if (h.tag === tag) { h.stop(); ok = true; }
    return ok;
  }
  function getActionByTag(el, tag) {
    for (const h of actions(el)) if (h.tag === tag) return h;
    return null;
  }
  function isRunning(el) { return actions(el).length > 0; }
  function describe(tree) {
    if (!tree) return '';
    if (EASE[tree.type]) return tree.type + '(' + describe(tree.data.act) + ')';
    if (tree.data && tree.data.acts) return tree.type + '[' + tree.data.acts.map(describe).join(',') + ']';
    if (tree.data && tree.data.act) return tree.type + '(' + describe(tree.data.act) + ')';
    const d = Object.assign({}, tree.data);
    if (!Object.keys(d).length && tree.duration) d.d = tree.duration;
    return tree.type + (Object.keys(d).length ? '(' + Object.keys(d).map(k => k + '=' + d[k]).join(',') + ')' : '');
  }

  function setBase(el, partial) {
    const b = baseOf(el);
    Object.assign(b, partial || {});
    apply(el, b);
    return b;
  }

  global.CocosAction = Object.assign(A, {
    EASE, run, stopAll, stopAction, stopActionByTag, getActionByTag, actions, isRunning,
    describe, baseOf, setBase, fieldsOf,
    // cca 短码别名，与 ActionEx.luac 一致
    seq: A.Sequence, spawn: A.Spawn, rep: A.Repeat, loop: A.RepeatForever,
    delay: A.DelayTime, cb: A.CallFunc, callFunc: A.CallFunc,
    breathe: (f, t, d) => A.RepeatForever(A.Sequence(A.ScaleTo(d, t), A.ScaleTo(d, f))),
  });
})(window);
