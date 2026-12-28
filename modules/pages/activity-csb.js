/* 首页 TOPMENU 活动入口的 1:1 原版场景模块
 * 取证：app/common/ModuleEntranceHelper.luac:getEntranceByFuncId
 *       app/scenes/<pkg>/<Class>.luac -> G_Url:getCSB / csb/<pkg>/<Name>.csb
 * 每个 functionId 注册独立模块 top_<funcid>，挂载其权威原版 CSB：
 *   - isPop=true  -> G_Popup.newPopup 语义：原版背景 + 半透明遮罩 + 居中原版弹窗 CSB + CommonBackNode
 *   - isPop=false -> Scene:regeditWidgets("mainmenu") 语义：原版背景 + 主 CSB + 六格底栏
 * 不再把不同活动粗暴合并到 recharge / task。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const EM = window.ENTRANCE_MAP || { map: {}, topmenu: [] };
  const CSB_LIST = Array.isArray(window.CSB_LIST) ? window.CSB_LIST : [];
  const DEFAULT_BG = 'assets/newui/background/bg_mission03.jpg';

  function bindExit(scene, back) {
    scene.querySelectorAll('[data-csb-name="Button_back"], [data-csb-name="Button_return"],' +
      '[data-csb-name="Button_home"], [data-csb-name="Button_close"], [data-csb-name="Button_exit"]')
      .forEach((b) => {
        b.classList.add('csb-clickable');
        b.style.cursor = 'pointer';
        b.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); back(); }, true);
      });
  }

  // 原版 Lua 运行时填充的子层/文案：按原版场景类做精确补挂，禁止臆造
  const ENHANCE = {
    'gameHelper/GameHelperMainLayer': async (csbRoot) => {
      const holder = csbRoot.querySelector('[data-csb-name="Panel_holder"]');
      if (!holder) return;
      holder.style.overflow = 'hidden';
      // GameHelperMainLayer.luac:406  _pageContent:addPage(GameHelperDailyLayer.new())
      const sub = document.createElement('div');
      sub.className = 'csb-activity-sublayer';
      holder.appendChild(sub);
      await window.CSBRender.mount(sub, 'gameHelper/GameHelperDailyLayer', { offsetY: -107 });
    },
    'days7Activity/Days7ActivityMainLayer': async (csbRoot) => {
      // 无服务端活动时间/进度，隐藏 CSB 模板占位（原版由 Lua 动态覆盖）
      ['Text_box_info', 'Text_box_progress', 'Text_endTitle', 'Text_endTime'].forEach(n => {
        const el = csbRoot.querySelector('[data-csb-name="' + n + '"]');
        if (el) el.style.display = 'none';
      });
    }
  };

  function registerTop(it) {
    const m = (EM.map || {})[it.fn];
    if (!m || !m.csb || !CSB_LIST.includes(m.csb)) return;
    const id = 'top_' + it.fn.toLowerCase();
    M.register(id, {
      id,
      title: it.n,
      functionId: it.fn,
      luaScene: m.luaScene,
      csb: m.csb,
      isPop: !!m.isPop,
      topmenuIndex: it.i,
      async render(root, ctx) {
        const scene = M.shell(DEFAULT_BG);
        root.innerHTML = '';
        root.appendChild(scene);
        scene.classList.add('csb-activity-mode');
        scene.dataset.module = id;
        scene.dataset.functionId = it.fn;
        scene.dataset.luaScene = m.luaScene || '';
        scene.dataset.csb = m.csb;
        scene.dataset.isPop = m.isPop ? '1' : '0';
        scene.dataset.topmenuIndex = String(it.i);
        scene.dataset.topmenuName = it.n;
        const back = () => { if (ctx && ctx.onAction) ctx.onAction('city'); };
        let csbRoot = null;
        if (m.isPop) {
          const ov = document.createElement('div');
          ov.className = 'csb-popup-overlay csb-activity-popup';
          const layer = document.createElement('div');
          layer.className = 'csb-popup-layer';
          ov.appendChild(layer);
          scene.appendChild(ov);
          ov.addEventListener('click', (e) => { if (e.target === ov) back(); });
          csbRoot = await window.CSBRender.mount(layer, m.csb, {
            offsetX: 320, offsetY: 480, embed: true,
            onClick: (n) => { if (/^Button_(exit|close|back)/.test(n.name)) back(); }
          });
          // 原版 G_Popup 通用返回节点（独立子层，避免 mount 清空弹窗层）
          const backHost = document.createElement('div');
          backHost.className = 'csb-activity-back';
          scene.appendChild(backHost);
          await window.CSBRender.mount(backHost, 'common/CommonBackNode', {
            offsetX: 442, offsetY: 818,
            onClick: (n) => { if (n.name === 'Button_back') back(); }
          });
        } else {
          csbRoot = await window.CSBRender.mount(scene.layers, m.csb, {
            onClick: (n) => { if (/^Button_(exit|close|back)/.test(n.name)) back(); }
          });
          if (window.NavBottom) await window.NavBottom.mount(scene, ctx, 'Button_home');
        }
        M.bindOriginalBack(csbRoot, back);
        if (ENHANCE[m.csb]) {
          try { await ENHANCE[m.csb](csbRoot, scene); } catch (_) {}
        }
        bindExit(scene, back);
        return scene;
      }
    });
  }

  (EM.topmenu || []).forEach(registerTop);
  window.ACTIVITY_TOP_CSB_COUNT = M.list().filter(id => id.startsWith('top_')).length;
})();
