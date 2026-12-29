/* 原版 EffectMovingNode 运行时：解析 moving/moving_*.json（197 个）并播放 30FPS 关键帧
 * 依据：app/effect/EffectMovingNode.luac
 * 与 EffectNode 不同：图层节点由 effectFunction(key) 注入（文本 / 图片 / UI 组件）。
 */
(function (global) {
  'use strict';
  const E = global.EffectEngine;
  if (!E) throw new Error('effect-engine.js must be loaded first');

  const BASE = 'assets/moving/';
  const cache = new Map();

  function load(name) {
    if (!name) return Promise.resolve(null);
    if (cache.has(name)) return cache.get(name);
    const p = fetch(BASE + name + '.json')
      .then(r => r.ok ? r.json() : null)
      .catch(() => null);
    cache.set(name, p);
    return p;
  }

  function create(name, opts) {
    const o = opts || {};
    const root = document.createElement('div');
    root.className = 'csb-moving-player';
    root.dataset.moving = name;
    root.style.cssText = 'position:absolute;left:0;bottom:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:' + (o.zIndex || 55);
    let timeline = null;
    let destroyed = false;

    function build(json) {
      timeline = new E.Timeline(json, {
        host: root,
        createLayer(key, info) {
          let el = null;
          if (o.createNode) el = o.createNode(key, info);
          if (!el && o.nodes) {
            const v = o.nodes[key];
            el = typeof v === 'function' ? v(key, info) : v;
          }
          if (!el) {
            el = document.createElement('div');
            el.dataset.movingLayer = key;
            el.style.cssText = 'position:absolute;left:0;bottom:0;width:0;height:0;overflow:visible;';
          }
          el.style.zIndex = String(Number(info.order != null ? info.order : 0));
          root.appendChild(el);
          return el;
        },
        setPng(el, png) {
          if (o.setPng) o.setPng(el, png);
          else {
            let im = el.querySelector('img');
            if (!im) {
              im = document.createElement('img');
              im.style.cssText = 'position:absolute;left:50%;bottom:50%;transform:translate(-50%,50%);max-width:none;';
              el.appendChild(im);
            }
            im.src = png;
          }
        },
        removeLayer(el) { if (el.parentNode) el.parentNode.removeChild(el); },
        onEvent(ev, frame) { if (o.onEvent) o.onEvent(ev, frame); },
      });
      if (o.frame) {
        for (let i = 1; i < o.frame; i++) if (!timeline.step()) break;
      }
      if (o.autoplay !== false) timeline.play();
      if (o.onReady) o.onReady(api);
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
      loadPromise: load(name).then(json => { if (!destroyed && json) build(json); return json; }),
    };
    return api;
  }

  async function mount(container, name, opts) {
    const p = create(name, opts);
    container.appendChild(p.el);
    await p.loadPromise;
    return p;
  }

  global.MovingPlayer = { load, create, mount, cache };
})(window);
