/* 93 个 TOPMENU 活动场景的运行时数值内核（原版 app/cfg 单一真源）
 * 依据：data/activity-runtime-configs.js（由 tools/gen_activity_runtime_configs.py 从原版
 *       app/data/*.luac -> app/cfg/*.luac 取证生成）
 * 与 PackKernel（st.bag / st.silver / st.gold）、SocialKernel.payTriplets、
 * TaskShopKernel.bump 共用 state，所有领取/购买/抽奖均经 PackKernel.applyAwards 入账。
 */
(function () {
  'use strict';
  const C = () => window.ACTIVITY_RUNTIME_CONFIGS || { tables: {}, fnTables: {}, fnMeta: {} };
  const PK = () => window.PackKernel;
  const SK = () => window.SocialKernel;
  const TS = () => window.TaskShopKernel;
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const str = v => (v == null ? '' : String(v));

  function ensure(st) {
    if (!st) return st;
    const a = st.activityRuntime = st.activityRuntime || {};
    a.claimed = a.claimed || {};
    a.purchased = a.purchased || {};
    a.draws = a.draws || {};
    a.ledger = a.ledger || [];
    if (PK()) PK().ensure(st);
    return st;
  }
  function log(st, op, detail) {
    const l = st.activityRuntime.ledger;
    l.push({ op, detail, at: Date.now() });
    if (l.length > 80) l.shift();
    if (window.GameDebug && window.GameDebug.save) window.GameDebug.save();
  }
  function bump(st, evt, n) { if (TS() && TS().bump) TS().bump(st, evt, n); }
  function awardName(t, v) {
    return PK() && PK().awardName ? PK().awardName(num(t), num(v)) : ('资源#' + t + ':' + v);
  }
  function awardTriplets(st, rows, tag) {
    const out = [];
    (rows || []).forEach(r => {
      const t = num(r[0]), v = num(r[1]), s = num(r[2]);
      if (!t || !s) return;
      if (PK()) PK().applyAwards(st, [{ type: t, value: v, size: s }]);
      else if (t === 1) st.silver = num(st.silver) + s;
      else if (t === 2) st.gold = num(st.gold) + s;
      out.push({ type: t, value: v, size: s, name: awardName(t, v) });
    });
    if (out.length && tag) log(st, tag, out.map(x => x.name + '×' + x.size).join(' + '));
    if (out.length) bump(st, 'silver_gain', 1);
    return out;
  }

  const REWARD_SETS = [
    ['type1', 'value1', 'size1'], ['type_1', 'value_1', 'size_1'],
    ['active_award_type_', 'active_award_value_', 'active_award_size_'],
    ['pay_award_type_', 'pay_award_value_', 'pay_award_size_'],
    ['reward_type1', 'reward_value1', 'reward_size1'], ['item_type1', 'item_value1', 'item_size1'],
    ['award_type', 'award_value', 'award_size'], ['type', 'value', 'size'],
    ['item_type', 'item_value', 'item_size'], ['reward_type', 'reward_value', 'reward_size']
  ];
  const COST_SETS = [
    ['cost_type_', 'cost_value_', 'cost_size_'],
    ['cost_type', 'cost_value', 'cost_size'], ['price_type', 'price_value', 'price_size'],
    ['money_type', 'money_value', 'money_size'], ['consume_type', 'consume_value', 'consume_size']
  ];

  // 按原版表字段布局提取 1..5 组奖励三元组
  function rewardTriples(r, max) {
    const out = [];
    for (const [kt, kv, ks] of REWARD_SETS) {
      for (let i = 1; i <= (max || 5); i++) {
        const key = k => (k.endsWith('_') ? (k + i) : (/\d$/.test(k) ? k.replace(/\d+$/, '') + i : (i === 1 ? k : k + i)));
        const t = r[key(kt)], v = r[key(kv)], s = r[key(ks)];
        if (t != null || s != null) {
          const a = [num(t), num(v), num(s)];
          if (a[0] && a[2] > 0) out.push(a);
        }
      }
      if (out.length) break;
    }
    return out;
  }
  function costTriples(r) {
    for (const [kt, kv, ks] of COST_SETS) {
      for (let i = 1; i <= 2; i++) {
        const k = x => (x.endsWith('_') ? (x + i) : (i === 1 ? x : x.replace(/(\d+)$/, '') + i));
        if (r[k(kt)] != null && r[k(ks)] != null) {
          const t = num(r[k(kt)]), v = num(r[k(kv)]), s = num(r[k(ks)]);
          if (s > 0 && t) return [[t, v, s]];
        }
      }
    }
    // shop_info / days7_activity_info 等常见 price + price_type 布局
    if (r.price != null || r.cost != null || r.purchase_price != null) {
      const s = num(r.price != null ? r.price : (r.cost != null ? r.cost : r.purchase_price));
      if (s > 0) return [[num(r.price_type != null ? r.price_type : (r.cost_type != null ? r.cost_type : 2)),
        num(r.price_value != null ? r.price_value : (r.item_value != null ? r.item_value : 0)), s]];
    }
    return [];
  }
  function limitOf(r) {
    for (const k of ['limit_times', 'buy_limit', 'max_buy', 'max_num', 'max_count', 'purchase_limit',
      'toplimit', 'reward_num', 'times', 'limit', 'count']) {
      if (r[k] != null && num(r[k]) > 0) return num(r[k]);
    }
    return 0;
  }
  function idOf(r) {
    for (const k of ['id', 'act_id', 'goods_id', 'item_id', 'task_id', 'day', 'level']) {
      if (r[k] != null) return String(r[k]);
    }
    return '';
  }
  function weightOf(r) {
    for (const k of ['weight', 'rate', 'level_rate', 'probability']) {
      if (r[k] != null && num(r[k]) > 0) return num(r[k]);
    }
    return 0;
  }
  function timeFields(r) {
    const out = {};
    ['start_time', 'end_time', 'begin_time', 'open_time', 'close_time', 'limit_time', 'time',
      'day_type', 'activity_time', 'view_end_time', 'open_day'].forEach(k => {
      if (r[k] != null && r[k] !== '') out[k] = r[k];
    });
    return out;
  }

  function tablesOf(fn) { return (C().fnTables || {})[fn] || []; }
  function rowsOf(fn, table) {
    const t = C().tables || {};
    return (t[table] && t[table].rows) || [];
  }
  // 按活动语义排序表：优先活动专属奖励/商店/抽奖/签到表，排除通用人物/物品字典
  const GENERIC = /^(knight_info|item_info|requirement_info|bubble_info|bubble_info1|fairyland_stage_info|domain_stage_info|role_starup_magic_color|parameter_info|vip_level_info|item_sort_info|culture_change_info)$/;
  function priorityTables(fn) {
    const graph = ((window.ACTIVITY_CSB_GRAPH || {}).graphs || {})[fn] || {};
    const direct = new Set(graph.configs || []);
    const freq = {};
    Object.keys(C().fnTables || {}).forEach(k => (C().fnTables[k] || []).forEach(t => { freq[t] = (freq[t] || 0) + 1; }));
    return tablesOf(fn).filter(t => !GENERIC.test(t)).sort((a, b) => {
      const score = x => (direct.has(x) ? 100 : 0) +
        (freq[x] <= 2 ? 30 : freq[x] <= 5 ? 10 : 0) +
        (/draw|lottery|turntable|random|sign|login|fund|pass|shop|bargain|reward|activity|festival|ceremony|carnival/i.test(x) ? 3 : 0) +
        (/(task|mission|rank|showcase|description)/i.test(x) ? -1 : 0);
      return score(b) - score(a) || a.localeCompare(b);
    });
  }
  function packageOf(fn) {
    const tabs = priorityTables(fn);
    const out = { tabs, rows: [], rewards: [], costs: [], limits: [], drawRows: [], time: {} };
    for (const t of tabs) {
      const rows = rowsOf(fn, t);
      for (const r of rows) {
        if (Object.keys(out.time).length < 3) Object.assign(out.time, timeFields(r));
        const rw = rewardTriples(r), cs = costTriples(r), lm = limitOf(r), wt = weightOf(r);
        if (rw.length) out.rewards.push({ table: t, id: idOf(r), rows: rw, cost: cs, limit: lm, row: r });
        if (cs.length) out.costs.push({ table: t, id: idOf(r), rows: cs, reward: rw, limit: lm, row: r });
        if (lm) out.limits.push({ table: t, id: idOf(r), limit: lm });
        if (wt) out.drawRows.push({ table: t, id: idOf(r), weight: wt, rows: rw, cost: cs, row: r });
        out.rows.push({ table: t, id: idOf(r), row: r });
      }
      if (out.rewards.length >= 8 && out.costs.length >= 4) break;
    }
    return out;
  }

  // 离线单机按本地每日 05:00 重置窗口计算倒计时；原版表内时间字段用于档位展示
  function countdown() {
    const now = new Date();
    const reset = new Date(now);
    reset.setHours(5, 0, 0, 0);
    if (reset <= now) reset.setDate(reset.getDate() + 1);
    const sec = Math.max(0, Math.floor((reset - now) / 1000));
    const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    const pad = n => String(n).padStart(2, '0');
    return (h >= 24 ? Math.floor(h / 24) + '天 ' + pad(h % 24) : pad(h)) + ':' + pad(m) + ':' + pad(s);
  }
  function timeRange(pkg) {
    const t = pkg.time || {};
    const st = t.start_time || t.begin_time || t.open_time;
    const en = t.end_time || t.close_time || t.view_end_time;
    if (st != null && en != null) {
      const fmt = v => {
        const s = str(v);
        if (/^\d{10,}$/.test(s)) return new Date(num(s) * (s.length > 10 ? 1 : 1000)).toLocaleString('zh-CN', { hour12: false });
        return s;
      };
      return fmt(st) + ' ~ ' + fmt(en);
    }
    if (t.limit_time != null) return '第 ' + t.limit_time + ' 天开启';
    return '每日 05:00 重置';
  }

  function summaryOf(st, fn) {
    ensure(st);
    const meta = (C().fnMeta || {})[fn] || {};
    const pkg = packageOf(fn);
    const a = st.activityRuntime;
    const first = pkg.rewards[0] || (pkg.costs[0] && pkg.costs[0].reward.length ? pkg.costs[0] : null);
    const firstCost = pkg.costs[0] || (first && first.cost.length ? { rows: first.cost } : null);
    const lim = pkg.limits[0] ? pkg.limits[0].limit : 0;
    const key = first ? (first.table + ':' + first.id) : fn;
    return {
      fn, name: meta.name || fn, tables: tablesOf(fn), tableCount: tablesOf(fn).length,
      rowCount: pkg.rows.length, rewardCount: pkg.rewards.length, costCount: pkg.costs.length,
      drawCount: pkg.drawRows.length,
      countdown: countdown(), timeRange: timeRange(pkg), time: pkg.time,
      key, reward: first ? first.rows : [],
      rewardText: first ? first.rows.map(r => awardName(r[0], r[1]) + '×' + r[2]).join(' + ') : '',
      cost: firstCost ? firstCost.rows : [],
      costText: firstCost ? firstCost.rows.map(r => awardName(r[0], r[1]) + '×' + r[2]).join(' + ') : '',
      limit: lim, purchased: num(a.purchased[key]), claimed: !!a.claimed[key],
      freeCount: !firstCost || !firstCost.rows.length ? 1 : 0,
      pkg
    };
  }

  function pay(st, rows) {
    if (!rows || !rows.length) return { ok: true };
    if (SK() && SK().payTriplets) return SK().payTriplets(st, rows);
    const needSilver = rows.reduce((s, r) => s + (num(r[0]) === 1 ? num(r[2]) : num(r[2]) * 10), 0);
    const needGold = rows.reduce((s, r) => s + (num(r[0]) === 2 ? num(r[2]) : 0), 0);
    if (num(st.silver) < needSilver || num(st.gold) < needGold) return { ok: false, reason: '资源不足' };
    st.silver -= needSilver; st.gold -= needGold;
    return { ok: true };
  }
  function claim(st, fn, key, idx) {
    ensure(st);
    const s = summaryOf(st, fn), k = key ? String(key) : s.key;
    if (st.activityRuntime.claimed[k]) return { ok: false, reason: '已领取' };
    const item = s.pkg.rewards.find(x => (x.table + ':' + x.id) === k) ||
      s.pkg.rewards[num(idx) || 0];
    if (!item || !item.rows.length) return { ok: false, reason: '无配置奖励' };
    const paid = pay(st, item.cost);
    if (!paid.ok) return paid;
    st.activityRuntime.claimed[k] = true;
    const awards = awardTriplets(st, item.rows, 'activity_claim_' + fn + '_' + k);
    bump(st, 'cultivate', 1);
    return { ok: true, awards, key: k, table: item.table };
  }
  function purchase(st, fn, key, idx) {
    ensure(st);
    const s = summaryOf(st, fn), k = key ? String(key) : s.key;
    const item = s.pkg.costs.find(x => (x.table + ':' + x.id) === k) ||
      s.pkg.costs[num(idx) || 0];
    if (!item || !item.rows.length) return claim(st, fn, key, idx);
    const lim = item.limit || s.limit;
    const bought = num(st.activityRuntime.purchased[k]);
    if (lim && bought >= lim) return { ok: false, reason: '已达限购 ' + lim + ' 次' };
    const paid = pay(st, item.rows);
    if (!paid.ok) return paid;
    st.activityRuntime.purchased[k] = bought + 1;
    const awards = awardTriplets(st, item.reward.length ? item.reward :
      (s.pkg.rewards[0] ? s.pkg.rewards[0].rows : []), 'activity_buy_' + fn + '_' + k);
    bump(st, 'cultivate', 1);
    return { ok: true, awards, cost: item.rows, bought: bought + 1, limit: lim, key: k, table: item.table };
  }
  function draw(st, fn, key) {
    ensure(st);
    const s = summaryOf(st, fn), k = key ? String(key) : s.key;
    const rows = s.pkg.drawRows;
    if (!rows.length) return claim(st, fn, key, 0);
    const total = rows.reduce((sum, r) => sum + r.weight, 0);
    if (!total) return { ok: false, reason: '无抽奖权重配置' };
    const cost = rows[0].cost;
    const paid = pay(st, cost);
    if (!paid.ok) return paid;
    let roll = Math.random() * total, hit = rows[rows.length - 1];
    for (const r of rows) { roll -= r.weight; if (roll <= 0) { hit = r; break; } }
    st.activityRuntime.draws[k] = num(st.activityRuntime.draws[k]) + 1;
    const awards = awardTriplets(st, hit.rows, 'activity_draw_' + fn + '_' + k);
    bump(st, 'cultivate', 1);
    return { ok: true, awards, hit, key: k, table: hit.table };
  }

  window.ActivityRuntime = {
    ensure, tablesOf, rowsOf, priorityTables, packageOf, summaryOf, countdown, awardName,
    rewardTriples, costTriples, limitOf,
    claim, purchase, draw, log
  };
})();
