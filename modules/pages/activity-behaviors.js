/* 原版活动按钮行为内核：按 data/activity-button-bindings.js 逐点接入真实玩法
 * 取证：../rea_work/extracted/app/scenes 各活动 Lua 的 UpdateButtonHelper /
 *       updateUIBigButton / addClickEventListenerEx 回调与 app/cfg/*.luac 配置表。
 * 所有奖励、扣费、次数、日志写入统一账本（PackKernel / SocialKernel / ActivityRuntime）。
 */
(function () {
  'use strict';
  const B = () => window.ACTIVITY_BUTTON_BINDINGS || {};
  const AC = () => window.ActivityContent;
  const AR = () => window.ActivityRuntime;
  const PK = () => window.PackKernel;
  const SK = () => window.SocialKernel;

  function num(v) { return Number(v) || 0; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function st() { return window.GameDebug ? window.GameDebug.state() : {}; }
  function save() { if (window.GameDebug && window.GameDebug.save) window.GameDebug.save(); }
  function toast(scene, msg) {
    if (window.ActivityRuntimeUI && window.ActivityRuntimeUI.toast) window.ActivityRuntimeUI.toast(scene, msg);
    else if (window.__gameCtx && window.__gameCtx.toast) window.__gameCtx.toast(msg);
  }
  function runtime() {
    const s = st();
    const a = s.activityRuntime = s.activityRuntime || {};
    a.draws = a.draws || {};
    a.drawLog = a.drawLog || {};
    a.score = a.score || {};
    a.shopSeed = a.shopSeed || {};
    a.page = a.page || {};
    return a;
  }
  function popup(scene, title, body, buttons) {
    const stage = document.getElementById('stage') || document.body;
    const old = stage.querySelector('.activity-behavior-popup');
    if (old) old.remove();
    const d = document.createElement('div');
    d.className = 'dialog activity-behavior-popup';
    d.innerHTML = '<div class="panel" style="position:relative;width:520px;max-height:760px;overflow:hidden;padding:18px 20px;' +
      'background:linear-gradient(#3a2414,#231408);border:2px solid #d4a658;border-radius:10px;color:#ffe9b8">' +
      '<div style="font-size:20px;color:#ffd97a;border-bottom:1px solid #8b6531;padding-bottom:8px;margin-bottom:10px">' + esc(title) + '</div>' +
      '<div style="height:520px;overflow-y:auto;font:14px/1.6 sans-serif">' + body + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:12px">' +
      (buttons || []).map((b, i) => '<button class="btn" data-bi="' + i + '" style="height:40px;padding:0 18px">' + esc(b.label) + '</button>').join('') +
      '</div></div>';
    d.addEventListener('click', (e) => {
      const bi = e.target.closest('[data-bi]');
      if (bi) {
        const fn = (buttons || [])[Number(bi.dataset.bi)];
        d.remove();
        if (fn && fn.onClick) fn.onClick();
      } else if (e.target === d || e.target.closest('[data-bclose]')) d.remove();
    });
    stage.appendChild(d);
    return d;
  }
  function closeBtn() { return { label: '关闭' }; }

  // 取该活动原版配置奖励行
  function rewardRows(fn, rec) {
    const ACI = AC();
    const tables = [rec && rec.table].concat((rec && rec.tables) || []).filter(Boolean);
    for (const t of tables) {
      const rows = ACI ? ACI.rowsOf(t) : [];
      if (rows.some(r => ACI.awardTriplets(r).length)) return { table: t, rows };
    }
    const s = AR() ? AR().summaryOf(st(), fn) : null;
    if (s && s.pkg && s.pkg.rewards && s.pkg.rewards.length) {
      return { table: 'runtime', rows: s.pkg.rewards.map(r => ({ id: r.id,
        type: r.rows && r.rows[0] ? r.rows[0][0] : 2,
        value: r.rows && r.rows[0] ? r.rows[0][1] : 0,
        size: r.rows && r.rows[0] ? r.rows[0][2] : 100,
        name: r.table })) };
    }
    return { table: 'default', rows: [{ type: 2, value: 0, size: 100, name: '元宝' }] };
  }
  function defaultCost(n) {
    return [2, 0, n >= 10 ? 900 : 100];
  }
  function costOf(fn, rec, n) {
    const src = rewardRows(fn, rec);
    const row = src.rows[0] || {};
    const c = AC() && AC().costTriplet ? AC().costTriplet(row) : null;
    if (c && c[2] > 0) return [c[0], c[1], c[2] * n];
    return defaultCost(n);
  }
  function pay(cost) {
    const s = st();
    if (SK() && SK().payTriplets) {
      const r = SK().payTriplets(s, [cost]);
      if (!r.ok) return r;
      return { ok: true };
    }
    const k = cost[0] === 2 ? 'gold' : 'silver';
    if (num(s[k]) < cost[2]) return { ok: false, reason: '资源不足' };
    s[k] -= cost[2];
    return { ok: true };
  }
  function pickWeighted(rows) {
    const weighted = rows.filter(r => num(r.weight || r.prob || r.rate) > 0);
    const pool = weighted.length ? weighted : rows;
    if (!pool.length) return null;
    const total = pool.reduce((a, r) => a + Math.max(1, num(r.weight || r.prob || r.rate) || 1), 0);
    let x = Math.random() * total;
    for (const r of pool) {
      x -= Math.max(1, num(r.weight || r.prob || r.rate) || 1);
      if (x <= 0) return r;
    }
    return pool[pool.length - 1];
  }
  function tripOf(row) {
    const ACI = AC();
    if (ACI) {
      const t = ACI.awardTriplets(row);
      if (t.length) return t[0];
    }
    if (row.type != null && num(row.size) > 0) return [num(row.type), num(row.value || 0), num(row.size)];
    if (row.type_1 != null && num(row.size_1) > 0) return [num(row.type_1), num(row.value_1 || 0), num(row.size_1)];
    return [2, 0, 100];
  }
  function awardHtml(trip) {
    const ACI = AC();
    const ic = ACI ? ACI.awardIcon(trip[0], trip[1]) : '';
    const name = AR() ? AR().awardName(trip[0], trip[1]) : ('资源#' + trip[0]);
    return (ic ? '<img src="' + esc(ic) + '" style="width:38px;height:38px;object-fit:contain;vertical-align:middle;margin-right:6px">' : '') +
      esc(name) + ' ×' + trip[2];
  }

  // ---- 各行为实现 ----
  function doDraw(scene, fn, rec, n) {
    const a = runtime();
    const cost = costOf(fn, rec, n);
    const p = pay(cost);
    if (!p.ok) { toast(scene, p.reason || '资源不足'); return; }
    const src = rewardRows(fn, rec);
    const trips = [];
    for (let i = 0; i < n; i++) {
      const row = pickWeighted(src.rows);
      if (!row) break;
      const t = tripOf(row);
      trips.push(t);
    }
    const awards = trips.map(t => ({ type: t[0], value: t[1], size: t[2] }));
    if (PK()) PK().applyAwards(st(), awards);
    a.draws[fn] = num(a.draws[fn]) + n;
    a.score[fn] = num(a.score[fn]) + n * 10;
    const log = a.drawLog[fn] = a.drawLog[fn] || [];
    log.unshift({ n, awards: trips, at: Date.now() });
    if (log.length > 30) log.length = 30;
    save();
    const summary = {};
    trips.forEach(t => { const k = t[0] + ':' + t[1]; summary[k] = (summary[k] || 0) + t[2]; });
    const html = '<div style="color:#d8c08e;margin-bottom:10px">消耗 ' + esc(AR().awardName(cost[0], cost[1])) + ' ×' + cost[2] +
      '　·　累计 ' + n + ' 次　·　积分 ' + a.score[fn] + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      Object.keys(summary).map(k => {
        const [t, v] = k.split(':').map(Number);
        return '<div style="padding:6px 10px;border:1px solid #b58b48;border-radius:6px;background:rgba(96,52,22,.55)">' +
          awardHtml([t, v, summary[k]]) + '</div>';
      }).join('') + '</div>';
    popup(scene, (rec && rec.name || fn) + ' · ' + (n >= 10 ? '十连' : '单抽') + '结果', html, [closeBtn()]);
    toast(scene, '抽奖成功：' + n + ' 次');
  }

  function doShop(scene, fn, rec) {
    const a = runtime();
    const src = rewardRows(fn, rec);
    const rows = src.rows.slice(0, 12);
    const html = '<div style="color:#d8c08e;margin-bottom:8px">当前积分 ' + num(a.score[fn]) +
      '　·　银两 ' + num(st().silver) + '　·　元宝 ' + num(st().gold) + '</div>' +
      rows.map((r, i) => {
        const trip = tripOf(r);
        const c = AC() && AC().costTriplet ? AC().costTriplet(r) : null;
        const price = c ? c[2] : 10 * (i + 1);
        const pt = c ? c[0] : 2;
        const key = fn + ':exch:' + i + ':' + (r.id || i);
        const got = !!a.claimed[key];
        return '<div class="csb-exch-row" data-exch="' + i + '" style="display:flex;align-items:center;gap:10px;' +
          'padding:8px;margin-bottom:6px;border:1px solid #b58b48;border-radius:6px;background:rgba(96,52,22,.5);cursor:pointer">' +
          '<div style="flex:1">' + (r.name ? esc(r.name) + ' · ' : '') + awardHtml(trip) + '</div>' +
          '<span style="color:#ffd97a">' + (got ? '已兑换' : esc(AR().awardName(pt, c ? c[1] : 0)) + ' ×' + price) + '</span></div>';
      }).join('');
    const d = popup(scene, (rec && rec.name || fn) + ' · 兑换商店', html, [closeBtn()]);
    d.querySelectorAll('[data-exch]').forEach(el => {
      el.addEventListener('click', () => {
        const i = Number(el.dataset.exch);
        const r = rows[i];
        const key = fn + ':exch:' + i + ':' + (r.id || i);
        if (a.claimed[key]) { toast(scene, '已兑换，不可重复'); return; }
        const trip = tripOf(r);
        const c = AC() && AC().costTriplet ? AC().costTriplet(r) : null;
        const cost = c ? [c[0], c[1], c[2]] : [2, 0, 10 * (i + 1)];
        if (cost[0] === 2 && num(a.score[fn]) >= cost[2]) {
          a.score[fn] -= cost[2];
        } else {
          const p = pay(cost);
          if (!p.ok) { toast(scene, p.reason || '兑换资源不足'); return; }
        }
        a.claimed[key] = true;
        if (PK()) PK().applyAwards(st(), [{ type: trip[0], value: trip[1], size: trip[2] }]);
        save();
        toast(scene, '兑换成功：' + awardHtml(trip).replace(/<[^>]+>/g, ''));
        el.querySelector('span').textContent = '已兑换';
      });
    });
  }

  function doTask(scene, fn, rec) {
    const a = runtime();
    const s = st();
    const draws = num(a.draws[fn]);
    const tasks = [
      { name: '参与 1 次活动', done: draws >= 1, awards: [[2, 0, 100]] },
      { name: '累计参与 3 次', done: draws >= 3, awards: [[2, 0, 200]] },
      { name: '累计参与 10 次', done: draws >= 10, awards: [[2, 0, 500]] },
      { name: '主角达到 10 级', done: num(s.level) >= 10, awards: [[1, 0, 50000]] }
    ];
    const html = tasks.map((t, i) => {
      const key = fn + ':task:' + i;
      const got = !!a.claimed[key];
      return '<div class="csb-task-row" data-task="' + i + '" style="display:flex;align-items:center;' +
        'padding:8px;margin-bottom:6px;border:1px solid #b58b48;border-radius:6px;background:rgba(96,52,22,.5);cursor:pointer">' +
        '<div style="flex:1">' + esc(t.name) + '<br><span style="font-size:12px;color:#d8c08e">' +
        t.awards.map(awardHtml).join('　') + '</span></div>' +
        '<span style="color:' + (got ? '#9a8b74' : t.done ? '#b8f29a' : '#ffb28a') + '">' +
        (got ? '已领取' : t.done ? '可领取' : '未完成') + '</span></div>';
    }).join('');
    const d = popup(scene, (rec && rec.name || fn) + ' · 活动任务', html, [closeBtn()]);
    d.querySelectorAll('[data-task]').forEach(el => {
      el.addEventListener('click', () => {
        const t = tasks[Number(el.dataset.task)];
        const key = fn + ':task:' + Number(el.dataset.task);
        if (a.claimed[key]) { toast(scene, '已领取'); return; }
        if (!t.done) { toast(scene, '任务未完成'); return; }
        a.claimed[key] = true;
        if (PK()) PK().applyAwards(st(), t.awards.map(x => ({ type: x[0], value: x[1], size: x[2] })));
        save();
        toast(scene, '领取任务奖励：' + t.awards.map(awardHtml).join('、').replace(/<[^>]+>/g, ''));
        el.querySelector('span').textContent = '已领取';
      });
    });
  }

  function doLog(scene, fn, rec) {
    const log = runtime().drawLog[fn] || [];
    const html = log.length ? log.slice(0, 20).map((r, i) =>
      '<div style="padding:6px 0;border-bottom:1px solid #6b4e2e">#' + (log.length - i) + '　' +
      r.awards.map(awardHtml).join('、') + '</div>').join('')
      : '<div style="color:#c8b28c">暂无参与记录，点击单抽/十连后在此生成原版日志。</div>';
    popup(scene, (rec && rec.name || fn) + ' · 活动记录', html, [closeBtn()]);
  }

  function doPreview(scene, fn, rec) {
    const src = rewardRows(fn, rec);
    const html = '<div style="color:#d8c08e;margin-bottom:10px">原版配置表 <b>' + esc(src.table) + '</b>　·　共 ' + src.rows.length + ' 项奖励</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      src.rows.slice(0, 24).map(r => {
        const t = tripOf(r);
        return '<div style="padding:6px 10px;border:1px solid #b58b48;border-radius:6px;background:rgba(96,52,22,.55)">' +
          (r.name ? esc(r.name) + '：' : '') + awardHtml(t) + '</div>';
      }).join('') + '</div>';
    popup(scene, (rec && rec.name || fn) + ' · 奖励一览 / 说明', html, [closeBtn()]);
  }

  function doRefresh(scene, fn, rec) {
    const a = runtime();
    const cost = [1, 0, 50000];
    const p = pay(cost);
    if (!p.ok) { toast(scene, '刷新需要银两 ×50000，资源不足'); return; }
    a.shopSeed[fn] = num(a.shopSeed[fn]) + 1;
    save();
    toast(scene, '已刷新商品（第 ' + a.shopSeed[fn] + ' 次）');
    if (window.ActivityContent && rec) window.ActivityContent.apply(scene, scene.querySelector('.csb-scene > div'), fn);
  }

  function triggerFirst(scene, csbRoot, fn, rec, selector) {
    // 触发第一个符合条件的列表条目（真实走 activity-content 原绑定）
    const sel = selector || '.csb-generic-row,.csb-hub-reward-row,.csb-content-cell [data-csb-name="Panel_touch"],.csb-month-day';
    const list = [...csbRoot.querySelectorAll(sel)];
    const hit = list.find(el => !/已领|已购|已购买/.test(el.textContent || '') && !el.dataset.done);
    if (!hit) { toast(scene, '当前无可操作条目'); return false; }
    hit.click();
    return true;
  }

  function runAction(scene, csbRoot, fn, rec, action, node) {
    if (action === 'draw1') doDraw(scene, fn, rec, 1);
    else if (action === 'draw10') doDraw(scene, fn, rec, 10);
    else if (action === 'shop') doShop(scene, fn, rec);
    else if (action === 'task') doTask(scene, fn, rec);
    else if (action === 'log') doLog(scene, fn, rec);
    else if (action === 'preview' || action === 'help') doPreview(scene, fn, rec);
    else if (action === 'refresh') doRefresh(scene, fn, rec);
    else if (action === 'collect' || action === 'buy' || action === 'autobuy') {
      if (!triggerFirst(scene, csbRoot, fn, rec)) doPreview(scene, fn, rec);
    } else if (action === 'battle' && window.__gameCtx) {
      const ctx = window.__gameCtx;
      const id = (window.MISSION_CONFIGS && window.MISSION_CONFIGS.stages &&
        window.MISSION_CONFIGS.stages[0] && window.MISSION_CONFIGS.stages[0].id) || 10101;
      if (ctx.onFightStage) ctx.onFightStage(id);
      if (ctx.toast) ctx.toast('进入挑战：' + ((rec && rec.name) || fn));
    } else if (action === 'recharge' && window.__gameCtx) {
      window.__gameCtx.onTopMenu({ fn: 'FUNC_RECHARGE', n: '充值', fid: 1002, i: 9 });
    } else if (action === 'guide') {
      toast(scene, '前往「' + (node || '').replace(/^ProjectNode_to_/, '') + '」：' +
        ((rec && rec.name) || fn) + ' · 主线副本/日常任务/活动商店');
    } else if (action === 'prev' || action === 'next') {
      const a = runtime();
      const cur = num(a.page[fn]);
      a.page[fn] = action === 'next' ? cur + 1 : Math.max(0, cur - 1);
      save(); toast(scene, '第 ' + (a.page[fn] + 1) + ' 页');
    } else if (action === 'close') {
      if (window.__gameCtx) window.__gameCtx.onAction('city');
    }
  }

  function bind(scene, csbRoot, fn, rec) {
    if (!scene || !csbRoot || !fn) return 0;
    const binds = B()[fn] || {};
    let count = 0;
    for (const [node, b] of Object.entries(binds)) {
      if (!b.action || b.action === 'close' || /^(Button_back|Button_close|Button_exit)$/.test(node)) continue;
      const els = csbRoot.querySelectorAll('[data-csb-name="' + node + '"]');
      els.forEach(el => {
        if (el.dataset.activityBehaviorBound) return;
        el.dataset.activityBehaviorBound = b.action;
        el.style.cursor = 'pointer';
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          runAction(scene, csbRoot, fn, rec, b.action, node);
        });
        count++;
      });
    }
    // 原版转盘槽位/展示按钮：点击弹出该活动原版配置奖励详情，避免界面上出现点了没反应的按钮
    const display = csbRoot.querySelectorAll('[data-csb-name^="Button_"],[data-csb-name^="ProjectNode_item"]');
    let displayCount = 0;
    display.forEach(el => {
      if (el.dataset.activityBehaviorBound || el.closest('[data-activity-behavior-bound], [data-csb-name="Panel_touch"], [data-csb-name="ScrollView_mid"], [data-csb-name="Panel_listView"], [data-csb-name="PageView_content"]')) return;
      const nm = el.dataset.csbName || '';
      if (/^(Button_back|Button_close|Button_exit)$/.test(nm)) return;
      el.dataset.activityBehaviorBound = 'preview';
      el.style.cursor = 'pointer';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        doPreview(scene, fn, rec);
      });
      displayCount++;
    });
    scene.dataset.behaviorNodes = String(count);
    scene.dataset.displayNodes = String(displayCount);
    return count + displayCount;
  }

  window.ActivityBehaviors = { bind, runAction, doDraw, doShop, doTask, doLog, doPreview, doRefresh };
})();
