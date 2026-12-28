/* 独立模块注册表与组装器
 * 每个页面/玩法先作为一个独立模块实现并单独验收，最后由 assembler.js 统一注册拼装。
 * 入口壳层按原版 Lua 还原：
 *   UpdateNodeHelper.updateCommonBackgroundImg 默认 bg_mission03.jpg（CENTER_TOP）
 *   TabButtonsHelper.updateTabButtons + common/CommonBigTabButtons.csb（btnW=160, step=155）
 *   common/CommonBackNode.csb 的 Button_back -> G_ModuleDirector:popModule()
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

  // TabButtonsHelper.updateTabButtons: startX=btnW/2=80, step=btnW-5=155, template w=160 h=82, y=-84
  function applyTabs(root, labels, selected, onSelect, cfg) {
    if (!root || !Array.isArray(labels) || !labels.length) return;
    const tpl = root.querySelector('[data-csb-path$="/Node_tabs_con/Button_template"]');
    if (!tpl || !tpl.parentNode) return;
    const parent = tpl.parentNode;
    cfg = cfg || {};
    // 原版 TabButtonsHelper: startX = btnW/2 + tabsOffsetX；scrollRect 场景可横向滚动
    const offsetX = cfg.offsetX || 0;
    const step = cfg.step || 155;
    const btnW = cfg.width || 160;
    if (cfg.scrollWidth) {
      parent.style.maxWidth = cfg.scrollWidth + 'px';
      parent.style.overflowX = 'auto';
      parent.style.scrollbarWidth = 'none';
    }
    tpl.style.display = 'none';
    const existing = parent.querySelectorAll('[data-csb-tab]');
    existing.forEach(e => e.remove());
    labels.forEach((label, i) => {
      const btn = tpl.cloneNode(true);
      btn.style.display = '';
      btn.style.left = (offsetX + step * i) + 'px';
      if (btnW !== 160) btn.style.width = btnW + 'px';
      if (cfg.offsetY) btn.style.bottom = (parseFloat(btn.style.bottom || '0') + cfg.offsetY) + 'px';
      btn.classList.add('csb-tab-btn');
      // 原版 TabButtonsHelper.updateTabButtons：选中页签换 img_com_tab_big01.png（亮底），未选中 big02
      const tplImg = tpl.querySelector('img.csb-img');
      const btnImg = btn.querySelector('img.csb-img');
      if (tplImg && btnImg && (tplImg.getAttribute('src') || '').includes('img_com_tab_big02.png')) {
        const selImg = (tplImg.getAttribute('src') || '').replace('img_com_tab_big02.png', 'img_com_tab_big01.png');
        btnImg.dataset.tabNormal = tplImg.getAttribute('src');
        btnImg.dataset.tabSelected = selImg;
      }
      if (i + 1 === selected) {
        btn.classList.add('is-selected');
        if (btnImg && btnImg.dataset.tabSelected) btnImg.src = btnImg.dataset.tabSelected;
      }
      btn.dataset.csbTab = String(i + 1);
      btn.dataset.csbName = 'Button_tab_' + (i + 1);
      btn.dataset.csbPath = (tpl.dataset.csbPath || '').replace(/Button_template$/, 'Button_tab_' + (i + 1));
      // TabButtonsHelper: Image_lock / Image_red_dot / Image_corner 默认隐藏
      ['Image_lock', 'Image_red_dot', 'Image_corner'].forEach(n => {
        const im = btn.querySelector('[data-csb-name="' + n + '"]');
        if (im) im.style.display = 'none';
      });
      const txt = btn.querySelector('[data-csb-name="Text_Button_text"]');
      if (txt) {
        txt.textContent = label;
        txt.style.left = '0px';
        txt.style.width = btnW + 'px';
        if (btnW < 160) { txt.style.fontSize = '16px'; txt.style.whiteSpace = 'nowrap'; }
        txt.style.textAlign = 'center';
        txt.style.display = 'flex';
        txt.style.alignItems = 'center';
        txt.style.justifyContent = 'center';
      }
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        // 先刷新内容再更新高亮，避免内容与选中态短暂错位（用户视角即“点了没切换”）
        if (onSelect) onSelect(i + 1);
        parent.querySelectorAll('[data-csb-tab]').forEach(b => {
          const on = b === btn;
          b.classList.toggle('is-selected', on);
          const im = b.querySelector('img.csb-img');
          if (im && im.dataset.tabSelected) im.src = on ? im.dataset.tabSelected : im.dataset.tabNormal;
        });
      });
      parent.appendChild(btn);
    });
  }

  // 真机 20-treasure.png / 19-knight.png：子场景顶部 1级 + 经验条 + 战力 + 银两 + 元宝
  // 原版 NavigationTopBarLevelNode + NavigationLevelNode
  async function mountLevelTopbar(scene, st, power) {
    if (!scene || !R) return null;
    const topHost = document.createElement('div');
    topHost.className = 'csb-sublayer csb-entrance-topbar';
    topHost.style.cssText = 'position:absolute;left:0;top:auto;bottom:1138px;width:640px;height:60px;z-index:30;';
    scene.appendChild(topHost);
    await R.mount(topHost, 'navigation/NavigationTopBarLevelNode', {
      assetByName: { LoadingBar_exp: 'newui/top/img_topbar_bar01.png' }
    });
    const lvNode = topHost.querySelector('[data-csb-path$="/Node_level"]');
    if (lvNode) {
      const lvt = document.createElement('div');
      // 真机顶栏「1级」在经验条下方，较 CSB 嵌入点下移约 32px
      lvt.style.cssText = 'position:absolute;left:0;bottom:-32px;width:260px;height:60px;';
      lvNode.appendChild(lvt);
      await R.mount(lvt, 'navigation/NavigationLevelNode', {
        textByName: { Text_level: (st.level || 1) + '级' },
        assetByName: { LoadingBar_exp: 'newui/top/img_topbar_bar01.png' }
      });
      const lvText = lvt.querySelector('[data-csb-name="Text_level"] .csb-text');
      if (lvText) {
        lvText.style.fontSize = '26px'; lvText.style.fontWeight = 'bold';
        lvText.style.color = '#ffe04a'; lvText.style.webkitTextStroke = '1px #5a2c10';
        lvText.style.textShadow = '0 1px 2px #3b2412'; lvText.style.whiteSpace = 'nowrap';
      }
    }
    const fmtWan = n => Number(n) >= 10000 ? (Number(n) / 10000).toFixed(0) + '万' : String(n || 0);
    const resVals = [String(power == null ? 0 : power), fmtWan(st.silver), fmtWan(st.gold)];
    const resIcons = ['newui/text/system/txt_sys_arena_zhanli.png',
      'newui/uiicon/miniicon/100021.png', 'newui/uiicon/miniicon/100011.png'];
    for (let i = 1; i <= 3; i++) {
      const box = topHost.querySelector('[data-csb-path$="/Node_top_res' + i + '"]');
      if (!box) continue;
      const lab = box.querySelector('[data-csb-name="Label_res_amount"] .csb-text');
      if (lab) {
        lab.textContent = resVals[i - 1];
        lab.style.fontSize = '21px'; lab.style.color = '#fff5dc';
        lab.style.textShadow = '0 1px 2px #3b2412'; lab.style.whiteSpace = 'nowrap';
      }
      const ico = box.querySelector('[data-csb-name="Image_res_icon"] .csb-img');
      if (ico) {
        ico.src = R.asset(resIcons[i - 1]);
        // 真机顶栏战力徽章仅露单字「战」，裁剪 txt_sys_arena_zhanli.png 左半
        if (i === 1) {
          ico.style.width = '22px'; ico.style.height = '36px';
          ico.style.objectFit = 'cover'; ico.style.objectPosition = 'left center';
          const iconBox = box.querySelector('[data-csb-name="Image_res_icon"]');
          if (iconBox) iconBox.style.left = '-80px';
          const labBox = box.querySelector('[data-csb-name="Label_res_amount"]');
          if (labBox) { labBox.style.left = '-46px'; labBox.style.width = '60px'; }
        }
      }
    }
    return topHost;
  }

  function bindOriginalBack(root, onBack) {
    if (!root || !onBack) return;
    root.querySelectorAll('[data-csb-name="Button_back"]').forEach(b => {
      b.addEventListener('click', (ev) => { ev.stopPropagation(); onBack(); });
    });
  }

  const Mod = {
    shell,
    applyTabs,
    mountLevelTopbar,
    bindOriginalBack,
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
      // UpdateNodeHelper.updateCommonBackgroundImg 默认 bg_mission03，CENTER_TOP 铺满
      const bg = (opts && opts.bg) || 'assets/newui/background/bg_mission03.jpg';
      const scene = shell(bg);
      root.innerHTML = '';
      root.appendChild(scene);
      scene.classList.add('csb-entrance-mode');
      scene.dataset.module = ctx.moduleId || '';
      scene.dataset.functionId = info.functionId || '';
      scene.dataset.luaScene = info.luaScene || '';
      scene.dataset.csb = csb || '';
      scene.dataset.bg = bg;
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
      let csbRoot = null;
      if (csb && window.CSBRender && Array.isArray(window.CSB_LIST) && window.CSB_LIST.includes(csb)) {
        const mo = Object.assign({ stageExtraY: 178 }, (opts && opts.mountOpts) || {});
        csbRoot = await R.mount(scene.layers, csb, mo);
      }
      applyTabs(csbRoot, opts && opts.tabs, (opts && opts.selectedTab) || 1, (i) => {
        if (ctx.onTabChange) ctx.onTabChange(i);
      }, opts && opts.tabCfg);
      bindOriginalBack(csbRoot, () => ctx.onAction && ctx.onAction('city'));
      // 原版子场景底部导航层（NavigationBotMenu）——此前缺失的一层
      if (window.NavBottom) await window.NavBottom.mount(scene, ctx, (opts && opts.navSelected) || null);
      // 真机 13/19/20/21/23 截图右侧常驻聊天浮标（按真机像素贴合，原版 ChatFloatingNode.csb
      // 渲染的是圆形云朵气泡，与真机热更后的暗色圆角浮标不一致）
      const floatHost = document.createElement('button');
      floatHost.type = 'button';
      floatHost.className = 'csb-chat-floating';
      floatHost.title = '聊天';
      floatHost.innerHTML = '<img src="assets/images/chat_floating.png" alt="聊天">';
      floatHost.addEventListener('click', () => {
        ctx.toast && ctx.toast('世界聊天（离线单机无聊天频道）');
      });
      scene.appendChild(floatHost);
      // 页签/翻页/帮助/搜索等原版按钮交互兜底
      if (window.EntranceButtons) window.EntranceButtons.bind(scene, ctx, ctx.moduleId, opts);
      return scene;
    }
  };

  window.Modules = Mod;
})();
