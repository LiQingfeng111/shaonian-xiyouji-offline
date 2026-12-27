/* 原版 SpookyAppearPanel:_showBossAppearAni BOSS 现身演出
 * 证据：app/scenes/spooky/SpookyAppearPanel.luac:92-190
 * 图层与注入节点严格按原版 effectFunction 对应：
 *   boss_appear -> KnightImg(boss res_id)
 *   warning_effect1 -> EffectNode("effect_boss_caution_1")
 *   warning_effect2/3 -> EffectNode("effect_boss_caution_2")
 *   boss_word -> EffectMovingNode("moving_boss_show") + txt_sys_spooky_01.png
 *   show_dialog -> img_com_dialogbox.png + bubble_info.content
 *   black_bg / black_bg_up / black_bg_down -> 空节点
 * 此演出属「惊魂现世」活动，不套用到主线战斗（避免错误入口映射）。
 */
(function (global) {
  'use strict';

  function el(tag, cls, style) {
    const d = document.createElement(tag);
    if (cls) d.className = cls;
    if (style) d.style.cssText = style;
    return d;
  }

  function mount(container, opts) {
    const o = opts || {};
    const root = el('div', 'csb-boss-appear',
      'position:absolute;left:320px;bottom:480px;width:0;height:0;overflow:visible;z-index:70;pointer-events:none;');
    const boss = el('div', 'csb-boss-appear-figure',
      'position:absolute;left:-70px;bottom:50px;width:250px;height:250px;transform-origin:50% 0;transform:scale(1.3);');
    const sh = el('div', 'csb-boss-shadow',
      'position:absolute;left:20px;bottom:-16px;width:210px;height:60px;' +
      'background:url("assets/battle/shadow/shadow.png") center/100% 100% no-repeat;');
    boss.appendChild(sh);
    if (o.fullpic) {
      const im = el('img', 'fullpic', 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;');
      im.src = o.fullpic;
      boss.appendChild(im);
    } else if (o.icon) {
      const q = Math.min(13, Math.max(1, Number(o.color) || 5));
      const qp = q < 10 ? '0' + q : q;
      const frame = el('div', 'csb-boss-frame',
        'position:absolute;left:34px;top:34px;width:182px;height:182px;' +
        'background:url("assets/newui/common/frame/img_frame_0' + qp + 'bg.png") center/100% 100% no-repeat;');
      const im = el('img', 'hero-icon', 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;');
      im.src = o.icon;
      const over = el('div', 'frame-over',
        'position:absolute;inset:0;background:url("assets/newui/common/frame/img_frame_0' + qp + '.png") center/100% 100% no-repeat;');
      frame.appendChild(im); frame.appendChild(over);
      boss.appendChild(frame);
    }

    const wordImg = 'assets/newui/text/system/txt_sys_spooky_01.png';
    const mp = global.MovingPlayer.create('moving_boss_caution', {
      createNode(key) {
        if (key === 'boss_appear') return boss;
        if (key === 'warning_effect1') return global.EffectPlayer.create('effect_boss_caution_1', { zIndex: 0 }).el;
        if (key === 'warning_effect2' || key === 'warning_effect3') {
          return global.EffectPlayer.create('effect_boss_caution_2', { zIndex: 0 }).el;
        }
        if (key === 'boss_word') {
          const inner = global.MovingPlayer.create('moving_boss_show', {
            nodes: {
              boss_word1: Object.assign(el('img'), { src: wordImg }),
              boss_word2: Object.assign(el('img'), { src: wordImg }),
              boss_word3: Object.assign(el('img'), { src: wordImg }),
              boss_word4: Object.assign(el('img'), { src: wordImg }),
            }
          });
          return inner.el;
        }
        if (key === 'show_dialog') {
          const box = el('div', 'csb-boss-dialog', 'position:relative;width:360px;height:140px;');
          const bg = el('img', '', 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;');
          bg.src = 'assets/newui/common/img_com_dialogbox.png';
          box.appendChild(bg);
          const txt = el('div', 'csb-boss-dialog-txt',
            'position:absolute;left:18%;top:22%;width:64%;height:56%;display:flex;align-items:center;' +
            'justify-content:center;text-align:center;font-size:20px;line-height:1.45;color:#ffe9a0;text-shadow:0 2px 4px #000;');
          txt.textContent = o.bubble || '我一定能主宰西游世界！';
          box.appendChild(txt);
          return box;
        }
        return el('div', 'csb-boss-empty', 'position:absolute;left:0;bottom:0;width:0;height:0;');
      },
      onEvent(ev) {
        if (ev === 'show_buttons' && o.onShowButtons) o.onShowButtons();
      }
    });
    root.appendChild(mp.el);
    container.appendChild(root);
    const done = mp.loadPromise.then(() => {
      mp.play();
      return mp;
    });
    return {
      el: root, moving: mp,
      destroy() { mp.destroy(); if (root.parentNode) root.parentNode.removeChild(root); },
      ready: done,
    };
  }

  global.BossAppear = { mount };
})(window);
