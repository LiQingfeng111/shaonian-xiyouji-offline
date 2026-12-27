/* 独立模块注册表与组装器
 * 每个页面/玩法先作为一个独立模块实现并单独验收，最后由 assembler.js 统一注册拼装。
 */
(function () {
  'use strict';
  const R = window.CSBRender;
  const mods = Object.create(null);
  let seq = 0;

  function shell(bg) {
    const root = document.createElement('div');
    root.className = 'csb-scene';
    let b = null;
    if (bg) {
      b = document.createElement('div');
      b.className = 'csb-bg';
      b.style.backgroundImage = 'url("' + bg + '")';
      root.appendChild(b);
    }
    const l = document.createElement('div');
    l.className = 'csb-layer';
    root.appendChild(l);
    root.bg = b;
    root.layers = l;
    root.layer = l;
    return root;
  }

  const Mod = {
    shell,
    register(id, def) {
      if (!id || !def || typeof def.render !== 'function') throw new Error('invalid module ' + id);
      mods[id] = Object.assign({ id }, def);
      return Mod;
    },
    get(id) { return mods[id] || null; },
    list() { return Object.keys(mods); },
    // 独立打开一个模块（可在隔离容器中单独调试/验收）
    async open(id, root, ctx) {
      const m = mods[id];
      if (!m) throw new Error('module not registered: ' + id);
      const mySeq = ++seq;
      await m.render(root, ctx || {});
      if (mySeq === seq && ctx && ctx.onModuleOpen) ctx.onModuleOpen(id, m);
      return m;
    },
    // 通用玩法模块：挂载原版主 CSB + 缺失的底部 NavigationBotMenu 层
    async mountEntrance(root, ctx, csb, opts) {
      const E = window.ENTRANCES || {};
      const info = E[ctx.moduleId] || {};
      const scene = shell(opts && opts.bg ? opts.bg : 'assets/newui/background/bg_maincity01_world1a.jpg');
      root.innerHTML = '';
      root.appendChild(scene);
      scene.classList.add('csb-entrance-mode');
      scene.dataset.module = ctx.moduleId || '';
      scene.dataset.functionId = info.functionId || '';
      scene.dataset.luaScene = info.luaScene || '';
      scene.dataset.csb = csb || '';
      const head = document.createElement('div');
      head.className = 'csb-module-head';
      head.innerHTML = '<span class="csb-module-title">' + (opts && opts.title || info.label || ctx.moduleId) + '</span>' +
        '<span class="csb-module-src">' + (info.functionId || '') + ' · ' + (info.luaScene || '') + '</span>';
      scene.appendChild(head);
      const back = document.createElement('button');
      back.className = 'csb-module-back';
      back.textContent = '返回主城';
      back.addEventListener('click', () => ctx.onAction && ctx.onAction('city'));
      scene.appendChild(back);
      if (csb && window.CSBRender && Array.isArray(window.CSB_LIST) && window.CSB_LIST.includes(csb)) {
        await R.mount(scene.layers, csb, (opts && opts.mountOpts) || {});
      }
      // 原版子场景底部导航层（NavigationBotMenu）——此前缺失的一层
      if (window.NavBottom) window.NavBottom.mount(scene, ctx, (opts && opts.navSelected) || null);
      return scene;
    }
  };

  window.Modules = Mod;
})();
