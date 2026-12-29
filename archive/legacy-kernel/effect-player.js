/* 原版 EffectNode 运行时：加载 effect/<name>/<name>.json + .plist 并播放 30FPS 图层关键帧
 * 依据：app/effect/EffectNode.luac（jsonGetter / pngIniter / _loadResource / _createSub / _step）
 */
(function (global) {
  'use strict';
  const E = global.EffectEngine;
  if (!E) throw new Error('effect-engine.js must be loaded first');

  const BASE = 'assets/effect/';
  const cache = new Map();
  const dataUrlCache = new Map();

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('effect atlas load failed: ' + src));
      im.src = src;
    });
  }

  async function load(name) {
    if (!name) return null;
    if (cache.has(name)) return cache.get(name);
    const p = (async () => {
      const dir = BASE + name + '/' + name;
      const [jres, pres, rres] = await Promise.allSettled([
        fetch(dir + '.json').then(r => { if (!r.ok) throw new Error('json'); return r.json(); }),
        fetch(dir + '.plist').then(r => { if (!r.ok) throw new Error('plist'); return r.text(); }),
        fetch(dir + '.png').then(r => { if (!r.ok) throw new Error('png'); return r.blob(); }),
      ]);
      if (jres.status !== 'fulfilled') return null;
      const json = jres.value;
      const atlas = pres.status === 'fulfilled' && rres.status === 'fulfilled'
        ? await loadImage(URL.createObjectURL(rres.value)) : null;
      const plist = pres.status === 'fulfilled' ? E.parsePlist(pres.value) : { frames: {}, size: [0, 0] };
      const entry = { name, json, atlas, plist, children: [] };
      // 原版 EffectNode:_createSub 中 subInfo.effect 的嵌套子特效
      const deps = new Set();
      E.layerKeys(json).forEach(k => {
        const v = json[k];
        if (v && v.effect) deps.add(v.effect);
      });
      for (const d of deps) {
        const sub = await load(d);
        if (sub) entry.children.push(sub);
      }
      return entry;
    })();
    cache.set(name, p);
    return p;
  }

  function frameUrl(entry, png) {
    if (!png || !entry || !entry.atlas) return '';
    const ck = entry.name + '|' + png;
    if (dataUrlCache.has(ck)) return dataUrlCache.get(ck);
    let f = entry.plist.frames[png];
    if (!f) {
      const alt = Object.keys(entry.plist.frames)[0];
      if (!alt) return '';
      f = entry.plist.frames[alt];
    }
    const url = E.cropFrame(entry.atlas, f);
    dataUrlCache.set(ck, url);
    return url;
  }

  function create(name, opts) {
    const o = opts || {};
    const root = document.createElement('div');
    root.className = 'csb-effect-player';
    root.dataset.effect = name;
    root.style.cssText = 'position:absolute;left:0;bottom:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:' + (o.zIndex || 60);
    let timeline = null;
    let entry = null;
    let destroyed = false;

    function build(e) {
      entry = e;
      const json = e.json;
      timeline = new E.Timeline(json, {
        host: root,
        rootScale: o.rootScale || 1,
        createLayer(key, info) {
          const el = document.createElement('div');
          el.dataset.effectLayer = key;
          el.style.cssText = 'position:absolute;left:0;bottom:0;width:0;height:0;overflow:visible;';
          el.style.zIndex = String(Number(info.order != null ? info.order : 0));
          if (info.effect) {
            const sub = create(info.effect, { rootScale: 1, zIndex: 0 });
            if (sub) {
              sub.el.style.position = 'absolute';
              sub.el.style.left = '0'; sub.el.style.bottom = '0';
              el.appendChild(sub.el);
              el._subEffect = sub;
            }
          } else {
            const im = document.createElement('img');
            im.className = 'csb-effect-frame';
            im.style.cssText = 'position:absolute;left:50%;bottom:50%;transform:translate(-50%,50%);max-width:none;max-height:none;';
            im.draggable = false;
            el.appendChild(im);
          }
          root.appendChild(el);
          return el;
        },
        setPng(el, png) {
          const im = el.querySelector('img.csb-effect-frame');
          if (!im) return;
          const url = frameUrl(entry, png);
          if (url) im.src = url;
          const f = entry.plist.frames[png];
          if (f) {
            im.style.width = (f.sw || f.w) + 'px';
            im.style.height = (f.sh || f.h) + 'px';
          }
        },
        onEvent(ev, frame) {
          if (o.onEvent) o.onEvent(ev, frame);
        },
      });
      if (o.frame) {
        for (let i = 1; i < o.frame; i++) if (!timeline.step()) break;
      }
      if (o.autoplay !== false) timeline.play();
    }

    const api = {
      el: root,
      get ready() { return !!timeline; },
      get done() { return timeline ? timeline.done : false; },
      play() { if (timeline) timeline.play(); return api; },
      pause() { if (timeline) timeline.pause(); return api; },
      stop() { if (timeline) timeline.stop(); return api; },
      setSpeed(v) { if (timeline) timeline.setSpeed(v); return api; },
      destroy() {
        destroyed = true;
        if (timeline) timeline.destroy();
        if (root.parentNode) root.parentNode.removeChild(root);
        return api;
      },
      loadPromise: load(name).then(e => { if (!destroyed && e) build(e); return e; })
        .catch(() => null),
    };
    return api;
  }

  // 特效目录及其递归依赖是否已完整入仓（由 tools/gen_effect_manifest.js 从
  // assets/effect/ 实际文件生成 data/effect-manifest.js，同步判断，避免挂载空特效）
  const MANIFEST = global.EFFECT_MANIFEST || { available: [], deps: {} };
  const AVAILABLE = new Set(MANIFEST.available);
  function isAvailable(name) {
    return !!name && AVAILABLE.has(name);
  }

  async function mount(container, name, opts) {
    const p = create(name, opts);
    container.appendChild(p.el);
    await p.loadPromise;
    return p;
  }

  global.EffectPlayer = { load, create, mount, cache, isAvailable, deps: MANIFEST.deps };
})(window);
