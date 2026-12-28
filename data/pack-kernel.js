/* 包裹 / 炼化台统一数值内核（原版配置单一真源）
 * 依据：app/scenes/pack/*、app/scenes/recycle/*、app/const/ItemConst.luac、
 *       app/const/RecycleConst.luac、app/global/GlobalFunc.luac:getDropItems、
 *       app/data/PropsData.luac 与 data/pack-recycle-configs.js
 * 离线等价口径（不接停服服务端）：
 *   - 礼包开启按 drop_info 的 min_num 保底结算（max_num 为服务端概率上限）；
 *   - 3 选 1 / N 选 1 宝箱按 box_info 的 choice_* 由玩家指定一项；
 *   - 整将奖励(type=3)离线折算为 10 倍同名碎片入 st.fragments，可在神将阁升星/合成；
 *   - 可炼化材料的 resource_price 以元宝计价，离线按 1 元宝 = 100 银两折算入账；
 *   - 背包道具以 st.bag 为唯一真实账本，与 KnightCultivate 的 st.materials / st.fragments 互相同步。
 */
(function () {
  const CFG = () => window.PACK_RECYCLE_CONFIGS || { items: {}, drops: {}, boxes: {}, res: {}, newRes: {}, recycle: [] };
  const num = (n) => Math.max(0, Math.floor(Number(n) || 0));
  const MAX_RECYCLE_NUM = 5;        // RecycleConst.MAX_RECYCLE_NUM
  const MAX_RECYCLE_NUM_TEN = 10;   // RecycleConst.MAX_RECYCLE_NUM_TEN

  // 由 item_info 字段数组还原具名对象
  function item(id) {
    const a = CFG().items[String(id)];
    if (!a) return null;
    return {
      id: Number(id), name: a[0], type: a[1], value: a[2], sort: a[3], res: a[4],
      color: a[5], price: a[6], fixed: a[7], box: a[8], fn: a[9], btn: a[10],
      isDrop: a[11], tips: a[12], desc: a[13],
      icon: a[14] || ('assets/icon/item/' + a[4] + '.png')
    };
  }
  function iconOf(id) {
    const it = item(id);
    return it ? it.icon : '';
  }
  function nameOf(id) {
    const it = item(id);
    return it ? it.name : ('道具#' + id);
  }

  // 直接开启礼包/宝箱的原版 item_type（ItemConst）
  const DROP_BOX_TYPES = new Set([1, 22, 40, 48, 53, 81, 105, 400, 2001, 2002, 2003, 3108]);
  const SELECT_BOX_TYPES = new Set([23, 32]);
  // 可直接转化为资源/次数的道具类型
  const DIRECT_TYPES = { 4: 7, 5: 18 }; // 体力丹->体力 / 降妖令->降妖次数

  function ensure(st) {
    if (!st) return st;
    st.bag = st.bag || {};
    st.packStats = st.packStats || { used: {}, recycled: {}, totalSilver: 0, ledger: [] };
    st.packStats.used = st.packStats.used || {};
    st.packStats.recycled = st.packStats.recycled || {};
    st.packStats.ledger = st.packStats.ledger || [];
    // 旧存档 st.materials 与开局礼包并入 st.bag（单一真源）
    if (st.materials) {
      Object.keys(st.materials).forEach(id => {
        if (CFG().items[String(id)] && num(st.materials[id]) > num(st.bag[id])) st.bag[id] = num(st.materials[id]);
      });
    }
    if (!st.bagInit) {
      (window.CREATING_GIFTS || []).forEach(g => {
        if (g.type === 1 || g.type === 2) return; // 银两/元宝走资源字段
        const match = Object.keys(CFG().items).find(id => CFG().items[id][0] === g.name);
        if (match) st.bag[match] = num(st.bag[match]) + num(g.count);
      });
      // 开局赠予可实际体验「使用」与「炼化」的原版道具（均来自 item_info / drop_info）
      [18, 1686, 99, 100, 3, 9, 11, 13].forEach(id => {
        const it = item(id);
        if (it) st.bag[id] = num(st.bag[id]) + (id === 18 || id === 1686 ? 2 : 5);
      });
      // 真机新服背包首屏（TODO/08-emulator-parity/baseline_api34/21-pack.png）
      [[7152, 100], [7140, 1], [7507, 1], [7577, 1], [7508, 1]].forEach(([id, n]) => {
        if (item(id)) st.bag[id] = num(st.bag[id]) + n;
      });
      st.bagInit = 1;
    }
    syncMaterials(st);
    return st;
  }
  // KnightCultivate 以 st.materials[原版道具id] 结算培养消耗，保持双向同步
  function syncMaterials(st) {
    if (!st) return;
    st.materials = st.materials || {};
    [9, 11, 13, 1710, 2815, 1622].forEach(id => {
      if (num(st.bag[id]) > 0 || num(st.materials[id]) > 0) {
        st.materials[id] = num(st.bag[id]);
      }
    });
  }
  function count(st, id) {
    return num(st && st.bag && st.bag[String(id)]);
  }
  function add(st, id, n) {
    if (!st || !n) return 0;
    const k = String(id);
    st.bag = st.bag || {};
    st.bag[k] = num(st.bag[k]) + num(n);
    syncMaterials(st);
    return st.bag[k];
  }
  function take(st, id, n) {
    const k = String(id), cur = count(st, k), want = num(n);
    if (want > cur) return false;
    st.bag[k] = cur - want;
    if (!st.bag[k]) delete st.bag[k];
    syncMaterials(st);
    return true;
  }

  // 解析一次使用可获得的原版奖励列表 [{type,value,size,name}]；不修改状态
  function awardsOf(id, countTimes, choiceIdx) {
    const it = item(id);
    if (!it) return [];
    const n = Math.max(1, num(countTimes));
    const out = [];
    const push = (t, v, s) => {
      if (!s || s <= 0) return;
      out.push({ type: Number(t), value: Number(v), size: Number(s), name: awardName(Number(t), Number(v)) });
    };
    if (DROP_BOX_TYPES.has(it.type) && it.value) {
      const drop = CFG().drops[String(it.value)] || [];
      drop.forEach(a => { if (a[0] !== 1000) push(a[0], a[1], a[2] * n); });
    } else if (SELECT_BOX_TYPES.has(it.type) && it.box) {
      const choices = CFG().boxes[String(it.box)] || [];
      const pick = choices[Math.max(0, Math.min(choices.length - 1, num(choiceIdx) || 0))];
      if (pick) push(pick[0], pick[1], pick[2] * n);
    } else if (DIRECT_TYPES[it.type] && it.value) {
      push(DIRECT_TYPES[it.type], 0, it.value * n);
    } else if (it.type === 14 && it.value) {
      push(8, 0, it.value * n); // 精力丹
    } else if (it.type === 17 && it.value) {
      push(23, it.id, it.value * n); // 法宝经验葫芦
    } else if (it.type === 29 && it.value) {
      push(33, it.id, it.value * n); // 仙灵经验
    } else if (it.type === 3 && it.value) {
      push(23, it.id, 0); // 招募类道具：无自动掉落，转功能提示
    }
    return out;
  }
  function awardName(t, v) {
    const c = CFG();
    if (t === 1) return '银两';
    if (t === 2) return '元宝';
    if (t === 5) return nameOf(v);
    if (t === 6) return '碎片#' + v;
    if (t === 7) return '体力';
    if (t === 8) return '精力';
    if (t === 10) return 'VIP经验';
    if (t === 11) return '仙玉';
    if (t === 16) return '主角经验';
    if (t === 18) return '降妖次数';
    if (t === 23) return nameOf(v);
    if (t === 35) return c.newRes[String(v)] || ('资源#' + v);
    return c.res[String(t)] || ('资源#' + t);
  }

  // 入账到统一资源账本（与 KnightCultivate 共享 silver/gold/heroExpPool/fragments/materials）
  function applyAwards(st, awards) {
    (awards || []).forEach(a => {
      const t = a.type, v = a.value, s = num(a.size);
      if (!s) return;
      switch (t) {
        case 1: st.silver = num(st.silver) + s; break;
        case 2: st.gold = num(st.gold) + s; break;
        case 3: st.fragments = st.fragments || {}; st.fragments[String(v)] = num(st.fragments[String(v)]) + s * 10; break;
        case 5: case 23: case 26: case 28: case 33: case 35: add(st, v, s); break;
        case 6: st.fragments = st.fragments || {}; st.fragments[String(v)] = num(st.fragments[String(v)]) + s; break;
        case 7: st.stamina = num(st.stamina) + s; break;
        case 8: st.energy = num(st.energy) + s; break;
        case 10: st.vipExp = num(st.vipExp) + s; break;
        case 11: st.jade = num(st.jade) + s; break;
        case 16: st.exp = num(st.exp) + s; break;
        case 18: st.huntTimes = num(st.huntTimes) + s; break;
        case 24: st.soul = num(st.soul) + s; break;
        default: add(st, v, s); break;
      }
    });
  }

  function useItem(st, id, n, choiceIdx) {
    ensure(st);
    const it = item(id), k = String(id), want = Math.max(1, num(n) || 1);
    if (!it || count(st, k) < want) return { ok: false, reason: '道具数量不足' };
    const awards = awardsOf(id, want, choiceIdx);
    if (!awards.length) return { ok: false, reason: it.tips || (it.fn ? '该道具为功能道具，请前往对应玩法使用' : '该道具为养成材料，无需直接使用') };
    if (!take(st, k, want)) return { ok: false, reason: '道具数量不足' };
    applyAwards(st, awards);
    if (window.TaskShopKernel) window.TaskShopKernel.bump(st, 'use_item', want);
    st.packStats.used[k] = num(st.packStats.used[k]) + want;
    st.packStats.ledger.push({ op: 'use', id: Number(id), n: want, awards: awards.map(a => [a.type, a.value, a.size]) });
    if (st.packStats.ledger.length > 60) st.packStats.ledger.shift();
    return { ok: true, item: it, awards: awards, name: it.name };
  }

  // 原版 resource_price（元宝）折算银两，1 元宝 = 100 银两
  function priceOf(id) {
    const it = item(id);
    return it ? Math.round((Number(it.price) || 0) * 100) : 0;
  }
  function recycleItem(st, id, n) {
    ensure(st);
    const it = item(id), k = String(id), want = n == null ? count(st, k) : num(n);
    const gain = priceOf(id);
    if (!it || gain <= 0 || count(st, k) < want || want <= 0) return { ok: false, reason: '该道具不可炼化或数量不足' };
    if (!take(st, k, want)) return { ok: false, reason: '道具数量不足' };
    st.silver = num(st.silver) + gain * want;
    st.packStats.recycled[k] = num(st.packStats.recycled[k]) + want;
    st.packStats.totalSilver = num(st.packStats.totalSilver) + gain * want;
    st.packStats.ledger.push({ op: 'recycle', id: Number(id), n: want, silver: gain * want });
    if (st.packStats.ledger.length > 60) st.packStats.ledger.shift();
    return { ok: true, item: it, n: want, silver: gain * want };
  }
  // 批量分解：RecycleConst.MAX_RECYCLE_NUM_TEN = 10 个槽位
  function recycleBatch(st, entries) {
    ensure(st);
    const list = (entries || []).slice(0, MAX_RECYCLE_NUM_TEN);
    let total = 0, countItems = 0;
    for (const e of list) {
      const r = recycleItem(st, e.id, e.count == null ? count(st, e.id) : e.count);
      if (r.ok) { total += r.silver; countItems += r.n; }
    }
    return { ok: countItems > 0, silver: total, count: countItems };
  }
  function ownedRecyclables(st) {
    ensure(st);
    return (CFG().recycle || []).map(Number).filter(id => count(st, id) > 0 && priceOf(id) > 0);
  }
  function ownedItems(st) {
    ensure(st);
    return Object.keys(st.bag).map(Number).filter(id => count(st, id) > 0 && item(id));
  }

  window.PackKernel = {
    ensure, item, iconOf, nameOf, awardName, awardsOf, applyAwards,
    count, add, take, useItem, priceOf, recycleItem, recycleBatch,
    ownedItems, ownedRecyclables,
    MAX_RECYCLE_NUM, MAX_RECYCLE_NUM_TEN,
    DROP_BOX_TYPES, SELECT_BOX_TYPES, DIRECT_TYPES
  };
})();
