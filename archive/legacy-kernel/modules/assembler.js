/* 模块总装：分别实现、独立验收、最后拼装
 * 依赖顺序：entrances -> registry -> common/nav-bottom -> pages/* -> assembler
 */
(function () {
  'use strict';
  const M = window.Modules;
  window.OfflineModules = {
    open: (id, root, ctx) => M.open(id, root, ctx),
    get: (id) => M.get(id),
    list: () => M.list(),
    entrances: () => window.ENTRANCES,
    bottomMap: () => window.BOTTOM_MAP,
    navMap: () => window.NAV_MAP,
    // 自检：所有底栏按钮都有唯一且互不误指向图鉴的模块
    audit() {
      const E = window.ENTRANCES || {};
      const BM = window.BOTTOM_MAP || {};
      const problems = [];
      Object.keys(BM).forEach(b => {
        const id = BM[b];
        if (!M.get(id)) problems.push('未注册模块: ' + b + ' -> ' + id);
        if (id === 'handbook' && !['Button_handbook'].includes(b)) problems.push('误指向图鉴: ' + b);
      });
      return { ok: problems.length === 0, problems, modules: M.list().length, buttons: Object.keys(BM).length };
    }
  };
})();
