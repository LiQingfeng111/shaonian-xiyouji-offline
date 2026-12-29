/* 副本 / 冒险统一数值内核（原版 story_stage_info / story_chapter / role_info / AdventureNewConfig）
 * 与 KnightCultivate、PackKernel 共用同一 state 与资源账本。
 */
(function () {
  'use strict';
  const CFG = () => window.MISSION_CONFIGS || { stages: {}, chapters: {}, roles: {}, adventure: {} };
  const PK = () => window.PackKernel || null;
  const KC = () => window.KnightCultivate || null;
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));

  function ensure(st) {
    if (!st) return st;
    st.cleared = st.cleared || [];
    st.stars = st.stars || {};
    st.stageRuns = st.stageRuns || {};
    st.missionStats = st.missionStats || { ledger: [], boxes: {}, sweeps: 0 };
    st.energy = st.energy == null ? 60 : num(st.energy);
    return st;
  }

  // story_stage_info: [name, chapter_id, cost, wave, challenge_num, box_id, next_id, type, energy, monster_team_id, drops]
  const FIELDS = ['name', 'chapter_id', 'cost', 'wave', 'challenge_num', 'box_id', 'next_id', 'type', 'energy', 'monster_team_id', 'drops'];
  function stageOf(id) {
    const r = CFG().stages[String(id)];
    if (!r) return null;
    const o = {};
    FIELDS.forEach((k, i) => { o[k] = r[i]; });
    o.id = Number(id);
    return o;
  }
  // story_chapter: [name, need_level, star_sum, copperbox_star, silverbox_star, goldbox_star, copperbox_drop_id, silverbox_drop_id, goldbox_drop_id]
  function chapterOf(id) {
    const r = CFG().chapters[String(id)];
    if (!r) return null;
    return {
      id: Number(id), name: r[0], need_level: r[1], star_sum: r[2],
      copperbox_star: r[3], silverbox_star: r[4], goldbox_star: r[5],
      copperbox_drop_id: r[6], silverbox_drop_id: r[7], goldbox_drop_id: r[8]
    };
  }
  function roleOf(level) {
    const r = CFG().roles[String(Math.max(1, Math.min(130, num(level, 1))))] || [10, 700, 5];
    return { pve_exp: r[0], pve_money: r[1], power_recover: r[2] };
  }

  function dropsOf(st, id) {
    const s = stageOf(id);
    if (!s) return [];
    const p = PK();
    return (s.drops || []).map(d => ({
      type: d[0], value: d[1], size: d[2],
      name: d[0] === 3 ? ('武将碎片#' + d[1]) : (p ? p.awardName(d[0], d[1]) : ('资源#' + d[1])),
      icon: (d[0] === 5 || d[0] === 23) && p ? p.iconOf(d[1]) : ''
    }));
  }

  // MissionChallengePopupLayout:_setupHeroData：getSilverOfStage()*cost/5、getExpOfStage()*cost/5
  function silverOf(st, id) {
    const s = stageOf(id);
    if (!s) return 0;
    return Math.floor(roleOf(st.level).pve_money * Math.max(1, s.cost) / 5);
  }
  function expOf(st, id) {
    const s = stageOf(id);
    if (!s) return 0;
    return Math.floor(roleOf(st.level).pve_exp * Math.max(1, s.cost) / 5);
  }
  function starsOf(st, id) { return num(st.stars && st.stars['st_' + id]); }
  function runsOf(st, id) { return num(st.stageRuns && st.stageRuns[String(id)]); }
  function chapterStars(st, chapterId) {
    const D = window.GAME_DATA || {};
    const f = D.stage_fields || [];
    let total = 0;
    (D.stages || []).forEach(r => {
      const o = {};
      for (let i = 0; i < f.length; i++) o[f[i]] = r[i];
      if (o.chapter_id === Number(chapterId)) total += starsOf(st, o.id);
    });
    return total;
  }
  // 推荐战力：按原版敌方阵容品质与波次估算（仅作挑战参考，真实胜负仍由战斗结算）
  function recommendPower(id) {
    const s = stageOf(id);
    if (!s) return 0;
    const D = window.GAME_DATA || {};
    const SE = D.stage_enemies || {};
    const enemies = Array.isArray(SE) ? SE.find(e => String(e[0]) === String(id)) : SE[String(id)];
    const arr = Array.isArray(enemies)
      ? (Array.isArray(enemies[1]) ? enemies[1] : enemies)
      : [];
    const cSum = arr.reduce((a, u) => a + Math.max(1, num(u.c, 1)), 0);
    return Math.round((450 + (Number(id) % 1000) * 18 + (s.type === 1 ? 350 : 0)) * (1 + cSum / 30));
  }
  function teamPower(st) {
    return KC() ? KC().teamPowerOf(st) : num(st.power);
  }
  function canChallenge(st, id) {
    ensure(st);
    const s = stageOf(id);
    if (!s) return { ok: false, reason: '关卡不存在' };
    const ch = chapterOf(s.chapter_id);
    const maxRuns = s.challenge_num || 99;
    const runs = runsOf(st, id);
    if (ch && num(st.level) < ch.need_level) return { ok: false, reason: '等级不足（需 ' + ch.need_level + ' 级）', cost: s.cost, runs, maxRuns };
    if (runs >= maxRuns) return { ok: false, reason: '今日挑战次数已用完', cost: s.cost, runs, maxRuns };
    if (num(st.energy) < s.cost) return { ok: false, reason: '精力不足（需 ' + s.cost + '）', cost: s.cost, runs, maxRuns };
    // 原版 next_id 前置链：当前关未通关时仅允许首关或已通关卡的下一关
    const D = window.GAME_DATA || {};
    const f = D.stage_fields || [];
    const list = (D.stages || []).filter(r => {
      const o = {}; for (let i = 0; i < f.length; i++) o[f[i]] = r[i];
      return o.chapter_id === s.chapter_id;
    }).map(r => {
      const o = {}; for (let i = 0; i < f.length; i++) o[f[i]] = r[i];
      return o.id;
    });
    const pos = list.indexOf(Number(id));
    if (pos > 0 && !(st.cleared || []).includes(list[pos - 1]) && !(st.cleared || []).includes(Number(id))) {
      return { ok: false, reason: '需先通关上一关', cost: s.cost, runs, maxRuns };
    }
    return { ok: true, cost: s.cost, runs, maxRuns, recommend: recommendPower(id), power: teamPower(st) };
  }

  // 开战：扣精力、记次数；返回本次可用的结算上下文
  function start(st, id) {
    const chk = canChallenge(st, id);
    if (!chk.ok) return chk;
    const s = stageOf(id);
    st.energy = num(st.energy) - s.cost;
    st.stageRuns[String(id)] = chk.runs + 1;
    return Object.assign({ ok: true, stage: s, starBefore: starsOf(st, id) }, chk);
  }
  // 主角升级走原版 role_info 经验曲线与 FunctionGate 解锁链
  function gainExp(st, exp) {
    return window.FunctionGate ? window.FunctionGate.gainExp(st, exp) : { levelUp: false, unlocked: [] };
  }
  function addAwards(st, awards) {
    const p = PK();
    if (p) p.applyAwards(st, awards);
    else (awards || []).forEach(a => {
      if (a.type === 1) st.silver = num(st.silver) + a.size;
      else if (a.type === 2) st.gold = num(st.gold) + a.size;
      else if (a.type === 16) st.exp = num(st.exp) + a.size;
    });
  }
  // 章节星级宝箱（story_chapter.copperbox_star / silverbox_star / goldbox_star + *_drop_id）
  function claimChapterBoxes(st, chapterId) {
    const ch = chapterOf(chapterId);
    if (!ch) return [];
    const got = chapterStars(st, chapterId);
    const out = [];
    [['copper', ch.copperbox_star, ch.copperbox_drop_id],
     ['silver', ch.silverbox_star, ch.silverbox_drop_id],
     ['gold', ch.goldbox_star, ch.goldbox_drop_id]].forEach(([tier, need, dropId]) => {
      if (!need || !dropId || got < need) return;
      const key = String(chapterId) + ':' + tier;
      if (st.missionStats.boxes[key]) return;
      const c = (window.PACK_RECYCLE_CONFIGS && window.PACK_RECYCLE_CONFIGS.drops || {})[String(dropId)] || [];
      const list = c.filter(a => a[0] !== 1000).map(a => ({ type: a[0], value: a[1], size: a[2] }));
      if (list.length) {
        addAwards(st, list);
        st.missionStats.boxes[key] = 1;
        out.push({ tier, name: tier + '宝箱', awards: list });
      }
    });
    return out;
  }
  // 战斗结算：按原版银两/经验公式与 10 槽掉落入包，评星并写账本
  function settle(st, id, win, rounds, survivors) {
    ensure(st);
    const s = stageOf(id);
    if (!s) return { ok: false, reason: '关卡不存在' };
    const before = starBeforeOf(st, id);
    const silver = win ? silverOf(st, id) : 0;
    const exp = win ? expOf(st, id) : 0;
    const first = win && !(st.cleared || []).includes(Number(id));
    const awards = [];
    if (win) {
      awards.push({ type: 1, value: 0, size: silver, name: '银两' });
      awards.push({ type: 16, value: 0, size: exp, name: '主角经验' });
      dropsOf(st, id).forEach(a => awards.push(a));
      if (KC()) st.heroExpPool = num(st.heroExpPool) + exp;
      if (first) (st.cleared = st.cleared || []).push(Number(id));
      // 星级：存活人数与回合数（原版服务端按战斗表现评 1~3 星，离线等价口径）
      let stars = 1;
      if (num(survivors, 0) >= 4 && num(rounds, 99) <= 8) stars = 3;
      else if (num(survivors, 0) >= 2 && num(rounds, 99) <= 12) stars = 2;
      st.stars['st_' + id] = Math.max(before, stars);
      addAwards(st, awards);
      const lvRes = gainExp(st, exp);
      const boxes = claimChapterBoxes(st, s.chapter_id);
      const rec = { op: 'win', id: Number(id), stars: st.stars['st_' + id], silver, exp, first,
        drops: awards.filter(a => a.type !== 1 && a.type !== 16).map(a => [a.type, a.value, a.size]), boxes: boxes.length };
      st.missionStats.ledger.push(rec);
      if (st.missionStats.ledger.length > 60) st.missionStats.ledger.shift();
      return { ok: true, win: true, stars: st.stars['st_' + id], starBefore: before, first,
        silver, exp, awards, boxes, stage: s, levelUp: lvRes.levelUp, level: lvRes.level,
        unlocked: lvRes.unlocked };
    }
    const rec = { op: 'lose', id: Number(id), silver: 0, exp: 0 };
    st.missionStats.ledger.push(rec);
    if (st.missionStats.ledger.length > 60) st.missionStats.ledger.shift();
    return { ok: true, win: false, stars: before, silver: 0, exp: 0, awards: [], stage: s };
  }
  function starBeforeOf(st, id) { return starsOf(st, id); }

  // 扫荡：根据原版 challenge_num 与精力逐次结算，跳过战斗动画
  function sweep(st, id, times) {
    ensure(st);
    const s = stageOf(id);
    if (!s) return { ok: false, reason: '关卡不存在' };
    if (!starsOf(st, id)) return { ok: false, reason: '需先通关该关卡才能扫荡' };
    const want = Math.max(1, Math.min(10, num(times, 1)));
    const totalSilver = silverOf(st, id), totalExp = expOf(st, id);
    const dropList = dropsOf(st, id);
    let n = 0;
    const all = [];
    for (let i = 0; i < want; i++) {
      const chk = canChallenge(st, id);
      if (!chk.ok) break;
      st.energy = num(st.energy) - s.cost;
      st.stageRuns[String(id)] = chk.runs + 1;
      const awards = [{ type: 1, value: 0, size: totalSilver, name: '银两' },
        { type: 16, value: 0, size: totalExp, name: '主角经验' }].concat(dropList);
      addAwards(st, awards);
      st.heroExpPool = num(st.heroExpPool) + totalExp;
      gainExp(st, totalExp);
      if (window.TaskShopKernel) window.TaskShopKernel.bump(st, 'win_stage', 1);
      all.push({ op: 'sweep', id: Number(id), silver: totalSilver, exp: totalExp,
        drops: dropList.map(a => [a.type, a.value, a.size]) });
      n++;
    }
    st.missionStats.ledger.push.apply(st.missionStats.ledger, all.slice(-10));
    if (st.missionStats.ledger.length > 60) st.missionStats.ledger = st.missionStats.ledger.slice(-60);
    st.missionStats.sweeps = num(st.missionStats.sweeps) + n;
    return { ok: n > 0, count: n, silver: totalSilver * n, exp: totalExp * n,
      awards: n ? [{ type: 1, value: 0, size: totalSilver * n, name: '银两' },
        { type: 16, value: 0, size: totalExp * n, name: '主角经验' }].concat(
          dropList.map(a => ({ type: a.type, value: a.value, size: a.size * n, name: a.name }))) : [] };
  }

  // 冒险入口：AdventureNewConfig.layerbuilding → ENTRANCE_MAP 权威路由
  function adventureTabs() {
    const a = CFG().adventure || {};
    return [1, 2, 3, 4].map(i => (a[String(i)] || []).map(b => ({
      funcId: b[0], fn: b[1], img: b[2], titleImg: b[3], name: b[4], buildName: b[5],
      entry: (window.ENTRANCE_MAP && window.ENTRANCE_MAP.map || {})[b[1]] || null
    })));
  }

  window.MissionKernel = {
    ensure, stageOf, chapterOf, roleOf, dropsOf, silverOf, expOf, starsOf, runsOf,
    chapterStars, recommendPower, teamPower, canChallenge, start, settle, sweep,
    claimChapterBoxes, adventureTabs
  };
})();
