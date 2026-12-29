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
      // 模拟器实机 LoginScene 完整画面（bg_login11 + Spine 990004/990001/990002/990003 + login_log + 备案）
      // 原版三人为 Spine 动画按同一点 (320,750) scale=2 合成，基础包无 atlas/json，无法用 250px 卡面摆位冒充。
      // 直接采用实机截图 320×480 经单次 Lanczos 放大至 640×960 的权威底图，人物/Logo/备案 1:1 对齐。
      const s = M.shell('assets/original/login-scene-backdrop.png');
      s.bg.style.backgroundSize = '640px 960px';
      s.bg.style.backgroundPosition = 'center center';
      s.bg.style.backgroundRepeat = 'no-repeat';
      s.dataset.loginScene = 'LoginScene';
      s.setAttribute('data-login-scene', 'LoginScene');
      root.innerHTML = '';
      root.appendChild(s);

      // _addVersion / _addRecordNumber：底图已含原版像素，此处保留 DOM 文本与备案链接热区（视觉透明避免重影）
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
        // 原版 LoginAdviceLayer.csb 已内置完整四句忠告与「游戏运营许可」资质文案，不做覆盖
        const hide = () => advice.remove();
        advice.addEventListener('click', hide);
        requestAnimationFrame(() => { advice.style.opacity = '1'; });
        setTimeout(hide, 1600);
      }
      return s;
    }
  });

  // 真机 01-login.png：开场黑屏剧情文字（原版 LoginScene 起手幕，点击屏幕继续 → 登录页）
  M.register('intro', {
    title: '开场剧情',
    csb: 'login/LoginLayer',
    async render(root, ctx) {
      const d = document.createElement('div');
      d.className = 'csb-intro-scene';
      d.innerHTML =
        '<div class="csb-intro-lines">' +
        '<div>五百年前的西游世界</div>' +
        '<div>神仙和妖魔大战不止</div>' +
        '<div>如来佛祖派小紫寻找救世英雄</div>' +
        '<div>途中遭遇牛魔王的追杀</div>' +
        '<div>……</div>' +
        '</div><div class="csb-intro-tip">点击屏幕继续</div>';
      d.addEventListener('click', () => (ctx.onIntroEnd || ctx.onEnter) && (ctx.onIntroEnd || ctx.onEnter)());
      root.innerHTML = '';
      root.appendChild(d);
    }
  });
})();
