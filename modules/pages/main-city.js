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
  // 真机 32-more.png（S422 新服 MainCityConfig.MOREMENU 展开层）9 格真实顺序
  const MORE_ITEMS = [
    { label: '贵族', fid: 'FUNC_VIP', act: 'recharge', ic: 'icon_activity_enter02.png' },
    { label: '设置', fid: 'FUNC_SETTING', act: 'setting', ic: 'main_lv2_shenjiangshop.png' },
    { label: '好友', fid: 'FUNC_FRIEND', act: 'friend', ic: 'icon_lv2_zhaomuyulan.png' },
    { label: '邮件', fid: 'FUNC_MAIL', act: 'mail', ic: 'main_lv2_tehui.png' },
    { label: '图鉴', fid: 'FUNC_KNIGHT_HANDBOOK', act: 'handbook', ic: 'icon_bt_activity_wuxianchou.png' },
    { label: '我要变强', fid: 'FUNC_STRENGTHEN', act: 'heroes', ic: 'icon_bt_activity_tequan.png' },
    { label: '称号', fid: 'FUNC_TITLE', act: 'title', ic: 'icon_bt_activity_egg.png' },
    { label: '法宝包裹', fid: 'FUNC_INSTRUMENT_LIST', act: 'treasure', ic: 'icon_activity_day7.png' },
    { label: '变身卡', fid: 'FUNC_CHANGE_CARD', act: 'knightCard', ic: 'icon_activity_hongbao.png' }
  ];
  // 真机 18-maincity-full.png 右侧「专属福利」竖条与「大圣有礼」横幅（真机基准静帧）
  const EXCLUSIVE_HITS = [
    { top: 120, fn: 'FUNC_GRADUATION_TEAM', label: '毕业阵容' },
    { top: 230, fn: 'FUNC_MILLION_RECHARGE', label: '百万真充' },
    { top: 340, fn: 'FUNC_UNLIMITED_RECHARGE', label: '无限真充' },
    { top: 450, fn: 'FUNC_FREE_ALL', label: '幻金全免' },
    { top: 560, fn: 'FUNC_SHARE_RECHARGE', label: '共享充值' }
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
    // 真机 18-maincity-full.png 基准静帧（640x1138 等比缩放）：原版主城为动态 Spine + 粒子，
    // 离线无 Spine 运行时，以真机基准静帧作底，再叠加全部可交互原版 CSB 控件。
    // 真机主城昼夜光照三态：默认 18-maincity-full.png（完整入口），可按 ?city=day|night|dusk 切到对应真机帧
    const cityVariant = new URLSearchParams(location.search).get('city');
    const cityStill = cityVariant === 'day' ? 'assets/images/maincity_day_still.png'
      : cityVariant === 'night' ? 'assets/images/maincity_night_still.png'
      : cityVariant === 'dusk' ? 'assets/images/maincity_dusk_still.png'
      : 'assets/images/maincity_real_still.png';
    const s = M.shell(cityStill);
    s.dataset.mainCityScene = 'MainCityLayer';
    s.dataset.bottomOffsetY = '85';
    s.classList.add('csb-city-mode');
    root.innerHTML = '';
    root.appendChild(s);
    // 原版 MainCityLayer.luac:528-554 + CommonMutiBgNode.luac:55-70 _initEffect：
    // 主城背景按昼夜挂 Effect_main_city（白天 effect_changjing_cjzcbt / 夜晚 effect_changjing_cjzcyw），
    // anchor (0.5,0.5)、pos (display.width/2, display.height/2 + 2)，由 30FPS EffectPlayer 播放原版帧动画
    const bgEffect = cityVariant === 'night' ? 'effect_changjing_cjzcyw' : 'effect_changjing_cjzcbt';
    if (window.EffectPlayer && EffectPlayer.isAvailable(bgEffect)) {
      const fx = EffectPlayer.create(bgEffect, { zIndex: 1 });
      fx.el.className = 'csb-maincity-bg-effect';
      fx.el.dataset.name = 'Effect_main_city';
      fx.el.dataset.src = 'MainCityLayer.luac:528-554 / CommonMutiBgNode.luac:55-70';
      fx.el.style.left = '320px';
      fx.el.style.bottom = '571px';
      fx.el.style.pointerEvents = 'none';
      s.appendChild(fx.el);
    }
    // 真机基准静帧已包含全部原版视觉（顶栏/16格活动菜单/底栏/广场角色/专属福利/聊天浮标）；
    // 原版 CSB 挂载保留为逻辑层（供 E2E 与状态绑定），视觉隐藏，改由精确对齐的透明热区承接点击。
    s.layers.classList.add('csb-city-logical');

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
        hideByPath: ['Node/Node_battleSuppress', 'Node/Text_glory_level', 'Node/Image_vip'],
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
          'Node/Text_glory_level': '',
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

    // 真机基准静帧对齐透明热区：16 格顶部活动菜单 + 主城底栏 7 格 + 底部导航 6 格
    const hits = document.createElement('div');
    hits.className = 'csb-city-hits';
    REAL_TOPMENU.forEach((it, idx) => {
      const x = 52 + 90 * (idx % 7);
      const y = 220 - 100 * Math.floor(idx / 7);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'csb-city-hit csb-city-top-hit';
      b.dataset.topFid = it.fn;
      b.dataset.topName = it.n;
      b.title = it.n;
      b.style.cssText = 'left:' + (x - 45) + 'px;bottom:' + (TOP_BTN_BASE_Y + y - 12) +
        'px;width:90px;height:98px;';
      b.addEventListener('click', () => ctx.onTopMenu && ctx.onTopMenu(it));
      hits.appendChild(b);
    });
    [
      ['帮派', 36, 872, 'guild'],
      ['神将', 45, 996, 'heroes'],
      ['宝物', 140, 996, 'treasure'],
      ['西游真经', 235, 996, 'scripture'],
      ['包裹', 330, 996, 'pack'],
      ['炼化台', 425, 996, 'recycle'],
      ['更多', 520, 996, 'MORE']
    ].forEach(([label, cx, cy, act]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'csb-city-hit csb-city-bottom-hit';
      b.title = label;
      b.style.cssText = 'left:' + (cx - 46) + 'px;bottom:' + (1138 - cy - 46) +
        'px;width:92px;height:92px;';
      b.addEventListener('click', () => {
        if (act === 'MORE') toggleMore();
        else if (ctx.onAction) ctx.onAction(act);
      });
      hits.appendChild(b);
    });
    [
      ['首页', 50, 'home'], ['阵容', 145, 'team'], ['副本', 240, 'chapters'],
      ['冒险', 335, 'adventure'], ['任务', 430, 'task'], ['商城', 525, 'shop']
    ].forEach(([label, cx, act]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'csb-city-hit csb-city-nav-hit';
      b.dataset.csbAct = act;
      b.title = label;
      b.style.cssText = 'left:' + (cx - 46) + 'px;bottom:4px;width:92px;height:96px;';
      b.addEventListener('click', () => ctx.onAction && ctx.onAction(act));
      hits.appendChild(b);
    });
    s.appendChild(hits);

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

    // 点击等级文本打开原版功能解锁总览（FunctionCheck 封锁过程可观察）
    const lvlEl = topEl && topEl.querySelector('[data-csb-path="Node/Text_level"]');
    if (lvlEl) {
      lvlEl.style.cursor = 'pointer';
      lvlEl.title = '点击查看功能解锁进度';
      lvlEl.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.UnlockPanel) window.UnlockPanel.show(st);
      });
    }

    // 原版 MainCityLayer:_createTopMenus 顶部动态活动菜单
    renderTopMenu(s.layers, ctx, st.level || 1);

    // 真机「大圣有礼」横幅与右侧「专属福利」竖条已在基准静帧中，此处仅叠加可点热区
    const ds = document.createElement('button');
    ds.type = 'button';
    ds.className = 'csb-maincity-dasheng';
    ds.addEventListener('click', () => ctx.onTopMenu &&
      ctx.onTopMenu({ fn: 'FUNC_DASHENG_GIFT', n: '大圣有礼', fid: 0, i: 0 }));
    s.appendChild(ds);

    const ex = document.createElement('div');
    ex.className = 'csb-maincity-exclusive';
    ex.innerHTML = EXCLUSIVE_HITS.map(h => '<button type="button" class="csb-exclusive-hit" style="top:' + h.top +
      'px" data-fn="' + h.fn + '" title="' + h.label + '"></button>').join('');
    ex.addEventListener('click', (e) => {
      const b = e.target.closest('.csb-exclusive-hit');
      if (b && ctx.onTopMenu) ctx.onTopMenu({ fn: b.dataset.fn, n: b.title, fid: 0, i: 0 });
    });
    s.appendChild(ex);

    // 真机 18/24/32 主城右侧常驻聊天浮标（与其余界面同一坐标）
    const floatHost = document.createElement('button');
    floatHost.type = 'button';
    floatHost.className = 'csb-chat-floating';
    floatHost.title = '聊天';
    floatHost.innerHTML = '<img src="assets/images/chat_floating.png" alt="聊天">';
    floatHost.addEventListener('click', () => ctx.toast && ctx.toast('世界聊天（离线单机无聊天频道）'));
    s.appendChild(floatHost);

    // 原版 MainCityLayer.luac:1430-1442 _checkMoreBtnEffectStatus：
    // Button_more 挂 effect_ui01_button_rotate 红点旋转特效，位置 cc.p(40,29)，scale 0.9
    const btnMore = s.querySelector('[data-csb-name="Button_more"]');
    if (btnMore && window.EffectPlayer && EffectPlayer.isAvailable('effect_ui01_button_rotate')) {
      const fx = EffectPlayer.create('effect_ui01_button_rotate', { zIndex: -1 });
      fx.el.className = 'csb-more-redpoint-effect';
      fx.el.dataset.effect = 'effect_ui01_button_rotate';
      fx.el.dataset.src = 'MainCityLayer.luac:1431-1442';
      fx.el.style.left = '40px';
      fx.el.style.bottom = '29px';
      fx.el.style.transform = 'scale(0.9)';
      fx.el.style.pointerEvents = 'none';
      btnMore.appendChild(fx.el);
    }

    // 原版 Panel_more 展开层（MainCityLayer.luac:1090-1126 _flipArrow/_openMore / MainCityConfig.MOREMENU）
    // 展开：EaseBackOut(ScaleTo(0.3,1))；收起：EaseExponentialOut(ScaleTo(0.2,0)) + CallFunc 隐藏
    let moreEl = null;
    function toggleMore(immediate) {
      if (moreEl) {
        const closing = moreEl;
        moreEl = null;
        s.querySelectorAll('.csb-more-exclusive-mask, .csb-more-bottom-mask').forEach(m => m.remove());
        s.classList.remove('more-open');
        const arrow = closing.querySelector('.csb-more-arrow');
        if (window.CocosPresets && !immediate) {
          CocosPresets.MainCityAni.flipArrow(arrow, false);
          CocosPresets.MainCityAni.openMore(closing, false, () => closing.remove());
        } else {
          if (arrow) arrow.style.transform = '';
          closing.remove();
        }
        return;
      }
      // 真机 32-more.png：打开更多面板时收起右侧「专属福利」竖条（含静帧中的烘焙像素）
      s.classList.add('more-open');
      const mask = document.createElement('img');
      mask.className = 'csb-more-exclusive-mask';
      mask.src = 'assets/images/more_exclusive_mask.png';
      mask.alt = '';
      s.appendChild(mask);
      const bmask = document.createElement('img');
      bmask.className = 'csb-more-bottom-mask';
      bmask.src = 'assets/images/more_bottom_mask.png';
      bmask.alt = '';
      s.appendChild(bmask);
      moreEl = document.createElement('div');
      moreEl.className = 'csb-more-panel';
      moreEl.dataset.layer = 'Panel_more';
      moreEl.innerHTML = '<img class="csb-more-still" src="assets/images/more_panel_still.png" alt="">' +
        '<div class="csb-more-grid">' + MORE_ITEMS.map((it, i) =>
          '<button class="csb-more-item" data-fid="' + it.fid + '" data-act="' + it.act + '" title="' + it.label + '">' +
          '<span class="csb-more-label">' + it.label + '</span></button>').join('') +
        '</div><button class="csb-more-close">收起</button>';
      s.appendChild(moreEl);
      if (window.CocosPresets && !immediate) {
        // MainCityLayer.luac:262 morePanel:setScale(0)
        window.CocosAction.setBase(moreEl, { sx: 0, sy: 0 });
        const arrow = moreEl.querySelector('.csb-more-arrow');
        if (arrow) CocosPresets.MainCityAni.flipArrow(arrow, true);
        CocosPresets.MainCityAni.openMore(moreEl, true);
      }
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
      if (s && s.toggleMore) s.toggleMore(true);
    }
  });
})();
