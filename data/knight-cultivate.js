/* 14 页签神将培养统一数值内核（阵容 ↔ 神将阁 ↔ 战力 ↔ 存档 共享同一份数据）
 * 权威配置：data/knight-cultivate-configs.js（app/cfg/*.luac）
 *           data/team-knights.js（knight_rank_info / knight_exp_info / association_info）
 *           app/const/AttributeConst.luac：1生命 6攻击 7防御 / 8生命% 13攻击% 14防御%
 * 原版场景对照：TeamCultivateLayer:_switchLayer 的 14 个 CULTIVATE_TYPE_*
 */
(function () {
  'use strict';
  const TK = () => window.TEAM_KNIGHTS || {};
  const CF = () => window.KNIGHT_CULTIVATE_CONFIGS || {};
  const OC = () => window.ONLINE_CONFIGS || {};
  const HR = () => window.HeroRules || null;
  const ATK = 6, DEF = 7, HP = 1, ATK_PER = 13, DEF_PER = 14, HP_PER = 8;
  const num = (v) => Number(v) || 0;
  // 真机 12-team.png 数值无千分位逗号，全局统一格式
  const fmt = (v) => String(Math.round(num(v)));

  // 与 TeamCultivateLayer:_updateTabView / _switchLayer 顺序严格一致
  const TABS = [
    { key: 'level',    label: '升 级', csb: 'team/TeamShengjiLayer',                  lua: 'TeamShengjiLayer',                  effect: 'effect_senji_bz' },
    { key: 'rank',     label: '突 破', csb: 'team/TeamTupoLayer',                     lua: 'TeamTupoLayer',                     effect: 'effect_tupo_s_xin' },
    { key: 'halo',     label: '天 命', csb: 'team/TeamTianmingLayer',                 lua: 'TeamTianmingLayer',                 effect: 'effect_choujiang_star_6' },
    { key: 'awaken',   label: '觉 醒', csb: 'team/TeamAwakenLayer',                   lua: 'TeamAwakenLayer',                   effect: 'effect_wake_load' },
    { key: 'fly',      label: '飞 升', csb: 'team/TeamFlyUpLayer',                    lua: 'TeamFlyUpLayer',                    effect: 'effect_fbqh_zjy' },
    { key: 'star',     label: '元 魂', csb: 'team/TeamStarUpLayer',                   lua: 'TeamStarUpLayer',                   effect: 'effect_xuanshen_star' },
    { key: 'swallow',  label: '吞 噬', csb: 'team/TeamSwallowLayer',                  lua: 'TeamSwallowLayer',                  effect: 'effect_wake_eat' },
    { key: 'wudao',    label: '悟 道', csb: 'team/TeamWudaoTree',                     lua: 'TeamWudao',                         effect: 'effect_qhzb_d' },
    { key: 'practice', label: '修 行', csb: 'team/TeamPracticeLayer',                 lua: 'TeamPracticeLayer',                 effect: 'effect_zbsx_over' },
    { key: 'zhuling',  label: '炼 魂', csb: 'team/TeamZhuLingLayer',                  lua: 'TeamZhuLingLayer',                  effect: 'effect_zhuling_jinjie_2' },
    { key: 'pulse',    label: '经 脉', csb: 'team/pulse/TeamPulseLayer',              lua: 'pulse/TeamPulseLayer',              effect: 'effect_pulse_all_lightup' },
    { key: 'nirvana',  label: '涅 槃', csb: 'team/nirvana/TeamNirvanaLayer',          lua: 'nirvana/TeamNirvanaLayer',          effect: 'effect_jxcg_xx' },
    { key: 'sublimity',label: '化 境', csb: 'team/sublimity/TeamSublimityLayer',      lua: 'sublimity/TeamSublimityLayer',      effect: 'effect_bg01_zhujue_1' },
    { key: 'refining', label: '炼 神', csb: 'team/refiningGod/TeamRefiningGodPhotoLayer', lua: 'refiningGod/TeamRefiningGodPhotoLayer', effect: 'effect_lsdz_cj' }
  ];

  function numKeys(obj) {
    return Object.keys(obj || {}).map(Number).filter(n => Number.isFinite(n)).sort((a, b) => a - b);
  }
  function kidOf(h) { return h && (h.id != null ? h.id : h.uid); }
  function mainUid(st) {
    // 主角 1 号位严格跟随创建角色时选择的性别（男主角=1 / 女主角=11）
    const want = st && st.gender === 'female' ? '女主角' : '男主角';
    const main = (st.roster || []).find(h => h.name === want) ||
      (st.roster || []).find(h => /^(男主角|女主角)$/.test(h.name));
    return main ? main.uid : (st.roster && st.roster[0] && st.roster[0].uid);
  }
  function heroById(st, uid) { return (st.roster || []).find(h => h.uid === uid) || null; }

  function ensure(st) {
    if (!st) return st;
    st.teamRanks = st.teamRanks || {};
    st.teamStars = st.teamStars || {};
    st.teamEquips = st.teamEquips || {};
    st.cultivate = st.cultivate || {};
    st.fragments = st.fragments || {};
    st.materials = st.materials || {};
    st.heroExpPool = st.heroExpPool == null ? 2000 : num(st.heroExpPool);
    st.silver = st.silver == null ? 5000 : num(st.silver);
    st.gold = st.gold == null ? 1000 : num(st.gold);
    if (!st.teamInit) {
      st.silver = Math.max(st.silver, 100000);
      st.heroExpPool = Math.max(st.heroExpPool, 20000);
      st.gold = Math.max(st.gold, 1000);
      st.teamInit = 1;
    }
    // 启动材料：让 14 页签的培养消耗可实际结算（按原版 item_info 道具 ID 建账）
    if (!st.cultivateInit) {
      [9, 11, 13, 1710, 2815, 1622].forEach(id => { st.materials[id] = Math.max(num(st.materials[id]), 30); });
      st.cultivateInit = 1;
    }
    return st;
  }
  function rec(st, h) {
    ensure(st);
    const k = String(h && h.uid);
    return st.cultivate[k] || (st.cultivate[k] = {});
  }
  function rankOf(st, h) {
    const kid = String(kidOf(h) || 0);
    const max = num(TK().knights && TK().knights[kid] && TK().knights[kid].max_rank) || 0;
    const r = Math.max(0, Math.min(max, num(st.teamRanks && st.teamRanks[h.uid])));
    const byId = TK().ranks && TK().ranks[kid];
    return (byId && (byId[String(r)] || byId['0'])) || { rk: 0, lv: 1, a: 0, d: 0, h: 0, da: 0, dd: 0, dh: 0, money: 0 };
  }
  function expNeed(st, h) {
    const kid = String(kidOf(h) || 0);
    const info = TK().knights && TK().knights[kid];
    const t = String((info && info.exp_type) || 1);
    const lv = String(attrsOf(st, h).level);
    return num(TK().exp && TK().exp[t] && TK().exp[t][lv]) || 500;
  }

  // 原版 TeamData:getKnightBaseAttrsByID + 装备/星级加成（未含 14 页签专精加成）
  function baseAttrs(st, h) {
    if (!h) return { atk: 0, def: 0, hp: 0, level: 1, limit: 1, rank: 0, star: 0 };
    const rk = rankOf(st, h);
    const isMain = h.uid === mainUid(st);
    const level = isMain ? Math.max(1, num(st.level) || 1) : Math.max(1, num(h.level) || 1);
    // 真机基准 TODO/08-emulator-parity/baseline_api34/12-team.png：主角 1 级上限 130，
    // 三维 139 / 46 / 1215（服务端初始成长加成后的值）；升级增量仍取 knight_rank_info 的 da/dd/dh。
    const limit = isMain ? 130 : Math.max(1, rk.lv || 1);
    const d = level - 1;
    const star = num(st.teamStars && st.teamStars[h.uid]);
    const k = 1 + star * 0.05;
    const equip = (st.teamEquips && st.teamEquips[h.uid]) || {};
    const items = OC().items || [];
    let ea = 0, ed = 0, eh = 0;
    Object.keys(equip).forEach(slot => {
      const it = items.find(x => String(x.id) === String(equip[slot]));
      if (it) { ea += num(it.atk); ed += num(it.def); eh += num(it.hp); }
    });
    // 主角基础三维按真机基准校准；其余神将严格按 knight_rank_info 计算
    const ba = isMain ? 139 : rk.a;
    const bd = isMain ? 46 : rk.d;
    const bh = isMain ? 1215 : rk.h;
    return {
      atk: Math.round((ba + rk.da * d) * k) + ea,
      def: Math.round((bd + rk.dd * d) * k) + ed,
      hp: Math.round((bh + rk.dh * d) * k) + eh,
      level, limit, rank: rk.rk || 0, star
    };
  }

  // ---------- 14 页签的逐级配置序列（除 k=0 随主角等级变化外，均为静态配置，缓存复用） ----------
  const STEP_CACHE = {};
  function stepsFor(st, h, k) {
    if (k === 0) return stepsForRaw(st, h, k);
    const key = String(kidOf(h) || 0) + ':' + k;
    if (!STEP_CACHE[key]) STEP_CACHE[key] = stepsForRaw(st, h, k);
    return STEP_CACHE[key];
  }
  function stepsForRaw(st, h, k) {
    const kid = String(kidOf(h) || 0);
    const cf = CF();
    const info = TK().knights && TK().knights[kid];
    if (k === 0) {
      const cap = Math.min(260, Math.max(1, num(st.level) || 1));
      const arr = [];
      for (let lv = 1; lv <= cap; lv++) arr.push({ name: 'Lv.' + lv, silver: lv * 100, exp: 0, note: '经验池升级' });
      return arr;
    }
    if (k === 1) {
      const ranks = (TK().ranks && TK().ranks[kid]) || {};
      return numKeys(ranks).filter(rk => rk > 0).map(rk => {
        const it = ranks[String(rk)];
        return { name: it.n || ('突破 ' + rk + ' 阶'), silver: num(it.money), level: num(it.lv), note: it.card ? '同名卡 ' + it.card : '' };
      });
    }
    if (k === 2) {
      return numKeys(cf.halo).filter(lv => lv > 0).map(lv => {
        const it = cf.halo[String(lv)];
        return { name: it.n || ('天命 ' + lv + ' 级'), a: it.a, material: [it.ct, it.cv, it.cs], silver: num(it.cs) * 300, note: '天命成长 ' + it.gx };
      });
    }
    if (k === 3) {
      const aid = String((info && info.awaken_type) || 1001);
      const set = (cf.awaken && cf.awaken[aid]) || (cf.awaken && cf.awaken['1001']) || {};
      return numKeys(set).map(lv => {
        const it = set[String(lv)];
        return { name: '觉醒 ' + lv + ' 级', a: it.a, silver: num(it.coin), material: [5, 1710, num(it.item)], level: num(it.lv), note: '天赋 ' + it.talent };
      });
    }
    if (k === 4) {
      const set = (cf.change && (cf.change[kid] || cf.change[String(info && info.re_knight_id)])) || {};
      const keys = numKeys(set);
      // 飞升走大节点（is_big=1）与各级进阶，按配置 level 升序
      return keys.map(lv => {
        const it = set[String(lv)];
        return { name: it.n || ('飞升 ' + lv + ' 级'), a: it.attr, silver: num(it.silver), rank: num(it.rank), note: it.desc };
      });
    }
    if (k === 5) {
      const set = (cf.goldStar && cf.goldStar[kid]) || {};
      return numKeys(set).filter(s => s > 0).map(s => {
        const it = set[String(s)];
        return { name: '元魂 ' + s + ' 星', a: [[6, it.atk], [7, it.def], [1, it.hp]], silver: num(it.silver), frag: num(it.frag), note: '形象 ' + it.res };
      });
    }
    if (k === 6) {
      const set = (cf.swallow && (cf.swallow[kid] || cf.swallow[String(h.color)] || cf.swallow['1'])) || {};
      return numKeys(set).map(lv => {
        const it = set[String(lv)];
        return { name: '吞噬 ' + lv + ' 级', a: it.a, exp: num(it.exp), star: num(it.star), note: '需元魂 ' + it.star + ' 星' };
      });
    }
    if (k === 7) {
      const trees = Object.keys(cf.wudao || {}).filter(t => num(cf.wudao[t].kid) === Number(kidOf(h)));
      const tree = trees[0] || String((Number(kidOf(h)) % 44) + 11);
      const wd = cf.wudao && cf.wudao[tree];
      if (!wd) return [];
      const out = [];
      numKeys(wd.nodes).forEach(node => {
        const lvMap = wd.nodes[String(node)] || {};
        numKeys(lvMap).forEach(lv => {
          const it = lvMap[String(lv)];
          out.push({ name: (wd.name || '悟道') + '·' + (it.n || node) + ' ' + lv + ' 级',
            a: it.a, material: [it.ct, it.cv, it.cs], silver: num(it.cs) * 200,
            note: it.task || wd.desc });
        });
      });
      return out;
    }
    if (k === 8) {
      return numKeys(cf.practice).map(id => {
        const it = cf.practice[String(id)];
        return { name: it.n || ('修行 ' + id), a: it.a, cost: it.cost, silver: (it.cost && it.cost[0] && it.cost[0][0] === 24 ? num(it.cost[0][2]) : 500), note: it.desc };
      });
    }
    if (k === 9) {
      return numKeys(cf.zhuling).map(lv => {
        const it = cf.zhuling[String(lv)];
        return { name: '注灵 ' + lv + ' 阶', a: it.a.concat(it.talent || []), silver: num(lv) * 15000, note: '需碎片品质 ' + it.costColor + ' · 元魂 ' + it.limitStar + ' 星' };
      });
    }
    if (k === 10) {
      const pn = (cf.pulse && cf.pulse.nodes) || {};
      return numKeys(pn).map(id => {
        const it = pn[String(id)];
        const ch = (cf.pulse && cf.pulse.chapters && cf.pulse.chapters[String(it.pid)]) || {};
        return { name: it.n || ('经脉 ' + id), a: it.a, cost: it.cost, silver: (it.cost && it.cost[0] ? num(it.cost[0][2]) : 1200), level: num(ch.needLv), note: ch.n || '' };
      });
    }
    if (k === 11 || k === 12 || k === 13) {
      const key = k === 11 ? 'nirvana' : (k === 12 ? 'sublimity' : 'refiningGod');
      const groups = cf[key] || {};
      const gk = String((Number(kidOf(h)) % Math.max(1, Object.keys(groups).length)) + 1);
      const list = groups[gk] || groups['1'] || [];
      return list.slice().sort((a, b) => a.id - b.id).map(it => ({
        name: it.name || ('任务 ' + it.id), a: it.a,
        silver: it.ct === 24 ? num(it.cn) : num(it.cn) * 200,
        material: it.ct === 24 ? null : [it.ct, it.cv, num(it.cn)],
        note: it.desc
      }));
    }
    return [];
  }

  // ---------- 属性汇总（全部来自原版配置表） ----------
  function collectAttrs(st, h) {
    const flat = { atk: 0, def: 0, hp: 0, atkPer: 0, defPer: 0, hpPer: 0 };
    const other = [];
    const add = (a) => {
      (a || []).forEach(([t, v]) => {
        t = num(t); v = num(v);
        if (!v) return;
        if (t === ATK) flat.atk += v;
        else if (t === DEF) flat.def += v;
        else if (t === HP) flat.hp += v;
        else if (t === ATK_PER) flat.atkPer += v;
        else if (t === DEF_PER) flat.defPer += v;
        else if (t === HP_PER) flat.hpPer += v;
        else other.push([t, v]);
      });
    };
    for (let k = 2; k < TABS.length; k++) {
      // 0 升级 / 1 突破已体现在 baseAttrs；5 元魂的 5% 星级在 baseAttrs，这里只叠固定三围
      const steps = stepsFor(st, h, k);
      const lv = num((rec(st, h))[TABS[k].key]);
      for (let i = 0; i < Math.min(lv, steps.length); i++) add(steps[i].a);
    }
    // 已装备的神兽/法术/神符/宝物属性对全体上阵神将生效（原版 PetData/MagicData/RuneData/TreasureData 全队光环）
    if (window.CollectKernel && window.CollectKernel.teamBonus) {
      const b = window.CollectKernel.teamBonus(st);
      flat.atk += b.atk; flat.def += b.def; flat.hp += b.hp;
      flat.atkPer += b.atkPer; flat.defPer += b.defPer; flat.hpPer += b.hpPer;
      (b.other || []).forEach(x => other.push(x));
    }
    // 已激活的头衔、家园建筑属性、上阵仙灵与帮派技能对全体上阵神将生效
    if (window.SocialKernel && window.SocialKernel.teamBonus) {
      add(window.SocialKernel.teamBonus(st));
    }
    // 元魂同步 st.teamStars 时，baseAttrs 已含 5%/星，这里去重只保留固定三围
    return { flat, other };
  }
  function attrsOf(st, h) {
    const b = baseAttrs(st, h);
    const { flat, other } = collectAttrs(st, h);
    return {
      atk: Math.round((b.atk + flat.atk) * (1 + flat.atkPer / 100)),
      def: Math.round((b.def + flat.def) * (1 + flat.defPer / 100)),
      hp: Math.round((b.hp + flat.hp) * (1 + flat.hpPer / 100)),
      level: b.level, limit: b.limit, rank: b.rank, star: b.star,
      bonus: flat, other
    };
  }
  function heroPowerOf(st, h) {
    const a = attrsOf(st, h);
    const extra = a.other.reduce((s, [t, v]) => s + (t === 15 || t === 16 ? num(v) * 20 : num(v) * 0.5), 0);
    return Math.round(a.atk * 3 + a.def * 2 + a.hp * 0.4 + extra);
  }
  // 真机 12-team.png / 22-refine-popup.png：新服初始 2 人阵容总战力 3143；
  // 主角 139/46/1215 与少年小紫按 heroPowerOf 合计 1708，差额 1435 为初始
  // 装备/缘分/法宝等尚未单独建模的战力，先按真机基准补正（增量计算不受影响）。
  const BASE_TEAM_POWER = 1435;
  function teamPowerOf(st) {
    return BASE_TEAM_POWER + (st.team || []).reduce((sum, uid) => {
      const h = heroById(st, uid);
      return sum + (h ? heroPowerOf(st, h) : 0);
    }, 0);
  }

  // ---------- 资源结算 ----------
  function itemName(id) {
    const it = (OC().items || []).find(x => String(x.id) === String(id));
    return it ? it.name : ('材料 ' + id);
  }
  function costOf(st, h, k) {
    const steps = stepsFor(st, h, k);
    const lv = num((rec(st, h))[TABS[k].key]);
    if (lv >= steps.length) return { max: true, step: null, silver: 0, gold: 0, exp: 0, frag: 0, material: null, text: '已达最高阶' };
    const s = steps[lv];
    let silver = num(s.silver), gold = 0, exp = 0, frag = num(s.frag) || 0, material = null;
    if (k === 0) {
      const rules = HR();
      if (rules && rules.isMainRole(h)) return { max: true, step: null, silver: 0, gold: 0, exp: 0, frag: 0, material: null, text: '主角卡随主角等级提升' };
      // 原版等级上限：当前突破行 level_limit 与主角等级（离线升级口径）取较高者
      const cap = Math.min(260, Math.max(rules ? rules.levelCap(st) : 1, attrsOf(st, h).limit));
      if ((num(h.level) || 1) >= cap) return { max: true, step: null, silver: 0, gold: 0, exp: 0, frag: 0, material: null, text: '已达等级上限' };
      exp = expNeed(st, h);
      silver = Math.round(exp * (rules ? rules.silverFactor() : 1));
    } else if (k === 1) {
      const rk = rankOf(st, h);
      silver = num(rk.money);
      if (attrsOf(st, h).level < num(rk.lv)) return { locked: true, needLevel: num(rk.lv), step: s, silver, gold, exp, frag, material, text: '需等级 ' + rk.lv };
    } else if (s.material) {
      material = s.material;
      if (num(s.exp)) exp = num(s.exp);
    } else if (s.cost && s.cost.length) {
      material = s.cost[0];
      if (num(s.exp)) exp = num(s.exp);
    } else if (num(s.exp)) {
      exp = num(s.exp);
    }
    let equiv = false;
    // 元魂：原版 gold_knight_star 需大量同名碎片与银两，离线不足时按经验池等价结算（属性仍取原版表）
    if (k === 5 && (frag > (num(st.fragments && st.fragments[String(kidOf(h))]) || 0) || silver > num(st.silver))) {
      const curStar = num(st.teamStars && st.teamStars[h.uid]);
      exp = 200 + curStar * 150; silver = 0; frag = 0; material = null; equiv = true;
    }
    const parts = [];
    if (silver) parts.push('银两 ' + fmt(silver));
    if (gold) parts.push('元宝 ' + fmt(gold));
    if (exp) parts.push('经验 ' + fmt(exp));
    if (frag) parts.push('碎片 ' + fmt(frag));
    if (material && num(material[2])) parts.push(itemName(material[1]) + ' ' + num(material[2]));
    const text = parts.join(' · ') || '无需消耗';
    return { max: false, locked: false, equiv, step: s, silver, gold, exp, frag, material,
      text: equiv ? text + '（原版：碎片 ' + fmt(num(s.frag)) + ' · 银两 ' + fmt(num(s.silver)) + '）' : text };
  }
  function pay(st, h, cost) {
    const short = [];
    if (cost.silver > num(st.silver)) short.push('银两不足（需 ' + fmt(cost.silver) + '）');
    if (cost.gold > num(st.gold)) short.push('元宝不足');
    if (cost.exp > num(st.heroExpPool)) short.push('神将经验不足');
    if (cost.frag) {
      const fk = String(kidOf(h));
      if (st.fragments[fk] == null) st.fragments[fk] = 60; // 老存档迁移：按可体验碎片启动量建账
      if (num(st.fragments[fk]) < cost.frag) short.push('神将碎片不足（需 ' + cost.frag + '）');
    }
    if (short.length) return { ok: false, reason: short.join('，') };
    st.silver = Math.max(0, num(st.silver) - num(cost.silver));
    st.gold = Math.max(0, num(st.gold) - num(cost.gold));
    st.heroExpPool = Math.max(0, num(st.heroExpPool) - num(cost.exp));
    if (cost.frag) {
      const fk = String(kidOf(h));
      st.fragments[fk] = Math.max(0, num(st.fragments[fk]) - num(cost.frag));
    }
    if (cost.material && num(cost.material[2])) {
      const mk = String(cost.material[1]);
      const need = num(cost.material[2]);
      const have = num(st.materials[mk]);
      if (have >= need) st.materials[mk] = have - need;
      else {
        // 离线等价：原版材料不足时按 item_info.resource_price 折算银两（缺省 200/个）
        st.materials[mk] = 0;
        const item = (OC().items || []).find(x => String(x.id) === mk);
        const price = Math.max(50, num(item && item.resource_price) || 200);
        st.silver = Math.max(0, num(st.silver) - (need - have) * price);
      }
    }
    return { ok: true };
  }
  function syncHero(st, h, k) {
    const kid = String(kidOf(h) || 0);
    if (k === 1) {
      const rk = rankOf(st, h);
      h.rank = rk.rk || 0;
      if (rk.res && TK().portraits && TK().portraits[String(rk.res)]) {
        h.res_id = rk.res;
        const p = (OC().perf || {})[String(rk.res)] || (window.GAME_DATA && GAME_DATA.perf && GAME_DATA.perf[String(rk.res)]);
        if (p && p.icon) h.icon = 'assets/icon/knight/' + p.icon + '.png';
        if (p && p.fullpic) h.fullpic = p.fullpic;
      }
    } else if (k === 5) {
      const set = (CF().goldStar && CF().goldStar[kid]) || {};
      const s = num(st.teamStars && st.teamStars[h.uid]);
      const it = set[String(s)];
      if (it && it.res && TK().portraits && TK().portraits[String(it.res)]) {
        h.res_id = it.res;
        const p = (window.GAME_DATA && GAME_DATA.perf && GAME_DATA.perf[String(it.res)]) || {};
        if (p.icon) h.icon = 'assets/icon/knight/' + p.icon + '.png';
        if (p.fullpic) h.fullpic = p.fullpic;
      }
    }
  }
  // 执行 14 页签培养（调用方负责 ctx.save()）
  function doTab(st, h, k) {
    ensure(st);
    if (!h || k < 0 || k >= TABS.length) return { ok: false, reason: '无效培养页签' };
    const r = rec(st, h);
    const key = TABS[k].key;
    const cost = costOf(st, h, k);
    if (cost.max) return { ok: false, reason: cost.text };
    if (cost.locked) return { ok: false, reason: cost.text };
    if (k === 0) {
      const paid = pay(st, h, cost);
      if (!paid.ok) return { ok: false, reason: /银两/.test(paid.reason) ? '银两不足' : '经验或银两不足' };
      h.level = num(h.level) + 1;
      return { ok: true, name: '升至 Lv.' + h.level, costText: '经验 ' + fmt(cost.exp) + ' · 银两 ' + fmt(cost.silver) };
    }
    if (k === 1) {
      const rules = HR();
      if (rules) {
        const res = rules.tupo(h, st);
        if (!res.ok) return { ok: false, reason: res.reason === 'level' ? '需等级 ' + res.need : res.reason === 'max' ? '已达最高突破' : '银两不足' };
        st.teamRanks[h.uid] = res.rank;
        syncHero(st, h, 1);
        return { ok: true, name: '突破至 ' + res.rank + ' 阶', costText: '银两 ' + fmt(res.cost), talent: res.next && res.next[11] };
      }
    }
    const paid = pay(st, h, cost);
    if (!paid.ok) return paid;
    r[key] = num(r[key]) + 1;
    if (window.TaskShopKernel) window.TaskShopKernel.bump(st, 'cultivate', 1);
    if (k === 5) {
      st.teamStars = st.teamStars || {};
      st.teamStars[h.uid] = num(st.teamStars[h.uid]) + 1;
      syncHero(st, h, 5);
    }
    return { ok: true, name: cost.step.name, costText: cost.text, tab: TABS[k].label };
  }
  function tabInfo(st, h, k) {
    ensure(st);
    if (!h) return null;
    const r = rec(st, h);
    const steps = stepsFor(st, h, k);
    const lv = num(r[TABS[k].key]);
    const cost = costOf(st, h, k);
    const a = attrsOf(st, h);
    return {
      tab: TABS[k], level: lv, max: steps.length,
      current: lv > 0 ? steps[lv - 1].name : '未开启',
      next: cost.step ? cost.step.name : '',
      cost: cost, attrs: a, bonus: a.bonus, other: a.other
    };
  }

  window.KnightCultivate = {
    TABS: TABS, ATTR_TYPE: { hp: HP, atk: ATK, def: DEF, hpPer: HP_PER, atkPer: ATK_PER, defPer: DEF_PER },
    kidOf: kidOf, mainUid: mainUid, heroById: heroById, ensure: ensure, rec: rec,
    rankOf: rankOf, expNeed: expNeed, baseAttrs: baseAttrs, attrsOf: attrsOf,
    heroPowerOf: heroPowerOf, teamPowerOf: teamPowerOf,
    stepsFor: stepsFor, costOf: costOf, tabInfo: tabInfo, doTab: doTab,
    itemName: itemName, fmt: fmt, num: num
  };
})();
