/* 已按原版 CSB 完成逐页对照的页面桥接
 * 这些页面已有独立 TODO/截图/E2E，统一纳入模块注册表，便于 game.js 只走一条分发链。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const BRIDGE = [
    ['create', 'createRole/CreateRoleLayer', 'create', 'Button_home'],
    ['heroes', 'knights/KnightsMainLayer', 'heroes', 'Button_team'],
    ['chapters', 'mission/MissionStageStarAmountNode', 'chapters', 'Button_fuben'],
    ['handbook', 'knightCard/KnightCardHandBookMainLayer', 'handbook', 'Button_home']
  ];
  BRIDGE.forEach(([id, csb, sceneKey, navSel]) => {
    M.register(id, {
      title: (window.ENTRANCES && window.ENTRANCES[id] && window.ENTRANCES[id].label) || id,
      csb,
      async render(root, ctx) {
        await window.CSBScenes[sceneKey](root, ctx);
        if (navSel && window.NavBottom) {
          const s = root.querySelector('.csb-scene');
          // create/chapters 等场景已在 CSBScenes 内挂载 NavigationBotMenu，避免重复挂载造成双份节点
          if (s && !s.querySelector('.csb-navbottom')) await window.NavBottom.mount(s, ctx, navSel);
        }
      }
    });
  });
})();
