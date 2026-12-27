/* 原版子场景底部六格导航层
 * 取证：app/ui/components/MainMenuWidget.luac + csb/navigation/NavigationBotMenu.csb
 *        Scene:regeditWidgets("mainmenu") -> addToNavigationLayer(widget)，_naviRootNode 位于 (0,0)
 * 原版在活动/冒险/神将/背包/任务等绝大多数子场景底部都有这一层；此前网页版缺失。
 */
(function () {
  'use strict';
  const NAV_LABELS = window.NAV_LABELS || {
    Button_home: '主城', Button_team: '阵容', Button_fuben: '副本',
    Button_adventure: '冒险', Button_task: '任务', Button_shop: '商城'
  };
  const NAV_MAP = window.NAV_MAP || {};
  const ORDER = ['Button_home', 'Button_team', 'Button_fuben', 'Button_adventure', 'Button_task', 'Button_shop'];

  async function mount(sceneRoot, ctx, selected) {
    if (!sceneRoot || !window.CSBRender || !Array.isArray(window.CSB_LIST) ||
        !window.CSB_LIST.includes('navigation/NavigationBotMenu')) return null;
    let host = sceneRoot.querySelector('.csb-navbottom');
    if (!host) {
      host = document.createElement('div');
      host.className = 'csb-navbottom';
      sceneRoot.appendChild(host);
    }
    const sel = selected || (ctx && ctx.navSelected) || 'Button_home';
    await window.CSBRender.mount(host, 'navigation/NavigationBotMenu', {
      hideByPath: ['Node/Panel_mask'],
      onClick: (n) => {
        const act = NAV_MAP[n.name];
        if (act && ctx && ctx.onAction) ctx.onAction(act);
      }
    });
    const selImg = host.querySelector('[data-csb-name="Image_menu_selected"]');
    if (selImg) {
      const idx = ORDER.indexOf(sel);
      // 原版 Image_menu_selected 初始 x=79（主城格），每格间距 97
      if (idx >= 0) selImg.style.left = (79 + 97 * idx) + 'px';
    }
    ORDER.forEach((name, i) => {
      const b = host.querySelector('[data-csb-name="' + name + '"]');
      if (!b) return;
      b.classList.add('csb-nav-btn');
      if (name === sel) b.classList.add('is-selected');
      b.dataset.navLabel = NAV_LABELS[name] || name;
      b.addEventListener('click', () => {
        const act = NAV_MAP[name];
        if (act && ctx && ctx.onAction) ctx.onAction(act);
      });
    });
    return host;
  }

  window.NavBottom = { mount, ORDER };
})();
