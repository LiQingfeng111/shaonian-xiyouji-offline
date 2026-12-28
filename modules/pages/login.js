/* 01 登录页 —— 按 app/scenes/login/LoginScene.luac 逐层还原
 * _initUI: _addBgImage -> _addLoginEffects -> _addLogo -> _addVersion -> _addRecordNumber
 * ZORDER: SPINE=200, EFFECT=300, LOGO=400, VERSION=500, DEBUG=1000
 * _showLogin: LoginLayer.csb（btn_user / btn_server / Button_enter / 协议文本）
 */
(function () {
  'use strict';
  const M = window.Modules;
  const R = window.CSBRender;
  const DISPLAY_W = 640, DISPLAY_H = 960;

  M.register('login', {
    title: '登录',
    csb: 'login/LoginLayer',
    async render(root, ctx) {
      const s = M.shell('assets/newui/background/bg_login11.jpg');
      // LoginConfig.bgImages 默认 "bg_login11"，UpdateNodeHelper.updateCommonBackgroundImg(alignType=CENTER)
      s.bg.style.backgroundSize = '640px 1400px';
      s.bg.style.backgroundPosition = 'center center';
      s.bg.style.backgroundRepeat = 'no-repeat';
      s.dataset.loginScene = 'LoginScene';
      s.setAttribute('data-login-scene', 'LoginScene');
      root.innerHTML = '';
      root.appendChild(s);

      // _addLoginEffects(): LoginConfig.knightImages["1"] 990004/990001/990002/990003
      // 990001/990002/990003 的 ui_character_spine = 138001/139001/140001，
      // character_performance[138001|139001|140001] 有基础包真实全身立绘 138101/139101/140101
      // （与模拟器实机登录 bg 中 3 位角色逐一对应）；990004 无全身立绘，不拿头像或他人立绘冒充。
      const cast = document.createElement('div');
      cast.className = 'csb-login-cast';
      cast.innerHTML =
        '<img class="csb-login-hero hero-left" src="assets/images/knight/139101.png" alt="">' +
        '<img class="csb-login-hero hero-right" src="assets/images/knight/138101.png" alt="">' +
        '<img class="csb-login-hero hero-mid" src="assets/images/knight/140101.png" alt="">';
      s.appendChild(cast);

      // _addLogo(): logoLogin = login/login_log.png, scale=1.1, myoffy=50, offSetY=0 (960/640=1.5)
      // position(display.cx, display.top - h/2*scale - offSetY - myoffy) => CSS top=50px
      const logo = document.createElement('img');
      logo.className = 'csb-logo csb-login-logo';
      logo.src = 'assets/newui/login/login_log.png';
      logo.style.top = '50px';
      logo.style.transform = 'translateX(-50%) scale(1.1)';
      logo.style.transformOrigin = '50% 0';
      s.appendChild(logo);

      // _addVersion / _addRecordNumber：原版按 display.height-10-xx 锚点(0,1)定位
      const meta = document.createElement('div');
      meta.className = 'csb-login-meta';
      meta.innerHTML =
        '<div class="csb-login-version">v8.8.01 - 8.8.01</div>' +
        '<div class="csb-login-record1">APP备案号：\n黔ICP备2024032791号-36A</div>' +
        '<div class="csb-login-record2">出版物号:ISBN 978-7-89988-665-6   软著登记号:2016SR035468\n' +
        '审批文号:新广出审[2016]648号         来文文号:沪新出科数[2016]354号\n' +
        '著作权人:上海驰游信息技术有限公司  出版单位:上海游族信息技术有限公司\n' +
        '运营单位:上海游族信息技术有限公司</div>' +
        '<a class="csb-login-beian" href="https://beian.miit.gov.cn" target="_blank" rel="noopener">beian.miit.gov.cn</a>';
      s.appendChild(meta);

      const info = document.createElement('div');
      info.className = 'csb-offline-note';
      info.innerHTML = ctx.info || '';
      s.appendChild(info);

      await R.mount(s.layers, 'login/LoginLayer', {
        textByPath: {
          'Layer/btn_user/label_user': ctx.userLabel || '离线单机',
          'Layer/btn_server/label_server': ctx.serverLabel || '单机服'
        },
        onClick: (n) => {
          if (n.path === 'Layer/Button_enter') ctx.onEnter && ctx.onEnter();
          else if (n.path === 'Layer/btn_user' || n.path === 'Layer/btn_server') ctx.onServer && ctx.onServer();
        }
      });
      const agree = s.querySelector('[data-csb-path="Layer/Node_agree/label_agree"]');
      if (agree) { agree.style.cursor = 'pointer'; agree.addEventListener('click', () => ctx.onAgreement && ctx.onAgreement()); }
      const privacy = s.querySelector('[data-csb-path="Layer/Node_agree/label_agree_privacy"]');
      if (privacy) { privacy.style.cursor = 'pointer'; privacy.addEventListener('click', () => ctx.onPrivacy && ctx.onPrivacy()); }

      // 原版 LoginScene:_showAdvice 首次进入健康忠告（0.5s 淡入 + 1s 停留后移除）
      if (ctx.showAdvice !== false && !localStorage.getItem('shaonian_advice_seen_v1')) {
        localStorage.setItem('shaonian_advice_seen_v1', '1');
        const adviceHost = document.createElement('div');
        s.appendChild(adviceHost);
        const advice = await R.mount(adviceHost, 'login/LoginAdviceLayer', { embed: false });
        advice.classList.add('csb-advice-layer');
        advice.style.zIndex = '100';
        advice.style.opacity = '0';
        advice.style.transition = 'opacity .5s';
        advice.style.cursor = 'pointer';
        const setText = (nm, txt) => {
          const t = advice.querySelector('[data-csb-name="' + nm + '"] .csb-text');
          if (t) t.textContent = txt;
        };
        setText('Text_title', '健康忠告');
        setText('Text_profile_title', '游戏资质信息');
        setText('Text_profile', '软件名称：驰游《少年西游记》移动网络游戏V2.0\n' +
          '著作权人：上海驰游信息技术有限公司\n出版服务单位：上海游族信息技术有限公司\n' +
          '批准文号：新广出审[2016]648号\n出版物号：ISBN978-7-89988-665-6\n' +
          '登记号：2016SR035468\n著作权证书号：软著登字第1214085号\n' +
          '备案文号：文网游备字[2016]M-RPG3519号\n文网文号：沪网文[2015]0819-219\n' +
          'APP备案号：黔ICP备2024032791号-36A');
        const hide = () => advice.remove();
        advice.addEventListener('click', hide);
        requestAnimationFrame(() => { advice.style.opacity = '1'; });
        setTimeout(hide, 1600);
      }
      return s;
    }
  });
})();
