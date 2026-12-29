/* 惊魂现世 · BOSS 现身演出（app/scenes/spooky/SpookyAppearPanel.luac）
 * 原版 moving_boss_caution + moving_boss_show 的真实归属模块，不套用到主线战斗。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const R = window.CSBRender;

  M.register('spooky-appear', {
    title: '惊魂现世 · BOSS 现身',
    csb: 'spooky/SpookyAppearPanel',
    async render(root, ctx) {
      const s = M.shell('assets/newui/background/bg_boss01.jpg');
      s.dataset.spookyAppear = 'SpookyAppearPanel';
      root.innerHTML = '';
      root.appendChild(s);
      // 原版 _onAnimationEvent("show_buttons") 前两个按钮默认隐藏
      await R.mount(s.layers, 'spooky/SpookyAppearPanel', {
        embed: true,
        hideByPath: ['Layer/Panel_container/Button_later', 'Layer/Panel_container/Button_goto']
      });

      // 取原版 monster_info 中真实关卡 BOSS 形象（基础包无怪物立绘，保留真实头像 + 品质框）
      const D = window.GAME_DATA || {};
      const perf = D.perf || {};
      const flat = [].concat(...Object.values(D.stage_enemies || {}));
      const boss = flat.find(e => e.c >= 5 && e.n === '孙悟空' && e.i) ||
        flat.find(e => e.c >= 5 && e.i) || null;
      const icon = boss ? boss.i : '';
      const fullpic = boss ? (perf[String(boss.res)] || {}).fullpic || '' : '';
      const color = boss ? boss.c : 5;
      const name = boss ? boss.n : '妖王';

      const caption = document.createElement('div');
      caption.className = 'csb-spooky-caption';
      caption.innerHTML = '<b>' + name + '</b> · 原版 SpookyAppearPanel:_showBossAppearAni' +
        '<small>moving_boss_caution + moving_boss_show + effect_boss_caution_1/2 + txt_sys_spooky_01.png</small>';
      s.appendChild(caption);

      if (window.BossAppear) {
        const replay = document.createElement('button');
        replay.className = 'csb-spooky-replay';
        replay.textContent = '重播原版演出';
        s.appendChild(replay);
        let cur = null;
        const play = () => {
          if (cur) cur.destroy();
          cur = BossAppear.mount(s.layers, {
            fullpic,
            icon,
            color,
            bubble: '我一定能主宰西游世界！',
          });
        };
        replay.addEventListener('click', play);
        play();
      }
      return s;
    }
  });
})();
