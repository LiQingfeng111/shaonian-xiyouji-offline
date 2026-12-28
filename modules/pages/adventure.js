/* 冒险（原版 adventure/AdventureNewLayer + AdventureNewConfig.layerbuilding）
 * 4 页签 × 43 个建筑，按 ENTRANCE_MAP 权威路由到各自原版场景，不再用「法宝收集」占位。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const U = window.EntrancePackUI || {};
  const TABS = ['基础修行', '进阶试炼', '竞技西天', '限时开启'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));

  M.register('adventure', {
    async render(root, ctx) {
      const MK = window.MissionKernel || {};
      const EM = (window.ENTRANCE_MAP && window.ENTRANCE_MAP.map) || {};
      const tabs = MK.adventureTabs ? MK.adventureTabs() : [];
      let cur = 1;
      const textByPath = {};
      const hideByPath = [];
      for (let i = 1; i <= 4; i++) {
        textByPath['Layer/Button_tab' + i + '/Text_tab_name'] = TABS[i - 1];
        hideByPath.push('Layer/Button_tab' + i + '/Image_lock');
      }
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: 'adventure' }),
        'adventure/AdventureNewLayer', {
          title: '冒险',
          bg: 'assets/newui/background/bg_adventure_tab01.jpg',
          tabs: TABS, selectedTab: 1,
          navSelected: 'Button_adventure',
          mountOpts: { textByPath, hideByPath },
          onTabChange: (i) => { if (i !== cur) { cur = i; draw(); } }
        });
      const panel = document.createElement('div');
      panel.className = 'csb-entrance-panel';
      panel.dataset.modulePanel = 'adventure';
      panel.style.cssText = 'position:absolute;left:24px;right:24px;top:230px;bottom:140px;' +
        'overflow:auto;pointer-events:auto;z-index:12;';
      scene.appendChild(panel);

      function draw() {
        const list = tabs[cur - 1] || [];
        const mapped = list.filter(b => b.entry && b.entry.csb).length;
        scene.dataset.bg = 'assets/newui/background/bg_adventure_tab0' + cur + '.jpg';
        const bg = scene.bg || scene.querySelector('.csb-bg');
        if (bg) bg.style.backgroundImage = 'url("' + scene.dataset.bg + '")';
        panel.innerHTML = '<div class="adv-bar"><span>冒险 · ' + TABS[cur - 1] +
          '</span><span>建筑 <b>' + list.length + '</b> / 权威原版场景 <b>' + mapped + '</b>' +
          '</span><span>点击建筑进入对应玩法</span></div>' +
          '<div class="adv-grid">' + list.map((b, i) => {
            const icon = 'assets/newui/text/system/' + b.titleImg + '.png';
            const target = b.entry ? (b.entry.csb || b.entry.luaScene || '') : '';
            return '<button class="adv-build" data-adv-fn="' + esc(b.fn) + '" data-adv-idx="' + i + '"' +
              ' title="' + esc(b.name) + ' · ' + esc(target) + '">' +
              '<img src="' + icon + '" alt="' + esc(b.name) + '" onerror="this.style.display=\'none\'">' +
              '<span class="adv-name">' + esc(b.name || b.fn) + '</span>' +
              '<span class="adv-target">' + esc(target.split('/').pop() || '限时活动') + '</span></button>';
          }).join('') + '</div>';
        panel.querySelectorAll('[data-adv-fn]').forEach(btn => {
          btn.addEventListener('click', () => {
            const b = list[Number(btn.dataset.advIdx)];
            if (!b) return;
            const topic = 'top_' + String(b.fn).toLowerCase();
            if (window.OfflineModules && window.OfflineModules.get(topic)) {
              if (ctx.onTopMenu) ctx.onTopMenu({ fn: b.fn, label: b.name });
              return;
            }
            // 非 TOPMENU 建筑：按 ENTRANCE_MAP 挂其权威原版 CSB，不用提示弹窗顶替
            const entry = b.entry;
            const csb = entry && entry.csb;
            if (!csb || !Array.isArray(window.CSB_LIST) || !window.CSB_LIST.includes(csb)) {
              if (ctx.toast) ctx.toast('原版「' + b.name + '」→ ' + ((entry && entry.luaScene) || b.fn) + '（基础包无 CSB）');
              return;
            }
            (async () => {
              const sub = await M.mountEntrance(root, Object.assign({}, ctx, {
                moduleId: 'adv_' + String(b.fn).toLowerCase()
              }), csb, {
                title: b.name,
                bg: 'assets/newui/background/bg_adventure_tab0' + cur + '.jpg',
                navSelected: 'Button_adventure'
              });
              const backBtn = sub.querySelector('.csb-module-back');
              if (backBtn) backBtn.addEventListener('click', (ev) => {
                ev.stopImmediatePropagation(); ev.preventDefault();
                M.open('adventure', root, ctx);
              }, true);
            })();
          });
        });
      }
      // AdventureNewLayer 的 4 页签是 Layer/Button_tab1..4（不走通用 TabButtonsHelper 模板）
      for (let i = 1; i <= 4; i++) {
        const btn = scene.querySelector('[data-csb-path="Layer/Button_tab' + i + '"]');
        if (btn) {
          btn.classList.add('csb-clickable');
          btn.style.cursor = 'pointer';
          btn.addEventListener('click', () => { cur = i; draw(); });
        }
      }
      draw();
      return scene;
    }
  });
})();
