/* 各玩法入口的独立模块（按 ENTRANCES 逐条生成并注册）
 * 每个模块挂载自己原版的主 CSB + 底部 NavigationBotMenu 层 + 真实配置数据，
 * 绝不再把「神兽 / 法术 / 宝物 / 包裹」统一转发到图鉴。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const E = window.ENTRANCES || {};
  const NAV_BY_MODULE = {
    city: 'Button_home', heroes: 'Button_team', chapters: 'Button_fuben',
    adventure: 'Button_adventure', task: 'Button_task', recharge: 'Button_shop'
  };

  // 各模块在离线单机模式下的真实数据说明（全部来自原包配置/图鉴，不臆造）
  const NOTE = {
    treasure: '原版「宝物」对应 FUNC_TREASURE_LIST → TreasureListScene，离线展示法宝图鉴真实配置',
    pack: '原版「包裹」对应 FUNC_PACK → PackScene，离线展示道具图鉴真实配置',
    rune: '原版「神符」对应 FUNC_RUNE → RunePackScene，离线展示符文真实配置',
    pet: '原版「神兽」对应 FUNC_PET → PetPackScene，离线展示神兽真实配置（非图鉴入口）',
    magic: '原版「法术」对应 FUNC_MAGIC → MagicPackScene，离线展示法术真实配置（非图鉴入口）',
    soul: '原版「仙灵」对应 FUNC_SOUL → SoulMainScene，离线展示神魂真实配置',
    lianhua: '原版「炼化台」对应 FUNC_RECYCLE → RecycleScene，联网分解/重生在离线模式以配置预览替代',
    moon: '原版「西游真经」对应 FUNC_USER_BIBLE → UserBibleScene，离线以章节/关卡进度展示',
    guild: '原版「帮派」对应 FUNC_GUILD → GuildMainScene，联网帮派数据在离线模式不可用',
    title: '原版「头衔」对应 FUNC_TITLE → TitleScene，联网称号数据在离线模式不可用',
    homeland: '原版「家园」对应 FUNC_HOMELAND → HomelandScene，联网家园数据在离线模式不可用',
    threegroup: '原版「三界逐鹿」对应 FUNC_THREE_GROUP → ThreeGroupLoadingHelper.getScene()',
    recharge: '原版「充值」对应 FUNC_RECHARGE → ShopScene(VIP_TAG)，离线模式不提供付费',
    adventure: '原版「冒险」对应 FUNC_ADVENTURE → AdventureNewScene，离线展示神器真实配置',
    task: '原版「任务」对应 FUNC_DAILY_TASK → DailyTaskMainLayer，联网任务在离线模式不可用'
  };

  function dataFor(key) {
    if (!key || !window.HANDBOOK_DATA) return [];
    const c = window.HANDBOOK_DATA.find(x => x.key === key);
    return c ? c.entries : [];
  }

  function build(id, info) {
    M.register(id, {
      title: info.label,
      csb: info.csb,
      async render(root, ctx) {
        const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: id }), info.csb, {
          title: info.label,
          navSelected: NAV_BY_MODULE[id] || 'Button_home'
        });
        const panel = document.createElement('div');
        panel.className = 'csb-entrance-panel';
        panel.dataset.modulePanel = id;
        const entries = dataFor(info.handbookKey);
        const note = NOTE[id] || (info.functionId + ' → ' + info.luaScene);
        let html = '<div class="csb-entrance-note">' + note + '</div>';
        html += '<div class="csb-entrance-src">取证：' + info.source + '</div>';
        if (entries.length) {
          html += '<div class="csb-entrance-count">原版真实配置 ' + entries.length + ' 条（展示前 24 条）</div>';
          html += '<div class="csb-entrance-grid">' + entries.slice(0, 24).map(e =>
            '<div class="csb-entrance-cell"><img src="' + e.i + '" onerror="this.style.display=\'none\'">' +
            '<span>' + e.n + '</span></div>').join('') + '</div>';
        }
        panel.innerHTML = html;
        scene.appendChild(panel);
        return scene;
      }
    });
  }

  Object.keys(E).forEach(id => {
    const info = E[id];
    if (info.group === 'offline' || id === 'more' || id === 'handbook' || id === 'chapters' || id === 'battle' || id === 'create' || id === 'login' || id === 'city' || id === 'heroes') return;
    build(id, info);
  });
})();
