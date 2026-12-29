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
  // 原版 Lua 直引但 entrance-map 生成器未闭合的场景类（取证自对应 *Layer.luac）
  const EXTRA_CSB = {
    FUNC_SECRET_TREASURE_AROUSE: 'secretTreasure/SecretTreasureArouseSoulLayer',
    FUNC_BARGAIN_SHOP: 'bargainShop/BargainShopMainLayer'
  };

  // 原版 Lua 在该 CSB 上创建的 EffectNode 特效（由 data/csb-lua-effects.js 逐行溯源生成）
  function mountLuaEffects(csbRoot, csbPath) {
    const list = (window.CSB_LUA_EFFECTS || {})[csbPath] || [];
    if (!window.EffectPlayer) return [];
    return list.filter(e => window.EffectPlayer.isAvailable(e.name)).map(e => {
      const fx = window.EffectPlayer.create(e.name, { zIndex: 0 });
      fx.el.className = 'csb-lua-effect';
      fx.el.dataset.effect = e.name;
      fx.el.dataset.src = e.src + ':' + e.line;
      fx.el.style.pointerEvents = 'none';
      csbRoot.appendChild(fx.el);
      return fx;
    });
  }

  function bindExit(scene, back) {
    scene.querySelectorAll('[data-csb-name="Button_back"], [data-csb-name="Button_return"],' +
      '[data-csb-name="Button_home"], [data-csb-name="Button_close"], [data-csb-name="Button_exit"]')
      .forEach((b) => {
        b.classList.add('csb-clickable');
        b.style.cursor = 'pointer';
        b.addEventListener('click', (ev) => { ev.stopPropagation(); ev.preventDefault(); back(); }, true);
      });
  }

  // 原版 Lua 运行时由服务端覆盖的模板占位文案：无服务端数据时隐藏，禁止裸字重叠
  const TEMPLATE_HIDE = {
    'days7Activity/Days7ActivityMainLayer': ['Text_box_info', 'Text_box_progress', 'Text_endTitle', 'Text_endTime']
  };
  // 原版 Lua 从服务端数据动态填充的标签/数值占位，离线无数据时隐藏以避免模板裸字重叠
  const RUNTIME_PLACEHOLDER = [
    /^(活动倒计时|全服喂养值|今日积分|今日免费次数|拥有财神令|活动时间|领奖时间|热度贡献|全服热度|必出次数|挑战结束倒计时|比赛阶段|上届成绩|阶段状态|参与战场|报名时间|报名截止|已报名|消耗|本期可购买|奖池元宝每周一|今日剩余|幸运值活动结束后清空|再喂养\d+次获得发红包|通行证奖励|累计次数|总星数|开始时间|元宝|八卦令|我这里卖的都是最好的|少年，贡献少年之力)/,
    /^(有概率获得|较低概率|觉醒石|初级紫宝石|获得|本次免费|我的成绩:|比赛尚未开始|报名中|后发放奖励|恭喜成功晋级下一轮|0\/0|20\/20|20级解锁：竞技场|购买后立即获得|上仙，您还没有任何XXX哦！)/,
    /^(标题四字|活动开始时间|活动结束时间|剩余时间|111111111|88888888|00000000|2018年|2019年|2020年|201\d年\d+月\d+日)/
  ];
  function hideTemplateText(csbRoot, csb) {
    (TEMPLATE_HIDE[csb] || []).forEach(n => {
      const el = csbRoot.querySelector('[data-csb-name="' + n + '"]');
      if (el) el.style.display = 'none';
    });
    csbRoot.querySelectorAll('.csb-text').forEach(t => {
      const s = (t.textContent || '').trim().replace(/\s+/g, ' ');
      if (s && RUNTIME_PLACEHOLDER.some(re => re.test(s))) t.style.display = 'none';
    });
  }

  function registerTop(it) {
    const base = (EM.map || {})[it.fn] || {};
    const m = EXTRA_CSB[it.fn] ? Object.assign({}, base, { csb: EXTRA_CSB[it.fn] }) : base;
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
        hideTemplateText(csbRoot, m.csb);
        mountLuaEffects(csbRoot, m.csb);
        const g = ((window.ACTIVITY_CSB_GRAPH || {}).graphs || {})[it.fn];
        if (g && window.ActivityInject) {
          try { await window.ActivityInject.apply(g, csbRoot, scene, back); } catch (_) {}
        }
        if (window.ActivityRuntimeUI) {
          try { window.ActivityRuntimeUI.bind(scene, csbRoot, it.fn); }
          catch (e) { scene.dataset.runtimeError = String(e); }
        }
        if (window.ActivityContent) {
          try { await window.ActivityContent.apply(scene, csbRoot, it.fn); }
          catch (e) { scene.dataset.contentError = String(e); }
        }
        bindExit(scene, back);
        return scene;
      }
    });
  }

  (EM.topmenu || []).forEach(registerTop);
  window.ACTIVITY_TOP_CSB_COUNT = M.list().filter(id => id.startsWith('top_')).length;
})();
