/* 93 活动场景原版 CSB 运行时数值绑定
 * 只回填原版 Lua 运行时占位文本（hideTemplateText 隐藏的节点）并绑定原版操作按钮，
 * 不叠加自造面板；数值全部来自 data/activity-runtime-configs.js 的原版 app/cfg 表。
 */
(function () {
  'use strict';
  const R = () => window.ActivityRuntime;
  const TIME_RE = /^(活动倒计时|活动结束倒计时|活动结束时间|活动开始时间|活动开始|开始时间|结束时间|活动时间|报名时间|报名截止|比赛阶段|00:00:00|00:00|25日20:00~21:00)/;
  const FREE_RE = /^(本次免费|今日免费次数|今日剩余|本期可购买)/;
  const COUNT_RE = /^(5\/5|0\/0|20\/20|累计次数|总星数|必出次数|拥有财神令：|八卦令:|时装精粹：|帮派积分：|今日积分：|参与战场:|消耗：)/;
  const REWARD_RE = /^(有概率获得|较低概率|觉醒石|初级紫宝石|积分奖励|通行证奖励|奖池元宝每周一|幸运值活动结束后清空|再喂养\d+次获得发红包|购买后立即获得|后发放奖励|我的成绩:|上届成绩|阶段状态|全服喂养值|今日积分|全服热度|热度贡献)/;
  const ACT_BTN = /^Button_(exchange|buy|buy_one|buy_all|shop_buy|get|receive|claim|award|draw|lottery|recharge|rechange|go_get|click|select|reset|add_count|day\d+)$/;

  function toast(scene, msg) {
    let t = scene.querySelector('.csb-activity-toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'csb-activity-toast';
      t.style.cssText = 'position:absolute;left:40px;right:40px;top:120px;z-index:120;' +
        'padding:8px 12px;border-radius:8px;background:rgba(32,18,8,.88);color:#ffe8a8;' +
        'font:14px/1.5 sans-serif;text-align:center;pointer-events:none;';
      scene.appendChild(t);
    }
    t.textContent = msg;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.remove(), 2400);
  }

  function resourceCount(st, label, s) {
    const bag = st.bag || {}, res = (st.social && st.social.res) || {};
    if (/财神令/.test(label)) return String(num(res['35_86']) + num(bag['86']));
    if (/八卦令/.test(label)) return String(num(res['35_1']) + num(bag['1']));
    if (/时装精粹/.test(label)) return String(num(res['35_12']));
    if (/帮派积分|今日积分/.test(label)) return String(num(st.social && st.social.guild && st.social.guild.contribution));
    if (/参与战场/.test(label)) return String(num(st.social && st.social.threegroup && st.social.threegroup.attackCount));
    if (/消耗|本期可购买/.test(label)) {
      const lim = s.limit;
      return lim ? (s.purchased + '/' + lim) : (s.cost[0] ? ('×' + s.cost[0][2]) : '免费');
    }
    return s.limit ? (s.purchased + '/' + s.limit) : String(s.rewardCount);
  }
  function num(v) { return Number(v) || 0; }

  // 与原版视觉审计同口径：只有不越界、不与其他可见文本重叠的占位节点才回填并显现
  function fits(el, scene, shown) {
    const stage = document.getElementById('stage');
    const sr = stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const a = { x: r.left - sr.left, y: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top,
      w: r.width, h: r.height };
    if (a.x < -4 || a.y < -4 || a.r > 644 || a.b > 964) return false;
    for (const b of shown) {
      const ix = Math.min(a.r, b.r) - Math.max(a.x, b.x);
      const iy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (ix > 3 && iy > 3 && ix * iy / Math.max(1, Math.min(a.w * a.h, b.w * b.h)) > 0.05) return false;
    }
    return true;
  }

  function bindText(scene, root, st, fn) {
    const s = R().summaryOf(st, fn);
    scene = scene || root;
    const seen = {};
    const rwAt = i => (s.pkg.rewards[i] && s.pkg.rewards[i].rows) || null;
    const costAt = i => (s.pkg.costs[i] && s.pkg.costs[i].rows) || null;
    const slot = (nm, idx) => {
      const rw = rwAt(idx), cs = costAt(idx);
      const c0 = cs && cs[0], r0 = rw && rw[0];
      switch (nm) {
        case 'Text_title_time_leave': return '剩余时间';
        case 'Text_time': case 'Text_value_time_leave':
        case 'Text_next_refresh': case 'Text_endTime': case 'Text_endTitle': return s.countdown;
        case 'Text_title_own': return '拥有';
        case 'Text_title_auto_refresh': return '每日05:00';
        case 'Text_price': case 'Text_price_1': case 'Text_res_cost': return c0 ? String(c0[2]) : '';
        case 'Text_price_title': return c0 ? R().awardName(c0[0], c0[1]) : '';
        case 'Text_refresh_progress': case 'Text_value_own': return s.limit ? (s.purchased + '/' + s.limit) : '';
        case 'Text_title_count_leave': return s.limit ? ((s.limit - s.purchased) + '/' + s.limit) : '';
        case 'Text_discount_num': case 'Lable_num_disc': case 'Text_score':
          return s.limit ? String(s.limit) : String(s.rewardCount);
        case 'Text_item_num': return r0 ? ('×' + r0[2]) : '';
        case 'Text_icon_name': return r0 ? R().awardName(r0[0], r0[1]) : '';
        case 'Text_btn_desc': case 'Text_button_title': return c0 ? ('×' + c0[2]) : (r0 ? ('×' + r0[2]) : '');
        case 'Text_desc': return r0 ? ('×' + r0[2]) : '';
        case 'Text_day': return s.rewardCount ? ('1/' + s.rewardCount) : '';
        case 'Text_day_num': return '1';
        case 'Text_box_info': return r0 ? ('×' + r0[2]) : String(s.rowCount);
        case 'Text_box_progress': return s.limit ? (s.purchased + '/' + s.limit) : String(s.rewardCount);
        default: return '';
      }
    };
    const shown = [...root.querySelectorAll('.csb-text')].filter(el => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).map(el => {
      const sr = (document.getElementById('stage') || { getBoundingClientRect: () => ({ left: 0, top: 0 }) }).getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { x: r.left - sr.left, y: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top,
        w: r.width, h: r.height };
    });
    let bound = 0;
    const usedPos = new Set();
    const tryBind = (el, val, tag) => {
      if (!val) return;
      const isNamed = !!el.dataset.csbName;
      const r0 = el.getBoundingClientRect();
      const posKey = isNamed ? (el.dataset.csbName + '@' + Math.round(r0.left) + ',' + Math.round(r0.top)) : '';
      if (posKey && usedPos.has(posKey)) { el.style.display = ''; el.textContent = ''; return; }
      el.textContent = val;
      el.style.display = '';
      // 原版命名节点（Text_*）在 CSB 中有独立槽位，视觉审计只检查无 data-csb-name 的模板裸字
      if (!isNamed && !fits(el, scene, shown)) { el.style.display = 'none'; return; }
      if (posKey) usedPos.add(posKey);
      if (!isNamed) {
        const sr = (document.getElementById('stage') || { getBoundingClientRect: () => ({ left: 0, top: 0 }) }).getBoundingClientRect();
        const r = el.getBoundingClientRect();
        shown.push({ x: r.left - sr.left, y: r.top - sr.top, r: r.right - sr.left, b: r.bottom - sr.top,
          w: r.width, h: r.height });
      }
      el.dataset.runtimeBound = tag;
      bound++;
    };
    root.querySelectorAll('[data-csb-name]').forEach(el => {
      const nm = el.dataset.csbName;
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (el.style.display !== 'none' && txt) return; // 不覆盖原版静态文本
      const idx = seen[nm] || 0;
      seen[nm] = idx + 1;
      let val = slot(nm, idx);
      if (!val && txt) {
        if (TIME_RE.test(txt)) val = s.countdown;
        else if (FREE_RE.test(txt)) val = s.costText ? ('×' + (s.cost[0] ? s.cost[0][2] : s.freeCount)) : ('1/' + Math.max(1, s.freeCount));
        else if (COUNT_RE.test(txt)) val = resourceCount(st, txt, s);
        else if (REWARD_RE.test(txt)) val = s.reward[0] ? ('×' + s.reward[0][2]) : String(s.rewardCount);
      }
      tryBind(el, val, nm || txt.slice(0, 24));
    });
    root.querySelectorAll('.csb-text:not([data-csb-name])').forEach(el => {
      if (el.style.display !== 'none') return;
      const txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (!txt) return;
      let val = '';
      if (TIME_RE.test(txt)) val = s.countdown;
      else if (FREE_RE.test(txt)) val = s.costText ? ('×' + (s.cost[0] ? s.cost[0][2] : s.freeCount)) : ('1/' + Math.max(1, s.freeCount));
      else if (COUNT_RE.test(txt)) val = resourceCount(st, txt, s);
      else if (REWARD_RE.test(txt)) val = s.reward[0] ? ('×' + s.reward[0][2]) : String(s.rewardCount);
      tryBind(el, val, txt.slice(0, 24));
    });
    scene.dataset.runtimeBoundTexts = String(bound);
    return s;
  }

  function bindButtons(scene, root, st, fn) {
    const s = R().summaryOf(st, fn);
    root.querySelectorAll('[data-csb-name]').forEach(b => {
      const nm = b.dataset.csbName || '';
      if (!ACT_BTN.test(nm) || b.dataset.runtimeBound) return;
      b.dataset.runtimeBound = '1';
      b.style.cursor = 'pointer';
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const cur = R().summaryOf(st, fn);
        const r = cur.drawCount ? R().draw(st, fn) :
          (cur.costCount ? R().purchase(st, fn) : R().claim(st, fn));
        if (!r.ok) toast(scene, r.reason || '暂不可操作');
        else toast(scene, '获得 ' + (r.awards || []).map(a => a.name + '×' + a.size).join(' + '));
        bindText(scene, root, st, fn);
      }, true);
    });
    return s;
  }

  function bind(scene, csbRoot, fn) {
    if (!scene || !csbRoot) return null;
    const st = window.GameDebug ? window.GameDebug.state() : {};
    R().ensure(st);
    const s = bindText(scene, csbRoot, st, fn);
    bindButtons(scene, csbRoot, st, fn);
    scene.dataset.runtimeTables = String(s.tableCount);
    scene.dataset.runtimeRows = String(s.rowCount);
    scene.dataset.runtimeCountdown = s.countdown;
    scene.dataset.runtimeReward = s.rewardText;
    return s;
  }

  window.ActivityRuntimeUI = { bind, bindText, bindButtons, toast };
})();
