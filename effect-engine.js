/* 原版 Cocos2d-x Lua 特效帧引擎
 * 依据：app/effect/EffectNode.luac (effectDesignInterval = 1/30)
 *      app/effect/EffectMovingNode.luac (同一套 fN / start / nextFrame / frames / events)
 * 只做原版语义还原，不引入自创缓动或近似曲线。
 */
(function (global) {
  'use strict';

  const FPS = 30;
  const INTERVAL = 1 / FPS;
  const RESERVED = { events: true, scale: true, png: true };
  const num = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : (d == null ? 0 : d);
  };

  function layerKeys(json) {
    return Object.keys(json || {}).filter(k => !RESERVED[k]);
  }

  function parsePlist(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const top = doc.getElementsByTagName('dict')[0];
    if (!top) return { frames: {}, size: [0, 0] };
    function dictToObj(dict) {
      const out = {};
      const kids = dict.children;
      for (let i = 0; i < kids.length; i += 2) {
        const key = kids[i], val = kids[i + 1];
        if (!key || !val || key.tagName !== 'key') continue;
        const k = key.textContent.trim();
        if (val.tagName === 'dict') out[k] = dictToObj(val);
        else if (val.tagName === 'array') out[k] = Array.from(val.children).map(x => x.textContent.trim());
        else out[k] = val.textContent.trim();
      }
      return out;
    }
    const tree = dictToObj(top);
    const frames = {};
    Object.keys(tree.frames || {}).forEach(name => {
      const f = tree.frames[name];
      const rect = /\{\{([^,]+),([^,]+)\},\{([^,]+),([^}]+)\}\}/.exec(f.frame || '');
      const off = /\{([^,]+),([^}]+)\}/.exec(f.offset || '');
      const src = /\{([^,]+),([^}]+)\}/.exec(f.sourceSize || '');
      if (!rect) return;
      frames[name] = {
        x: num(rect[1]), y: num(rect[2]), w: num(rect[3]), h: num(rect[4]),
        ox: off ? num(off[1]) : 0, oy: off ? num(off[2]) : 0,
        rotated: f.rotated === 'true' || f.rotated === '1',
        sw: src ? num(src[1]) : num(rect[3]),
        sh: src ? num(src[2]) : num(rect[4]),
      };
    });
    const sizeMatch = /\{([^,]+),([^}]+)\}/.exec((tree.metadata || {}).size || '');
    return { frames, size: sizeMatch ? [num(sizeMatch[1]), num(sizeMatch[2])] : [0, 0] };
  }

  /* 把 Cocos plist 中的 spriteFrame 精确裁切到 sourceSize 画布，含 offset 与 rotated */
  function cropFrame(atlas, frame) {
    if (!atlas || !frame || !frame.w || !frame.h) return '';
    const sw = Math.max(1, Math.round(frame.sw || frame.w));
    const sh = Math.max(1, Math.round(frame.sh || frame.h));
    const cv = document.createElement('canvas');
    cv.width = sw; cv.height = sh;
    const ctx = cv.getContext('2d');
    // Cocos offset 为 Y-up；CSS 画布 Y-down
    const dx = (sw - (frame.rotated ? frame.h : frame.w)) / 2 + frame.ox;
    const dy = (sh - (frame.rotated ? frame.w : frame.h)) / 2 - frame.oy;
    if (frame.rotated) {
      ctx.save();
      ctx.translate(dx, dy + frame.w);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(atlas, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
      ctx.restore();
    } else {
      ctx.drawImage(atlas, frame.x, frame.y, frame.w, frame.h, dx, dy, frame.w, frame.h);
    }
    return cv.toDataURL();
  }

  function applyTransform(el, st, rootScale) {
    if (!el) return;
    const x = num(st.x), y = num(st.y);
    const rot = num(st.rotation);
    const sx = num(st.scaleX, 1) * (rootScale || 1);
    const sy = num(st.scaleY, 1) * (rootScale || 1);
    el.style.left = x + 'px';
    el.style.bottom = y + 'px';
    el.style.transformOrigin = '50% 50%';
    el.style.transform = 'translate(-50%, 50%) rotate(' + (-rot) + 'deg) scale(' + sx + ',' + sy + ')';
    if (st.opacity != null) el.style.opacity = (num(st.opacity, 255) / 255).toFixed(4);
    if (st.color) {
      const c = st.color;
      if (c.alpha_original != null) el.style.opacity = num(c.alpha_original, 1).toFixed(4);
    }
  }

  function lerp(a, b, p) { return a + (b - a) * p; }

  function interp(start, next, p) {
    const out = {
      x: lerp(num(start.x), num(next.x), p),
      y: lerp(num(start.y), num(next.y), p),
      rotation: lerp(num(start.rotation), num(next.rotation), p),
      scaleX: lerp(num(start.scaleX, 1), num(next.scaleX, 1), p),
      scaleY: lerp(num(start.scaleY, 1), num(next.scaleY, 1), p),
    };
    if (start.opacity != null && next.opacity != null) {
      out.opacity = lerp(num(start.opacity, 255), num(next.opacity, 255), p);
    } else if (start.opacity != null && next.color && next.color.alpha_original != null) {
      out.opacity = lerp(num(start.opacity, 255), num(next.color.alpha_original, 1) * 255, p);
    } else if (start.opacity != null) {
      out.opacity = num(start.opacity, 255);
    }
    return out;
  }

  class Timeline {
    /* opts: { rootScale, createLayer(key, layerInfo, start), setPng(el, png, key),
     *        removeLayer(el, key), onEvent(event, frame), autoStart } */
    constructor(json, opts) {
      this.json = json || {};
      this.opts = opts || {};
      this.rootScale = num(this.json.scale, 1) * (opts.rootScale || 1);
      this.keys = layerKeys(this.json);
      this.frameIndex = 1;
      this.last = {};
      this.layers = {};
      this.playing = false;
      this.paused = false;
      this.done = false;
      this.timer = null;
      this.totalDt = 0;
      this.speed = 1;
      this.host = opts.host || null;
      this.step(); // 原版 ctor 默认显示第一帧
    }

    _ensureLayer(key, info, start, frameKey) {
      if (this.layers[key]) return this.layers[key];
      let el = this.opts.createLayer ? this.opts.createLayer(key, info, start, frameKey) : null;
      if (!el) {
        el = document.createElement('div');
        el.style.position = 'absolute';
        el.style.width = '0'; el.style.height = '0';
        el.style.overflow = 'visible';
        el.dataset.effectLayer = key;
      }
      this.layers[key] = el;
      return el;
    }

    _setPng(el, png, key) {
      if (png && this.opts.setPng) this.opts.setPng(el, png, key);
    }

    _remove(key) {
      const el = this.layers[key];
      if (el && this.opts.removeLayer) this.opts.removeLayer(el, key);
      else if (el && el.parentNode) el.parentNode.removeChild(el);
      delete this.layers[key];
      delete this.last[key];
    }

    stepLayer(key, frameIndex) {
      const info = this.json[key];
      if (!info) return;
      const fx = 'f' + frameIndex;
      let lastStart = this.last[key];

      if (lastStart || info[fx]) {
        if (info[fx] && info[fx].remove) {
          this._remove(key);
          return;
        }
        if (info[fx]) lastStart = this.last[key] = frameIndex;
        const el = this._ensureLayer(key, info, (info[fx] || info['f' + lastStart] || {}).start || {}, fx);

        if (lastStart === frameIndex) {
          const st = info[fx].start || {};
          applyTransform(el, st, this.rootScale);
          if (st.png) this._setPng(el, st.png, key);
        } else if (lastStart != null) {
          const prevFx = 'f' + lastStart;
          const prev = info[prevFx];
          if (prev && prev.nextFrame != null) {
            const nextFx = prev.nextFrame;
            if (info[nextFx] && info[nextFx].remove) return;
            const frames = Math.max(1, num(prev.frames, 1));
            const p = (frameIndex - lastStart) / frames;
            const start = prev.start || {};
            const next = (info[nextFx] || {}).start || start;
            applyTransform(el, interp(start, next, p), this.rootScale);
            if (p >= 1 && next.png) this._setPng(el, next.png, key);
          }
        }
      }
    }

    step() {
      if (this.done) return false;
      const idx = this.frameIndex;
      const fx = 'f' + idx;
      for (let i = 0; i < this.keys.length; i++) {
        this.stepLayer(this.keys[i], idx);
      }
      const ev = (this.json.events || {})[fx];
      if (ev && this.opts.onEvent) this.opts.onEvent(ev, idx);
      this.frameIndex = idx + 1;
      if (ev === 'forever') {
        this.frameIndex = 1;
      } else if (ev === 'finish') {
        this.done = true;
        this.pause();
        return false;
      }
      return true;
    }

    _tick(dt) {
      if (this.host && !this.host.isConnected) { this.stop(); return; }
      if (!this.playing || this.paused) return;
      this.totalDt += dt;
      const interval = INTERVAL / this.speed;
      let count = Math.floor(this.totalDt / interval);
      if (count > this.speed) count = Math.floor(this.speed);
      for (let i = 0; i < count; i++) {
        this.totalDt -= interval;
        if (!this.step()) break;
      }
    }

    play() {
      if (this.done) { this.reset(); this.done = false; }
      this.playing = true; this.paused = false;
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => this._tick(INTERVAL), Math.round(INTERVAL * 1000));
      return this;
    }

    pause() { this.paused = true; return this; }
    resume() { this.paused = false; return this; }
    setSpeed(v) { this.speed = Math.max(0.1, num(v, 1)); return this; }

    stop() {
      this.playing = false;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      this.keys.forEach(k => this._remove(k));
      this.frameIndex = 1;
      this.last = {};
      return this;
    }

    reset() {
      this.keys.forEach(k => this._remove(k));
      this.frameIndex = 1;
      this.last = {};
      this.done = false;
      this.step();
      return this;
    }

    destroy() { this.stop(); return this; }
  }

  global.EffectEngine = { FPS, INTERVAL, parsePlist, cropFrame, applyTransform, lerp, interp, Timeline, layerKeys };
})(window);
