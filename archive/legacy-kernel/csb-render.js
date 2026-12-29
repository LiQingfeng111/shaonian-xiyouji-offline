/* 原版 Cocos Studio 2.1 CSB 布局渲染器（基于 FlatBuffers 解析结果 csb_json/）
 * Cocos 左下原点 Y 向上 -> CSS left / bottom 直接对应，零误差
 * 支持路径级文本/贴图覆盖与点击回调，便于把原版 UI 接入离线业务逻辑
 */
(function () {
  'use strict';
  const cache = new Map();
  function norm(path) {
    return String(path || '').replace(/\\/g, '/').replace(/^csb\//, '').replace(/\.csb$/i, '');
  }
  async function load(path) {
    const key = norm(path);
    if (cache.has(key)) return cache.get(key);
    const res = await fetch((window.CSB_BASE || '') + 'csb_json/' + key + '.json');
    if (!res.ok) throw new Error('CSB not found: ' + key);
    const doc = await res.json();
    cache.set(key, doc);
    return doc;
  }
  function asset(path) {
    if (!path) return '';
    return 'assets/' + String(path).replace(/\\/g, '/').replace(/^\/+/, '');
  }
  function rgba(c, alpha) {
    if (!c) return 'rgba(255,255,255,' + ((alpha == null ? 255 : alpha) / 255) + ')';
    const a = ((c.a == null ? 255 : c.a) / 255) * ((alpha == null ? 255 : alpha) / 255);
    return 'rgba(' + (c.r ?? 255) + ',' + (c.g ?? 255) + ',' + (c.b ?? 255) + ',' + a + ')';
  }
  function resPath(o) {
    for (const k of ['fileNameData', 'normalData', 'backGroundImageData', 'textureData', 'pressedData']) {
      if (o[k] && o[k].path) return asset(o[k].path);
    }
    return '';
  }
  function pick(mapPath, mapName, path, name) {
    if (mapPath && mapPath[path] != null) return mapPath[path];
    if (mapName && mapName[name] != null) return mapName[name];
    return null;
  }
  // 原版通用按钮模板 CSB 中的占位文案，Lua 会经 UpdateButtonHelper.updateBigButton/updateButton 覆盖。
  // 前端未注入真实文案时绝不能把模板占位渲染出来（否则出现「大型按钮」「小按钮」与真实文案重叠）。
  const PLACEHOLDER_TEXT = new Set([
    '大型按钮', '小按钮', 'Text Label', 'Text', '按 钮', '按 钮 1', '按钮', 'Label', 'Lable', '文本',
    // 原版 CSB 模板占位：Lua 运行时由服务端配置覆盖，离线无数据时不得裸露
    'Button', 'III', 'desc', '奖 励', '活动名称', '活动描述', 'X100', 'X0', 'x0', 'x20', '0', '-',
    '00:00', '15:00', '第\n1\n天', '已领取', '领取', '玩家名字六字'
  ]);

  function buildNode(node, opts, parentPath) {
    opts = opts || {};
    opts.pending = opts.pending || [];
    const cls = node.class || 'Node';
    const o = node.options || {};
    const w = o.widgetOptions || o.nodeOptions || o;
    const pos = w.position || {}, sz = w.size || {}, anc = w.anchorPoint || {};
    const sc = w.scale || {}, rot = w.rotationSkew || {};
    const W = sz.width || 0, H = sz.height || 0;
    const x = pos.x || 0, y = pos.y || 0;
    const ax = anc.scaleX || 0, ay = anc.scaleY || 0;
    const name = w.name || '';
    const path = parentPath ? (parentPath + '/' + name) : (name || cls);

    const el = document.createElement('div');
    el.className = 'csb-node csb-' + cls.toLowerCase();
    if (name) { el.dataset.csbName = name; el.dataset.name = name; }
    el.dataset.csbPath = path;
    el.dataset.csbClass = cls;
    el.style.position = 'absolute';
    el.style.left = (x - ax * W) + 'px';
    el.style.bottom = (y - ay * H) + 'px';
    // Cocos Studio 的 TopEdge 约束按父容器顶边定位；原版根层在 9:16 屏上 setContentSize(640,1138)，
    // 而 CSB 以 640x960 设计，故顶端对齐节点需补偿 178px 才能与真机截图一致。
    const lc = w.layoutComponent || {};
    // 只有直接挂在全屏容器（设计高 960）下的 TopEdge 节点才随容器扩展到 1138 上移；
    // 零高度 SingleNode 等局部坐标父节点不能再叠加，否则下拉控件会被推飞出屏。
    if (lc.verticalEdge === 'TopEdge' && opts && opts.stageExtraY && (opts.parentDesignH || 0) >= 900) {
      el.style.bottom = (parseFloat(el.style.bottom) + opts.stageExtraY) + 'px';
    }
    const ovOff = opts && opts.offsetByPath && opts.offsetByPath[path];
    if (ovOff) {
      if (ovOff.x) el.style.left = (parseFloat(el.style.left) + ovOff.x) + 'px';
      if (ovOff.y) el.style.bottom = (parseFloat(el.style.bottom) + ovOff.y) + 'px';
    }
    if (W) el.style.width = W + 'px';
    if (H) el.style.height = H + 'px';
    if (w.visible === false || (opts && opts.hideByPath && opts.hideByPath.includes(path))) el.style.display = 'none';
    if (w.alpha != null && w.alpha < 255) el.style.opacity = (w.alpha / 255).toFixed(3);
    const sx = sc.scaleX == null ? 1 : sc.scaleX, sy = sc.scaleY == null ? 1 : sc.scaleY;
    const rx = rot.rotationSkewX || 0;
    if (sx !== 1 || sy !== 1 || rx) {
      el.style.transformOrigin = (ax * 100) + '% ' + ((1 - ay) * 100) + '%';
      el.style.transform = (rx ? 'skewX(' + (-rx) + 'deg) ' : '') + 'scale(' + sx + ',' + sy + ')';
    }
    if (o.clipEnabled) el.style.overflow = 'hidden';

    let img = resPath(o);
    const ovAsset = opts && pick(opts.assetByPath, opts.assetByName, path, name);
    if (ovAsset != null) img = ovAsset ? asset(ovAsset) : '';
    if (img && /\.(png|jpg|jpeg|webp)$/i.test(img) && W && H) {
      if (cls !== 'Text' && cls !== 'TextField' && cls !== 'TextBMFont') {
        const im = document.createElement('img');
        im.src = img; im.className = 'csb-img';
        im.style.width = '100%'; im.style.height = '100%';
        im.style.display = 'block'; im.style.objectFit = 'fill';
        im.onerror = () => { im.style.visibility = 'hidden'; };
        el.appendChild(im);
      }
    } else if ((cls === 'Panel' || cls === 'Layout' || cls === 'ScrollView' || cls === 'ListView') && (o.colorType || 0) > 0) {
      // Cocos Studio 编辑器默认「未设置背景色」占位为 (150,200,255,255)；原版 CSLoader 将其视为透明容器，
      // 若直接绘制会在这 99 个 CSB 的 Panel 上出现大面积蓝色遮罩（背包/任务/充值等页面）。
      const bc = o.bgColor || {};
      const isStudioDefaultBlue = bc.r === 150 && bc.g === 200 && bc.b === 255;
      let col = '';
      if (!isStudioDefaultBlue) {
        col = o.colorType === 2 && o.bgStartColor
          ? 'linear-gradient(90deg,' + rgba(o.bgStartColor, o.bgColorOpacity) + ',' + rgba(o.bgEndColor || o.bgStartColor, o.bgColorOpacity) + ')'
          : rgba(o.bgColor || o.bgStartColor, o.bgColorOpacity);
      }
      el.style.background = col;
    }

    const ovText = opts && pick(opts.textByPath, opts.textByName, path, name);
    let txt = ovText != null ? ovText : (o.text != null ? o.text : (o.stringValue != null ? o.stringValue : ''));
    // 运行时 Cell / 子层模板中的文本由 Lua setUpdateCell 动态覆盖，无配置时不裸露占位
    if (opts && opts.hideText) txt = '';
    if (ovText == null && PLACEHOLDER_TEXT.has(String(txt || '').trim())) txt = '';
    if (txt !== '' && txt != null &&
        (cls === 'Text' || cls === 'Button' || cls === 'TextField' || cls === 'TextBMFont' || cls === 'TextAtlas')) {
      const t = document.createElement('div');
      t.className = 'csb-text';
      t.textContent = txt;
      t.style.position = 'absolute'; t.style.inset = '0';
      t.style.fontSize = Math.round((o.fontSize || (cls === 'TextBMFont' ? 24 : 20)) * (opts.fontSizeScale || 1)) + 'px';
      t.style.color = cls === 'TextBMFont' ? '#ffe27a' : rgba(o.textColor, w.alpha);
      t.style.lineHeight = '1.15';
      t.style.fontFamily = "'XYFont','Microsoft YaHei',sans-serif";
      t.style.textShadow = '0 1px 2px rgba(0,0,0,.5)';
      t.style.whiteSpace = 'pre-wrap';
      const ha = o.hAlignment == null ? 0 : o.hAlignment;
      t.style.textAlign = ha === 1 ? 'center' : (ha === 2 ? 'right' : 'left');
      const va = o.vAlignment == null ? 0 : o.vAlignment;
      t.style.display = 'flex';
      t.style.alignItems = va === 1 ? 'center' : (va === 2 ? 'flex-end' : 'flex-start');
      if (o.outlineEnabled) t.style.webkitTextStroke = (o.outlineSize || 1) + 'px ' + rgba(o.outlineColor || { r: 0, g: 0, b: 0, a: 255 });
      el.appendChild(t);
    }

    if (node.children && node.children.length) {
      const box = document.createElement('div');
      box.className = 'csb-children';
      box.style.position = 'absolute'; box.style.left = '0'; box.style.bottom = '0';
      box.style.width = '0'; box.style.height = '0'; box.style.overflow = 'visible';
      const chOpts = Object.assign({}, opts, { parentDesignH: H, pending: opts && opts.pending });
      node.children.forEach(c => box.appendChild(buildNode(c, chOpts, path)));
      el.appendChild(box);
    }

    // 原版 NavigationTopBarItemNode:ctor 默认 setVisible(false) 隐藏资源说明气泡，
    // 仅在点击顶栏资源图标时弹出；若默认渲染，半透明黑底板会压住背包/副本页的页签行。
    const isDefaultHiddenTip = /NavigationTipNode\.csb$/i.test(o.fileName || '') && !(opts && opts.showTopTips);
    if (cls === 'ProjectNode' && o.fileName && opts && opts.embed !== false && !isDefaultHiddenTip) {
      const sub = document.createElement('div');
      sub.className = 'csb-embed';
      sub.style.position = 'absolute'; sub.style.left = '0'; sub.style.bottom = '0';
      // 9:16 舞台下，根层内嵌的 640x960 全屏列表层需整体上移 stageExtraY；
      // 内嵌子节点已重置 stageExtraY=0，不会重复补偿。
      if (/CommonFullTabListLayer\.csb$/i.test(o.fileName || '') && opts.stageExtraY) {
        sub.style.bottom = opts.stageExtraY + 'px';
      }
      el.appendChild(sub);
      opts.pending = opts.pending || [];
      opts.pending.push(load(o.fileName).then(d => {
        // 嵌入子 CSB 使用自身局部坐标系，不能再叠加根层的 9:16 TopEdge 补偿
        const subOpts = Object.assign({}, opts, { stageExtraY: 0, parentDesignH: 0 });
        sub.appendChild(buildNode(d.n, subOpts, path));
      }).catch(() => {}));
    }

    const clickable = opts && opts.onClick &&
      ((opts.clickPaths && opts.clickPaths.includes(path)) ||
        cls === 'Button' || (cls === 'Panel' && /^Button/.test(name)) || /^Button_/.test(name) || /^btn_/.test(name));
    if (clickable) {
      el.classList.add('csb-clickable');
      el.style.cursor = 'pointer';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        opts.onClick({ path, name, cls, el, node });
      });
    }
    return el;
  }

  async function mount(container, path, opts) {
    opts = opts || {};
    opts.pending = opts.pending || [];
    const doc = await load(path);
    // 在异步加载完成后再清空容器，避免并发 mount 时旧调用把新挂载的节点追加成双份
    container.innerHTML = '';
    const root = buildNode(doc.n, opts, '');
    root.style.position = 'absolute'; root.style.left = (opts.offsetX || 0) + 'px';
    root.style.bottom = (opts.offsetY || 0) + 'px';
    container.appendChild(root);
    while (opts.pending && opts.pending.length) {
      const batch = opts.pending.splice(0);
      await Promise.all(batch);
    }
    if (opts.onReady) opts.onReady(root, doc);
    return root;
  }

  window.CSBRender = { load, mount, buildNode, asset };
})();
