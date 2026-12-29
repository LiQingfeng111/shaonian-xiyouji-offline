/* 原版战斗飘字/连击/技能名渲染器
 * 依据：app/scenes/battle/entry/{DamageEntry,AngerChangeEntry,ComboEntry,SkillNameEntry}.luac
 *      app/ui/number/CustomNumber.luac + newui/text/battle/num_battle_*.plist
 * 使用 EffectEngine.parsePlist / cropFrame 精确裁切 Cocos 位图数字帧（含 rotated/offset）。
 */
(function (global) {
  'use strict';
  const E = global.EffectEngine;
  if (!E) throw new Error('effect-engine.js must be loaded first');
  const BASE = 'assets/newui/text/battle/';
  const FONTS = ['num_battle_hit', 'num_battle_crit', 'num_battle_heal', 'num_battle_carom', 'num_battle_magic'];
  const cache = new Map();
  const loaded = new Map();
  const glyphCache = new Map();

  function loadFont(name) {
    if (cache.has(name)) return cache.get(name);
    const p = Promise.all([
      fetch(BASE + name + '.plist').then(r => { if (!r.ok) throw new Error('plist'); return r.text(); }),
      fetch(BASE + name + '.png').then(r => { if (!r.ok) throw new Error('png'); return r.blob(); }),
    ]).then(([xml, blob]) => new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const plist = E.parsePlist(xml);
        const glyphs = {};
        Object.keys(plist.frames).forEach(k => {
          const m = /_([\+\-%0-9a-z]+)\.png$/.exec(k);
          if (m) glyphs[m[1]] = E.cropFrame(im, plist.frames[k]);
        });
        loaded.set(name, Object.keys(glyphs).length);
        glyphCache.set(name, glyphs);
        resolve({ name, glyphs });
      };
      im.onerror = () => { loaded.set(name, 0); reject(new Error('atlas')); };
      im.src = URL.createObjectURL(blob);
    })).catch(() => { loaded.set(name, 0); return { name, glyphs: {} }; });
    cache.set(name, p);
    return p;
  }

  function ready() {
    return Promise.all(FONTS.map(loadFont));
  }

  function numberEl(fontName, value) {
    const glyphs = glyphCache.get(fontName) || {};
    const s = String(value);
    const el = document.createElement('div');
    el.className = 'battle-bmp-num';
    el.dataset.font = fontName;
    for (const ch of s) {
      const src = glyphs[ch] || glyphs[String(Number(ch))] || '';
      if (src) {
        const im = document.createElement('img');
        im.src = src;
        im.alt = ch;
        el.appendChild(im);
      } else {
        const span = document.createElement('span');
        span.textContent = ch;
        el.appendChild(span);
      }
    }
    return el;
  }

  // DamageEntry:ctor -> _node 位于角色世界坐标 (0,230)
  function floatDamage(host, x, y, value, opts) {
    if (!host) return null;
    const o = opts || {};
    const font = o.font || (value > 0 ? 'num_battle_heal' : (o.crit ? 'num_battle_crit' : (o.magic ? 'num_battle_magic' : 'num_battle_hit')));
    const box = document.createElement('div');
    box.className = 'battle-float ' + (o.cls || '');
    box.dataset.vfx = 'damage';
    box.dataset.font = font;
    box.style.left = x + 'px';
    box.style.bottom = y + 'px';
    box.appendChild(numberEl(font, value > 0 ? '+' + value : value));
    // 原版 DamageEntryHelper.isShowBuff / buff_01baoji.png 暴击标签
    if (o.crit) {
      const crit = document.createElement('img');
      crit.className = 'battle-float-tag';
      crit.src = BASE + 'buff_01baoji.png';
      crit.alt = '暴击';
      box.appendChild(crit);
    }
    host.appendChild(box);
    setTimeout(() => box.remove(), 1000);
    return box;
  }

  // AngerChangeEntry:ctor -> 角色世界坐标 (0,230)，shuxing_lv_02nuqi / shuxing_hong_02nuqi
  function floatAnger(host, x, y, delta) {
    if (!host || !delta) return null;
    const box = document.createElement('div');
    box.className = 'battle-float battle-float-anger';
    box.dataset.vfx = 'anger';
    box.style.left = x + 'px';
    box.style.bottom = y + 'px';
    const tag = document.createElement('img');
    tag.className = 'battle-anger-tag';
    tag.src = BASE + (delta > 0 ? 'shuxing_lv_02nuqi.png' : 'shuxing_hong_02nuqi.png');
    tag.alt = '怒气';
    box.appendChild(tag);
    box.appendChild(numberEl(delta > 0 ? 'num_battle_heal' : 'num_battle_hit', delta > 0 ? '+' + delta : delta));
    host.appendChild(box);
    setTimeout(() => box.remove(), 1000);
    return box;
  }

  // ComboEntry:ctor -> (display.width - 110, display.height/2 + 60) = (530, 540)
  function showCombo(host, count) {
    if (!host || count < 2) return null;
    let box = host.querySelector('.battle-combo');
    if (!box) {
      box = document.createElement('div');
      box.className = 'battle-combo';
      box.dataset.vfx = 'combo';
      box.style.left = '530px';
      box.style.bottom = '540px';
      const txt = document.createElement('img');
      txt.className = 'battle-combo-label';
      txt.src = BASE + 'battle_lianji.png';
      txt.alt = '连击';
      box.appendChild(txt);
      const num = document.createElement('div');
      num.className = 'battle-combo-num';
      box.appendChild(num);
      host.appendChild(box);
    }
    const num = box.querySelector('.battle-combo-num');
    num.innerHTML = '';
    num.appendChild(numberEl('num_battle_carom', String(count)));
    box.classList.remove('pop');
    void box.offsetWidth;
    box.classList.add('pop');
    clearTimeout(box._timer);
    box._timer = setTimeout(() => box.remove(), 1400);
    return box;
  }

  // SkillNameEntry:ctor -> (display.cx, display.cy) = (320, 480)
  // 前缀技能图 90000=法宝· / 91000=无双· / 90046=神兽·（newui/text/skill/）
  function showSkillName(host, name, prefixId) {
    if (!host || !name) return null;
    const box = document.createElement('div');
    box.className = 'battle-skill-name';
    box.dataset.vfx = 'skill-name';
    box.style.left = '320px';
    box.style.bottom = '480px';
    if (prefixId) {
      const pre = document.createElement('img');
      pre.className = 'battle-skill-prefix';
      pre.src = 'assets/newui/text/skill/' + prefixId + '.png';
      pre.alt = '';
      box.appendChild(pre);
    }
    const txt = document.createElement('span');
    txt.className = 'battle-skill-text';
    txt.textContent = name;
    box.appendChild(txt);
    host.appendChild(box);
    setTimeout(() => box.remove(), 1150);
    return box;
  }

  function stats() { return Object.fromEntries(loaded); }

  global.BattleVFX = { ready, loadFont, numberEl, floatDamage, floatAnger, showCombo, showSkillName, stats };
})(window);
