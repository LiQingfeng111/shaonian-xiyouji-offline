/* 原版 CSB 场景合成层
 * 按原版 Lua 场景脚本的组合顺序：背景图 + Logo + CSB 层，并与离线业务回调绑定
 */
(function () {
  'use strict';
  const R = window.CSBRender;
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
    const s = shell('assets/newui/background/bg_createrole.jpg');
    s.root.appendChild(logo('assets/newui/text/system/txt_sys_activity_bonusrain05a.png', 0, 1.2));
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
    const input = document.createElement('input');
    input.className = 'csb-rolename';
    input.maxLength = 6;
    input.placeholder = '请输入角色名';
    input.value = ctx.name || '少年侠客';
    s.root.appendChild(input);
    s.root.input = input;
    s.root.setGender = (g) => {
      if (male) male.style.opacity = g === 'male' ? '1' : '.49';
      if (female) female.style.opacity = g === 'female' ? '1' : '.49';
    };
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
  }

  window.CSBScenes = { login, create, city };
})();
