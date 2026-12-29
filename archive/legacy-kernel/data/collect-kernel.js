/* 神兽 / 法术 / 神符 / 宝物统一数值内核
 * 依据 PetData / MagicData / RuneData / TreasureData 与 app/cfg 原版配置表：
 * 等级成长、进阶/升星/精炼消耗、附灵光环、装备槽位与全队属性加成。
 * 与 PackKernel / KnightCultivate / TaskShopKernel 共用 state。
 */
(function () {
  'use strict';
  const C = () => window.COLLECT_CONFIGS || {};
  const PK = () => window.PackKernel || null;
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const ATK = 6, DEF = 7, HP = 1, ATK_PER = 13, DEF_PER = 14, HP_PER = 8;
  const SLOTS = { pet: 3, magic: 3, rune: 3, treasure: 6 };
  const LABEL = {
    pet: { name: '神兽', level: '升级', rank: '进阶', boost: '附灵', levelUp: '升级', rankUp: '进阶' },
    magic: { name: '法术', level: '升级', rank: '升星', levelUp: '升级', rankUp: '升星' },
    rune: { name: '神符', level: '升级', rank: '进阶', levelUp: '升级', rankUp: '进阶' },
    treasure: { name: '宝物', level: '强化', rank: '精炼', levelUp: '强化', rankUp: '精炼' }
  };

  function ensure(st) {
    if (!st) return st;
    st.collect = st.collect || { items: {}, equip: {}, ledger: [] };
    st.collect.items = st.collect.items || {};
    st.collect.equip = st.collect.equip || {};
    st.collect.ledger = st.collect.ledger || [];
    Object.keys(SLOTS).forEach(t => {
      const slots = num(st.collect.equip[t]) || 0;
      if (!Array.isArray(st.collect.equip[t])) st.collect.equip[t] = new Array(SLOTS[t]).fill(0);
      while (st.collect.equip[t].length < SLOTS[t]) st.collect.equip[t].push(0);
    });
    return st;
  }
  function keyOf(type, id) { return type + ':' + id; }
  function listOf(type) {
    const list = C()[type] || [];
    if (type === 'pet') {
      const seen = new Set();
      return list.filter(x => { if (seen.has(x.id)) return false; seen.add(x.id); return true; });
    }
    return list;
  }
  function entryOf(type, id) {
    return listOf(type).find(x => String(x.id) === String(id)) || null;
  }
  function unitOf(st, type, id) {
    if (!st) st = { collect: { items: {} } };
    ensure(st);
    const k = keyOf(type, id);
    if (!st.collect.items[k]) {
      st.collect.items[k] = { id: Number(id), level: 1, rank: 0, boost: 0, refine: 0 };
    }
    return st.collect.items[k];
  }
  function maxLevelOf(type) {
    // 原版升级经验表按主角等级开放（离线取满级 100）
    return 100;
  }
  function maxRankOf(type, id) {
    const e = entryOf(type, id);
    if (!e) return 5;
    if (type === 'pet') {
      return (C().pet || []).filter(x => x.id === e.id).reduce((m, x) => Math.max(m, num(x.rank)), 0);
    }
    if (type === 'magic') {
      return Object.keys(C().magicStar || {}).filter(k => k.startsWith(e.starId + '_'))
        .reduce((m, k) => Math.max(m, num(k.split('_')[1])), 0);
    }
    if (type === 'rune') {
      return Object.keys(C().runeAdvance || {}).filter(k => k.startsWith(e.starId + '_'))
        .reduce((m, k) => Math.max(m, num(k.split('_')[1])), 0);
    }
    if (type === 'treasure') {
      return Object.keys(C().treasurePurify || {}).reduce((m, k) => Math.max(m, num(k.split('_')[0])), 0);
    }
    return 30;
  }
  function petCfgOf(baseId, rank) {
    return (C().pet || []).find(x => x.id === baseId && x.rank === rank) || null;
  }
  function petHaloOf(addId, boost) {
    if (!boost) return 0;
    const r = (C().petAddition || []).find(x => x[0] === addId && x[1] === boost);
    return r ? num(r[3]) : 0;
  }

  // ---------- 属性公式（按原版 Data 类） ----------
  function emptyAttrs() {
    return { atk: 0, def: 0, hp: 0, atkPer: 0, defPer: 0, hpPer: 0, other: [] };
  }
  function addAttr(a, t, v) {
    t = num(t); v = num(v);
    if (!v) return;
    if (t === ATK) a.atk += v;
    else if (t === DEF) a.def += v;
    else if (t === HP) a.hp += v;
    else if (t === ATK_PER) a.atkPer += v;
    else if (t === DEF_PER) a.defPer += v;
    else if (t === HP_PER) a.hpPer += v;
    else a.other.push([t, v]);
  }
  function attrsOf(type, id, st) {
    const e = entryOf(type, id), u = unitOf(st, type, id), a = emptyAttrs();
    if (!e) return a;
    const lv = num(u.level, 1);
    if (type === 'pet') {
      const cfg = petCfgOf(e.id, u.rank) || e;
      const rate = 1 + petHaloOf(e.addId, u.boost) / 1000;
      a.atk = Math.floor((num(cfg.atk) + (lv - 1) * num(cfg.dAtk)) * rate);
      a.def = Math.floor((num(cfg.def) + (lv - 1) * num(cfg.dDef)) * rate);
      a.hp = Math.floor((num(cfg.hp) + (lv - 1) * num(cfg.dHp)) * rate);
      // pet_addition 附灵属性（type_11..value_52）
      if (u.boost > 0) {
        const row = (C().petAddition || []).find(x => x[0] === e.addId && x[1] === u.boost);
        if (row) for (let i = 4; i + 1 < row.length; i += 2) addAttr(a, row[i], row[i + 1]);
      }
    } else if (type === 'magic') {
      const s = (C().magicStar || {})[e.starId + '_' + u.rank];
      if (s) {
        a.atk = Math.floor(num(s[3]) + lv * num(s[6]));
        a.def = Math.floor(num(s[4]) + lv * num(s[7]));
        a.hp = Math.floor(num(s[5]) + lv * num(s[8]));
      }
    } else if (type === 'rune') {
      a.atk = Math.floor(num(e.atk) + lv * num(e.dAtk));
      a.def = Math.floor(num(e.def) + lv * num(e.dDef));
      a.hp = Math.floor(num(e.hp) + lv * num(e.dHp));
      const adv = (C().runeAdvance || {})[e.starId + '_' + u.rank];
      if (adv) for (let i = 0; i < 6; i += 2) addAttr(a, adv[i], adv[i + 1]);
    } else if (type === 'treasure') {
      const sl = num(u.strLevel, e.strLevel) + lv - 1;
      (e.str || []).forEach(s => addAttr(a, s[0], num(s[1]) + Math.max(0, sl - 1) * num(s[2])));
      const pl = num(u.refine, e.purLevel);
      (e.pur || []).forEach(p => {
        if (pl > 0) addAttr(a, p[0], num(p[1]) + Math.max(0, pl - 1) * num(p[2]));
      });
    }
    return a;
  }
  function powerOf(a) {
    return Math.round((a.atk || 0) * 3 + (a.def || 0) * 2 + (a.hp || 0) * 0.4 +
      (a.other || []).reduce((s, x) => s + (x[0] === 15 || x[0] === 16 ? num(x[1]) * 20 : num(x[1]) * 0.5), 0));
  }

  // ---------- 装备槽与全队加成 ----------
  function equipOf(st, type) {
    ensure(st);
    return st.collect.equip[type].slice();
  }
  function equip(st, type, id, slot) {
    ensure(st);
    const arr = st.collect.equip[type];
    const i = Math.max(0, Math.min(arr.length - 1, num(slot)));
    arr[i] = Number(id);
    unitOf(st, type, id);
    log(st, { op: 'equip', type, id: Number(id), slot: i });
    return { ok: true, type, id: Number(id), slot: i };
  }
  function unequip(st, type, slot) {
    ensure(st);
    const arr = st.collect.equip[type];
    const i = Math.max(0, Math.min(arr.length - 1, num(slot)));
    arr[i] = 0;
    log(st, { op: 'unequip', type, slot: i });
    return { ok: true };
  }
  function teamBonus(st) {
    ensure(st);
    const sum = emptyAttrs();
    Object.keys(SLOTS).forEach(type => {
      (st.collect.equip[type] || []).forEach(id => {
        if (!id) return;
        const a = attrsOf(type, id, st);
        sum.atk += a.atk; sum.def += a.def; sum.hp += a.hp;
        sum.atkPer += a.atkPer; sum.defPer += a.defPer; sum.hpPer += a.hpPer;
        sum.other = sum.other.concat(a.other);
      });
    });
    return sum;
  }
  function log(st, rec) {
    st.collect.ledger.push(rec);
    if (st.collect.ledger.length > 80) st.collect.ledger.shift();
  }

  // ---------- 消耗与执行 ----------
  function itemName(id) { return PK() ? PK().nameOf(id) : ('道具#' + id); }
  function payCost(st, cost) {
    const p = PK();
    for (const c of cost) {
      if (c.size <= 0) continue;
      if (c.type === 1) { if (num(st.silver) < c.size) return false; }
      else if (c.type === 2) { if (num(st.gold) < c.size) return false; }
      else if ((c.type === 5 || c.type === 23 || c.type === 35 || c.type === 6 || c.type === 27) && p) {
        if (p.count(st, c.value) < c.size) return false;
      } else return false;
    }
    cost.forEach(c => {
      if (c.size <= 0) return;
      if (c.type === 1) st.silver = num(st.silver) - c.size;
      else if (c.type === 2) st.gold = num(st.gold) - c.size;
      else if (p) p.take(st, c.value, c.size);
    });
    return true;
  }
  function silverOfItem(id) {
    const p = PK(), it = p && p.item(id);
    if (it && num(it.price) > 0) return num(it.price) * 100;
    if (it && num(it.type) === 6) return 2000;
    if (it && num(it.type) === 23) return 500;
    return 1000;
  }
  function costOf(st, type, id, action) {
    const e = entryOf(type, id), u = unitOf(st, type, id);
    if (!e) return { ok: false, reason: '条目不存在' };
    const cost = [], detail = [];
    if (action === 'levelUp') {
      const lv = num(u.level, 1);
      if (lv >= maxLevelOf(type)) return { ok: false, reason: '已满级' };
      let exp = 0;
      if (type === 'pet') exp = num((C().petExp || {})[lv + '_' + e.expType]);
      else if (type === 'magic') exp = num((C().magicLvup || {})[e.lvupId + '_' + (lv + 1)]);
      else if (type === 'rune') exp = num((C().runeLvup || {})[e.lvupId + '_' + (lv + 1)]);
      else if (type === 'treasure') exp = num((C().treasureLvup || {})[(lv + 1) + '_' + e.color]);
      if (!exp) return { ok: false, reason: '无该级配置' };
      cost.push({ type: 1, value: 0, size: exp });
      detail.push('银两×' + exp);
    } else if (action === 'rankUp') {
      const rank = num(u.rank, 0);
      if (rank >= maxRankOf(type, id)) return { ok: false, reason: '已满阶' };
      if (type === 'pet') {
        const next = petCfgOf(e.id, rank + 1);
        if (!next) return { ok: false, reason: '无下一阶配置' };
        cost.push({ type: 1, value: 0, size: num(next.advSilver) });
        detail.push('银两×' + num(next.advSilver));
        if (next.advItem && next.advFrag) {
          cost.push({ type: 5, value: next.advItem, size: num(next.advFrag) });
          detail.push(itemName(next.advItem) + '×' + num(next.advFrag));
        }
      } else if (type === 'magic') {
        const s = (C().magicStar || {})[e.starId + '_' + (rank + 1)];
        if (!s) return { ok: false, reason: '无下一星配置' };
        cost.push({ type: 1, value: 0, size: num(s[1]) });
        detail.push('银两×' + num(s[1]));
        if (num(s[0]) && e.fragId) {
          cost.push({ type: 6, value: e.fragId, size: num(s[0]) });
          detail.push(itemName(e.fragId) + '×' + num(s[0]));
        }
      } else if (type === 'rune') {
        const adv = (C().runeAdvance || {})[e.starId + '_' + (rank + 1)];
        if (!adv) return { ok: false, reason: '无下一阶配置' };
        for (let i = 7; i + 2 < adv.length; i += 3) {
          if (adv[i] > 0 && adv[i + 2] > 0) {
            cost.push({ type: adv[i], value: adv[i + 1], size: adv[i + 2] });
            detail.push((adv[i] === 1 ? '银两' : itemName(adv[i + 1])) + '×' + adv[i + 2]);
          }
        }
      } else if (type === 'treasure') {
        const pur = (C().treasurePurify || {})[(num(u.refine, e.purLevel) + 1) + '_' + e.color];
        if (!pur) return { ok: false, reason: '无下一精炼配置' };
        for (let i = 1; i + 2 < pur.length; i += 3) {
          if (pur[i] > 0 && pur[i + 2] > 0) {
            cost.push({ type: pur[i], value: pur[i + 1], size: pur[i + 2] });
            detail.push((pur[i] === 1 ? '银两' : itemName(pur[i + 1])) + '×' + pur[i + 2]);
          }
        }
      }
    } else if (action === 'boost') {
      if (type !== 'pet') return { ok: false, reason: '该类型无附灵' };
      const lv = num(u.boost, 0);
      const row = (C().petAddition || []).find(x => x[0] === e.addId && x[1] === lv + 1);
      if (!row) return { ok: false, reason: '已满附灵' };
      cost.push({ type: 1, value: 0, size: num(row[2]) });
      detail.push('银两×' + num(row[2]));
    } else return { ok: false, reason: '未知操作' };
    return { ok: true, cost, detail: detail.join('、') };
  }
  function canDo(st, type, id, action) {
    const c = costOf(st, type, id, action);
    if (!c.ok) return c;
    const p = PK();
    for (const x of c.cost) {
      if (x.size <= 0) continue;
      if (x.type === 1 && num(st.silver) < x.size) return { ok: false, cost: c, reason: '银两不足' };
      if (x.type === 2 && num(st.gold) < x.size) return { ok: false, cost: c, reason: '元宝不足' };
      if (x.type !== 1 && x.type !== 2 && (!p || p.count(st, x.value) < x.size))
        return { ok: false, cost: c, reason: '材料不足：' + itemName(x.value), silverFallback: silverOfItem(x.value) * x.size };
    }
    return { ok: true, cost: c };
  }
  function doAction(st, type, id, action, useSilverFallback) {
    ensure(st);
    const chk = canDo(st, type, id, action);
    let cost = chk.cost;
    if (!chk.ok) {
      // 离线等价：材料不足按 item_info.resource_price 折银两（与 KnightCultivate 一致）
      if (!(useSilverFallback && chk.silverFallback && num(st.silver) >= num(chk.silverFallback))) return chk;
      cost = { ok: true, cost: [{ type: 1, value: 0, size: num(chk.silverFallback) }],
        detail: '银两×' + num(chk.silverFallback) + '（材料等价）' };
    }
    if (!payCost(st, cost.cost)) return { ok: false, reason: '资源不足' };
    const u = unitOf(st, type, id);
    const before = powerOf(attrsOf(type, id, st));
    if (action === 'levelUp') u.level = num(u.level, 1) + 1;
    else if (action === 'rankUp') {
      if (type === 'treasure') u.refine = num(u.refine, entryOf(type, id).purLevel) + 1;
      else u.rank = num(u.rank, 0) + 1;
    }
    else if (action === 'boost') u.boost = num(u.boost, 0) + 1;
    const after = powerOf(attrsOf(type, id, st));
    log(st, { op: action, type, id: Number(id), cost: cost.cost, power: after - before });
    if (window.TaskShopKernel) window.TaskShopKernel.bump(st, 'cultivate', 1);
    return { ok: true, unit: u, cost: cost.cost, detail: cost.detail, before, after, power: after - before };
  }

  window.CollectKernel = {
    ensure, SLOTS, LABEL, ATK, DEF, HP, ATK_PER, DEF_PER, HP_PER,
    listOf, entryOf, unitOf, attrsOf, powerOf, equipOf, equip, unequip, teamBonus,
    maxLevelOf, maxRankOf, petCfgOf, petHaloOf, costOf, canDo, doAction, log
  };
})();
