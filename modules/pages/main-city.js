/* 03 主城 —— 按 app/scenes/mainCity/MainCityLayer.luac 组装
 * _initUI: MainCityLayer.csb -> _initBottomButtons -> Panel_more(hidden) -> TopRoleInfo(0,display.top)
 *          -> _createMenus -> Button_more -> KnightScroll -> _creatExclusiveEventNode
 * _initBottomButtons: BottomButtonLast.csb，setPosition(0,85)
 * 取证要点：此前缺少 Button_more 展开的 Panel_more 更多菜单层与右侧专享活动层。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const R = window.CSBRender;
  const BOTTOM_MAP = window.BOTTOM_MAP || {};
  const fmtWan = (n) => Number(n) >= 10000 ? (Number(n) / 10000).toFixed(0) + '万' : String(n || 0);
  const BOTTOM_LABELS = {
    'Node/Panel_menu/Image_bg_lianhuatai/Button_lianhua/Text_button_title': '炼化台',
    'Node/Panel_menu/Image_bg_knight/Button_knight/Text_button_title': '神将',
    'Node/Panel_menu/Image_bg_treasure/Button_treasure/Text_button_title': '宝物',
    'Node/Panel_menu/Image_bg_pack/Button_pack/Text_button_title': '包裹',
    'Node/Panel_menu/Image_bg_moon/Button_moon/Text_button_title': '西游真经',
    'Node/Panel_menu/Image_bg_more/Button_more/Text_button_title': '更多',
    'Node/Panel_menu/Image_bg_guild/Button_guild/Text_button_title': '帮派',
    'Node/Panel_menu/Image_bg_title/Button_title/Text_button_title': '头衔',
    'Node/Panel_menu/Image_bg_soul/Button_soul/Text_button_title': '仙灵',
    'Node/Panel_menu/Image_bg_homeland/Button_homeland/Text_button_title': '家园',
    'Node/Panel_menu/Image_bg_pet/Button_pet/Text_button_title': '神兽',
    'Node/Panel_menu/Image_bg_magic/Button_magic/Text_button_title': '法术',
    'Node/Panel_menu/Image_bg_rune/Button_rune/Text_button_title': '神符',
    'Node/Panel_menu/Image_bg_threegroup/Button_threegroup/Text_button_title': '三界逐鹿'
  };
  // MainCityConfig.MOREMENU 原版顺序（去掉渠道/运营专属项，保留离线可见项）
  const MORE_ITEMS = [
    { label: 'VIP', fid: 'FUNC_VIP', act: 'recharge' },
    { label: '设置', fid: 'FUNC_SETTING', act: 'setting' },
    { label: '手册', fid: 'FUNC_MANUAL', act: 'manual' },
    { label: '好友', fid: 'FUNC_FRIEND', act: 'friend' },
    { label: '邮件', fid: 'FUNC_MAIL', act: 'mail' },
    { label: '西游真经', fid: 'FUNC_USER_BIBLE', act: 'moon' },
    { label: '神将图鉴', fid: 'FUNC_KNIGHT_HANDBOOK', act: 'handbook' },
    { label: '我要变强', fid: 'FUNC_STRENGTHEN', act: 'heroes' },
    { label: '排行榜', fid: 'FUNC_RANKLIST', act: 'ranklist' },
    { label: '魂卡', fid: 'FUNC_KNIGHT_CARD', act: 'knightCard' },
    { label: '法宝包裹', fid: 'FUNC_INSTRUMENT_LIST', act: 'treasure' },
    { label: '宝物', fid: 'FUNC_TREASURE_LIST', act: 'treasure' },
    { label: '符石', fid: 'FUNC_RUNE_STONE', act: 'rune' }
  ];

  function subLayer(container, csb, opts) {
    const d = document.createElement('div');
    d.className = 'csb-sublayer';
    container.appendChild(d);
    return R.mount(d, csb, opts);
  }

  // MainCityLayer:_createTopMenus / _createTopMenu / _resetTopBtnsPosition
  // Panel_button_top (0,845,640x100, anchor 0,1) -> 底边 845-100-220=525
  // scrollView (anchor 0,0) +20 -> 底边 545；innerContainer 底边与 scrollView 对齐
  // 按钮 anchor(0.5,0)，iconScale = 70 / buttonSize.width（原包图标 100x100 -> 70x70）
  // 可见位置：x = 58 + 87*((num-1)%7), y = 220 - 90*floor((num-1)/7)（≤21 且不滚动）
  // 背景 maincity_low_bg：scale 0.9 / iconScale，opacity 178；文字 #faeec4 + #553923 描边
  // 真机基准 TODO/08-emulator-parity/baseline_api34/18-maincity-full.png（S422 新服 1 级）：
  // TOPMENU 16 格 = 7 + 7 + 2，标签/图标与服务端排期一一对应。
  const REAL_TOPMENU = [
    ['神将商店', 'main_lv2_shenjiangshop.png', 'FUNC_KNIGHT_SHOP'],
    ['每日特惠', 'main_lv2_tehui.png', 'FUNC_SHOP_DAILY_SALE'],
    ['充值', 'icon_activity_enter02.png', 'FUNC_RECHARGE'],
    ['首充豪礼', 'icon_activity_enter16.png', 'FUNC_FIRST_RECHARGE'],
    ['少年西游', 'img_icon_zaizhanxiyou.png', 'FUNC_RETURN_VIP'],
    ['福利月', 'main_lv2_shouchonghaoli.png', 'FUNC_MONTH_LOGIN'],
    ['七日活动', 'main_lv2_newserver.png', 'FUNC_ACTIVITY_DAYS7'],
    ['开服七日礼', 'icon_activity_day7.png', 'FUNC_NEW_SIGN_IN_7_ACTIVITY'],
    ['豪华首充', 'icon_activity_enter02.png', 'FUNC_DELUXE_FIRST_RECHARGE'],
    ['无限抽', 'icon_bt_activity_wuxianchou.png', 'FUNC_ACTIVITY_UNLIMITED_REWARD'],
    ['开局一颗蛋', 'icon_bt_activity_egg.png', 'FUNC_ACTIVITY_ONE_EGG'],
    ['抽奖单', 'icon_bt_activity_miandan.png', 'FUNC_EXEMPTION_FORM'],
    ['GM刷充', 'icon_bt_activity_tequan.png', 'FUNC_GM_BRUSH_PUNCHING'],
    ['百元免单', 'icon_activity_miandan.png', 'FUNC_THOUNDS_FREE'],
    ['骨折商店', 'main_lv2_tehui.png', 'FUNC_FRACTURE_SHOP'],
    ['膨胀红包', 'icon_activity_hongbao.png', 'FUNC_EXPAND_RED_PACKET']
  ].map(([n, ic, fn], i) => {
    const it = (window.TOPMENU || []).find(x => x.fn === fn) || {};
    return { i: i + 1, fid: it.fid, fn, n, ic: 'assets/newui/uiicon/icon/' + ic, eff: it.eff || '', dv: false };
  });
  const TOP_BTN_BASE_Y = 723;
  const TOP_BTN_SIZE = 70;
  function topMenuItems() {
    return REAL_TOPMENU;
  }

  function renderTopMenu(container, ctx, level) {
    const items = topMenuItems(level);
    const host = document.createElement('div');
    host.className = 'csb-topmenu';
    host.dataset.csbPath = 'Layer/Panel_button_top';
    host.style.cssText = 'position:absolute;left:0;bottom:' + TOP_BTN_BASE_Y + 'px;width:640px;height:0;overflow:visible;z-index:18;';
    items.forEach((it, idx) => {
      const num = idx + 1;
      const x = 52 + 90 * ((num - 1) % 7);
      const y = 220 - 100 * Math.floor((num - 1) / 7);
      // 原版：按钮 anchor(0.5,0)，图标缩放到 70px；文字 anchor(0.5,0.5)、y=10+(1/iconScale-1)*11
      // 字号 19（文本 >13 字用 17），描边 2px
      const rawLen = (it.n || '').replace(/\s+/g, '').length;
      // 原版 TOP_BTN_FONT_SIZE=19 / TOP_BTN_FONT_SIZE1=17；5 字以上按 87px 列距收敛避免相邻文字重叠
      const fontSize = rawLen > 13 ? 15 : (rawLen > 4 ? 14 : 17);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'csb-topmenu-btn';
      b.dataset.topFid = it.fn;
      b.dataset.topFidNum = it.fid;
      b.dataset.topName = it.n;
      b.style.cssText = 'position:absolute;left:' + (x - TOP_BTN_SIZE / 2) + 'px;bottom:' + y +
        'px;width:' + TOP_BTN_SIZE + 'px;height:' + TOP_BTN_SIZE + 'px;';
      b.innerHTML =
        '<img class="csb-topmenu-bg" src="assets/newui/mainCity/maincity_low_bg.png" alt="">' +
        '<img class="csb-topmenu-icon" src="' + it.ic + '" alt="">' +
        (it.eff ? '<span class="csb-topmenu-effect" data-effect="' + it.eff + '"></span>' : '') +
        '<span class="csb-topmenu-label" style="font-size:' + fontSize +
        'px;bottom:' + (10 + (TOP_BTN_SIZE / 100 - 1) * 11) + 'px;">' + it.n + '</span>' +
        (it.fn === 'FUNC_MAIL_AWARD'
          ? '<img class="csb-topmenu-reddot" src="assets/newui/common/img_com_btn_tipred01.png" alt="">' : '');
      b.addEventListener('click', () => {
        if (ctx.onTopMenu) ctx.onTopMenu(it);
      });
      host.appendChild(b);
    });
    container.appendChild(host);
    // 挂载原版 iconEffect（30FPS），仅在入仓的依赖完整时创建
    items.forEach((it, idx) => {
      if (!it.eff || !window.EffectPlayer) return;
      if (!window.EffectPlayer.isAvailable(it.eff)) return;
      const b = host.children[idx];
      const fx = window.EffectPlayer.create(it.eff, { zIndex: 1 });
      fx.el.style.left = '35px';
      fx.el.style.bottom = '35px';
      b.appendChild(fx.el);
    });
    return host;
  }

  async function render(root, ctx) {
    const st = ctx.state || {};
    const s = M.shell('assets/newui/mainCity/bg_maincity01_world1a.jpg');
    s.dataset.mainCityScene = 'MainCityLayer';
    s.dataset.bottomOffsetY = '85';
    root.innerHTML = '';
    root.appendChild(s);

    // 离线导航（不属于原版 UI，但便于验收；原版对应入口仍在底栏）
    const nav = document.createElement('div');
    nav.className = 'csb-quicknav';
    nav.innerHTML = [
      ['主线', 'goto-chapters'], ['神将', 'goto-heroes'], ['图鉴', 'goto-handbook'],
      ['入口表', 'open-entrances'], ['原版布局', 'open-csb'], ['存档', 'save']
    ].map(([t, a]) => '<button data-csb-act="' + a + '">' + t + '</button>').join('');
    s.appendChild(nav);
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-csb-act]');
      if (b && ctx.onAction) ctx.onAction(b.dataset.csbAct);
    });

    const [, topEl] = await Promise.all([
      subLayer(s.layers, 'mainCity/MainCityLayer', {
        embed: false,
        hideByPath: ['Layer/Image_bg_all', 'Layer/Panel_more', 'Layer/Panel_exclusiveevent']
      }),
      subLayer(s.layers, 'mainCity/TopRoleInfo', {
        offsetY: 1120,
        hideByPath: ['Node/Node_battleSuppress'],
        offsetByPath: { 'Node/Image_vip': { x: 62, y: -20 } },
        assetByPath: {
          'Node/res_silver/Node/Image_res_icon': 'newui/uiicon/miniicon/100021.png',
          'Node/res_gold/Node/Image_res_icon': 'newui/uiicon/miniicon/100011.png',
          'Node/res_tili/Node/Image_res_icon': 'newui/uiicon/miniicon/200001.png',
          'Node/res_jingli/Node/Image_res_icon': 'newui/uiicon/miniicon/200002.png'
        },
        textByPath: {
          'Node/Text_name': st.name || '随心的灵佛',
          'Node/Text_level': (st.level || 1) + '级',
          'Node/Text_glory_level': 'SVIP5',
          'Node/Image_vip/BitmapFontLabel_vip': 'V0',
          'Node/Node_power_info/BitmapFontLabel_power': String(ctx.power || 0),
          'Node/res_silver/Node/Label_res_amount': fmtWan(st.silver),
          'Node/res_gold/Node/Label_res_amount': fmtWan(st.gold),
          'Node/res_tili/Node/Label_res_amount': (st.energy || 0) + '/100',
          'Node/res_jingli/Node/Label_res_amount': (st.stamina == null ? 30 : st.stamina) + '/30'
        }
      }),
      subLayer(s.layers, 'mainCity/BottomButtonLast', {
        offsetY: 85,
        fontSizeScale: 0.72,
        textByPath: BOTTOM_LABELS,
        // 原版 MainCityLayer:_initBottomButtonsLast 末行：
        // btnTreasure:getParent():setVisible(not G_Me.runeData:isShowMainCity())
        // 「宝物」与「神符」共用 x=165,y=60，二者互斥；离线默认展示宝物
        onReady(root) {
          // 真机 18-maincity-full.png：第一行仅「帮派」，其余 6 格收纳于更多面板；
          // 第二行完整为 神将/宝物/西游真经/包裹/炼化台/更多。
          ['Image_bg_title', 'Image_bg_soul', 'Image_bg_homeland',
            'Image_bg_pet', 'Image_bg_magic', 'Image_bg_rune',
            'Image_bg_threegroup'].forEach(n => {
            const el = root.querySelector('[data-csb-name="' + n + '"]');
            if (el) el.style.display = 'none';
          });
        },
        onClick: (n) => {
          const act = BOTTOM_MAP[n.name];
          if (n.name === 'Button_more') { toggleMore(); return; }
          if (act) ctx.onAction && ctx.onAction(act);
          else if (ctx.onLockedButton) ctx.onLockedButton(n.name);
        }
      })
    ]);

    if (topEl) topEl.querySelectorAll('[data-csb-name="Label_res_amount"] .csb-text').forEach(t => {
      t.style.whiteSpace = 'nowrap'; t.style.fontSize = '20px';
    });

    // 原版 TopRoleInfo:_updateHeroImage：Node_role 下 ClippingNode + img_com_boardteam09 圆形遮罩
    // 头像偏移取 G_Path.getKnightIconConfig(icon_character_id) => icon/knight/<id>.json 的 (x, y+1)
    // 外圈为 maincity_bar_new01/02 圆形进度条（scaleX=-1）
    const first = (st.team || [])[0];
    const hero = (ctx.heroById && first) ? ctx.heroById(first) : null;
    const roleNode = topEl && topEl.querySelector('[data-csb-path="Node/Node_role"]');
    if (roleNode && hero && hero.icon) {
      let ox = 0, oy = 1;
      const m = hero.icon.match(/icon\/knight\/(\d+)\.png/);
      if (m) {
        try {
          const j = await (await fetch('assets/icon/knight/' + m[1] + '.json')).json();
          ox = Number(j.x) || 0;
          oy = (Number(j.y) || 0) + 1;
        } catch (_) { /* 原包无偏移配置时用默认 (0,1) */ }
      }
      const mask = 'url(\'assets/newui/common/img_com_boardteam09.png\')';
      roleNode.innerHTML =
        '<div class="csb-hero-avatar csb-role-clip" style="-webkit-mask-image:' + mask + ';mask-image:' + mask + '">' +
        '<img class="csb-role-face" src="' + hero.icon + '" style="left:' + ox + 'px;bottom:' + oy + 'px" ' +
        'onerror="this.style.display=\'none\'"></div>' +
        '<img class="csb-role-bar-bg" src="assets/newui/mainCity/maincity_bar_new01.png" alt="">' +
        '<img class="csb-role-bar" src="assets/newui/mainCity/maincity_bar_new02.png" alt="">';
    }

    // 原版 MainCityLayer:_createTopMenus 顶部动态活动菜单
    renderTopMenu(s.layers, ctx, st.level || 1);

    // 原版 Panel_more 展开层（MainCityLayer.luac:_openMore / MainCityConfig.MOREMENU）
    let moreEl = null;
    function toggleMore() {
      if (moreEl) { moreEl.remove(); moreEl = null; return; }
      moreEl = document.createElement('div');
      moreEl.className = 'csb-more-panel';
      moreEl.dataset.layer = 'Panel_more';
      moreEl.innerHTML = '<div class="csb-more-title">更多功能 · MainCityConfig.MOREMENU</div>' +
        '<div class="csb-more-grid">' + MORE_ITEMS.map((it, i) =>
          '<button class="csb-more-item" data-fid="' + it.fid + '" data-act="' + it.act + '">' +
          '<span>' + it.label + '</span><small>' + it.fid.replace('FUNC_', '') + '</small></button>').join('') +
        '</div><button class="csb-more-close">收起</button>';
      s.appendChild(moreEl);
      moreEl.addEventListener('click', (e) => {
        if (e.target.classList.contains('csb-more-close')) { toggleMore(); return; }
        const b = e.target.closest('.csb-more-item');
        if (b && ctx.onAction) { toggleMore(); ctx.onAction(b.dataset.act); }
      });
    }
    s.toggleMore = toggleMore;
    // 原版 MainCityScene:regeditWidgets("mainmenu") -> navigation/NavigationBotMenu.csb
    // 六格底栏（首页/阵容/副本/冒险/任务/商城），此前主城漏挂这一层
    if (window.NavBottom) await window.NavBottom.mount(s, ctx, 'Button_home');
    return s;
  }

  M.register('city', { title: '主城', csb: 'mainCity/MainCityLayer', render });
  M.register('more', {
    title: '更多（Panel_more）', csb: 'mainCity/MainCityLayer',
    async render(root, ctx) {
      const s = await render(root, ctx);
      if (s && s.toggleMore) s.toggleMore();
    }
  });
})();
