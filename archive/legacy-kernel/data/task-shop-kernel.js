/* 任务 / 商城 / 首充统一数值内核（原版 daily_reward_info / achievement_info /
 * recharge_info / first_recharge_info / shop_fixed_info / shop_info / vip_level_info）
 * 与 KnightCultivate / PackKernel / MissionKernel 共用 state 与资源账本。
 */
(function () {
  'use strict';
  const CFG = () => window.TASK_SHOP_CONFIGS || {};
  const PK = () => window.PackKernel || null;
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));

  function ensure(st) {
    if (!st) return st;
    st.taskStats = st.taskStats || {
      progress: {}, claimed: {}, points: 0, boxes: {},
      shopBuy: {}, recharge: {}, firstRecharge: {}, ledger: [], resetDate: ''
    };
    st.vipExp = num(st.vipExp);
    return st;
  }
  function today() {
    const t = new Date();
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  }
  function resetDaily(st) {
    ensure(st);
    const d = today();
    if (st.taskStats.resetDate === d) return false;
    st.taskStats.resetDate = d;
    st.taskStats.progress = {};
    st.taskStats.claimed = {};
    st.taskStats.points = 0;
    st.taskStats.boxes = {};
    return true;
  }
  function countdown() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    return Math.max(0, Math.floor((next - now) / 1000));
  }
  function fmtCountdown(sec) {
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  // 原版 require_type → 离线可产生的真实事件
  const EVENT_MAP = {
    102: 'win_stage',   // 主线副本胜利
    103: 'win_stage',   // 仙界副本（离线等价）
    104: 'win_stage',   // 日常副本挑战
    105: 'win_stage',   // 九重天
    108: 'cultivate',   // 宝物升级
    109: 'cultivate',   // 法宝升级
    110: 'cultivate',   // 装备强化
    137: 'win_stage',   // 五行秘境挑战
    99: 'silver_gain'   // 计数型资源任务
  };
  const EVENTS = ['win_stage', 'cultivate', 'use_item', 'recharge', 'level_up', 'silver_gain'];
  function bump(st, evt, n) {
    ensure(st);
    resetDaily(st);
    const delta = Math.max(1, num(n, 1));
    const pro = st.taskStats.progress;
    (CFG().daily || []).forEach(t => {
      const key = EVENT_MAP[t[4]];
      if (key === evt) pro[String(t[0])] = num(pro[String(t[0])]) + delta;
    });
    if (evt === 'silver_gain') pro['__silver'] = num(pro['__silver']) + delta;
    return pro;
  }
  function progressOf(st, task) {
    ensure(st);
    const id = String(task[0]);
    const key = EVENT_MAP[task[4]];
    if (key === 'silver_gain') return num(st.taskStats.progress['__silver']) + num(st.silver);
    return num(st.taskStats.progress[id]);
  }
  function statusOf(st, task) {
    ensure(st);
    const lv = num(st.level, 1);
    const openLv = num((CFG().funcLevel || {})[String(task[3])], 0);
    if (lv < Math.max(num(task[6], 1), openLv)) return 'locked';
    if (st.taskStats.claimed[String(task[0])]) return 'claimed';
    return progressOf(st, task) >= num(task[5], 1) ? 'ready' : 'doing';
  }
  function awardName(t, v) { return PK() ? PK().awardName(t, v) : ('资源#' + v); }
  function awardList(rewards) {
    return (rewards || []).map(a => ({ type: a[0], value: a[1], size: a[2], name: awardName(a[0], a[1]) }));
  }
  function addAwards(st, rewards) {
    const list = awardList(rewards);
    if (PK()) PK().applyAwards(st, list);
    else list.forEach(a => {
      if (a.type === 1) st.silver = num(st.silver) + a.size;
      else if (a.type === 2) st.gold = num(st.gold) + a.size;
      else if (a.type === 16) st.exp = num(st.exp) + a.size;
    });
    return list;
  }
  function log(st, rec) {
    st.taskStats.ledger.push(rec);
    if (st.taskStats.ledger.length > 60) st.taskStats.ledger.shift();
  }
  function expBonusOf(st, activeExp) {
    if (!activeExp) return 0;
    const R = window.MISSION_CONFIGS && window.MISSION_CONFIGS.roles || {};
    const r = R[String(Math.max(1, Math.min(130, num(st.level, 1))))] || [];
    return (r[3] || 0) * activeExp;
  }
  function claim(st, id) {
    ensure(st);
    resetDaily(st);
    const t = (CFG().daily || []).find(x => String(x[0]) === String(id));
    if (!t) return { ok: false, reason: '任务不存在' };
    if (statusOf(st, t) !== 'ready') return { ok: false, reason: '任务未达成或已领取' };
    const awards = addAwards(st, t[13]);
    st.taskStats.claimed[String(id)] = 1;
    const pts = num(t[9]), exp = expBonusOf(st, num(t[8]));
    st.taskStats.points = num(st.taskStats.points) + pts;
    st.exp = num(st.exp) + exp;
    st.level = Math.max(1, 1 + Math.floor(st.exp / 300));
    log(st, { op: 'task', id: Number(id), points: pts, exp, awards: t[13] });
    return { ok: true, task: t, awards, points: pts, exp, name: t[1].replace('%d', String(t[5])) };
  }
  function claimAll(st) {
    ensure(st);
    const out = [];
    (CFG().daily || []).forEach(t => {
      if (statusOf(st, t) === 'ready') out.push(claim(st, t[0]));
    });
    return { ok: out.length > 0, count: out.length, results: out };
  }
  function boxStatus(st, box) {
    ensure(st);
    if (st.taskStats.boxes[String(box[0])]) return 'claimed';
    return num(st.taskStats.points) >= num(box[1]) ? 'ready' : 'locked';
  }
  function claimBox(st, id) {
    ensure(st);
    const b = (CFG().boxes || []).find(x => String(x[0]) === String(id));
    if (!b) return { ok: false, reason: '宝箱不存在' };
    if (boxStatus(st, b) !== 'ready') return { ok: false, reason: '积分不足或已领取' };
    const awards = addAwards(st, b[3]);
    st.taskStats.boxes[String(id)] = 1;
    log(st, { op: 'box', id: Number(id), awards: b[3] });
    return { ok: true, box: b, awards, name: b[2] };
  }

  // 货币扣费（TypeConverter：1 银两 / 2 元宝 / 7 体力 / 8 精力 / 11 仙玉 / 35 新资源）
  function costName(t, v) {
    if (t === 1) return '银两';
    if (t === 2) return '元宝';
    if (t === 7) return '体力';
    if (t === 8) return '精力';
    if (t === 11) return '仙玉';
    if (t === 35) return (PK() && PK().CFG ? '' : '') + (window.PACK_RECYCLE_CONFIGS &&
      window.PACK_RECYCLE_CONFIGS.newRes ? window.PACK_RECYCLE_CONFIGS.newRes[String(v)] || ('资源#' + v) : ('资源#' + v));
    return '资源#' + t;
  }
  function pay(st, t, v, amount) {
    const need = num(amount);
    if (need <= 0) return true;
    if (t === 1) {
      if (num(st.silver) < need) return false;
      st.silver = num(st.silver) - need; return true;
    }
    if (t === 2) {
      if (num(st.gold) < need) return false;
      st.gold = num(st.gold) - need; return true;
    }
    if (t === 7) {
      if (num(st.stamina) < need) return false;
      st.stamina = num(st.stamina) - need; return true;
    }
    if (t === 8) {
      if (num(st.energy) < need) return false;
      st.energy = num(st.energy) - need; return true;
    }
    if (t === 11) {
      if (num(st.jade) < need) return false;
      st.jade = num(st.jade) - need; return true;
    }
    if (t === 35 || (t === 23 && v)) {
      const p = PK();
      if (p && p.count(st, v) >= need) { p.take(st, v, need); return true; }
      return false;
    }
    return false;
  }
  function shopGoodsOf(st, id) {
    const g = (CFG().shopFixed || []).find(x => String(x[0]) === String(id));
    if (!g) return null;
    const currency = num(g[8]), currencyVal = num(g[9]), price = num(g[10]);
    const extra = (g[13] || []).map(e => ({ type: e[0], value: e[1], size: e[2] }));
    return {
      id: g[0], shopId: g[1], tab: g[2], type: g[3], value: g[4], size: g[5],
      currency, currencyVal, price, costPrice: num(g[6]), prePrice: num(g[7]),
      extra, levelMin: num(g[11]), levelMax: num(g[12]),
      name: (g[3] === 5 || g[3] === 23 || g[3] === 35) ? awardName(g[3], g[4]) : ('货物#' + g[4]),
      currencyName: costName(currency, currencyVal), bought: num(st.taskStats.shopBuy[String(id)])
    };
  }
  function buyShop(st, id, n) {
    ensure(st);
    const g = shopGoodsOf(st, id);
    if (!g) return { ok: false, reason: '商品不存在' };
    if (num(st.level, 1) < g.levelMin) return { ok: false, reason: '等级不足（需 ' + g.levelMin + ' 级）' };
    const cnt = Math.max(1, Math.min(10, num(n, 1)));
    const price = g.price * cnt;
    const extra = g.extra.map(e => ({ type: e.type, value: e.value, size: e.size * cnt }));
    // 先校验所有费用再扣，避免部分扣费
    const all = [{ type: g.currency, value: g.currencyVal, size: price }].concat(extra);
    const p = PK();
    for (const c of all) {
      if (c.size <= 0) continue;
      if (c.type === 1 && num(st.silver) < c.size) return { ok: false, reason: '银两不足' };
      else if (c.type === 2 && num(st.gold) < c.size) return { ok: false, reason: '元宝不足' };
      else if (c.type === 8 && num(st.energy) < c.size) return { ok: false, reason: '精力不足' };
      else if (c.type === 7 && num(st.stamina) < c.size) return { ok: false, reason: '体力不足' };
      else if (c.type === 11 && num(st.jade) < c.size) return { ok: false, reason: '仙玉不足' };
      else if ((c.type === 35 || c.type === 23) && p && p.count(st, c.value) < c.size) return { ok: false, reason: '货币道具不足' };
    }
    all.forEach(c => pay(st, c.type, c.value, c.size));
    const awards = addAwards(st, [[g.type, g.value, g.size * cnt]]);
    st.taskStats.shopBuy[String(id)] = g.bought + cnt;
    log(st, { op: 'shop', id: g.id, n: cnt, cost: all.map(c => [c.type, c.value, c.size]), awards: [[g.type, g.value, g.size * cnt]] });
    return { ok: true, goods: g, count: cnt, awards, cost: all };
  }

  // 充值（离线等价：按原版 recharge_info 直接兑换元宝，不接真实支付）
  function rechargeOf(id) { return (CFG().recharge || []).find(x => String(x[0]) === String(id)) || null; }
  function recharge(st, id) {
    ensure(st);
    const r = rechargeOf(id);
    if (!r) return { ok: false, reason: '商品不存在' };
    const first = !st.taskStats.recharge[String(id)];
    const gold = num(r[3]) + (first ? num(r[4]) : num(r[5]));
    st.gold = num(st.gold) + gold;
    st.vipExp = num(st.vipExp) + num(r[6]);
    st.taskStats.recharge[String(id)] = num(st.taskStats.recharge[String(id)]) + 1;
    const extra = addAwards(st, r[10]);
    bump(st, 'recharge', 1);
    log(st, { op: 'recharge', id: r[0], gold, vip: num(r[6]), first, extra: r[10] });
    return { ok: true, goods: r, gold, vipExp: num(r[6]), first, extra };
  }
  function firstRechargeState(st) {
    ensure(st);
    const total = Object.keys(st.taskStats.recharge).reduce((s, k) => s + num(st.taskStats.recharge[k]), 0);
    return { paid: total > 0, day: Math.min(3, total), claimed: st.taskStats.firstRecharge || {} };
  }
  function claimFirstRecharge(st, day) {
    ensure(st);
    const fr = firstRechargeState(st);
    const d = num(day, 1);
    if (!fr.paid) return { ok: false, reason: '需先完成首次兑换' };
    if (d > fr.day) return { ok: false, reason: '尚未达到领取天数' };
    if (fr.claimed[String(d)]) return { ok: false, reason: '已领取' };
    const row = (CFG().firstRecharge || []).find(x => num(x[0]) === d);
    if (!row) return { ok: false, reason: '无该日奖励配置' };
    const awards = addAwards(st, row[1]);
    st.taskStats.firstRecharge[String(d)] = 1;
    log(st, { op: 'firstRecharge', day: d, awards: row[1] });
    return { ok: true, day: d, awards };
  }
  // 原版 vip_level_info.low_value 仅对 VIP26-30 给出门槛（VipLayer: currentVipExp / low_value）；
  // VIP1-25 由服务端下发，离线单机以首个正门槛为锚做几何插值，保证充值经验递增解锁 VIP。
  function vipLevelOf(vipExp) {
    const exp = num(vipExp);
    const rows = (CFG().vip || []).slice().sort((a, b) => num(a[0]) - num(b[0]));
    const anchor = num((rows.find(v => num(v[1]) > 0) || [])[1]) || 5000;
    const needOf = (lv) => {
      const r = rows.find(v => num(v[0]) === lv);
      if (r && num(r[1]) > 0) return num(r[1]);
      return Math.max(10, Math.round(10 * Math.pow(anchor / 10, (lv - 1) / 24)));
    };
    let lv = 0;
    rows.forEach(v => { const n = num(v[0]); if (exp >= needOf(n)) lv = Math.max(lv, n); });
    return lv;
  }
  function shopInfoOf(shopId) {
    return (CFG().shopInfo || []).find(x => num(x[0]) === num(shopId)) || null;
  }

  window.TaskShopKernel = {
    ensure, today, resetDaily, countdown, fmtCountdown, EVENT_MAP, EVENTS,
    bump, progressOf, statusOf, awardList, claim, claimAll, boxStatus, claimBox,
    shopGoodsOf, buyShop, rechargeOf, recharge, firstRechargeState, claimFirstRecharge,
    vipLevelOf, shopInfoOf, pay
  };
})();
