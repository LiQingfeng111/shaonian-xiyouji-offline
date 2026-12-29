/* 原版 CSB 场景合成层
 * 按原版 Lua 场景脚本的组合顺序：背景图 + Logo + CSB 层，并与离线业务回调绑定
 */
(function () {
  'use strict';
  const R = window.CSBRender;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 原版 CSB 文本节点在模板中可能为空（Lua 运行时填充），此处确保运行时文案可见
  function setCsbLabel(host, text, css) {
    if (!host) return;
    let t = host.querySelector(':scope > .csb-text');
    if (!t) { t = document.createElement('div'); t.className = 'csb-text'; host.appendChild(t); }
    t.textContent = text;
    t.style.position = 'absolute'; t.style.inset = '0';
    t.style.display = 'flex'; t.style.alignItems = 'center'; t.style.justifyContent = 'center';
    t.style.fontSize = '24px'; t.style.color = '#5a3418'; t.style.textShadow = 'none';
    t.style.whiteSpace = 'nowrap';
    if (css) Object.assign(t.style, css);
  }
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

  function shell(bg) {
    const root = document.createElement('div');
    root.className = 'csb-scene';
    const b = document.createElement('div');
    b.className = 'csb-bg';
    b.style.backgroundImage = 'url("' + bg + '")';
    const l = document.createElement('div');
    l.className = 'csb-layer';
    root.appendChild(b);
    root.appendChild(l);
    return { root, bg: b, layer: l };
  }

  function logo(url, top, scale) {
    const el = document.createElement('img');
    el.className = 'csb-logo';
    el.src = url;
    el.style.top = top + 'px';
    el.style.transform = 'translateX(-50%) scale(' + scale + ')';
    return el;
  }

  function subLayer(container, csb, opts) {
    const d = document.createElement('div');
    d.className = 'csb-sublayer';
    container.appendChild(d);
    return R.mount(d, csb, opts);
  }

  async function login(container, ctx) {
    const s = shell('assets/newui/background/bg_login11.jpg');
    s.root.appendChild(logo('assets/newui/login/login_log.png', 50, 1.1));
    container.innerHTML = '';
    container.appendChild(s.root);
    const info = document.createElement('div');
    info.className = 'csb-offline-note';
    info.innerHTML = ctx.info || '';
    s.root.appendChild(info);
    await R.mount(s.layer, 'login/LoginLayer', {
      textByPath: {
        'Layer/btn_user/label_user': ctx.userLabel || '离线单机',
        'Layer/btn_server/label_server': ctx.serverLabel || '单机服'
      },
      onClick: (n) => {
        if (n.path === 'Layer/Button_enter') ctx.onEnter();
        else if (n.path === 'Layer/btn_user' || n.path === 'Layer/btn_server') ctx.onServer();
      }
    });
    // 用户协议与隐私政策文本节点原版可点击
    const agree = s.layer.querySelector('[data-csb-path="Layer/Node_agree/label_agree"]');
    if (agree) { agree.style.cursor = 'pointer'; agree.addEventListener('click', () => ctx.onAgreement && ctx.onAgreement()); }
    const privacy = s.layer.querySelector('[data-csb-path="Layer/Node_agree/label_agree_privacy"]');
    if (privacy) { privacy.style.cursor = 'pointer'; privacy.addEventListener('click', () => ctx.onPrivacy && ctx.onPrivacy()); }
  }

  async function create(container, ctx) {
    // 真机 07-skip.png / 08-next.png：创角/展示页整块基准静帧作底，
    // 原版 CreateRoleLayer 保留 DOM 与点击链路但视觉由静帧承载（避免双份立绘/装饰）
    const s = shell('assets/images/create_real_still.png');
    s.root.classList.add('csb-create-real');
    container.innerHTML = '';
    container.appendChild(s.root);
    await R.mount(s.layer, 'createRole/CreateRoleLayer', {
      onClick: (n) => {
        if (n.path.endsWith('/Node_male/Button_avatar')) ctx.onGender('male');
        else if (n.path.endsWith('/Node_female/Button_avatar')) ctx.onGender('female');
        else if (n.path.endsWith('/Button_random')) ctx.onRandom();
        else if (n.path.endsWith('/Button_create')) ctx.onCreate();
      }
    });
    const male = s.layer.querySelector('[data-csb-path$="/Node_male/Button_avatar"]');
    const female = s.layer.querySelector('[data-csb-path$="/Node_female/Button_avatar"]');
    if (male && female) {
      male.style.opacity = ctx.gender === 'male' ? '1' : '.49';
      female.style.opacity = ctx.gender === 'female' ? '1' : '.49';
    }
    const cover = document.createElement('div');
    cover.className = 'csb-create-still-cover';
    cover.style.backgroundImage = 'url("assets/images/create_real_still.png")';
    s.root.appendChild(cover);

    const hot = document.createElement('div');
    hot.className = 'csb-create-hot';
    hot.innerHTML =
      '<button type="button" class="ch-btn" data-ch="male" title="男主角" style="left:250px;bottom:392px;width:140px;height:140px"></button>' +
      '<button type="button" class="ch-btn" data-ch="female" title="女主角" style="left:505px;bottom:430px;width:90px;height:90px"></button>' +
      '<button type="button" class="ch-btn" data-ch="random" title="随机名字" style="left:418px;bottom:158px;width:44px;height:44px"></button>' +
      '<button type="button" class="ch-btn" data-ch="create" title="开局满V+千充 / 进入游戏" style="left:180px;bottom:70px;width:280px;height:66px"></button>';
    hot.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ch]');
      if (!b) return;
      if (b.dataset.ch === 'male') ctx.onGender && ctx.onGender('male');
      else if (b.dataset.ch === 'female') ctx.onGender && ctx.onGender('female');
      else if (b.dataset.ch === 'random') ctx.onRandom && ctx.onRandom();
      else if (b.dataset.ch === 'create') ctx.onCreate && ctx.onCreate();
    });
    s.root.appendChild(hot);

    const input = document.createElement('input');
    input.className = 'csb-rolename';
    input.maxLength = 6;
    input.placeholder = '请输入角色名';
    input.value = ctx.name || '随心的灵佛';
    s.root.appendChild(input);
    s.root.input = input;
    s.root.setGender = (g) => {
      if (male) male.style.opacity = g === 'male' ? '1' : '.49';
      if (female) female.style.opacity = g === 'female' ? '1' : '.49';
    };
    if (new URLSearchParams(location.search).get('created')) showCreatedNotice(s.root, ctx);
    return s.root;
  }

  // 真机 09-created.png：创建成功后的全屏防诈骗提示，点击任意处关闭并进入主城
  function showCreatedNotice(root, ctx) {
    const old = root.querySelector('.csb-created-notice');
    if (old) old.remove();
    const d = document.createElement('div');
    d.className = 'csb-created-notice';
    d.innerHTML = '<img src="assets/images/created_notice_still.png" alt="">';
    d.addEventListener('click', () => { d.remove(); ctx.onCreate && ctx.onCreate(); });
    root.appendChild(d);
  }

  async function city(container, ctx) {
    const st = ctx.state;
    const s = shell('assets/newui/mainCity/bg_maincity01_world1a.jpg');
    container.innerHTML = '';
    container.appendChild(s.root);

    const bottomText = Object.assign({}, BOTTOM_LABELS);
    const nav = document.createElement('div');
    nav.className = 'csb-quicknav';
    nav.innerHTML = [
      ['主线', 'goto-chapters'], ['神将', 'goto-heroes'], ['图鉴', 'goto-handbook'],
      ['原版布局', 'open-csb'], ['存档', 'save']
    ].map(([t, a]) => '<button data-csb-act="' + a + '">' + t + '</button>').join('');
    s.root.appendChild(nav);
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-csb-act]');
      if (b && ctx.onAction) ctx.onAction(b.dataset.csbAct);
    });

    await Promise.all([
      subLayer(s.layer, 'mainCity/MainCityLayer', {
        embed: false,
        hideByPath: ['Layer/Image_bg_all', 'Layer/Panel_more', 'Layer/Panel_exclusiveevent']
      }),
      subLayer(s.layer, 'mainCity/TopRoleInfo', {
        offsetY: 960,
        offsetByPath: { 'Node/Image_vip': { x: 62, y: -20 } },
        assetByPath: {
          'Node/res_silver/Node/Image_res_icon': 'newui/uiicon/miniicon/100021.png',
          'Node/res_gold/Node/Image_res_icon': 'newui/uiicon/miniicon/100011.png',
          'Node/res_tili/Node/Image_res_icon': 'newui/uiicon/miniicon/200001.png',
          'Node/res_jingli/Node/Image_res_icon': 'newui/uiicon/miniicon/200002.png'
        },
        textByPath: {
          'Node/Text_name': st.name,
          'Node/Text_level': (st.level || 1) + '级',
          'Node/Text_glory_level': '离线单机',
          'Node/Image_vip/BitmapFontLabel_vip': 'V0',
          'Node/Node_power_info/BitmapFontLabel_power': String(ctx.power || 0),
          'Node/res_silver/Node/Label_res_amount': String(st.silver || 0),
          'Node/res_gold/Node/Label_res_amount': String(st.gold || 0),
          'Node/res_tili/Node/Label_res_amount': String(st.energy || 0),
          'Node/res_jingli/Node/Label_res_amount': '∞'
        }
      }),
      subLayer(s.layer, 'mainCity/BottomButtonLast', {
        offsetY: 85,
        fontSizeScale: 0.72,
        textByPath: bottomText,
        // 原版 _initBottomButtonsLast：宝物/神符互斥，离线默认展示宝物
        onReady(root) {
          const rune = root.querySelector('[data-csb-name="Image_bg_rune"]');
          if (rune) rune.style.display = 'none';
        },
        onClick: (n) => {
          const act = (ctx.bottomMap || {})[n.name];
          if (act) ctx.onAction(act);
          else if (ctx.onLockedButton) ctx.onLockedButton(n.name);
        }
      })
    ]);
    const first = (st.team || [])[0];
    const hero = (ctx.heroById && first) ? ctx.heroById(first) : null;
    if (hero && hero.icon) {
      const av = document.createElement('div');
      av.className = 'csb-hero-avatar';
      av.innerHTML = '<img src="' + hero.icon + '" onerror="this.style.display=\'none\'">';
      s.root.appendChild(av);
    }
    // 原版 MainCityScene:regeditWidgets("mainmenu") 底部六格导航
    if (window.NavBottom) window.NavBottom.mount(s.root, ctx, 'Button_home');
  }

  // ---------- 04 神将谱 / 养成（原版 KnightsMainLayer + KnightsHandbookPanel） ----------
  // 原版 KnightsHandbookPanel.lua: KnightListGroup = {4, 3, 1}，对应 人/妖/仙
  const BOOK_TABS = [
    { label: '人 族', group: 4, progress: '人族进度：' },
    { label: '妖 族', group: 3, progress: '妖族进度：' },
    { label: '仙 族', group: 1, progress: '仙族进度：' }
  ];
  // 原版 LangTemplate.luac: knights_color_title2..13
  const COLOR_TITLES = {
    2: '绿色神将', 3: '蓝色神将', 4: '紫色神将', 5: '橙色神将', 6: '红色神将',
    7: '金色神将', 8: '紫金神将', 9: '赤金神将', 10: '幻金神将', 11: '皓金神将',
    12: '天金神将', 13: '焰金神将'
  };
  // 原版 app/setting/Colors.luac: COLOR_QUALITY / COLOR_QUALITY_DARK
  const QUALITY_COLORS = ['#ffffff', '#00c744', '#00b4ff', '#f242df', '#ff902e', '#ff4c34',
    '#fef248', '#f58dae', '#ffc6aa', '#5cffee', '#45ffc8', '#e2e4ff', '#ffe9e9'];
  const QUALITY_DARK = ['#585858', '#038200', '#0071b7', '#9d00a7', '#d35d16', '#cc1d1d',
    '#ab7c0c', '#d15772', '#ff6349', '#009dbd', '#21c38f', '#b86dd1', '#ff6e97'];
  const HERO_CFG = (window.GAME_DATA && window.GAME_DATA.heroes) || [];
  const TUJIAN = HERO_CFG.filter(h => h.is_tujian === 1);

  function findNamed(node, name) {
    if (!node) return null;
    const o = node.options || {};
    const w = o.widgetOptions || o.nodeOptions || o;
    if (w.name === name) return node;
    for (const c of node.children || []) {
      const r = findNamed(c, name);
      if (r) return r;
    }
    return null;
  }
  function setText(el, text, color) {
    if (!el) return;
    let t = el.querySelector(':scope > .csb-text');
    if (!t) {
      t = document.createElement('div');
      t.className = 'csb-text';
      t.style.position = 'absolute';
      t.style.inset = '0';
      t.style.display = 'flex';
      t.style.alignItems = 'center';
      t.style.justifyContent = 'center';
      t.style.fontFamily = "'XYFont','Microsoft YaHei',sans-serif";
      t.style.textShadow = '0 1px 2px rgba(0,0,0,.7)';
      el.appendChild(t);
    }
    t.textContent = text;
    if (color) t.style.color = color;
  }
  function frameUrl(color, bg) {
    const c = String(color);
    return R.asset('newui/common/frame/img_frame_0' + c + (bg ? 'bg' : '') + '.png');
  }
  function heroById(uid, ctx) {
    return ctx && ctx.heroById ? ctx.heroById(uid) : null;
  }

  // 原版 CommonIconNode.csb + UpdateNodeHelper.updateCommonIconKnightNode
  async function buildKnightIcon(iconDoc, hero, owned, index, conHeight, ctx) {
    const el = R.buildNode(iconDoc.n, {}, 'Icon');
    const color = hero.color || 2;
    const bg = el.querySelector('[data-csb-name="Image_icon_bg"]');
    const pattern = el.querySelector('[data-csb-name="Image_icon_pattern"]');
    const portrait = el.querySelector('[data-csb-name="Image_icon_icon"]');
    const nameEl = el.querySelector('[data-csb-name="Text_icon_name"]');
    if (bg) { bg.style.left = '0px'; bg.style.bottom = '0px'; bg.style.width = '112px'; bg.style.height = '112px'; }
    if (pattern) { pattern.style.left = '0px'; pattern.style.bottom = '0px'; pattern.style.width = '112px'; pattern.style.height = '112px'; }
    const pos = (window.ICON_POS && window.ICON_POS[String(hero.icon_id || '')]) || [0, 0];
    if (portrait) {
      const pimg = portrait.querySelector('img');
      if (pimg) {
        pimg.src = hero.icon || R.asset('icon/knight/' + (hero.icon_id || '1001') + '.png');
        pimg.style.objectFit = 'contain';
        if (!owned) pimg.style.filter = 'grayscale(1) brightness(.42)';
        pimg.onerror = () => { pimg.style.visibility = 'hidden'; };
      }
      // 原版 ignoreContentAdaptWithSize=true，112x114 以 0.5/0.5 锚点对齐 +(x, y+1)
      portrait.style.left = (Number(pos[0]) || 0) + 'px';
      portrait.style.bottom = (Number(pos[1]) || 0) + 'px';
      portrait.style.width = '112px';
      portrait.style.height = '114px';
    }
    if (nameEl) {
      setText(nameEl, hero.name, owned ? (QUALITY_COLORS[color] || '#fff') : (QUALITY_DARK[color] || '#777'));
      const t = nameEl.querySelector('.csb-text');
      if (t) { t.style.fontSize = '20px'; t.style.whiteSpace = 'nowrap'; t.style.justifyContent = 'center'; }
      // 原版 Text_icon_name areaHeight=1：实际高度随单行文字，位于图标中心下方 56px
      nameEl.style.left = '-4px';
      nameEl.style.bottom = '-26px';
      nameEl.style.width = '120px';
      nameEl.style.height = '26px';
    }
    // 原版 _updateKnightIcon: posX = 60 + ((index-1)%5)*107, posY = conHeight - 115 - floor((index-1)/5)*140
    const posX = 60 + ((index - 1) % 5) * 107;
    const posY = conHeight - 115 - Math.floor((index - 1) / 5) * 140;
    el.style.left = (posX - 56) + 'px';
    el.style.bottom = (posY - 56) + 'px';
    el.style.width = '112px';
    el.style.height = '112px';
    el.style.transform = 'scale(0.9)';
    el.style.transformOrigin = '50% 50%';
    el.classList.add('csb-clickable');
    el.dataset.heroId = hero.id;
    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      // 原版 UpdateNodeHelper._updateIconNode -> G_Popup.showBaseInfo(TYPE_KNIGHT, knightId)
      // 即 KnightPopup / KnightBaseInfo（立绘 + 介绍），而非养成面板
      const sc = el.closest('.csb-scene') || document.querySelector('.csb-scene');
      openKnightPopup(sc, ctx, hero);
    });
    return el;
  }

  async function openHandbook(root, ctx) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-book-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-book-overlay';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });

    const [panelDoc, listDoc, iconDoc, tabDoc] = await Promise.all([
      R.load('knights/KnightsHandbookPanel'),
      R.load('knights/KnightsHandbookPanel'),
      R.load('common/CommonIconNode'),
      R.load('common/CommonSmallTabButtons')
    ]);
    const listTpl = findNamed(listDoc.n, 'Image_list1');
    const tabTpl = findNamed(tabDoc.n, 'Button_template');

    const popup = await R.mount(layer, 'knights/KnightsHandbookPanel', {
      offsetX: 320, offsetY: 480, embed: true
    });
    setText(popup.querySelector('[data-csb-name="Text_title"]'), '神将图鉴', '#fff2c4');
    const tip = popup.querySelector('[data-csb-name="Text_BottomTipInfo"]');
    if (tip) tip.style.display = 'none';
    const close = popup.querySelector('[data-csb-name="Button_close"]');
    if (close) {
      close.classList.add('csb-clickable'); close.style.cursor = 'pointer';
      close.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }
    // 隐藏原版内嵌的空页签栏，改由 TabButtonsHelper 逻辑生成 3 个原版按钮模板
    const embeddedTabs = popup.querySelector('[data-csb-path$="/ProjectNode_tab_buttons"]');
    if (embeddedTabs) embeddedTabs.style.display = 'none';

    const tabHost = document.createElement('div');
    tabHost.className = 'csb-book-tabs';
    layer.appendChild(tabHost);
    await R.mount(tabHost, 'common/CommonSmallTabButtons', { embed: false });
    const tabBg = tabHost.querySelector('[data-csb-name="Image_tab_bg"]');
    if (tabBg) { tabBg.style.width = '596px'; tabBg.querySelector('img').style.width = '100%'; }
    const tplEl = tabHost.querySelector('[data-csb-name="Button_template"]');
    if (tplEl) tplEl.style.display = 'none';
    const tabsCon = tabHost.querySelector('[data-csb-name="Node_tabs_con"]') || tabHost;
    const tabButtons = [];

    const scroll = popup.querySelector('[data-csb-name="ScrollView_list1"]');
    if (!scroll) return;
    scroll.innerHTML = '';
    scroll.style.overflow = 'hidden';
    const inner = document.createElement('div');
    inner.style.position = 'relative';
    inner.style.width = '556px';
    scroll.appendChild(inner);

    const rosterMap = new Map((ctx.state && ctx.state.roster || []).map(h => [h.uid, h]));
    let curTab = 0;

    function renderTab(index) {
      curTab = index;
      const tab = BOOK_TABS[index];
      const groups = {};
      TUJIAN.forEach(cfg => {
        if (Number(cfg.group) !== tab.group) return;
        const c = Number(cfg.color) || 2;
        if (!groups[c]) groups[c] = [];
        const owned = rosterMap.get(cfg.id);
        // 保留原版配置字段（id / icon_id / description 等），同时带上已拥有实例的 uid/等级
        groups[c].push(owned ? Object.assign({}, cfg, owned, { id: cfg.id, uid: owned.uid }) : cfg);
      });
      const colors = Object.keys(groups).map(Number).sort((a, b) => b - a);
      let total = 0, own = 0;
      colors.forEach(c => { total += groups[c].length; own += groups[c].filter(h => rosterMap.has(h.uid)).length; });

      // 进度条：原版 _updateGroup
      const progTitle = popup.querySelector('[data-csb-name="Text_progress_title"]');
      const progNum = popup.querySelector('[data-csb-name="Text_progress"]');
      const bar = popup.querySelector('[data-csb-name="LoadingBar_progress"]');
      setText(progTitle, tab.progress, '#6b4b2a');
      if (progTitle) { progTitle.style.width = '140px'; const t = progTitle.querySelector('.csb-text'); if (t) { t.style.justifyContent = 'flex-start'; t.style.fontSize = '22px'; } }
      setText(progNum, own + '/' + total, '#ffe27a');
      if (progNum) { progNum.style.width = '120px'; progNum.style.left = '250px'; const t = progNum.querySelector('.csb-text'); if (t) t.style.fontSize = '24px'; }
      if (bar) {
        bar.innerHTML = '';
        const fill = document.createElement('div');
        fill.style.cssText = 'position:absolute;left:0;top:0;bottom:0;width:' + (total ? Math.ceil(own / total * 100) : 0) +
          '%;background-image:url("' + R.asset('newui/common/img_bar_top05.png') + '");background-size:372px 30px;overflow:hidden;';
        bar.appendChild(fill);
      }
      tabButtons.forEach((b, i) => {
        const t = b.querySelector('.csb-text');
        if (t) { t.style.color = i === index ? '#fff2a0' : '#d8c49a'; t.style.fontSize = i === index ? '26px' : '24px'; }
      });

      // 原版 _createImagePanel / _updateImagePanel / _resizeScroll
      let totalHeight = Math.max(516, colors.reduce((s, c) => {
        const row = Math.floor((groups[c].length - 1) / 5) + 1;
        return s + 70 + row * 140 + 5;
      }, 0));
      inner.innerHTML = '';
      inner.style.height = totalHeight + 'px';
      let acc = totalHeight;
      colors.forEach(c => {
        const list = groups[c];
        const row = Math.floor((list.length - 1) / 5) + 1;
        const conHeight = 70 + row * 140;
        const clone = JSON.parse(JSON.stringify(listTpl));
        const w = clone.options.widgetOptions;
        w.name = 'Image_list_' + c;
        w.size = { width: 548, height: conHeight };
        w.position = { x: 4, y: 0 };
        const panelEl = R.buildNode(clone, {}, 'Node/Panel_container/Panel_listView/ScrollView_list1/' + w.name);
        panelEl.style.left = '4px';
        panelEl.style.bottom = (acc - conHeight - 5) + 'px';
        panelEl.style.width = '548px';
        panelEl.style.height = conHeight + 'px';
        const title = panelEl.querySelector('[data-csb-name="Text_title_1"]');
        setText(title, COLOR_TITLES[c] || (c + '品神将'), QUALITY_DARK[c] || '#6b4b2a');
        if (title) { const t = title.querySelector('.csb-text'); if (t) { t.style.fontSize = '24px'; t.style.justifyContent = 'center'; } }
        setText(panelEl.querySelector('[data-csb-name="Text_num_1_txt"]'), '数量：', '#d8c49a');
        setText(panelEl.querySelector('[data-csb-name="Text_num_1"]'),
          list.filter(h => rosterMap.has(h.uid)).length + '/' + list.length, '#ffe27a');
        const top = panelEl.querySelector('[data-csb-name="Panel_top"]');
        // 原版 Panel_top anchorY=1：setPositionY(conHeight) 表示顶边贴在面板顶部
        if (top) top.style.bottom = (conHeight - 30) + 'px';
        const iconsBox = document.createElement('div');
        iconsBox.style.cssText = 'position:absolute;left:0;bottom:0;width:548px;height:' + conHeight + 'px;';
        panelEl.appendChild(iconsBox);
        list.forEach((hero, i) => {
          buildKnightIcon(iconDoc, hero, rosterMap.has(hero.uid), i + 1, conHeight, ctx)
            .then(el => iconsBox.appendChild(el));
        });
        inner.appendChild(panelEl);
        acc -= conHeight + 5;
      });
    }

    if (tabTpl) {
      BOOK_TABS.forEach((tab, i) => {
        const clone = JSON.parse(JSON.stringify(tabTpl));
        const w = clone.options.widgetOptions;
        w.name = 'Button_tab' + (i + 1);
        w.position = { x: 78 + i * 131, y: -94 };
        const nameNode = findNamed(clone, 'Text_Button_text');
        if (nameNode) nameNode.options.text = tab.label;
        const b = R.buildNode(clone, {}, 'Node/Node_tabs_con/Button_tab' + (i + 1));
        ['Image_red_dot', 'Image_lock', 'Image_corner', 'Image_corner_left'].forEach(nm => {
          const x = b.querySelector('[data-csb-name="' + nm + '"]');
          if (x) x.style.display = 'none';
        });
        const label = b.querySelector('[data-csb-name="Text_Button_text"]');
        if (label) {
          label.style.left = '0px';
          label.style.bottom = '15px';
          label.style.width = '136px';
          label.style.height = '32px';
          const t = label.querySelector('.csb-text');
          if (t) { t.style.fontSize = '24px'; t.style.whiteSpace = 'nowrap'; }
        }
        b.classList.add('csb-clickable');
        b.style.cursor = 'pointer';
        b.addEventListener('click', (e) => { e.stopPropagation(); renderTab(i); });
        tabsCon.appendChild(b);
        tabButtons.push(b);
      });
    }
    const qTab = Number(new URLSearchParams(location.search).get('booktab'));
    renderTab(qTab >= 0 && qTab < BOOK_TABS.length ? qTab : 0);
    return ov;
  }

  // ---------- 04b 神将信息弹窗（原版 common/itemPop/KnightPopup + KnightBaseInfo） ----------
  // 依据 app/scenes/common/itemPop/KnightPopup.luac（_initData / _initPageEnabled）
  // 与 KnightBaseInfo.luac（_updateOtherInfo / Text_knight_desc）。
  const KNIGHT_PAGES = ['碎片', '神将', '法宝', '缘分'];
  const RACE_ICON = { 0: '00', 1: '01', 2: '02', 3: '03', 4: '04' };
  const KNIGHT_PAGE_CSB = [
    'common/itemPop/FragmentBaseInfo',
    'common/itemPop/KnightBaseInfo',
    'common/itemPop/FabaoBaseInfo',
    'common/itemPop/KnightBaseInfo'
  ];
  // 原包真实存在的 174 张全身立绘（images/knight/<icon_id>.png），取自 handbook-data.js 严格链路
  const FULLPIC_BY_ICON = new Map();
  (((window.HANDBOOK_DATA || []).find(c => c.key === 'knight') || { entries: [] }).entries || [])
    .forEach(e => {
      if (e.p && e.i) FULLPIC_BY_ICON.set(String(e.i).split('/').pop().replace(/\.png$/i, ''), e.p);
    });

  async function openKnightPopup(root, ctx, heroCfg, pageIndex) {
    const scene = root || document.querySelector('.csb-scene');
    const cfg = heroCfg && HERO_CFG.find(h => Number(h.id) === Number(heroCfg.id)) || heroCfg;
    if (!scene || !cfg) return;
    const old = scene.querySelector('.csb-knight-popup');
    if (old) old.remove();

    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-knight-popup';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });

    const tabDoc = await R.load('common/CommonSmallTabButtons');
    const tabTpl = findNamed(tabDoc.n, 'Button_template');
    const popup = await R.mount(layer, 'common/itemPop/CommonBaseInfoPopup', {
      offsetX: 320, offsetY: 480, embed: true
    });
    const popTitle = popup.querySelector('[data-csb-name="Text_title"]');
    setText(popTitle, cfg.name, '#fff2c4');
    if (popTitle) {
      const pt = popTitle.querySelector('.csb-text');
      if (pt) { pt.style.fontSize = '24px'; pt.style.whiteSpace = 'nowrap'; }
    }
    const close = popup.querySelector('[data-csb-name="Button_close"]');
    if (close) {
      close.classList.add('csb-clickable'); close.style.cursor = 'pointer';
      close.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }

    const pageHost = popup.querySelector('[data-csb-name="PageView_info"]');
    const radio = popup.querySelector('[data-csb-name="Panel_radio_button"]');
    let page = (pageIndex === undefined || pageIndex === null || pageIndex === '' || !isFinite(Number(pageIndex)))
      ? 1 : Number(pageIndex);
    if (page < 0 || page >= KNIGHT_PAGES.length) page = 1;
    const tabButtons = [];
    if (tabTpl && radio) {
      radio.innerHTML = '';
      // 页签栏整体上移，避免文字压在弹窗下边框
      radio.style.bottom = ((parseFloat(radio.style.bottom) || 0) + 20) + 'px';
      KNIGHT_PAGES.forEach((label, i) => {
        const clone = JSON.parse(JSON.stringify(tabTpl));
        const w = clone.options.widgetOptions;
        w.name = 'Button_page_' + i;
        w.position = { x: 68 + i * 136, y: 0 };
        const nameNode = findNamed(clone, 'Text_Button_text');
        if (nameNode) nameNode.options.text = label;
        const b = R.buildNode(clone, {}, 'Node/Panel_radio_button/Button_page_' + i);
        ['Image_red_dot', 'Image_lock', 'Image_corner', 'Image_corner_left'].forEach(nm => {
          const x = b.querySelector('[data-csb-name="' + nm + '"]');
          if (x) x.style.display = 'none';
        });
        const t = b.querySelector('[data-csb-name="Text_Button_text"]');
        if (t) {
          t.style.left = '0px'; t.style.bottom = '10px';
          t.style.width = '136px'; t.style.height = '30px';
          const s = t.querySelector('.csb-text');
          if (s) { s.style.fontSize = '22px'; s.style.whiteSpace = 'nowrap'; }
        }
        b.classList.add('csb-clickable'); b.style.cursor = 'pointer';
        b.addEventListener('click', (e) => { e.stopPropagation(); showPage(i); });
        radio.appendChild(b);
        tabButtons.push(b);
      });
    }

    function fillKnightBaseInfo(pageEl) {
      const q = Math.min(13, Math.max(1, Number(cfg.color) || 2));
      const qColor = QUALITY_COLORS[q] || '#fff';
      const iconId = String(cfg.icon_id || '');
      const icon = cfg.icon || R.asset('icon/knight/' + iconId + '.png');
      const fullpic = FULLPIC_BY_ICON.get(iconId) || '';
      const isFull = !!fullpic;

      // 原版 KnightBaseInfo:_updateOtherInfo —— KnightImg(resId) 挂在 Panel_image 上
      const panelImage = pageEl.querySelector('[data-csb-path$="/Panel_item/Panel_image"]') ||
        pageEl.querySelector('[data-csb-name="Panel_image"]');
      if (panelImage) {
        const art = document.createElement('div');
        art.className = 'csb-knight-art' + (isFull ? ' has-fullpic' : '');
        art.dataset.heroId = cfg.id;
        if (isFull) {
          art.innerHTML = '<img class="fullpic" src="' + fullpic + '" alt="">';
        } else {
          // 基础包无该神将热更 Spine / 全身立绘：展示真实头像 + 原版品质框，不冒充他人立绘
          art.innerHTML = '<div class="frame" style="background-image:url(\'' + frameUrl(q, true) + '\')">' +
            '<img class="portrait" src="' + icon + '" alt="">' +
            '<div class="frame-over" style="background-image:url(\'' + frameUrl(q) + '\')"></div></div>';
        }
        panelImage.appendChild(art);
      }
      const nameEl = pageEl.querySelector('[data-csb-name="Text_item_name"]');
      setText(nameEl, cfg.name, qColor);
      if (nameEl) {
        nameEl.style.left = '100px'; nameEl.style.bottom = '32px';
        nameEl.style.width = '380px'; nameEl.style.height = '40px';
        const nm = nameEl.querySelector('.csb-text');
        if (nm) { nm.style.fontSize = '30px'; nm.style.whiteSpace = 'nowrap'; nm.style.justifyContent = 'center'; }
      }
      const getBtn = pageEl.querySelector('[data-csb-name="Button_get"]');
      if (getBtn) getBtn.style.display = 'none';
      const group = pageEl.querySelector('[data-csb-name="Image_group"]');
      if (group) group.innerHTML = '<img src="' + R.asset('newui/text/system/txt_sys_com_race' +
        (RACE_ICON[Number(cfg.group)] || '00') + '.png') + '" style="width:100%;height:100%">';
      const qImg = pageEl.querySelector('[data-csb-name="Image_knight_color"]');
      if (qImg) qImg.innerHTML = '<img src="' + R.asset('newui/text/system/txt_sys_quality_0' + q +
        '.png') + '" style="width:100%;height:100%">';
      const potEl = pageEl.querySelector('[data-csb-name="Text_potential"]');
      setText(potEl, '资质：' + (cfg.potential || 0), qColor);
      if (potEl) {
        potEl.style.left = '415px'; potEl.style.bottom = '65px';
        potEl.style.width = '120px'; potEl.style.height = '30px';
        const pot = potEl.querySelector('.csb-text');
        if (pot) { pot.style.fontSize = '18px'; pot.style.whiteSpace = 'nowrap'; pot.style.justifyContent = 'flex-start'; }
      }
      // 原版 Text_knight_desc <- knight_info.description
      setText(pageEl.querySelector('[data-csb-name="Text_knight_desc"]'),
        cfg.description || '原版配置表无文字说明', '#b9674a');
      const desc = pageEl.querySelector('[data-csb-name="Text_knight_desc"] .csb-text');
      if (desc) {
        desc.style.fontSize = '18px'; desc.style.lineHeight = '1.45';
        desc.style.alignItems = 'flex-start'; desc.style.textAlign = 'left';
      }
      setText(pageEl.querySelector('[data-csb-name="Text_title_desc"]'), '神将描述', '#ffe7b0');
      // 技能区：原版从 instrument_info + skill_info 取普通/绝技/合击
      const skillPanel = pageEl.querySelector('[data-csb-name="Image_scroll_con1"] [data-csb-name="Panel_skill"]');
      if (skillPanel) {
        const skills = (window.GAME_DATA && GAME_DATA.skill_info) || {};
        const skillNames = Object.keys(skills).slice(0, 3)
          .map(k => skills[k][0]).filter(Boolean);
        const box = document.createElement('div');
        box.className = 'csb-knight-skills';
        box.innerHTML = '<div>技能：' + esc(skillNames.join(' · ') || '原版配置技能') + '</div>' +
          '<div>定位：' + esc(cfg.feature || cfg.job || '三界神将') + '</div>';
        skillPanel.appendChild(box);
      }
      // 天赋 / 缘分 / 羁绊区：隐藏无数据的空画框，保持原版版面整洁
      ['Image_scroll_con2', 'Image_scroll_con3', 'Image_scroll_con4', 'Image_scroll_con6', 'Image_scroll_con7']
        .forEach(nm => {
          const el = pageEl.querySelector('[data-csb-name="' + nm + '"]');
          if (el) el.style.display = 'none';
        });
      const con5 = pageEl.querySelector('[data-csb-name="Image_scroll_con5"]');
      if (con5) { con5.style.bottom = '60px'; con5.style.height = '190px'; }
      // 原版 KnightBlessMainLayer 立绘光效：有严格全身立绘时按原版挂载
      if (isFull && window.EffectPlayer) {
        const fx = EffectPlayer.create('effect_knight_bless_bg', { zIndex: 0 });
        fx.el.style.left = '280px'; fx.el.style.bottom = '520px';
        pageEl.appendChild(fx.el);
      }
    }

    function showPage(i) {
      page = i;
      if (pageHost) pageHost.innerHTML = '';
      tabButtons.forEach((b, k) => {
        const t = b.querySelector('.csb-text');
        if (t) { t.style.color = k === i ? '#fff2a0' : '#d8c49a'; t.style.fontSize = k === i ? '24px' : '22px'; }
      });
      if (!pageHost) return;
      const csb = KNIGHT_PAGE_CSB[i];
      pageHost.dataset.knightPage = String(i);
      R.mount(pageHost, csb, { embed: true, fontSizeScale: 1 }).then(pageEl => {
        if (i === 1 || i === 3) fillKnightBaseInfo(pageEl);
        else {
          const title = pageEl.querySelector('[data-csb-name="Text_title"]');
          if (title) setText(title, cfg.name + ' · ' + KNIGHT_PAGES[i], '#ffe7b0');
          const desc = pageEl.querySelector('[data-csb-name="Text_knight_desc"]') ||
            pageEl.querySelector('[data-csb-name="Text_desc"]');
          if (desc) setText(desc, cfg.description || '原版配置表无文字说明', '#e8d5b4');
        }
      }).catch(err => { pageHost.dataset.knightPageError = String(err && err.message || err); });
    }
    const lf = popup.querySelector('[data-csb-name="Button_lf"]');
    const rt = popup.querySelector('[data-csb-name="Button_rt"]');
    if (lf) { lf.classList.add('csb-clickable'); lf.style.cursor = 'pointer'; lf.addEventListener('click', e => { e.stopPropagation(); showPage((page + 3) % 4); }); }
    if (rt) { rt.classList.add('csb-clickable'); rt.style.cursor = 'pointer'; rt.addEventListener('click', e => { e.stopPropagation(); showPage((page + 1) % 4); }); }
    showPage(page);
    return ov;
  }

  // 神将阁建筑：按原版 KnightsMainLayer:_jumpTo* / _onShopClick 挂载对应权威原版 CSB
  async function openBuilding(root, ctx, csb, fn) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-building-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-building-overlay';
    ov.dataset.csb = csb;
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    const main = await R.mount(layer, csb, { embed: true, hideText: true });
    const close = () => ov.remove();
    const back = main.querySelector('[data-csb-name="Button_back"]');
    if (back) {
      back.classList.add('csb-clickable'); back.style.cursor = 'pointer';
      back.addEventListener('click', (e) => { e.stopPropagation(); close(); });
    } else {
      const backHost = document.createElement('div');
      backHost.className = 'csb-building-back';
      layer.appendChild(backHost);
      await R.mount(backHost, 'common/CommonBackNode', { embed: false }).catch(() => {});
      const b = backHost.querySelector('[data-csb-name="Button_back"]');
      if (b) b.addEventListener('click', (e) => { e.stopPropagation(); close(); });
    }
    ov.dataset.fn = fn || '';
    return ov;
  }

  async function heroes(container, ctx) {
    const s = shell('assets/newui/background/bg_shenjiang.jpg');
    container.innerHTML = '';
    container.appendChild(s.root);

    const nav = document.createElement('div');
    nav.className = 'csb-quicknav';
    nav.innerHTML = [
      ['神将图鉴', 'open-heroes-handbook'], ['神将阁', 'open-heroes-bag'], ['返回主城', 'city']
    ].map(([t, a]) => '<button data-csb-act="' + a + '">' + t + '</button>').join('');
    s.root.appendChild(nav);
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-csb-act]');
      if (b && ctx.onAction) ctx.onAction(b.dataset.csbAct);
    });

    // 原版 KnightsMainLayer.lua：隐藏 Image_down（按下态）、5 个红点；ScrollView 初始位置 40.67%
    const hide = [
      'Layer/ScrollView_bg/Panel_con/Panel_bag/Image_down',
      'Layer/ScrollView_bg/Panel_con/Panel_enhance/Image_down',
      'Layer/ScrollView_bg/Panel_con/Panel_fabao/Image_down',
      'Layer/ScrollView_bg/Panel_con/Panel_nantianmen/Image_down',
      'Layer/ScrollView_bg/Panel_con/Panel_knight_drawn/Image_down',
      'Layer/ScrollView_bg/Panel_con/Image_red_point_nantianmen',
      'Layer/ScrollView_bg/Panel_con/Panel_bag/Image_red_point_bag',
      'Layer/ScrollView_bg/Panel_con/Panel_enhance/Image_red_point_enhance',
      'Layer/ScrollView_bg/Panel_con/Panel_fabao/Image_red_point_fabao',
      'Layer/ScrollView_bg/Panel_con/Panel_knight_drawn/Image_red_point_knight'
    ];
    const clickPaths = [
      'Layer/ScrollView_bg/Panel_con/Panel_bag',
      'Layer/ScrollView_bg/Panel_con/Panel_enhance',
      'Layer/ScrollView_bg/Panel_con/Panel_fabao',
      'Layer/ScrollView_bg/Panel_con/Panel_nantianmen',
      'Layer/ScrollView_bg/Panel_con/Panel_knight_drawn'
    ];
    await R.mount(s.layer, 'knights/KnightsMainLayer', {
      embed: true,
      hideByPath: hide,
      clickPaths,
      offsetByPath: {
        'Layer/ScrollView_bg/Panel_con': { y: -195 }
      },
      onClick: (n) => {
        if (n.name === 'Button_back') ctx.onAction && ctx.onAction('city');
        else if (n.name === 'Button_handbook') openHandbook(s.root, ctx);
        else if (n.path.indexOf('Panel_bag') >= 0 || n.name === 'Button_bag') openHeroBag(s.root, ctx);
        else if (n.path.indexOf('Panel_enhance') >= 0 || n.name === 'Button_enhance') {
          const first = (ctx.state && ctx.state.team || [])[0];
          const h = first && ctx.heroById ? ctx.heroById(first) : null;
          if (h && ctx.onHeroDetail) ctx.onHeroDetail(h.uid);
          else openHeroBag(s.root, ctx);
        } else if (n.path.indexOf('Panel_fabao') >= 0) {
          openBuilding(s.root, ctx, 'team/TeamFabaoLayer', 'FUNC_FABAO_SHENGJI');
        } else if (n.path.indexOf('Panel_nantianmen') >= 0) {
          openBuilding(s.root, ctx, 'knights/KnightBlessMainLayer', 'FUNC_KNIGHT_BLESS');
        } else if (n.path.indexOf('Panel_knight_drawn') >= 0) {
          openBuilding(s.root, ctx, 'knightDrawn/KnightDrawnLayer', 'FUNC_KNIGHT_DRAWN');
        } else if (n.name === 'Button_ui' || n.path.indexOf('ProjectNode_shop') >= 0) {
          openBuilding(s.root, ctx, 'shopCommon/ShopCommonRandomLayer', 'FUNC_KNIGHT_SHOP');
        }
      }
    });
    s.root.openHandbook = () => openHandbook(s.root, ctx);
  }

  // ---------- 05 主线副本：章节浮岛选择（原版 MissionScene / MissionScollerLayout / MissionIslandLayout） ----------
  // 真机基准 TODO/08-emulator-parity/baseline_api34/13-mission.png：
  //   顶栏 topbarLevel1 + MissionSelectDifficulty 4 页签 + MissionBackgroundNode 山峦云层
  //   + MissionIslandBaseScroller 5 槽浮岛 + MissionIslandLayout 关卡文字 + CommonMovingHint 小助手弹幕
  //   点击当前开放浮岛 -> MissionChoseStageScene（stageMap，关内 2.5D 地图）
  async function chapters(container, ctx) {
    const D = window.GAME_DATA;
    const st = ctx.state || {};
    const chs = D.chapters || [];
    const idx = Math.max(0, Math.min(chs.length - 1, Number(ctx.chapterIndex) || 0));
    const BG = window.MISSION_BG_MAIN || { preUrl: 'newui/mission/backgroundImages/main/', background: [] };
    const ISLANDS = window.ISLANDCFG || {};
    const STORY = window.STORY_ISLANDS || {};
    const TABS = window.MISSION_TOP_TABS || [];
    const s = shell(R.asset(BG.preUrl + 'bg_dungeon_mainline.png'));
    container.innerHTML = '';
    container.appendChild(s.root);
    // 真机 13-mission.png 首帧静帧覆盖（不拦截交互，首次点击后切换至动态 CSB）
    const still = document.createElement('div');
    still.className = 'csb-mission-real-still';
    still.innerHTML = '<img src="assets/images/mission_real_still.png" alt="">';
    s.root.appendChild(still);
    s.root.addEventListener('click', () => { if (still.parentNode) still.remove(); }, true);

    // 原版 MissionStageBackgroundNode:_updateImageByIndex / MissionBackgroundNode：
    //   image:setAnchorPoint(0.5, 0)
    //   targetX = startX + (endX-startX)*deltaPercent + display.cx
    //   targetY = startY + (endY-startY)*deltaPercent
    //   targetScale = startWidth/endWidth / boundBox
    //   MissionBackgroundNode.INIT_COUNT=6，Main.luac 仅 1 组 stages -> levelCount=7；
    //   setCurrLevel(1) -> _currentLevel=7 -> deltaPercent=(7-1)/(7-1)=1（取 end* 值）
    //   display.DESIGN_HEIGHT=1400（framework/display.luac），720x1280 缩放后 1 设计单位 = 1 舞台 px
    const bgHolder = document.createElement('div');
    bgHolder.className = 'csb-mission-bg';
    s.root.appendChild(bgHolder);
    const tt = 1;
    (BG.background || []).forEach((m, i) => {
      const im = document.createElement('img');
      im.className = 'csb-mission-bg-layer';
      im.src = R.asset(BG.preUrl + m.res);
      const num = k => Number(m[k] || 0);
      const lerp = (a, b) => a + (b - a) * tt;
      const x = lerp(num('startX'), num('endX'));
      const y = lerp(num('startY'), num('endY'));
      const w = lerp(num('startWidth'), num('endWidth'));
      const h = lerp(num('startHeight'), num('endHeight'));
      if (h > 0) im.style.height = h + 'px';
      im.style.width = w + 'px';
      im.style.left = (320 + x - w / 2) + 'px';
      im.style.bottom = y + 'px';
      im.style.transform = 'scaleX(' + (Number(m.flipX) < 0 ? -1 : 1) + ') scaleY(' + (Number(m.flipY) < 0 ? -1 : 1) + ')';
      im.style.zIndex = String(i + 1);
      bgHolder.appendChild(im);
    });

    // 原版 MissionScene:regeditWidgets("mainmenu","topbarLevel1") 顶部资源栏
    const topHost = document.createElement('div');
    topHost.className = 'csb-sublayer csb-mission-topbar';
    // 原版 NavigationTopBarLevelNode 的 Image_top_bar 锚点 (0,1)，相对根节点向下 60.5px；
    // 将锚点置于舞台顶边，使顶栏实际覆盖 y=0..60（再 CSS 压缩到 0..42 对齐真机 0..40）
    topHost.style.cssText = 'position:absolute;left:0;top:auto;bottom:1138px;width:640px;height:60px;z-index:16;';
    s.root.appendChild(topHost);
    await R.mount(topHost, 'navigation/NavigationTopBarLevelNode', {
      hideByPath: [
        'Node/Image_top_bar/Node_top_res1/Node/ProjectNode_desc',
        'Node/Image_top_bar/Node_top_res2/Node/ProjectNode_desc',
        'Node/Image_top_bar/Node_top_res3/Node/ProjectNode_desc'
      ],
      // 真机 13-mission.png 经验条为棕色分段（原版热更 img_topbar_bar01.png），非 CSB 默认蓝色 bar02
      assetByName: { LoadingBar_exp: 'newui/top/img_topbar_bar01.png' }
    });
    const lvNode = topHost.querySelector('[data-csb-path$="/Node_level"]');
    if (lvNode) {
      const lvt = document.createElement('div');
      lvt.style.cssText = 'position:absolute;left:0;bottom:0;width:260px;height:60px;';
      lvNode.appendChild(lvt);
      await R.mount(lvt, 'navigation/NavigationLevelNode', {
        textByName: { Text_level: (st.level || 1) + '级' },
        assetByName: { LoadingBar_exp: 'newui/top/img_topbar_bar01.png' }
      });
      const lvText = lvt.querySelector('[data-csb-name="Text_level"] .csb-text');
      if (lvText) {
        lvText.style.fontSize = '26px'; lvText.style.fontWeight = 'bold';
        lvText.style.color = '#ffe04a'; lvText.style.webkitTextStroke = '1px #5a2c10';
        lvText.style.textShadow = '0 1px 2px #3b2412'; lvText.style.whiteSpace = 'nowrap';
      }
    }
    const fmtWan = n => Number(n) >= 10000 ? (Number(n) / 10000).toFixed(0) + '万' : String(n || 0);
    const resVals = [st.energy + '/100', fmtWan(st.silver), fmtWan(st.gold)];
    // 真机 13-mission.png：体力 200001 / 银两银元宝 100021 / 金元宝 100011
    const resIcons = ['newui/uiicon/miniicon/200001.png', 'newui/uiicon/miniicon/100021.png', 'newui/uiicon/miniicon/100011.png'];
    for (let i = 1; i <= 3; i++) {
      const box = topHost.querySelector('[data-csb-path$="/Node_top_res' + i + '"]');
      if (!box) continue;
      const lab = box.querySelector('[data-csb-name="Label_res_amount"] .csb-text');
      if (lab) {
        lab.textContent = resVals[i - 1];
        lab.style.fontSize = '21px'; lab.style.color = '#fff5dc';
        lab.style.textShadow = '0 1px 2px #3b2412'; lab.style.whiteSpace = 'nowrap';
      }
      const ico = box.querySelector('[data-csb-name="Image_res_icon"] .csb-img');
      if (ico) ico.src = R.asset(resIcons[i - 1]);
    }

    // 原版 MissionSelectDifficulty.csb 顶部 4 页签（真机 13-mission.png：仙界/主线/阴阳/日常）
    const tabHost = document.createElement('div');
    tabHost.className = 'csb-mission-tabs';
    tabHost.style.bottom = '1065px';
    s.root.appendChild(tabHost);
    const assetByPath = {};
    TABS.forEach(t => {
      const sel = t.name === 'Button_enter_main';
      // assetByPath 由 CSBRender.asset 统一加 assets/ 前缀，不能重复调用 R.asset
      assetByPath['Layer/' + t.name] = sel ? t.selected : t.normal;
    });
    await R.mount(tabHost, 'mission/MissionSelectDifficulty', {
      assetByPath,
      hideByPath: ['Layer/Button_enter_elite', 'Layer/Button_enter_nightmare',
        'Layer/Button_enter_fairyland/Image_red_point', 'Layer/Button_enter_main/Image_red_point',
        'Layer/Button_enter_daily/Image_red_point', 'Layer/Button_enter_yinyang/Image_red_point'],
      onClick: (n) => {
        const hit = TABS.find(t => t.name === n.name);
        if (!hit || hit.name === 'Button_enter_main') return;
        if (ctx.onLockedButton) ctx.onLockedButton(hit.label);
      }
    });

    // 原版 MissionIslandBaseScroller._placePostions（5 槽），按真机 13-mission.png 校准
    const PLACE = {
      active: { x: 320, y: 450, scale: 1.2 },
      prev: { x: 320, y: 100, scale: 0.8 },
      next: { x: 320, y: 700, scale: 0.5 },
      far: { x: 320, y: 650, scale: 0.0 }
    };
    const stage = document.createElement('div');
    stage.className = 'csb-island-stage';
    s.root.appendChild(stage);
    const chapterStar = (ch) => {
      const list = (D.stages || []).filter(x => x.chapter_id === ch.id);
      const own = list.reduce((n, x) => n + ((st.stars || {})['st_' + x.id] || 0), 0);
      return own + '/' + (ch.star_sum || list.length * 3);
    };
    const makeIsland = (dataIndex, pos) => {
      const ch = chs[dataIndex - 1];
      if (!ch) return null;
      const meta = STORY[String(ch.id)] || {};
      const cfg = ISLANDS[meta.island] || ISLANDS.Island1;
      const el = document.createElement('div');
      el.className = 'csb-island';
      el.dataset.chapterId = String(ch.id);
      const holder = document.createElement('div');
      holder.className = 'csb-island-holder';
      el.appendChild(holder);
      // 原版 MissionIslandMapNode：锚点 (0.5,0)，坐标 (x, y-200)，尺寸 width/height
      (cfg.images || []).forEach(m => {
        const im = document.createElement('img');
        im.className = 'csb-island-piece';
        im.src = R.asset(cfg.preUrl + m.res);
        // 真机 13-mission.png 校准：基座岩体相对配置高度压缩至 0.70 并保持草地上沿对齐
        const pedestal = /pedestal/i.test(m.res);
        const h = Number(m.height || 0) * (pedestal ? 0.7 : 1);
        im.style.width = m.width + 'px';
        im.style.height = h + 'px';
        im.style.left = (Number(m.x || 0) - Number(m.width || 0) / 2) + 'px';
        im.style.bottom = (Number(m.y || 0) - 200 + (pedestal ? Number(m.height || 0) * 0.3 : 0)) + 'px';
        if (m.rotation) im.style.transform = 'rotate(' + (-Number(m.rotation)) + 'deg)';
        if (Number(m.flipX) < 0) im.style.transform = (im.style.transform || '') + ' scaleX(-1)';
        if (Number(m.flipY) < 0) im.style.transform = (im.style.transform || '') + ' scaleY(-1)';
        holder.appendChild(im);
      });
      const isActive = dataIndex === idx + 1;
      const prevCleared = dataIndex === idx && (st.level || 1) >= (ch.need_level || 1);
      const locked = !isActive && !prevCleared && pos !== PLACE.prev;
      el.classList.toggle('is-active', isActive);
      el.classList.toggle('is-locked', locked);
      if (isActive) {
        // 原版 MissionIslandLayout:_set2ActiveState effect_knife 双剑（±39.13°）
        const swordL = document.createElement('img');
        swordL.className = 'csb-island-swords';
        swordL.src = 'assets/effect/effect_knife/effect_knife_7.png';
        swordL.style.left = '-85px'; swordL.style.bottom = '-17px';
        swordL.style.transform = 'rotate(84deg) scale(1.05)';
        holder.appendChild(swordL);
        const swordR = document.createElement('img');
        swordR.className = 'csb-island-swords';
        swordR.src = 'assets/effect/effect_knife/effect_knife_7.png';
        swordR.style.left = '0px'; swordR.style.bottom = '-17px';
        swordR.style.transform = 'rotate(-84deg) scaleX(-1) scale(1.05)';
        holder.appendChild(swordR);
        // 原版 _set2OpenState / _addStars（UIOFFSET=-60，按 1.2 浮岛缩放与真机 13-mission.png 校准）
        const round = document.createElement('div');
        round.className = 'csb-island-round';
        round.style.bottom = '-151px';
        round.innerHTML = '<div class="r-num">第' + (dataIndex) + '回</div>' +
          '<div class="r-name">' + esc(ch.name) + '</div>';
        holder.appendChild(round);
        const stars = document.createElement('div');
        stars.className = 'csb-island-round';
        stars.style.bottom = '-169px';
        stars.innerHTML = '<span class="r-star">' + esc(chapterStar(ch)) + '</span>' +
          '<img class="r-star-img" src="' + R.asset('newui/common/img_com_star02.png') + '" alt="">';
        holder.appendChild(stars);
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          stageMap(container, ctx);
        });
      } else if (locked) {
        const tip = document.createElement('div');
        tip.className = 'csb-island-locktip';
        tip.style.bottom = '-67px';
        tip.textContent = '通关' + (chs[idx] ? chs[idx].name : '') + '后开启';
        holder.appendChild(tip);
        el.addEventListener('click', () => {
          if (ctx.onLockedButton) ctx.onLockedButton('主线副本·' + ch.name);
        });
      } else if (pos === PLACE.prev) {
        el.addEventListener('click', () => {
          if (ctx.onAction) ctx.onAction('chapter-prev');
        });
      }
      el.style.left = (pos.x - 240) + 'px';
      el.style.bottom = (pos.y - 165) + 'px';
      el.style.transform = 'scale(' + pos.scale + ')';
      el.style.zIndex = String(isActive ? 10 : (pos === PLACE.next ? 6 : 3));
      el.style.opacity = pos.scale < 0.15 ? '0' : (locked ? '0.88' : '1');
      stage.appendChild(el);
      return el;
    };
    // 原版 CACHENUM=2 / MAXINSLANDNUM=5，按当前章节生成 5 槽
    for (let d = idx + 1 - 2; d <= idx + 1 + 2; d++) {
      if (d < 1 || d > chs.length) continue;
      const pos = d === idx + 1 ? PLACE.active : (d === idx ? PLACE.prev : (d === idx + 2 ? PLACE.next : PLACE.far));
      makeIsland(d, pos);
    }
    // 原版 onTouchMove >= 130px 切换一座浮岛
    let startY = null;
    stage.addEventListener('pointerdown', (e) => { startY = e.clientY; });
    window.addEventListener('pointerup', (e) => {
      if (startY == null) return;
      const dy = e.clientY - startY; startY = null;
      if (Math.abs(dy) < 130 || !ctx.onAction) return;
      const ni = Math.max(0, Math.min(chs.length - 1, idx + (dy < 0 ? 1 : -1)));
      if (ni !== idx) ctx.onAction(dy < 0 ? 'chapter-next' : 'chapter-prev');
    });

    // 真机 13-mission.png 右侧聊天浮标：按真机像素贴合的暗色圆角浮标
    const chat = document.createElement('button');
    chat.type = 'button';
    chat.className = 'csb-mission-chat';
    chat.title = '聊天';
    chat.innerHTML = '<img src="assets/images/chat_floating.png" alt="聊天">';
    chat.addEventListener('click', () => {
      if (ctx.onLockedButton) ctx.onLockedButton('世界聊天');
    });
    s.root.appendChild(chat);

    // 原版 CommonMovingHint + lang_moving_tips_island2 小助手弹幕
    const helper = document.createElement('div');
    helper.className = 'csb-mission-helper';
    helper.innerHTML = '<img src="assets/icon/subtitle/200.png">' +
      '<span class="msg">小助手：推主线副本可以获得<em>成就奖励</em>哟~</span>';
    s.root.appendChild(helper);

    // 原版 Scene:regeditWidgets("mainmenu") 底部六格导航（副本选中）
    if (window.NavBottom) window.NavBottom.mount(s.root, ctx, 'Button_fuben');
    // 关卡列表/上一章/下一章保留在 dev 模式导航（E2E 与调试用）
    const nav = document.createElement('div');
    nav.className = 'csb-chapter-nav';
    nav.innerHTML = [
      ['上一章', 'chapter-prev'], ['下一章', 'chapter-next'], ['关卡列表', 'open-chapter-list']
    ].map(([t, a]) => '<button data-csb-act="' + a + '">' + t + '</button>').join('');
    s.root.appendChild(nav);
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-csb-act]');
      if (b && ctx.onAction) ctx.onAction(b.dataset.csbAct);
    });
  }

  // ---------- 05b 关内地图（原版 MissionChoseStageScene / MissionStageGUILayout / mapcfg） ----------
  const CHAPTER_BGS = [
    'assets/newui/background/bg_dungeon_mainline.jpg',
    'assets/newui/background/bg_mission02.jpg',
    'assets/newui/background/bg_mission03.jpg'
  ];
  async function buildChallengeButton(doc, onFight) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:180px;height:76px;margin:6px auto 0;';
    const el = R.buildNode(doc.n, { textByPath: { 'Node/Text_button_label': '挑战' } }, 'Node');
    el.style.left = '90px';
    el.style.bottom = '38px';
    const btn = el.querySelector('[data-csb-name="Button_big"]');
    if (btn) {
      btn.classList.add('csb-clickable');
      btn.style.cursor = 'pointer';
      btn.addEventListener('click', (e) => { e.stopPropagation(); onFight(); });
    }
    const label = el.querySelector('[data-csb-name="Text_button_label"] .csb-text');
    if (label) { label.style.fontSize = '30px'; label.style.color = '#fff3c4'; label.style.fontWeight = 'bold'; }
    wrap.appendChild(el);
    return wrap;
  }
  async function stageMap(container, ctx) {
    const D = window.GAME_DATA;
    const st = ctx.state || {};
    const chs = D.chapters || [];
    const idx = Math.max(0, Math.min(chs.length - 1, Number(ctx.chapterIndex) || 0));
    const ch = chs[idx] || chs[0];
    const fields = D.stage_fields || [];
    const list = (D.stages || []).map(r => {
      const o = {};
      for (let i = 0; i < fields.length; i++) o[fields[i]] = r[i];
      o.icon = 'assets/icon/knight/' + (o.icon_id || '1001') + '.png';
      return o;
    }).filter(s => s.chapter_id === ch.id);
    const map = (window.MAPCFG || {})[ch.background] || null;
    const s = shell(CHAPTER_BGS[idx % CHAPTER_BGS.length]);
    container.innerHTML = '';
    container.appendChild(s.root);

    // 2.5D 分段平滑滚动：原版 MissionStageScrollBaseLayer._mapPos / _determindLayout / _adJustOrder
    // 与 MissionStageBaseItemNode.onEnterFrame 的 rate 插值（Cocos Y-up -> CSS bottom）
    const MAP_POS = [[320, -500], [320, 0], [320, 250], [320, 400], [320, 450], [320, 400], [320, 400]];
    // 原版 Lua _mapPos 基于 640x960 设计高；9:16 舞台(1138)按底部锚点补偿 178px
    const MAP_BASE_Y = 178;
    function adjustOrder(i, init, total) {
      if (init === total) return total - i + 1;
      const cur = init + i - 1;
      return (cur <= total && cur > 0) ? cur : (total - i + 1);
    }
    const stage = document.createElement('div');
    stage.className = 'csb-map-stage';
    stage.dataset.mapPos = JSON.stringify(MAP_POS);
    s.root.appendChild(stage);

    const btnDoc = await R.load('mission/MissionChallengeButton');
    const mapStages = (map && map.stages) || [];
    const items = [];
    for (let i = 0; i < list.length; i++) {
      const stageCfg = list[i];
      const sec = mapStages[i % Math.max(1, mapStages.length)] || [];
      const heroPos = sec.find(m => String(m.isBoss) === '1') || { x: (i % 2 ? 110 : -110), y: 170 };
      const boxPos = sec.find(m => String(m.isBox) === '1');
      const stars = (st.stars || {})['st_' + stageCfg.id] || 0;
      const cleared = (st.cleared || []).includes(stageCfg.id);
      const node = document.createElement('div');
      node.className = 'csb-stage-node' + (cleared ? ' cleared' : '');
      node.dataset.stageIndex = String(i + 1);
      node.style.left = '320px';
      node.style.bottom = '0px';
      node.innerHTML = '<div class="csb-stage-frame" style="background-image:url(\'' +
        frameUrl(stageCfg.color || 5, true) + '\')">' +
        '<img src="' + stageCfg.icon + '" onerror="this.style.display=\'none\'">' +
        '<div class="csb-stage-frame-over" style="background-image:url(\'' + frameUrl(stageCfg.color || 5, false) + '\')"></div>' +
        '</div><div class="csb-stage-name">' + esc(stageCfg.name) + '</div>' +
        '<div class="csb-stage-stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</div>';
      const btn = await buildChallengeButton(btnDoc, () => {
        openChallengePopup(s.root, ctx, stageCfg);
      });
      if (btn) node.appendChild(btn);
      if (boxPos) {
        const box = document.createElement('img');
        box.className = 'csb-stage-box';
        box.src = R.asset('newui/uiicon/icon/star_box01.png');
        box.style.left = (Number(boxPos.x || 0) - Number(heroPos.x || 0) + 70) + 'px';
        node.appendChild(box);
      }
      // 原版 mapcfg/<Map>.luac 浮岛/宫殿/云层拼块：按 hero 锚点偏移，随 2.5D 分段插值同步移动
      const pieces = [];
      if (map && map.preUrl) {
        sec.forEach(m => {
          if (!m.res || m.res === 'hero' || m.res === 'box' || !m.width || !m.height) return;
          const im = document.createElement('img');
          im.className = 'csb-stage-map-piece';
          im.src = R.asset(map.preUrl + m.res);
          im.style.width = m.width + 'px';
          im.style.height = m.height + 'px';
          im.style.position = 'absolute';
          im.style.pointerEvents = 'none';
          stage.appendChild(im);
          pieces.push({
            el: im,
            dx: Number(m.x || 0) - Number(heroPos.x || 0),
            dy: Number(m.y || 0) - Number(heroPos.y || 0),
            w: Number(m.width), h: Number(m.height),
            fx: String(m.flipX) === '-1' ? -1 : 1,
            fy: String(m.flipY) === '-1' ? -1 : 1
          });
        });
      }
      stage.appendChild(node);
      items.push({ el: node, pieces, x: 320, y: 0, scale: 1, endX: 320, endY: 0, endScale: 1, rate: 4, delay: 0, inited: false });
    }

    const total = items.length;
    let selected = 1;
    let timer = 0;
    function applyItem(it) {
      const hide = (it.scale < 0.2 || it.scale > 1.05);
      const z = 20 - Math.abs(it.y - (MAP_POS[1][1] + MAP_BASE_Y)) / 100;
      it.el.style.left = it.x + 'px';
      it.el.style.bottom = it.y + 'px';
      it.el.style.transform = 'translateX(-50%) scale(' + it.scale.toFixed(4) + ')';
      it.el.style.display = hide ? 'none' : '';
      it.el.style.zIndex = String(z);
      (it.pieces || []).forEach(p => {
        p.el.style.left = (it.x + p.dx - p.w / 2) + 'px';
        p.el.style.bottom = (it.y + p.dy - p.h / 2) + 'px';
        p.el.style.transform = 'scale(' + it.scale.toFixed(4) + ') scaleX(' + p.fx + ') scaleY(' + p.fy + ')';
        p.el.style.display = hide ? 'none' : '';
        p.el.style.zIndex = String(z - 1);
      });
    }
    let lastTs = 0;
    function frame() {
      const now = Date.now();
      const dt = lastTs ? Math.max(0, Math.min(1000, now - lastTs)) : 16.67;
      lastTs = now;
      // 原版按 60FPS 每帧 cur += (end-cur)/rate；用 setTimeout + 时间补步（离屏 iframe 中 rAF 会被暂停）
      const steps = Math.max(1, Math.min(60, Math.round(dt / 16.67)));
      let active = false;
      for (const it of items) {
        it.delay = Math.max(0, it.delay - steps);
        if (it.delay > 0) { active = true; continue; }
        for (let n = 0; n < steps; n++) {
          it.x = Math.ceil(it.x + (it.endX - it.x) / it.rate);
          it.y = Math.ceil(it.y + (it.endY - it.y) / it.rate);
          it.scale += (it.endScale - it.scale) / it.rate;
        }
        if (it.x === it.endX && it.y === it.endY && Math.abs(it.endScale - it.scale) <= 0.003) {
          it.x = it.endX; it.y = it.endY; it.scale = it.endScale;
        } else active = true;
        applyItem(it);
      }
      if (!active) { lastTs = 0; timer = 0; }
      else timer = setTimeout(frame, 16);
    }
    function ensureLoop() { if (!timer) { lastTs = 0; timer = setTimeout(frame, 16); } }
    function determinLayout(index, instant) {
      for (let i = 1; i <= total; i++) {
        const j = adjustOrder(i, index, total);
        const it = items[j - 1];
        let xpos, ypos, rate, scale, delay, initY;
        if (j === index) {
          xpos = MAP_POS[1][0]; ypos = MAP_POS[1][1] + MAP_BASE_Y; rate = 10; scale = 1; delay = 3; initY = ypos - 50;
        } else if (j < index) {
          xpos = MAP_POS[0][0]; ypos = MAP_POS[0][1] + MAP_BASE_Y; rate = 7; scale = 1.1; delay = 0; initY = ypos;
        } else {
          const d = j - index;
          if (d <= 5) {
            xpos = MAP_POS[d + 1][0]; ypos = MAP_POS[d + 1][1] + MAP_BASE_Y; rate = 10 + d * 5;
            scale = 1 - d / 5 * 0.9; delay = 3 + d * 5; initY = ypos - 100;
          } else {
            xpos = MAP_POS[6][0]; ypos = MAP_POS[6][1] + MAP_BASE_Y; rate = 30; scale = 0.1; delay = 28; initY = ypos - 100;
          }
        }
        it.endX = xpos; it.endY = ypos; it.endScale = scale;
        it.rate = 4; it.delay = 0; // 原版 _determindLayout 末尾统一覆盖
        if (instant || !it.inited) {
          // 首次进入按 showSceneImage 的初始位置起手，再平滑插值到目标
          it.x = instant ? xpos : xpos;
          it.y = instant ? ypos : initY;
          it.scale = instant ? scale : 1;
          it.inited = true;
          applyItem(it);
          if (!instant) ensureLoop();
        }
      }
      stage.dataset.selected = String(index);
      items[index - 1].el.classList.add('selected');
      for (let i = 0; i < total; i++) {
        if (i !== index - 1) items[i].el.classList.remove('selected');
      }
    }
    function setSelected(value) {
      if (value < 1 || value > total || value === selected) return;
      selected = value;
      determinLayout(selected, false);
    }
    determinLayout(1, false);

    // 原版 onTouchMove：每 80px 位移切换一段；点击后方 BOSS 滚动到其前一段
    let startY = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      startY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (startY == null) return;
      const dy = e.clientY - startY;
      const dir = dy > 0 ? -1 : 1;
      const offsetIndex = dir * Math.floor(Math.abs(dy) / 80);
      if (offsetIndex !== 0) { setSelected(selected + offsetIndex); startY = e.clientY; }
    });
    window.addEventListener('pointerup', () => { startY = null; });
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      setSelected(selected + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
    stage.addEventListener('click', (e) => {
      const node = e.target.closest('.csb-stage-node');
      if (node && !e.target.closest('button')) {
        const idx = Number(node.dataset.stageIndex);
        if (idx > selected) setSelected(idx - 1); // 原版 _onHeroSelected
      }
    });

    // 原版 MissionStageGUILayout HUD
    const ownStars = list.reduce((n, x) => n + ((st.stars || {})['st_' + x.id] || 0), 0);
    const totalStars = ch.star_sum || list.length * 3;
    const chOrder = idx + 1;
    const titleBar = document.createElement('div');
    titleBar.className = 'csb-chapter-title';
    titleBar.style.backgroundImage = 'url("' + R.asset('newui/common/img_com_title08.png') + '")';
    titleBar.innerHTML = '<span>第' + chOrder + '章 ' + esc(ch.name) + '</span>';
    s.root.appendChild(titleBar);

    const nav = document.createElement('div');
    nav.className = 'csb-chapter-nav';
    nav.innerHTML = [
      ['上一章', 'chapter-prev'], ['下一章', 'chapter-next'], ['关卡列表', 'open-chapter-list'], ['返回主城', 'city']
    ].map(([t, a]) => '<button data-csb-act="' + a + '">' + t + '</button>').join('');
    s.root.appendChild(nav);
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('[data-csb-act]');
      if (b && ctx.onAction) ctx.onAction(b.dataset.csbAct);
    });

    await Promise.all([
      subLayer(s.layer, 'common/CommonBackNode', {
        offsetX: 442, offsetY: 818,
        onClick: (n) => { if (n.name === 'Button_back') ctx.onAction && ctx.onAction('city'); }
      }),
      subLayer(s.layer, 'mission/MissionStageStarAmountNode', {
        offsetX: 90, offsetY: 700,
        textByPath: { 'Node/Label_star_num': ownStars + '/' + totalStars }
      }),
      subLayer(s.layer, 'mission/MissionStarRankNode', {
        offsetX: 10, offsetY: 260,
        textByPath: { 'Node/Text_title': '星数排行' },
        onClick: (n) => { if (n.name === 'Button_rank') ctx.onLockedButton && ctx.onLockedButton('星数排行'); }
      }),
      subLayer(s.layer, 'mission/MissionBoxTray', {
        offsetX: 0, offsetY: 730,
        textByPath: { 'Layer/Panel_box/Label_star_num': String(ch.copperbox_star || 9) }
      }),
      subLayer(s.layer, 'mission/MissionPeotryNode', {
        offsetX: 150, offsetY: 740,
        textByPath: { 'Node/Text_1': ch.poetry1 || '', 'Node/Text_2': ch.poetry2 || '' }
      }).then(root => {
        [['Text_1', '36px'], ['Text_2', '0px']].forEach(([nm, bot]) => {
          const el = root.querySelector('[data-csb-name="' + nm + '"]');
          if (el) {
            el.style.left = '0px'; el.style.bottom = bot;
            el.style.width = '340px'; el.style.height = '34px';
            const t = el.querySelector('.csb-text');
            if (t) { t.style.fontSize = '22px'; t.style.justifyContent = 'center'; t.style.whiteSpace = 'nowrap'; }
          }
        });
      })
    ]);
    if (window.NavBottom) window.NavBottom.mount(s.root, ctx, 'Button_fuben');
    // 默认从第一关开始（selected=1，由 determinLayout 已定位）
  }

  // 原版 MissionChallengePopupLayout：关卡挑战弹窗（真实战力/精力/银两经验/10 槽掉落/次数与扫荡）
  async function openChallengePopup(root, ctx, stageCfg) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-challenge-overlay');
    if (old) old.remove();
    const MK = window.MissionKernel || {};
    const st = ctx.state || {};
    const info = MK.stageOf ? MK.stageOf(stageCfg.id) : null;
    if (!info) return;
    const chk = MK.canChallenge ? MK.canChallenge(st, info.id) : { ok: true, cost: info.cost, runs: 0, maxRuns: 99 };
    const silver = MK.silverOf ? MK.silverOf(st, info.id) : 0;
    const exp = MK.expOf ? MK.expOf(st, info.id) : 0;
    const drops = MK.dropsOf ? MK.dropsOf(st, info.id) : [];
    const power = MK.teamPower ? MK.teamPower(st) : 0;
    const rec = MK.recommendPower ? MK.recommendPower(info.id) : 0;
    const stars = MK.starsOf ? MK.starsOf(st, info.id) : 0;

    const overlay = document.createElement('div');
    overlay.className = 'csb-challenge-overlay';
    overlay.innerHTML = '<div class="csb-challenge-pop"></div>' +
      '<button class="csb-challenge-close" data-challenge-close>✕</button>';
    scene.appendChild(overlay);
    const host = overlay.querySelector('.csb-challenge-pop');
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-challenge-close]')) overlay.remove();
    });
    const P = 'Node/Panel_holder/';
    await R.mount(host, 'mission/MissionChallengePopup', {
      hideByPath: [
        P + 'Button_first_down', P + 'Button_setting', P + 'Node_buttons_firstTime',
        P + 'Label_challenge_title', P + 'Node_stars'
      ],
      textByPath: {
        [P + 'Label_boss_name']: info.name,
        [P + 'Label_cost_vit']: '消耗精力 ' + info.cost,
        [P + 'Label_need_power']: '推荐战力 ' + rec + '（我方 ' + power + '）',
        [P + 'Label_award_money']: '银两 +' + silver,
        [P + 'Label_award_exp']: '主角经验 +' + exp,
        [P + 'Label_challenge_num']: '今日 ' + chk.runs + '/' + chk.maxRuns + ' 次 · ' + '★'.repeat(stars) + '☆'.repeat(3 - stars),
        [P + 'Node_buttons_progress/Button_challenge_one_time/Node/Text_button_label']: '挑 战',
        [P + 'Node_buttons_progress/Button_challenge_some_time/Node/Text_btn_desc']: '扫荡 5 次',
        [P + 'Node_buttons_progress/Button_challenge_reset/Node/Text_btn_desc']: '扫荡 1 次',
        [P + 'Button_formation/Text_title']: '阵 容',
        [P + 'Label_award_title']: '关卡掉落',
        [P + 'Label_award_drops_title']: '首通 / 常规掉落',
        // 原版 MissionChallengeBubbleNode 的模板假文（“从前有座森林…”）替换为真实关卡名
        [P + 'Node_bubble/Node/Label_speak_words']: info.name
      },
      onClick: (n) => {
        if (n.name === 'Button_challenge_one_time' || n.name === 'Button_challenge_first_time') {
          overlay.remove();
          ctx.onFightStage && ctx.onFightStage(stageCfg);
        } else if (n.name === 'Button_challenge_some_time') {
          const r = MK.sweep ? MK.sweep(st, info.id, 5) : null;
          overlay.remove();
          if (r && r.ok && ctx.onSweepDone) ctx.onSweepDone(r, stageCfg);
          else if (ctx.onLockedButton) ctx.onLockedButton(r ? r.reason : '暂不可扫荡');
        } else if (n.name === 'Button_challenge_reset') {
          const r = MK.sweep ? MK.sweep(st, info.id, 1) : null;
          overlay.remove();
          if (r && r.ok && ctx.onSweepDone) ctx.onSweepDone(r, stageCfg);
          else if (ctx.onLockedButton) ctx.onLockedButton(r ? r.reason : '暂不可扫荡');
        } else if (n.name === 'Button_formation') {
          overlay.remove();
          ctx.onAction && ctx.onAction('team');
        }
      }
    });
    // 修正原版 Panel_holder 的 layoutComponent.leftMargin=-320 在 CSS 绝对定位下的偏移：
    // Cocos 以 0.5 锚点居中，CSS 需把 Panel_holder 对齐到 640 宽舞台的左侧 (0px)，否则整屏左移出界
    const holder = host.querySelector('[data-csb-path="' + P.slice(0, -1) + '"]');
    if (holder) holder.style.left = '0px';
    // Cocos Label 初始 size 为 0/小尺寸，按原版行位置给足宽度，杜绝文本换行重叠
    const LABEL_W = {
      Label_cost_vit: 120, Label_need_power: 270, Label_challenge_num: 220,
      Label_award_title: 100, Label_award_money: 112, Label_award_exp: 150,
      Label_award_drops_title: 155
    };
    Object.keys(LABEL_W).forEach(n => {
      const el = host.querySelector('[data-csb-name="' + n + '"]');
      if (!el) return;
      el.style.width = LABEL_W[n] + 'px';
      if (n === 'Label_award_exp') el.style.left = (parseFloat(el.style.left || '0') + 10) + 'px';
      const inner = el.querySelector('.csb-text');
      if (inner) {
        inner.style.whiteSpace = 'nowrap';
        inner.style.fontSize = '15px';
        inner.style.display = 'flex';
        inner.style.alignItems = 'center';
        inner.style.justifyContent = 'flex-start';
      }
    });
    // 原版按钮文字与 BOSS 头像占位（避免“扫荡 1 次 / 挑 战”换行与蓝色空块）
    host.querySelectorAll('[data-csb-name="Text_btn_desc"],[data-csb-name="Text_button_label"]').forEach(el => {
      const inner = el.querySelector('.csb-text');
      if (!inner) return;
      const isDesc = el.dataset.csbName === 'Text_btn_desc';
      el.style.width = '140px';
      inner.style.whiteSpace = 'nowrap';
      inner.style.fontSize = '18px';
      inner.style.textAlign = 'center';
      inner.style.justifyContent = 'center';
      inner.style.transform = 'translateX(' + (isDesc ? -15 : -42) + 'px)';
    });
    const avatar = host.querySelector('[data-csb-name="Panel_hero_avatar"]');
    if (avatar && stageCfg && stageCfg.icon) {
      avatar.innerHTML = '<img src="' + esc(stageCfg.icon) + '" style="width:100%;height:100%;object-fit:contain">';
    }

    // 原版 _showDrops 动态生成的掉落清单（story_stage_info 10 槽），置于原版掉落面板内
    const strip = document.createElement('div');
    strip.className = 'csb-challenge-drops';
    strip.innerHTML = '<div class="list">' +
      (drops.length ? drops.map(a => '<span>' + esc(a.name) + ' ×' + a.size + '</span>').join('')
        : '<span>无额外道具掉落</span>') + '</div>';
    host.appendChild(strip);
  }

  // ---------- 06 · 三界图鉴（原版 KnightCardHandBookMainLayer / ChapterItem / ListLayer / ListCell） ----------
  async function handbook(container, ctx) {
    return window.KnightCardHandbook.render(container, ctx);
  }

  // ---------- 04 补完 · 神将阁（原版 team/TeamKnightListLayer + CommonListCellNode） ----------
  async function openHeroBag(root, ctx) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-herobag-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-herobag-overlay';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });

    const roster = (ctx.state && ctx.state.roster) || [];
    const team = (ctx.state && ctx.state.team) || [];
    const main = await R.mount(layer, 'team/TeamKnightListLayer', {
      embed: true,
      hideByPath: ['Layer/ProjectNode_sell'],
      textByPath: { 'Layer/Image_bot_num/Text_knight_num_desc': '神将数量：' + roster.length },
      onClick: (n) => { if (n.name === 'Button_back') ov.remove(); }
    });
    const backBtn = main.querySelector('[data-csb-name="Button_back"]');
    if (backBtn) {
      backBtn.classList.add('csb-clickable'); backBtn.style.cursor = 'pointer';
      backBtn.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }

    // 原版 CommonBigTabButtons：神 将 / 神将碎片（独立容器，避免嵌入层偏移）
    const embeddedTabs = main.querySelector('[data-csb-name="ProjectNode_tab_buttons"]');
    if (embeddedTabs) embeddedTabs.style.display = 'none';
    const ownTabs = document.createElement('div');
    ownTabs.className = 'csb-herobag-tabs';
    layer.appendChild(ownTabs);
    await R.mount(ownTabs, 'common/CommonBigTabButtons', { embed: false });
    const tabsCon = ownTabs.querySelector('[data-csb-name="Node_tabs_con"]') || ownTabs;
    const tabTpl = ownTabs.querySelector('[data-csb-name="Button_template"]');
    if (tabTpl) {
      tabTpl.style.display = 'none';
      ['神 将', '神将碎片'].forEach((label, i) => {
        const b = tabTpl.cloneNode(true);
        b.style.display = '';
        b.dataset.csbName = 'Button_tab' + (i + 1);
        b.style.position = 'absolute';
        b.style.left = (80 + i * 240) + 'px';
        b.style.bottom = '8px';
        b.style.top = '';
        const w = b.querySelector('[data-csb-name="Text_Button_text"]');
        if (w) {
          w.style.left = '0px'; w.style.bottom = '24px';
          w.style.width = '160px'; w.style.height = '36px';
          setCsbLabel(w, label, { fontSize: '26px', fontWeight: 'bold' });
        }
        ['Image_red_dot', 'Image_lock', 'Image_corner'].forEach(nm => {
          const x = b.querySelector('[data-csb-name="' + nm + '"]');
          if (x) x.style.display = 'none';
        });
        b.classList.add('csb-clickable'); b.style.cursor = 'pointer';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          ownTabs.querySelectorAll('.csb-tab-clone').forEach(x => x.style.opacity = '.65');
          b.style.opacity = '1';
          curTab = i;
          render();
        });
        b.classList.add('csb-tab-clone');
        tabsCon.appendChild(b);
      });
    }

    const panel = main.querySelector('[data-csb-name="Panel_con"]');
    if (!panel) return;
    const KC = window.KnightCultivate || {};
    const st = ctx.state || {};
    if (KC.ensure) KC.ensure(st);
    panel.innerHTML = '';
    const resbar = document.createElement('div');
    resbar.className = 'csb-herobag-resbar';
    panel.appendChild(resbar);
    const bar = document.createElement('div');
    bar.className = 'csb-herobag-bar';
    bar.innerHTML = '<input type="text" placeholder="搜索神将姓名…">' +
      '<select class="q"><option value="0">全部品质</option>' +
      [6, 5, 4, 3, 2, 1].map(q => '<option value="' + q + '">' + ['', '白', '绿', '蓝', '紫', '橙', '红'][q] + '品</option>').join('') +
      '</select><button class="btn auto-team">一键上阵</button><span class="cnt"></span>';
    panel.appendChild(bar);
    const list = document.createElement('div');
    list.className = 'csb-herobag-list';
    panel.appendChild(list);

    const cellDoc = await R.load('common/CommonListCellNode');
    let query = '', quality = 0, curTab = 0;
    function render() {
      resbar.innerHTML = '<span>银两 ' + KC.fmt(st.silver) + '</span>' +
        '<span>元宝 ' + KC.fmt(st.gold) + '</span>' +
        '<span>神将经验 ' + KC.fmt(st.heroExpPool) + '</span>' +
        '<span>阵容战力 ' + KC.fmt(KC.teamPowerOf ? KC.teamPowerOf(st) : 0) + '</span>';
      if (curTab === 1) {
        bar.querySelector('input').placeholder = '搜索神将碎片…';
        bar.querySelector('select').style.display = 'none';
        bar.querySelector('.auto-team').style.display = 'none';
        const arr = roster.filter(h => !query || h.name.includes(query));
        bar.querySelector('.cnt').textContent = '神将碎片 · ' + arr.length + ' 位';
        list.innerHTML = '';
        arr.forEach(h => {
          const kid = String(KC.kidOf ? KC.kidOf(h) : h.uid);
          const frag = Number(st.fragments && st.fragments[kid]) || 0;
          const row = document.createElement('div');
          row.className = 'csb-herobag-frag';
          row.dataset.uid = h.uid;
          row.innerHTML = '<img src="' + h.icon + '" alt=""><b>' + h.name + '</b>' +
            '<span>碎片 <em>' + frag + '</em></span>' +
            '<button class="btn" data-frag-star="' + h.uid + '">升星 / 合成</button>';
          row.querySelector('[data-frag-star]').addEventListener('click', (e) => {
            e.stopPropagation();
            const res = KC.doTab ? KC.doTab(st, h, 5) : { ok: false, reason: '内核未加载' };
            if (!res.ok) { ctx.toast && ctx.toast(res.reason); return; }
            ctx.save && ctx.save();
            ctx.toast && ctx.toast(h.name + ' ' + res.name + '（' + res.costText + '）');
            render();
          });
          list.appendChild(row);
        });
        return;
      }
      bar.querySelector('input').placeholder = '搜索神将姓名…';
      bar.querySelector('select').style.display = '';
      bar.querySelector('.auto-team').style.display = '';
      const arr = roster.filter(h => (!query || h.name.includes(query)) && (!quality || Number(h.color) === quality));
      bar.querySelector('.cnt').textContent = '显示 ' + arr.length + ' / ' + roster.length + ' 位 · 上阵 ' + team.filter(Boolean).length + '/5 · 总战力 ' + KC.fmt(KC.teamPowerOf ? KC.teamPowerOf(st) : 0);
      list.innerHTML = '';
      arr.forEach(h => {
        const q = Math.min(13, Math.max(1, Number(h.color) || 1));
        const qp = String(q);
        const inTeam = team.includes(h.uid);
        const a = KC.attrsOf ? KC.attrsOf(st, h) : null;
        const power = KC.heroPowerOf ? KC.heroPowerOf(st, h) : heroPowerText(ctx, h);
        const cr = KC.rec ? KC.rec(st, h) : {};
        const cells = Object.keys(cr).filter(k => Number(cr[k]) > 0).slice(0, 3)
          .map(k => (KC.TABS.find(t => t.key === k) || { label: k }).label.replace(/\s+/g, '') + cr[k]).join(' ');
        const cell = R.buildNode(cellDoc.n, { embed: true }, 'Node');
        cell.className += ' csb-herobag-cell';
        cell.style.position = 'relative'; cell.style.left = ''; cell.style.bottom = '';
        cell.dataset.uid = h.uid;
        // 隐藏道具型角标（原版 CommonIconItemNode 的碎片/首通/进阶标记）
        ['Image_icon_fragment', 'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity', 'Text_item_num']
          .forEach(nm => {
            const x = cell.querySelector('[data-csb-name="' + nm + '"]');
            if (x) x.style.display = 'none';
          });
        const iconSlot = cell.querySelector('[data-csb-name="Node_item_icon"]');
        if (iconSlot) iconSlot.style.display = 'none';
        const portrait = document.createElement('div');
        portrait.className = 'csb-herobag-portrait';
        portrait.style.backgroundImage = 'url("' + R.asset('newui/common/frame/img_frame_0' + qp + 'bg.png') + '")';
        portrait.innerHTML = '<img src="' + h.icon + '" onerror="this.src=\'assets/icon/knight/1001.png\'">' +
          '<div class="frame-over" style="background-image:url(\'' + R.asset('newui/common/frame/img_frame_0' + qp + '.png') + '\')"></div>';
        cell.appendChild(portrait);
        const nm = cell.querySelector('[data-csb-name="Text_item_name"]');
        if (nm) {
          nm.style.left = '145px'; nm.style.bottom = '86px'; nm.style.width = '320px'; nm.style.height = '32px';
          const t = nm.querySelector('.csb-text');
          if (t) {
            t.textContent = h.name; t.style.fontSize = '24px'; t.style.color = '#5a3418';
            t.style.textShadow = 'none';
          }
        }
        const extra = document.createElement('div');
        extra.className = 'csb-herobag-meta';
        extra.innerHTML = '<span class="lv">Lv.' + (a ? a.level : h.level) + '</span>' +
          '<span>突破 ' + (a ? a.rank : h.rank || 0) + '</span>' +
          '<span>战力 ' + KC.fmt(power) + '</span>' +
          (cells ? '<span class="cult">' + cells + '</span>' : '') +
          (inTeam ? '<span class="team">已上阵</span>' : '');
        cell.appendChild(extra);
        cell.classList.add('csb-clickable'); cell.style.cursor = 'pointer';
        cell.addEventListener('click', (e) => {
          e.stopPropagation();
          if (ctx.onHeroDetail) ctx.onHeroDetail(h.uid);
        });
        list.appendChild(cell);
      });
    }
    bar.querySelector('input').addEventListener('input', (e) => { query = e.target.value.trim(); render(); });
    bar.querySelector('select').addEventListener('change', (e) => { quality = Number(e.target.value) || 0; render(); });
    bar.querySelector('.auto-team').addEventListener('click', (e) => {
      e.stopPropagation();
      const mu = KC.mainUid ? KC.mainUid(st) : null;
      const picked = roster.filter(h => h.uid !== mu).slice()
        .sort((x, y) => (KC.heroPowerOf ? KC.heroPowerOf(st, y) : 0) - (KC.heroPowerOf ? KC.heroPowerOf(st, x) : 0))
        .slice(0, 5).map(h => h.uid);
      st.team = [mu].concat(picked);
      while (st.team.length < 6) st.team.push(null);
      ctx.save && ctx.save();
      ctx.toast && ctx.toast('已按总战力一键上阵 ' + picked.length + ' 位神将');
      render();
    });
    render();
  }
  function heroPowerText(ctx, h) {
    const KC = window.KnightCultivate || {};
    return KC.heroPowerOf && ctx.state ? String(KC.heroPowerOf(ctx.state, h))
      : String(h.level * 120 + (Number(h.potential) || 0) * 14 + (Number(h.color) || 1) * 160);
  }

  // ---------- 04 补完 · 神将养成详情（原版 team/TeamCultivateLayer） ----------
  // 14 页签与数值内核同源（TeamCultivateLayer:_switchLayer 的真实场景映射）
  const CULTIVATE_TABS = (window.KnightCultivate && window.KnightCultivate.TABS) || [
    { label: '升 级', key: 'level', csb: 'team/TeamShengjiLayer', lua: 'TeamShengjiLayer', effect: 'effect_senji_bz' },
    { label: '突 破', key: 'rank', csb: 'team/TeamTupoLayer', lua: 'TeamTupoLayer', effect: 'effect_tupo_s_xin' },
    { label: '天 命', key: 'halo', csb: 'team/TeamTianmingLayer', lua: 'TeamTianmingLayer', effect: 'effect_choujiang_star_6' },
    { label: '觉 醒', key: 'awaken', csb: 'team/TeamAwakenLayer', lua: 'TeamAwakenLayer', effect: 'effect_wake_load' },
    { label: '飞 升', key: 'fly', csb: 'team/TeamFlyUpLayer', lua: 'TeamFlyUpLayer', effect: 'effect_fbqh_zjy' },
    { label: '元 魂', key: 'star', csb: 'team/TeamStarUpLayer', lua: 'TeamStarUpLayer', effect: 'effect_xuanshen_star' },
    { label: '吞 噬', key: 'swallow', csb: 'team/TeamSwallowLayer', lua: 'TeamSwallowLayer', effect: 'effect_wake_eat' },
    { label: '悟 道', key: 'wudao', csb: 'team/TeamWudaoTree', lua: 'TeamWudao', effect: 'effect_qhzb_d' },
    { label: '修 行', key: 'practice', csb: 'team/TeamPracticeLayer', lua: 'TeamPracticeLayer', effect: 'effect_zbsx_over' },
    { label: '炼 魂', key: 'zhuling', csb: 'team/TeamZhuLingLayer', lua: 'TeamZhuLingLayer', effect: 'effect_zhuling_jinjie_2' },
    { label: '经 脉', key: 'pulse', csb: 'team/pulse/TeamPulseLayer', lua: 'pulse/TeamPulseLayer', effect: 'effect_pulse_all_lightup' },
    { label: '涅 槃', key: 'nirvana', csb: 'team/nirvana/TeamNirvanaLayer', lua: 'nirvana/TeamNirvanaLayer', effect: 'effect_jxcg_xx' },
    { label: '化 境', key: 'sublimity', csb: 'team/sublimity/TeamSublimityLayer', lua: 'sublimity/TeamSublimityLayer', effect: 'effect_bg01_zhujue_1' },
    { label: '炼 神', key: 'refining', csb: 'team/refiningGod/TeamRefiningGodPhotoLayer', lua: 'refiningGod/TeamRefiningGodPhotoLayer', effect: 'effect_lsdz_cj' }
  ];
  async function openHeroDetail(root, ctx, h) {
    if (!h) return;
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const existed = scene.querySelector('#hero-dialog');
    const closeIt = () => { const el = scene.querySelector('#hero-dialog'); if (el) el.remove(); scene.classList.remove('csb-has-cultivate'); };
    if (existed) closeIt();
    scene.classList.add('csb-has-cultivate');
    const d = document.createElement('div');
    d.className = 'dialog csb-cultivate-overlay';
    d.id = 'hero-dialog';
    d.style.padding = '0';
    d.style.background = 'transparent';
    d.style.border = '0';
    d.style.boxShadow = 'none';
    scene.appendChild(d);
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    d.appendChild(layer);

    const main = await R.mount(layer, 'team/TeamCultivateLayer', {
      embed: true,
      onClick: (n) => { if (n.name === 'Button_back') closeIt(); }
    });
    const backBtn = main.querySelector('[data-csb-name="Button_back"]');
    if (backBtn) {
      backBtn.classList.add('csb-clickable'); backBtn.style.cursor = 'pointer';
      backBtn.addEventListener('click', (e) => { e.stopPropagation(); closeIt(); });
    }
    const con = main.querySelector('[data-csb-name="Panel_con"]');
    if (!con) return;
    const q = Math.min(13, Math.max(1, Number(h.color) || 1));
    const qp = String(q);
    const qname = ['', '凡', '绿', '蓝', '紫', '橙', '红', '金', '紫金', '赤金', '幻金', '皓金', '天金', '焰金'][q] || '玄';
    const inTeam = ((ctx.state && ctx.state.team) || []).includes(h.uid);
    const HR = window.HeroRules || null;
    const ST = ctx.state || {};
    const KC = window.KnightCultivate || {};
    const fmt = (n) => String(Math.round(Number(n) || 0));
    if (KC.ensure) KC.ensure(ST);
    const at = KC.attrsOf ? KC.attrsOf(ST, h) : (HR ? HR.attrs(h) : { hp: 0, atk: 0, def: 0 });
    const row = HR ? HR.rankRow(h) : null;
    const nx = HR ? HR.nextRow(h) : null;
    const pv = HR ? HR.preview(h, ST) : { exp: 0, silver: 0, levels: 0, cap: 1 };
    const mainRole = !!(HR && HR.isMainRole(h));
    const power = KC.heroPowerOf ? KC.heroPowerOf(ST, h) : (ctx.heroById ? heroPowerFromCtx(ctx, h) : 0);
    const bonus = at.bonus || { atk: 0, def: 0, hp: 0, atkPer: 0, defPer: 0, hpPer: 0 };
    const perf = (window.GAME_DATA && GAME_DATA.perf && GAME_DATA.perf[String(h.res_id)]) || {};
    const fullpic = perf.fullpic || h.fullpic || '';
    const shadow = fullpic
      ? '<div class="csb-cultivate-shadow" style="background-image:url(\'' + R.asset('battle/shadow/shadow.png') + '\')"></div>' : '';
    // 状态变化（升级/突破/上下阵）后重开面板刷新数值并落盘
    const render = () => openHeroDetail(scene, ctx, h);
    const toast = (m) => { if (ctx.toast) ctx.toast(m); };
    const persist = () => { try { ctx.save && ctx.save(); } catch (_) {} };
    function doLevelUp() { return doCultivateTab(0); }
    function doTupo() { return doCultivateTab(1); }
    // 所有 14 页签共用统一数值内核，培养结果实时写入阵容数值与存档
    function doCultivateTab(k) {
      if (!KC.doTab) return;
      const res = KC.doTab(ST, h, k);
      if (!res.ok) {
        const r = res.reason || '';
        toast(r === 'cap' ? '已达等级上限（神将等级不能超过主角等级，最高 ' + HR.MAX_LEVEL + ' 级）'
          : /经验|exp/.test(r) ? '神将经验不足，战斗胜利可积累神将经验'
          : /主角/.test(r) ? '主角卡等级随主角等级提升，无需单独升级'
          : /等级/.test(r) ? r : (/银两/.test(r) ? r : (r || '当前不可培养')));
        return;
      }
      persist();
      toast(h.name + ' ' + res.name + (res.costText ? '（' + res.costText + '）' : '') +
        ' · 阵容战力 ' + KC.fmt(KC.teamPowerOf ? KC.teamPowerOf(ST) : 0));
      render();
    }
    const maxRank = h.max_rank || 0;
    const curRank = row ? row[0] : 0;
    con.innerHTML =
      '<div class="csb-cultivate-body" style="background-image:url(\'' + R.asset('newui/background/bg_weapon_loft.jpg') + '\')">' +
      '<div class="csb-cultivate-portrait' + (fullpic ? ' has-fullpic' : '') + '" style="background-image:url(\'' + R.asset('newui/common/frame/img_frame_0' + qp + 'bg.png') + '\')">' +
      (fullpic
        ? '<img class="fullpic" src="' + fullpic + '" alt="">'
        : '<img src="' + h.icon + '" onerror="this.src=\'assets/icon/knight/1001.png\'">') +
      '<div class="frame-over" style="background-image:url(\'' + R.asset('newui/common/frame/img_frame_0' + qp + '.png') + '\')"></div></div>' +
      shadow +
      '<div class="csb-cultivate-title" style="background-image:url(\'' + R.asset('newui/common/img_com_board_tips01.png') + '\')">' +
      esc(h.name) + ' <em>' + qname + '品</em></div>' +
      '<div class="csb-cultivate-stats">' +
      '<div>等级 <b>Lv.' + h.level + '</b> / 上限 ' + (HR ? HR.levelCap(ST) : 260) + '　资质 <b>' + (h.potential || 100) + '</b>　突破 <b>' + curRank + '/' + maxRank + '</b>　战力 <b>' + power + '</b></div>' +
      '<div>攻击 <b>' + at.atk + '</b>　防御 <b>' + at.def + '</b>　生命 <b>' + at.hp + '</b>' +
      (row && row[11] ? '　天赋 <b>' + esc(row[11]) + '</b>' : '') + '</div>' +
      '<div>技能 <b>' + esc(h.skill || '无双') + '</b>　神将经验池 <b>' + (Number(ST.heroExpPool) || 0) + '</b>（升级 1 经验 = ' + (HR ? HR.silverFactor() : 1) + ' 银两）</div>' +
      '<div class="cult-bonus">14 页签培养加成：攻击 <b>+' + fmt(bonus.atk) + '</b>　防御 <b>+' + fmt(bonus.def) + '</b>　生命 <b>+' + fmt(bonus.hp) + '</b>' +
      (bonus.atkPer || bonus.defPer || bonus.hpPer ? '　百分比 <b>攻+' + bonus.atkPer + '% 防+' + bonus.defPer + '% 血+' + bonus.hpPer + '%</b>' : '') + '</div>' +
      '<div class="desc">' + esc(h.desc || h.feature || '') + '</div></div>' +
      '<div class="csb-cultivate-actions">' +
      '<button class="btn" data-act="level-up" data-uid="' + h.uid + '">' +
      (mainRole ? '主角卡随主角升级' : (pv.levels > 0 ? '升级 +' + pv.levels + '（经验 ' + pv.exp + ' · 银两 ' + pv.silver + '）' : '升级（需神将经验）')) + '</button>' +
      '<button class="btn secondary" data-act="open-tupo" data-uid="' + h.uid + '">突破 ' + curRank + '→' + (curRank < maxRank && nx ? curRank + 1 : maxRank) + '</button>' +
      '<button class="btn ' + (inTeam ? 'ghost' : 'secondary') + '" data-act="toggle-team" data-uid="' + h.uid + '">' +
      (inTeam ? '下阵' : '上阵') + '</button>' +
      '<button class="btn ghost" data-act="close-dialog">关闭</button></div></div>';
    con.querySelector('[data-act="level-up"]').addEventListener('click', (e) => { e.stopPropagation(); doLevelUp(); });
    con.querySelector('[data-act="open-tupo"]').addEventListener('click', (e) => { e.stopPropagation(); switchCultivateTab(1); });
    con.querySelector('[data-act="toggle-team"]').addEventListener('click', (e) => {
      e.stopPropagation();
      const i = ST.team.indexOf(h.uid);
      if (i >= 0) {
        if (ST.team.length <= 1) { toast('至少保留一名上阵神将'); return; }
        ST.team.splice(i, 1);
      } else {
        if (ST.team.length >= 5) { toast('上阵已满 5 人，请先下阵'); return; }
        ST.team.push(h.uid);
      }
      persist(); toast('阵容已更新'); render();
    });
    // 原版 KnightBlessMainLayer.luac:30 赐福背景光效（仅对确有全身立绘的神将播放）
    if (fullpic && window.EffectPlayer) {
      const fx = EffectPlayer.create('effect_knight_bless_bg', { zIndex: 0 });
      fx.el.style.left = '150px';
      fx.el.style.bottom = '520px';
      con.appendChild(fx.el);
    }
    const closeBtn = con.querySelector('[data-act="close-dialog"]');
    if (closeBtn) closeBtn.addEventListener('click', closeIt);

    // 原版 14 个养成子页签 CSB（TeamCultivateLayer:_switchLayer 的真实场景映射）
    const bodyEl = con.querySelector('.csb-cultivate-body');
    const tabCsb = document.createElement('div');
    tabCsb.className = 'csb-cultivate-tabcsb';
    tabCsb.style.display = 'none';
    con.appendChild(tabCsb);
    let activeTab = -1; // -1 = 概览（原版 TeamCultivateLayer 立绘 + 真实三围 + 升级/突破/上下阵）
    let tabFx = null;
    // 把原版 CSB 的 Cocos Studio 占位文案替换为原包真实数值（knight_rank_info / knight_exp_info）
    function injectTab(tab, k) {
      const lv = Math.max(1, Number(h.level) || 1);
      const nxAt = nx ? { hp: nx[4] + nx[7] * (lv - 1), atk: nx[2] + nx[5] * (lv - 1), def: nx[3] + nx[6] * (lv - 1) } : at;
      const needExp = HR ? HR.expNeed(h) : 0;
      tabCsb.querySelectorAll('[data-csb-name]').forEach(n => {
        const nm = n.dataset.csbName;
        const t = n.querySelector(':scope > .csb-text');
        if (!t) return;
        const inRt = !!n.closest('[data-csb-name="Panel_attr_rt"]');
        if (/name/i.test(nm) && nm !== 'Text_knight_title_level') { t.textContent = h.name; return; }
        if (k === 0) {
          // 原版 TeamShengjiLayer:_updateBaseAttrValue / _levelUpAttrPreview / _updateProgressBar
          if (nm === 'Text_knight_level') t.textContent = String(lv);
          else if (nm === 'Text_num_hp') t.textContent = fmt(at.hp);
          else if (nm === 'Text_num_atk') t.textContent = fmt(at.atk);
          else if (nm === 'Text_num_def') t.textContent = fmt(at.def);
          else if (nm === 'Text_add_hp') t.textContent = '+' + fmt((row ? row[7] : 0) * pv.levels);
          else if (nm === 'Text_add_atk') t.textContent = '+' + fmt((row ? row[5] : 0) * pv.levels);
          else if (nm === 'Text_add_def') t.textContent = '+' + fmt((row ? row[6] : 0) * pv.levels);
          else if (nm === 'Text_level_add') t.textContent = pv.levels > 0 ? '+' + pv.levels : '';
          else if (nm === 'Text_cost_money') t.textContent = fmt(pv.silver);
          else if (nm === 'Text_progress_exp') t.textContent = '经验 ' + (Number(h.exp) || 0) + '/' + needExp;
          else if (nm === 'Text_can_not_lvup_tips') n.style.display = mainRole ? '' : 'none';
        } else if (k === 1) {
          // 原版 TeamTupoLayer:_updateView：左栏当前三围，右栏下一突破等级三围与差值
          if (nm === 'Text_num_hp') t.textContent = fmt(inRt ? nxAt.hp : at.hp);
          else if (nm === 'Text_num_atk') t.textContent = fmt(inRt ? nxAt.atk : at.atk);
          else if (nm === 'Text_num_def') t.textContent = fmt(inRt ? nxAt.def : at.def);
          else if (nm === 'Text_num_hp_add') t.textContent = '+' + fmt(nxAt.hp - at.hp);
          else if (nm === 'Text_num_atk_add') t.textContent = '+' + fmt(nxAt.atk - at.atk);
          else if (nm === 'Text_num_def_add') t.textContent = '+' + fmt(nxAt.def - at.def);
          else if (nm === 'Text_cost_money') t.textContent = fmt(row ? row[8] : 0);
          else if (nm === 'Text_title_need_level') {
            const show = !!row && lv < row[1] && curRank < maxRank;
            t.textContent = show ? '需要等级 ' + row[1] : '';
            n.style.display = show ? '' : 'none';
          } else if (nm === 'Text_title_need_level_auto') { t.textContent = ''; n.style.display = 'none'; }
          else if (nm === 'Text_tianfu') t.textContent = nx && nx[11] ? '突破解锁天赋：' + nx[11] : '';
          else if (nm === 'Text_can_not_tupo' || nm === 'Text_reach_max_level') {
            n.style.display = (curRank >= maxRank || !nx) ? '' : 'none';
          }
        } else {
          // 其余 12 个页签：按原版配置表注入最终三围、当前阶段与真实消耗
          const info = KC.tabInfo ? KC.tabInfo(ST, h, k) : null;
          if (nm === 'Text_num_hp') t.textContent = fmt(at.hp);
          else if (nm === 'Text_num_atk') t.textContent = fmt(at.atk);
          else if (nm === 'Text_num_def') t.textContent = fmt(at.def);
          else if (nm === 'Text_knight_level') t.textContent = String(lv);
          else if (nm === 'Text_cost_money') t.textContent = info && info.cost.silver ? fmt(info.cost.silver) : '';
          else if (nm === 'Text_knight_title_level' || nm === 'Text_title_level') {
            t.textContent = info ? (info.current + ' → ' + info.next) : '';
          }
        }
      });
      tabCsb.querySelectorAll('.csb-text').forEach(t => {
        if (t.textContent === '大型按钮') t.textContent = k === 0 ? '升 级' : (k === 1 ? '突 破' : tab.label.replace(/\s+/g, ''));
        else if (t.textContent === 'Text Label') t.textContent = '';
      });
      if (k === 1) {
        const sv = tabCsb.querySelector('[data-csb-name="ScrollView_text"]');
        if (sv) {
          const old = sv.querySelector('.csb-tupo-desc'); if (old) old.remove();
          const div = document.createElement('div');
          div.className = 'csb-tupo-desc';
          div.textContent = nx ? (nx[12] || '') : '';
          sv.appendChild(div);
        }
        const bg = tabCsb.querySelector('[data-csb-name="Image_bg_talent"]');
        if (bg) bg.style.display = (nx && nx[11]) ? '' : 'none';
        const sig = tabCsb.querySelector('[data-csb-name="Image_signal"]');
        if (sig) sig.style.display = (nx && nx[10] && row && nx[10] !== row[10]) ? '' : 'none';
      }
    }
    function addBar(k, tab) {
      const info = KC.tabInfo ? KC.tabInfo(ST, h, k) : null;
      const bar = document.createElement('div');
      bar.className = 'csb-cultivate-tabbar';
      let inner = '<span>原版 ' + esc(tab.lua) + ' · ' + esc(h.name) + ' Lv.' + at.level + ' · 突破 ' + at.rank + '/' + maxRank +
        (info ? ' · ' + esc(info.current) + '（' + info.level + '/' + info.max + '）' : '') + '</span>';
      if (k === 0) {
        inner += '<button class="btn" data-tab-act="lv"' + (mainRole ? ' disabled' : '') + '>' +
          (mainRole ? '主角卡随主角升级' : (pv.levels > 0 ? '升级 +' + pv.levels + '（经验 ' + pv.exp + ' · 银两 ' + pv.silver + '）' : '升级（需神将经验 ' + (Number(ST.heroExpPool) || 0) + '）')) + '</button>';
      } else if (k === 1) {
        inner += '<button class="btn" data-tab-act="tupo"' + (info && (info.cost.max || info.cost.locked) ? ' disabled' : '') + '>突破（银两 ' + (row ? row[8] : 0) + '）</button>';
      } else if (info) {
        inner += '<button class="btn" data-tab-act="do"' + (info.cost.max || info.cost.locked ? ' disabled' : '') + '>' +
          (info.cost.max ? '已达最高阶' : (info.cost.locked ? esc(info.cost.text) : '培养 → ' + esc(info.next) + '（' + esc(info.cost.text) + '）')) + '</button>';
      }
      if (info && (info.bonus.atk || info.bonus.def || info.bonus.hp)) {
        inner += '<span class="csb-cultivate-bonus">本页加成 攻+' + fmt(info.bonus.atk) + ' 防+' + fmt(info.bonus.def) + ' 血+' + fmt(info.bonus.hp) + '</span>';
      }
      inner += '<button class="btn ghost" data-tab-act="close">关闭</button>';
      if (info) {
        const aname = { 1: '生命', 6: '攻击', 7: '防御', 8: '生命%', 13: '攻击%', 14: '防御%', 15: '伤害%', 16: '免伤%' };
        const fmtA = (a) => (a || []).map(([t, v]) => (aname[t] || ('属性' + t)) + '+' + KC.fmt(v)).join(' ');
        const nextStep = KC.stepsFor ? KC.stepsFor(ST, h, k)[info.level] : null;
        const bonusText = info.bonus.atk || info.bonus.def || info.bonus.hp || info.bonus.atkPer || info.bonus.defPer || info.bonus.hpPer
          ? '攻+' + fmt(info.bonus.atk) + ' 防+' + fmt(info.bonus.def) + ' 血+' + fmt(info.bonus.hp) +
            (info.bonus.atkPer || info.bonus.defPer || info.bonus.hpPer
              ? '（攻+' + info.bonus.atkPer + '% 防+' + info.bonus.defPer + '% 血+' + info.bonus.hpPer + '%）' : '')
          : '暂无加成';
        inner += '<div class="csb-cultivate-tabmeta">' +
          '<span>进度 ' + esc(info.current) + '（' + info.level + '/' + info.max + '）→ ' + esc(info.next || '满阶') +
          ' · 消耗 ' + esc(info.cost.text) + '</span>' +
          '<span>累计 ' + bonusText +
          (nextStep && nextStep.a ? ' · 下一阶 ' + esc(fmtA(nextStep.a)) : '') + '</span>' +
          '</div>';
      }
      bar.innerHTML = inner;
      bar.querySelectorAll('[data-tab-act]').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        const a = b.dataset.tabAct;
        if (a === 'close') closeIt();
        else if (a === 'lv') doLevelUp();
        else if (a === 'tupo') doTupo();
        else if (a === 'do') doCultivateTab(k);
      }));
      return bar;
    }
    async function switchCultivateTab(k) {
      activeTab = k;
      if (tabFx) { tabFx.destroy(); tabFx = null; }
      tabsCon.querySelectorAll('.csb-tab-clone').forEach(b => {
        b.style.opacity = Number(b.dataset.tabIdx) === k ? '1' : '.7';
      });
      if (k >= 0) {
        tabOffset = Math.max(0, Math.min(CULTIVATE_TABS.length - 3, k - 1));
        tabsCon.scrollLeft = tabOffset * 160;
      }
      if (k < 0) {
        bodyEl.style.display = '';
        tabCsb.style.display = 'none';
        tabCsb.innerHTML = '';
        if (fullpic && window.EffectPlayer) {
          const fx = EffectPlayer.create('effect_knight_bless_bg', { zIndex: 0 });
          fx.el.style.left = '150px'; fx.el.style.bottom = '520px';
          con.appendChild(fx.el);
          tabFx = fx;
        }
        return;
      }
      const tab = CULTIVATE_TABS[k];
      bodyEl.style.display = 'none';
      tabCsb.style.display = '';
      tabCsb.innerHTML = '';
      // k>=2 的 12 个页签模板裸字由 Lua 运行时覆盖，离线隐藏模板占位字，数值统一呈现在原版底栏元信息行
      await R.mount(tabCsb, tab.csb, { embed: true, hideText: k >= 2 });
      injectTab(tab, k);
      if (window.EffectPlayer && EffectPlayer.isAvailable(tab.effect)) {
        tabFx = EffectPlayer.create(tab.effect, { zIndex: 5 });
        tabFx.el.style.left = '320px'; tabFx.el.style.bottom = '420px';
        tabCsb.appendChild(tabFx.el);
      }
      tabCsb.appendChild(addBar(k, tab));
    }

    // 原版 CommonBigTabButtons：14 个养成页签，箭头翻页
    const embeddedTabs = main.querySelector('[data-csb-name="ProjectNode_tab_buttons"]');
    if (embeddedTabs) embeddedTabs.style.display = 'none';
    const ownTabs = document.createElement('div');
    ownTabs.className = 'csb-herobag-tabs';
    layer.appendChild(ownTabs);
    await R.mount(ownTabs, 'common/CommonBigTabButtons', { embed: false });
    const tabsCon = ownTabs.querySelector('[data-csb-name="Node_tabs_con"]') || ownTabs;
    const tpl = ownTabs.querySelector('[data-csb-name="Button_template"]');
    let tabOffset = 0;
    if (tpl) {
      tpl.style.display = 'none';
      ['Button_left_tab', 'Button_right_tab'].forEach(nm => {
        const a = main.querySelector('[data-csb-name="' + nm + '"]');
        if (a) a.style.display = 'none';
      });
      const arrows = document.createElement('div');
      arrows.className = 'csb-cultivate-arrows';
      arrows.innerHTML = '<button data-dir="-1">◀</button><button data-dir="1">▶</button>';
      ownTabs.appendChild(arrows);
      tabsCon.style.overflowX = 'auto';
      tabsCon.style.overflowY = 'hidden';
      tabsCon.style.width = '475px';
      tabsCon.style.height = '124px';
      tabsCon.style.position = 'relative';
      arrows.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dir]');
        if (!b) return;
        tabOffset = Math.max(0, Math.min(CULTIVATE_TABS.length - 3, tabOffset + Number(b.dataset.dir)));
        tabsCon.scrollLeft = tabOffset * 160;
        drawTabs();
      });
      function drawTabs() {
        tabsCon.querySelectorAll('.csb-tab-clone').forEach(x => x.remove());
        tabsCon.querySelectorAll('.csb-tabs-spacer').forEach(x => x.remove());
        const spacer = document.createElement('div');
        spacer.className = 'csb-tabs-spacer';
        spacer.style.cssText = 'width:' + (CULTIVATE_TABS.length * 160 + 20) + 'px;height:1px;';
        tabsCon.appendChild(spacer);
        CULTIVATE_TABS.forEach((tab, k) => {
          const b = tpl.cloneNode(true);
          b.style.display = '';
          b.dataset.csbName = 'Button_tab' + (k + 1);
          b.dataset.tabIdx = String(k);
          b.style.position = 'absolute'; b.style.left = (10 + k * 160) + 'px';
          b.style.bottom = '8px'; b.style.top = '';
          const w = b.querySelector('[data-csb-name="Text_Button_text"]');
          if (w) {
            w.style.left = '0'; w.style.bottom = '24px'; w.style.width = '160px'; w.style.height = '36px';
            setCsbLabel(w, tab.label, { fontSize: '26px', fontWeight: 'bold' });
          }
          ['Image_red_dot', 'Image_lock', 'Image_corner'].forEach(nm => {
            const x = b.querySelector('[data-csb-name="' + nm + '"]');
            if (x) x.style.display = 'none';
          });
          // 原版 TabButtonsHelper.updateRedPoint：可培养且可支付时点亮红点
          const cost = KC.costOf ? KC.costOf(ST, h, k) : null;
          if (cost && !cost.max && !cost.locked && k >= 2) {
            const dot = b.querySelector('[data-csb-name="Image_red_dot"]');
            if (dot) dot.style.display = '';
          }
          if (k !== activeTab) b.style.opacity = '.7';
          b.classList.add('csb-clickable', 'csb-tab-clone'); b.style.cursor = 'pointer';
          b.addEventListener('click', (e) => {
            e.stopPropagation();
            switchCultivateTab(k);
          });
          tabsCon.appendChild(b);
        });
      }
      drawTabs();
    }
    d._heroUid = h.uid;
  }
  function heroPowerFromCtx(ctx, h) {
    return Math.round(120 + h.level * 48 + (h.potential || 100) * 1.6 + (h.color || 3) * 90);
  }

  // ---------- 02 创角即送（原版 createRole/CreatingCornerGifts） ----------
  async function openCreatingCornerGifts(root, ctx) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene || scene.querySelector('#creating-corner-gifts')) return;
    const gifts = window.CREATING_GIFTS || [];
    const d = document.createElement('div');
    d.id = 'creating-corner-gifts';
    d.className = 'csb-corner-gifts-overlay';
    d.style.backgroundImage = 'url("' + R.asset('newui/background/bg_createrole.jpg') + '")';
    const layer = document.createElement('div');
    layer.className = 'csb-corner-gifts-csb';
    d.appendChild(layer);
    scene.appendChild(d);
    const close = () => d.remove();
    const main = await R.mount(layer, 'createRole/CreatingCornerGifts', {
      embed: true, offsetX: 320, offsetY: 480, // 原版 CreatingCornerGifts:ctor setPosition(display.cx, display.cy)
      onClick: (n) => { if (n.name === 'Button_close' || n.name === 'Button_exit') close(); }
    });
    const text1 = main.querySelector('[data-csb-name="Image_text1"]');
    if (text1) text1.innerHTML = '<img src="' + R.asset('newui/text/system/txt_sys_activity_gmtext01.png') + '" style="width:100%;height:100%;object-fit:contain">';
    const npc = main.querySelector('[data-csb-name="Node_npc"]');
    if (npc) {
      npc.innerHTML = '<div class="csb-gifts-npc" style="background-image:url(\'' + R.asset('newui/common/frame/img_frame_05bg.png') + '\')">' +
        '<img src="' + R.asset('icon/knight/136101.png') + '">' +
        '<div class="frame-over" style="background-image:url(\'' + R.asset('newui/common/frame/img_frame_05.png') + '\')"></div></div>';
    }
    const dropCon = main.querySelector('[data-csb-name="Panel_icon_content"]');
    if (dropCon) {
      dropCon.innerHTML = '';
      gifts.forEach((g) => {
        const cell = document.createElement('div');
        cell.className = 'csb-gift-item';
        cell.title = g.name;
        cell.innerHTML = '<img src="' + g.icon + '" alt="' + esc(g.name) + '"><span>' +
          (g.count >= 10000 ? (g.count / 10000) + '万' : g.count) + '</span>';
        dropCon.appendChild(cell);
      });
    }
    const cta = main.querySelector('[data-csb-name="ProjectNode_recharge"]');
    if (cta) {
      cta.classList.add('csb-clickable');
      cta.style.cursor = 'pointer';
      cta.style.bottom = '-105px'; // 原版按钮中心 (307,-40) 向下移出奖励行，避免遮挡数量
      cta.innerHTML = '<button class="csb-gift-confirm">确 定</button>';
      cta.addEventListener('click', () => {
        if (ctx && ctx.onClaimGifts) ctx.onClaimGifts(gifts);
        close();
      });
    }
  }

  window.CSBScenes = { login, create, city, heroes, openHandbook, openKnightPopup, chapters, handbook, openHeroBag, openHeroDetail, openCreatingCornerGifts, showCreatedNotice };
})();
