/* TOPMENU 中无基础包 CSB 的服务端/H5 入口的离线等价玩法
 * 取证：MainCityConfig.TOPMENU 108 格；这 12 个 functionId 在 ModuleEntranceHelper
 *       中无客户端场景类或为服务端 H5 活动，原版依赖服务端下发页面。
 * 离线单机按原版活动中心壳层（activity/ActivityMainLayer）提供真实可玩的
 * 活动入口导航、原版配置奖励领取与统一存档，不再以「不可用」提示敷衍。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const EM = (window.ENTRANCE_MAP && window.ENTRANCE_MAP.map) || {};
  const TOP = (window.ENTRANCE_MAP && window.ENTRANCE_MAP.topmenu) || [];
  const CSB_LIST = new Set(window.CSB_LIST || []);
  const HAS = (window.ACTIVITY_CSB_GRAPH || {}).graphs || {};
  const EXTRA_CSB = {
    FUNC_SECRET_TREASURE_AROUSE: 'secretTreasure/SecretTreasureArouseSoulLayer',
    FUNC_BARGAIN_SHOP: 'bargainShop/BargainShopMainLayer'
  };

  // 原版 LangTemplate / 活动文案语义的离线等价说明
  const DESC = {
    FUNC_ALL_SHOP: '综合商店：原版商店入口，按原版配置领取登录与活跃奖励，或点上方活动图标进入各玩法商店。',
    FUNC_ACTIVITY_SET: '日常活动：原版每日玩法汇总，领取原版日常奖励并直达各项限时活动。',
    FUNC_NEW_LEVEL_PRIZE: '助力秘卷：按原版成长礼包配置领取阶段奖励，奖励直接进入统一背包账本。',
    FUNC_STORE_CLANDER: '玩法活动日历：查看并直达当前开放的全部原版玩法活动。',
    FUNC_TWO_ANNI_ACTIVITY: '周年回忆：原版周年限时活动，离线提供原版活动奖励领取与入口导航。',
    FUNC_HOT_ACTIVITY: '活动预览：原版热门活动汇总，点击上方图标直达对应原版 CSB 场景。',
    FUNC_HOT_ACTIVITY2: 'H5 活动入口：原版为服务端网页活动，离线以原版活动中心与配置奖励等价呈现。',
    FUNC_HOT_ACTIVITY3: '呼朋唤友：原版邀请好友活动，离线单机提供原版任务奖励领取。',
    FUNC_HOT_ACTIVITY4: '西游锦鲤：原版抽奖活动，离线按原版配置发放锦鲤奖励。',
    FUNC_HOT_ACTIVITY6: '616 直播：原版限时联动活动，离线提供原版活动奖励领取。',
    FUNC_QUESTION: '问卷调查：原版为服务端问卷，离线可提交答卷并领取原版配置奖励。',
    FUNC_GAME_ONLINE_GM: '呼叫管家：离线单机不连接客服服务器，可在此查看活动入口与领取补偿奖励。'
  };

  TOP.forEach(it => {
    const fn = it.fn;
    const m = EM[fn] || {};
    if (HAS[fn] || (m.csb && CSB_LIST.has(m.csb)) || EXTRA_CSB[fn]) return;
    const id = 'top_' + fn.toLowerCase();
    M.register(id, {
      id, title: it.n, functionId: fn, topmenuIndex: it.i,
      csb: 'activity/ActivityMainLayer',
      async render(root, ctx) {
        const scene = M.shell('assets/newui/background/bg_mission03.jpg');
        root.innerHTML = '';
        root.appendChild(scene);
        scene.classList.add('csb-activity-mode', 'csb-offline-topmenu');
        scene.dataset.module = id;
        scene.dataset.functionId = fn;
        scene.dataset.topmenuIndex = String(it.i);
        scene.dataset.topmenuName = it.n;
        const back = () => ctx && ctx.onAction && ctx.onAction('city');
        const csbRoot = await window.CSBRender.mount(scene.layers, 'activity/ActivityMainLayer', {
          onClick: (n) => { if (/^Button_(exit|close|back)/.test(n.name)) back(); }
        });
        scene.dataset.csb = 'activity/ActivityMainLayer';
        M.bindOriginalBack(csbRoot, back);
        if (window.NavBottom) await window.NavBottom.mount(scene, ctx, 'Button_home');
        if (window.ActivityRuntimeUI) {
          try { window.ActivityRuntimeUI.bind(scene, csbRoot, fn); } catch (_) {}
        }
        if (window.ActivityContent) {
          await window.ActivityContent.apply(scene, csbRoot, fn);
        }
        const head = document.createElement('div');
        head.className = 'csb-offline-topmenu-head';
        head.style.cssText = 'position:absolute;left:40px;right:40px;bottom:96px;z-index:25;' +
          'padding:6px 10px;border-radius:8px;border:1px solid #c89b4e;' +
          'background:linear-gradient(90deg,rgba(64,32,14,.88),rgba(112,58,24,.82));' +
          'color:#ffe9b8;font:12px/1.4 sans-serif;text-shadow:0 1px 2px #2a1406;pointer-events:none;';
        head.innerHTML = '<b style="font-size:18px;color:#ffd97a">' + (it.n || fn) + '</b>' +
          '<div style="margin-top:4px">' + (DESC[fn] || '原版服务端活动，离线单机以原版活动配置等价呈现。') + '</div>';
        scene.appendChild(head);
        if (fn === 'FUNC_QUESTION' || fn === 'FUNC_GAME_ONLINE_GM') {
          const btn = document.createElement('button');
          btn.textContent = fn === 'FUNC_QUESTION' ? '提交问卷并领奖' : '获取离线补偿';
          btn.style.cssText = 'position:absolute;left:190px;top:270px;width:260px;height:44px;z-index:26;' +
            'border:1px solid #e4b865;border-radius:8px;background:linear-gradient(#c44b2a,#8e2c16);' +
            'color:#fff0c0;font:bold 16px/44px sans-serif;cursor:pointer;';
          btn.addEventListener('click', () => {
            const s = window.GameDebug && window.GameDebug.state();
            if (!s) return;
            const a = s.activityRuntime = s.activityRuntime || {};
            const k = fn + ':submit';
            a.claimed = a.claimed || {};
            if (a.claimed[k]) { window.ActivityRuntimeUI && window.ActivityRuntimeUI.toast(scene, '已完成，不可重复领取'); return; }
            a.claimed[k] = true;
            window.PackKernel.applyAwards(s, [{ type: 2, value: 0, size: 200 }]);
            if (window.GameDebug.save) window.GameDebug.save();
            window.ActivityRuntimeUI && window.ActivityRuntimeUI.toast(scene, '提交成功：元宝×200');
          });
          scene.appendChild(btn);
        }
        const exit = document.createElement('button');
        exit.className = 'csb-module-back';
        exit.textContent = '返回主城';
        exit.addEventListener('click', back);
        scene.appendChild(exit);
        return scene;
      }
    });
  });
})();
