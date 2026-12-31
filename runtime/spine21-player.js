/* 原版 Spine 2.1.27 骨骼动画播放器
 * 使用官方 spine-js 2.1.25 + 官方 SkeletonBinary.cs 直译解析器，
 * 直接加载原版 assets/spine/*.skel + *.atlas + *.png，不修改任何业务 Lua。
 */
(function (global) {
  'use strict';
  spine.Bone.yDown = true; // 原版 cocos2d-x Spine 2.1 坐标系
  // 官方 spine-js 2.1.25 的 FlipX/FlipYTimeline.apply 漏写 this.boneIndex，
  // 按官方 spine-c 的对应实现补最小垫片，不改 vendor 原文件
  for (const [Ctor, field] of [[spine.FlipXTimeline, 'flipX'], [spine.FlipYTimeline, 'flipY']]) {
    Ctor.prototype.apply = function (skeleton, lastTime, time, firedEvents, alpha) {
      const frames = this.frames;
      if (time < frames[0]) {
        if (lastTime > time) this.apply(skeleton, lastTime, Number.MAX_VALUE, null, 0);
        return;
      } else if (lastTime > time) lastTime = -1;
      const frameIndex = (time >= frames[frames.length - 2] ? frames.length : spine.Animation.binarySearch(frames, time, 2)) - 2;
      if (frames[frameIndex] < lastTime) return;
      skeleton.bones[this.boneIndex][field] = frames[frameIndex + 1] != 0;
    };
  }
  const cache = new Map();

  // 原版 mask 图集封装：4B "mask" + u32 JPEG 长度 + u32 PNG 长度 + JPEG(RGB) + 灰度 PNG(Alpha)
  // 按原版新 UI 图解码链路把 JPEG 的 RGB 与灰度 PNG 的亮度合成 RGBA；不修改 assets/ 原版字节
  function decodeBlob(blob) {
    const objUrl = URL.createObjectURL(blob);
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(objUrl); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(objUrl); reject(new Error('Spine image decode failed')); };
      img.src = objUrl;
    });
  }
  async function loadImage(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Spine image load failed: ' + url);
    const buf = await r.arrayBuffer();
    const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
    if (head[0] === 0x6d && head[1] === 0x61 && head[2] === 0x73 && head[3] === 0x6b && buf.byteLength >= 12) {
      const dv = new DataView(buf);
      const jpegSize = dv.getUint32(4, true);
      const jpegBlob = new Blob([buf.slice(12, 12 + jpegSize)], { type: 'image/jpeg' });
      const maskBlob = new Blob([buf.slice(12 + jpegSize)], { type: 'image/png' });
      const [rgb, mask] = await Promise.all([decodeBlob(jpegBlob), decodeBlob(maskBlob)]);
      const c = document.createElement('canvas');
      c.width = rgb.naturalWidth;
      c.height = rgb.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(rgb, 0, 0);
      const out = ctx.getImageData(0, 0, c.width, c.height);
      const mc = document.createElement('canvas');
      mc.width = c.width;
      mc.height = c.height;
      const mctx = mc.getContext('2d', { willReadFrequently: true });
      mctx.drawImage(mask, 0, 0, c.width, c.height);
      const alpha = mctx.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < out.data.length; i += 4) out.data[i + 3] = alpha[i];
      ctx.putImageData(out, 0, 0);
      // 兼容 spine21-player 对 HTMLImageElement 的 complete/naturalWidth 检查
      c.complete = true;
      c.naturalWidth = c.width;
      c.naturalHeight = c.height;
      return c;
    }
    return decodeBlob(new Blob([buf]));
  }
  function fetchText(url) {
    return fetch(url).then(r => {
      if (!r.ok) throw new Error('Spine asset missing: ' + url);
      return r.arrayBuffer();
    });
  }

  function load(name, base) {
    const key = (base || '../assets/spine/') + name;
    if (cache.has(key)) return cache.get(key);
    // 缓存进行中的 Promise：同一骨骼被多个 Spine 节点并发挂载时只拉取一次
    // .skel/.atlas/.png，避免虚拟时间下重复网络请求持续挂起时间推进
    const p = loadImpl(name, base).catch(e => { cache.delete(key); throw e; });
    cache.set(key, p);
    return p;
  }
  async function loadImpl(name, base) {
    const b = base || '../assets/spine/';
    const [skelBuf, atlasBuf] = await Promise.all([fetchText(b + name + '.skel'), fetchText(b + name + '.atlas')]);
    const atlasText = new TextDecoder('utf-8').decode(atlasBuf);
    const pageImages = [];
    const atlas = new spine.Atlas(atlasText, {
      load(page, filename) {
        pageImages.push({ page, url: b + filename.trim() });
      }
    });
    const json = new spine.SkeletonBinary(skelBuf).readSkeletonData();
    const baseLoader = new spine.AtlasAttachmentLoader(atlas);
    // cocos2d-x Spine 对图集中不存在的附件返回 nil 并跳过绘制；
    // 官方 spine-js 会抛异常（原版 BG.skel 的 idle 动画引用了图集中没有的 bj 附件）
    const loader = {};
    for (const k of ['newRegionAttachment', 'newMeshAttachment', 'newSkinnedMeshAttachment']) {
      loader[k] = function (skin, attName, path) {
        try { return baseLoader[k](skin, attName, path); }
        catch (e) { return null; }
      };
    }
    const data = new spine.SkeletonJson(loader).readSkeletonData(json, name);
    // 官方 spine-js 2.1.25 的 readAnimation 对 ik 时间线使用 undefined frameCount，
    // 导致 duration=NaN、循环播放 time % NaN 污染全部骨骼；按各时间线末帧重算时长
    for (const a of data.animations) {
      let duration = 0;
      for (const tl of a.timelines) {
        const step = (tl instanceof spine.ColorTimeline) ? 5
          : (tl instanceof spine.RotateTimeline || tl instanceof spine.FlipXTimeline || tl instanceof spine.FlipYTimeline) ? 2
          : (tl instanceof spine.AttachmentTimeline || tl instanceof spine.DrawOrderTimeline ||
             tl instanceof spine.EventTimeline || tl instanceof spine.FfdTimeline) ? 1 : 3;
        const last = tl.frames[tl.frames.length - step];
        if (typeof last === 'number' && isFinite(last)) duration = Math.max(duration, last);
      }
      a.duration = duration;
    }
    await Promise.all(pageImages.map(p => loadImage(p.url).then(img => {
      p.page.rendererObject = img;
    })));
    return { name, data, atlas, ready: true };
  }

  /** 绘制单个 RegionAttachment，按官方 spine-canvas.js 变换 + atlas 裁剪区域 */
  function drawRegion(ctx, slot, attachment) {
    const region = attachment.rendererObject;
    if (!region || !region.page || !region.page.rendererObject) return;
    const img = region.page.rendererObject;
    if (!img.complete || !img.naturalWidth) return;
    const bone = slot.bone;
    const x = bone.worldX + attachment.x * bone.m00 + attachment.y * bone.m01;
    const y = bone.worldY + attachment.x * bone.m10 + attachment.y * bone.m11;
    const rot = -(bone.worldRotation + attachment.rotation) * Math.PI / 180;
    const sx = bone.worldScaleX * attachment.scaleX;
    const sy = bone.worldScaleY * attachment.scaleY;
    const w = attachment.width || region.width;
    const h = attachment.height || region.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    if (region.rotate) {
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(img, region.x, region.y, region.height, region.width,
        -h / 2, -w / 2, h, w);
    } else {
      ctx.drawImage(img, region.x, region.y, region.width, region.height,
        -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  /** 官方 SkinnedMeshAttachment.c:75 computeWorldVertices 的 JS 直译（含 FFD 顶点偏移） */
  function computeSkinnedVertices(attachment, slot) {
    const bones = slot.bone.skeleton.bones;
    const bArr = attachment.bones, wArr = attachment.weights;
    const ffd = slot.attachmentVertices || [];
    const out = new Float32Array(wArr.length); // 顶点数 = weights.length / 3，输出 2 倍
    let w = 0, v = 0, b = 0, f = 0;
    for (; v < bArr.length; w += 2) {
      let wx = 0, wy = 0;
      const nn = bArr[v] + v;
      v++;
      for (; v <= nn; v++, b += 3, f += 2) {
        const bone = bones[bArr[v]];
        const vx = wArr[b] + (ffd[f] || 0), vy = wArr[b + 1] + (ffd[f + 1] || 0), weight = wArr[b + 2];
        wx += (vx * bone.m00 + vy * bone.m01 + bone.worldX) * weight;
        wy += (vx * bone.m10 + vy * bone.m11 + bone.worldY) * weight;
      }
      out[w] = wx; out[w + 1] = wy;
    }
    return out;
  }

  /** 绘制 MeshAttachment：按三角形做仿射纹理映射（Canvas2D） */
  function drawMesh(ctx, slot, attachment) {
    const region = attachment.rendererObject;
    if (!region || !region.page || !region.page.rendererObject) return;
    const img = region.page.rendererObject;
    if (!img.complete || !img.naturalWidth) return;
    const bone = slot.bone;
    const skinned = attachment instanceof spine.SkinnedMeshAttachment;
    const verts = skinned ? computeSkinnedVertices(attachment, slot) : attachment.vertices;
    const uvs = attachment.uvs, tris = attachment.triangles;
    if (!verts || !uvs || !tris) return;
    const m00 = skinned ? 1 : bone.m00, m01 = skinned ? 0 : bone.m01;
    const m10 = skinned ? 0 : bone.m10, m11 = skinned ? 1 : bone.m11;
    const wx = skinned ? 0 : bone.worldX, wy = skinned ? 0 : bone.worldY;
    const rx = region.x, ry = region.y, rw = region.width, rh = region.height;
    const rotate = region.rotate;
    for (let i = 0; i < tris.length; i += 3) {
      const i0 = tris[i], i1 = tris[i + 1], i2 = tris[i + 2];
      const x0 = wx + verts[i0 * 2] * m00 + verts[i0 * 2 + 1] * m01;
      const y0 = wy + verts[i0 * 2] * m10 + verts[i0 * 2 + 1] * m11;
      const x1 = wx + verts[i1 * 2] * m00 + verts[i1 * 2 + 1] * m01;
      const y1 = wy + verts[i1 * 2] * m10 + verts[i1 * 2 + 1] * m11;
      const x2 = wx + verts[i2 * 2] * m00 + verts[i2 * 2 + 1] * m01;
      const y2 = wy + verts[i2 * 2] * m10 + verts[i2 * 2 + 1] * m11;
      // spine-js 2.1 的 Atlas.updateUVs 以图集左上角为原点（region.v = region.y / page.height，V 向下递增），
      // SkeletonJson.updateUVs 直接算出 0..1 归一化图集 UV，不能再翻 V
      const uv = (k) => {
        const u = uvs[k * 2], v = uvs[k * 2 + 1];
        return { x: u * img.naturalWidth, y: v * img.naturalHeight };
      };
      const t0 = uv(i0), t1 = uv(i1), t2 = uv(i2);
      const det = (t1.x - t0.x) * (t2.y - t0.y) - (t2.x - t0.x) * (t1.y - t0.y);
      if (Math.abs(det) < 1e-6) continue;
      const a = ((x1 - x0) * (t2.y - t0.y) - (x2 - x0) * (t1.y - t0.y)) / det;
      const b = ((y1 - y0) * (t2.y - t0.y) - (y2 - y0) * (t1.y - t0.y)) / det;
      const c = ((x2 - x0) * (t1.x - t0.x) - (x1 - x0) * (t2.x - t0.x)) / det;
      const d = ((y2 - y0) * (t1.x - t0.x) - (y1 - y0) * (t2.x - t0.x)) / det;
      const e = x0 - a * t0.x - c * t0.y, f = y0 - b * t0.x - d * t0.y;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath();
      ctx.clip();
      ctx.transform(a, b, c, d, e, f);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
      global.__meshDrawStats = global.__meshDrawStats || { tris: 0, last: null };
      global.__meshDrawStats.tris++;
      if (!global.__meshDrawStats.last) global.__meshDrawStats.last = { x0, y0, t0, t1, t2, a, b, c, d, e, f, iw: img.naturalWidth, wx, wy, m00, vlen: verts.length, v0: verts[0], v1: verts[1], i0 };
    }
  }

  function drawSkeleton(ctx, skeleton) {
    const order = skeleton.drawOrder;
    for (let i = 0; i < order.length; i++) {
      const slot = order[i], att = slot.attachment;
      // 官方 spine-js 2.1.25 的 SkinnedMeshAttachment 不继承 MeshAttachment，必须显式分发；
      // 否则主角 2.skel 中 12 个蒙皮附件（身体/腿/下摆/手臂等）会被全部跳过
      if (att instanceof spine.RegionAttachment) drawRegion(ctx, slot, att);
      else if (att instanceof spine.MeshAttachment || att instanceof spine.SkinnedMeshAttachment) drawMesh(ctx, slot, att);
    }
  }

  /** 把原版骨骼动画绑定到指定 canvas，供 Lua 节点树 DOM 桥接实时驱动 */
  async function attach(canvas, name, opts) {
    opts = opts || {};
    const asset = await load(name, opts.base);
    canvas.width = opts.width || canvas.width || 640;
    canvas.height = opts.height || canvas.height || 1138;
    const ctx = canvas.getContext('2d');
    const skeleton = new spine.Skeleton(asset.data);
    skeleton.x = opts.x || 0;
    skeleton.y = opts.y || 0;
    skeleton.scaleX = opts.scaleX == null ? 1 : opts.scaleX;
    skeleton.scaleY = opts.scaleY == null ? 1 : opts.scaleY;
    const state = new spine.AnimationState(new spine.AnimationStateData(asset.data));
    const anim = opts.animation === null ? null
      : ((opts.animation && asset.data.findAnimation(opts.animation)) || asset.data.animations[0]);
    if (anim) state.setAnimation(0, anim, opts.loop !== false);
    spine.Bone.yDown = true;
    // 原版 cocos2d-x sp.Spine:setContentSize 按 SkeletonData 的设计尺寸等比适配节点内容区，
    // 而不是只套用 SpineCache 传入的缓存缩放；否则主角在 (282,320) 内容区中偏小且左右偏移
    const baseScale = opts.canvasScale || 1;
    const dw = asset.data.width || 0, dh = asset.data.height || 0;
    const fit = (dw > 10 && dh > 10) ? Math.min(canvas.width / dw, canvas.height / dh) : baseScale;
    // 原版 SpineCacheManager 的缓存缩放（如 KnightImg 传 0.47）即权威缩放；
    // fitContent 只负责在骨骼超出内容区时等比收敛，绝不放大超过原版缩放
    const scale = opts.fitContent ? Math.min(baseScale, fit) : baseScale;
    let last = performance.now();
    let raf = 0;
    let stopped = false;
    // 按原版骨骼初始姿势的包围盒自动居中（不同 Spine 资源原点不同）
    state.apply(skeleton);
    skeleton.updateWorldTransform();
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (const b of skeleton.bones) {
      minx = Math.min(minx, b.worldX); maxx = Math.max(maxx, b.worldX);
      miny = Math.min(miny, b.worldY); maxy = Math.max(maxy, b.worldY);
    }
    const cx = isFinite(minx) ? (minx + maxx) / 2 : 0;
    const cy = isFinite(miny) ? (miny + maxy) / 2 : 0;
    // 原版 sp.Spine 语义：骨骼根节点 (0,0) 绘制在节点锚点处（anchorPoint 相对内容区），
    // 而不是骨骼包围盒中心；KnightImg 的 spineAni 设 anchor(0.5,0) → 根节点落在内容区底边中心
    const ax = opts.ax == null ? 0.5 : Number(opts.ax);
    const ay = opts.ay == null ? 0 : Number(opts.ay);
    const ox = opts.x != null ? opts.x : (opts.origin === 'anchor' ? canvas.width * ax : canvas.width / 2 - cx * scale);
    const oy = opts.y != null ? opts.y : (opts.origin === 'anchor' ? canvas.height * (1 - ay) : canvas.height / 2 - cy * scale);
    function step(dt) {
      state.update(dt);
      state.apply(skeleton);
      skeleton.updateWorldTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      drawSkeleton(ctx, skeleton);
      ctx.restore();
    }
    function frame(now) {
      if (stopped) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      step(dt);
      raf = requestAnimationFrame(frame);
    }
    step(0); // 首帧同步绘制，attach 返回即可读像素
    if (!opts.once) raf = requestAnimationFrame(frame);
    return {
      canvas, skeleton, state, asset, step,
      dbg: { ox, oy, scale, cx, cy, maxy, ax, ay, opts: { width: opts.width, height: opts.height, origin: opts.origin, canvasScale: opts.canvasScale } },
      setAnimation(animName, loop) {
        if (animName && asset.data.findAnimation(animName)) {
          state.setAnimationByName(0, animName, loop !== false);
        } else {
          state.clearTracks();
          skeleton.setToSetupPose();
        }
        step(0);
      },
      setTimeScale(v) { state.timeScale = v || 1; },
      stop() { stopped = true; cancelAnimationFrame(raf); }
    };
  }

  /** 创建挂载在舞台上的 canvas 并播放原版骨骼动画 */
  async function mount(name, opts) {
    opts = opts || {};
    const canvas = document.createElement('canvas');
    canvas.className = 'lua-spine-canvas';
    if (opts.style) Object.assign(canvas.style, opts.style);
    else Object.assign(canvas.style, { position: 'absolute', left: '0px', bottom: '0px', pointerEvents: 'none' });
    const h = await attach(canvas, name, opts);
    return { canvas, skeleton: h.skeleton, state: h.state, asset: h.asset, step: h.step, stop: h.stop };
  }

  global.Spine21Player = { load, mount, attach, drawSkeleton, cache };
})(window);
