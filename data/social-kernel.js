/* 帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿统一数值内核（原版配置单一真源）
 * 依据：app/cfg guild_info / guild_fete_info / guild_activity_info / guild_skill /
 *       home_building / home_task / soul_info / soul_lvup_info / soul_rank_info /
 *       title_info / story_chapter / threegroup_* / parameter_info
 * 与 PackKernel（st.bag / st.silver / st.gold）、KnightCultivate（teamPowerOf）、
 * TaskShopKernel（bump）共用 state，所有奖励经 awardTriplets 入账。
 */
(function () {
  'use strict';
  const CFG = () => window.SOCIAL_CONFIGS || {};
  const PK = () => window.PackKernel;
  const TS = () => window.TaskShopKernel;
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const ATTR = { 1: '生命', 6: '攻击', 7: '防御', 8: '生命%', 13: '攻击%', 14: '防御%', 15: '伤害', 16: '免伤' };

  function ensure(st) {
    if (!st) return st;
    const s = st.social = st.social || {};
    s.guild = Object.assign({ name: '', exp: 0, contribution: 0, fete: 0, donated: 0,
      feteClaimed: {}, activityClaimed: {}, skills: {} }, s.guild);
    s.homeland = Object.assign({ buildings: {}, tasksClaimed: {}, harvests: 0, upgrades: 0 }, s.homeland);
    s.soul = Object.assign({ items: {}, team: [null, null, null, null, null] }, s.soul);
    s.title = Object.assign({ level: 0 }, s.title);
    s.moon = Object.assign({ boxes: {} }, s.moon);
    s.threegroup = Object.assign({ group: 0, score: 0, wins: 0, mobility: 100,
      attackCount: 0, mainLv: 1, mainExp: 0, taskClaimed: {}, rankClaimed: {} }, s.threegroup);
    s.res = s.res || {};
    s.ledger = s.ledger || [];
    if (PK()) PK().ensure(st);
    return st;
  }
  function log(st, op, detail) {
    st.social.ledger.push({ op, detail, at: Date.now() });
    if (st.social.ledger.length > 80) st.social.ledger.shift();
  }
  function bump(st, evt, n) { if (TS() && TS().bump) TS().bump(st, evt, n); }

  function resourceName(t, v) {
    if (PK() && PK().awardName) return PK().awardName(t, v);
    return '资源#' + t + ':' + v;
  }
  function awardTriplets(st, rows, tag) {
    const out = [];
    (rows || []).forEach(r => {
      const t = num(r[0]), v = num(r[1]), size = num(r[2]);
      if (!size) return;
      // 新资源代币(type=35)独立账本，避免与 item_info 同 id 道具冲突
      if (t === 35) st.social.res['35_' + v] = num(st.social.res['35_' + v]) + size;
      else if (PK()) PK().applyAwards(st, [{ type: t, value: v, size }]);
      else if (t === 1) st.silver = num(st.silver) + size;
      else if (t === 2) st.gold = num(st.gold) + size;
      if (t === 1) bump(st, 'silver_gain', size);
      out.push({ type: t, value: v, size, name: resourceName(t, v) });
    });
    if (out.length && tag) log(st, tag, out.map(x => x.name + '×' + x.size).join(' + '));
    return out;
  }
  // 按原版资源类型先全量校验再扣费，type=35 可按 1 单位 = 100 银两等价
  function payTriplets(st, rows) {
    const need = { silver: 0, gold: 0, stamina: 0, energy: 0, res: {}, bag: {} };
    (rows || []).forEach(r => {
      const t = num(r[0]), v = num(r[1]), size = num(r[2]);
      if (!size) return;
      if (t === 1) need.silver += size;
      else if (t === 2) need.gold += size;
      else if (t === 7) need.stamina += size;
      else if (t === 8) need.energy += size;
      else if (t === 35) {
        const k = '35_' + v, have = num(st.social.res[k]);
        const take = Math.min(have, size);
        need.res[k] = (need.res[k] || 0) + take;
        need.silver += (size - take) * 100;
      } else if (t === 5 || t === 6 || t === 23 || t === 26 || t === 28 || t === 33) {
        // 道具/材料/碎片：统一走 PackKernel 的 st.bag 账本，先校验后扣除
        need.bag[String(v)] = (need.bag[String(v)] || 0) + size;
      } else need.silver += size * 10;
    });
    if (num(st.silver) < need.silver) return { ok: false, reason: '银两不足（需 ' + need.silver + '）' };
    if (num(st.gold) < need.gold) return { ok: false, reason: '元宝不足（需 ' + need.gold + '）' };
    if (num(st.stamina) < need.stamina) return { ok: false, reason: '体力不足（需 ' + need.stamina + '）' };
    if (num(st.energy) < need.energy) return { ok: false, reason: '精力不足（需 ' + need.energy + '）' };
    for (const id of Object.keys(need.bag)) {
      if (num(st.bag && st.bag[id]) < need.bag[id]) {
        return { ok: false, reason: '道具不足（' + resourceName(5, num(id)) + ' 需 ' + need.bag[id] + '）' };
      }
    }
    st.silver = num(st.silver) - need.silver;
    st.gold = num(st.gold) - need.gold;
    st.stamina = num(st.stamina) - need.stamina;
    st.energy = num(st.energy) - need.energy;
    Object.keys(need.res).forEach(k => { st.social.res[k] = num(st.social.res[k]) - need.res[k]; });
    Object.keys(need.bag).forEach(id => { if (PK() && PK().take) PK().take(st, id, need.bag[id]); });
    return { ok: true, cost: need };
  }

  // ---------- 帮派 ----------
  function guildLevelOf(exp) {
    // guild_info 末级 exp=0 为满级哨兵，不能作为「经验 >= 0」命中；按经验门槛升序取最高已达级
    const levels = (CFG().guild.levels || []).filter(r => num(r.level) <= 1 || num(r.exp) > 0);
    let lv = levels[0] || { level: 1 };
    for (const r of levels) {
      if (num(exp) >= num(r.exp)) lv = r;
      else break;
    }
    return lv;
  }
  function guildCreate(st, name) {
    ensure(st);
    const g = st.social.guild;
    if (g.name) return { ok: false, reason: '已加入帮派' };
    const cost = num(CFG().guild.parameters.found_guild_gold, 50000);
    if (num(st.gold) < cost) return { ok: false, reason: '元宝不足（建帮需 ' + cost + '）' };
    st.gold -= cost;
    g.name = name || '凌霄阁';
    g.exp = 0; g.fete = 0; g.contribution = 0; g.donated = 0;
    log(st, 'guild_create', g.name);
    return { ok: true, name: g.name, cost };
  }
  function guildFeteOf(id) {
    return (CFG().guild.fete || []).find(x => x.id === num(id)) || null;
  }
  function guildDonate(st, feteId) {
    ensure(st);
    const g = st.social.guild;
    if (!g.name) return { ok: false, reason: '请先创建帮派' };
    const f = guildFeteOf(feteId);
    if (!f) return { ok: false, reason: '无此祭祀档位' };
    const cost = [[f.priceType, f.priceValue, f.priceSize]];
    const pay = payTriplets(st, cost);
    if (!pay.ok) return pay;
    const crit = num(f.critChance) > 0 && Math.random() * 1000 < num(f.critChance);
    const mult = crit ? num(f.critMultiplier) / 100 : 1;
    const feteAdd = Math.max(1, Math.round(num(f.feteExp) * mult));
    const beforeLv = guildLevelOf(g.exp).level;
    g.fete += feteAdd;
    g.exp += num(f.guildExp) * mult;
    g.contribution += Math.round(num(f.perContribution) * mult);
    g.donated += 1;
    const lv = guildLevelOf(g.exp);
    bump(st, 'cultivate', 1);
    log(st, 'guild_donate', f.name + ' 祭祀+' + feteAdd + (crit ? ' 暴击' : ''));
    return { ok: true, fete: f.id, feteAdd, crit, levelUp: lv.level > beforeLv, level: lv.level, contribution: g.contribution };
  }
  function guildFeteClaim(st, idx) {
    ensure(st);
    const g = st.social.guild, k = String(idx);
    if (!g.name) return { ok: false, reason: '未加入帮派' };
    const lv = guildLevelOf(g.exp), need = (lv.fete || [])[idx];
    if (!need || g.fete < need) return { ok: false, reason: '祭祀进度不足（需 ' + need + '）' };
    if (g.feteClaimed[k]) return { ok: false, reason: '已领取' };
    const reward = (lv.feteRewards || [])[idx];
    g.feteClaimed[k] = true;
    const awards = awardTriplets(st, [reward], 'guild_fete_' + idx);
    return { ok: true, awards, reward };
  }
  function guildActivityClaim(st, actId) {
    ensure(st);
    const g = st.social.guild, k = String(actId);
    const act = (CFG().guild.activities || []).find(x => x.id === num(actId));
    if (!act) return { ok: false, reason: '无此帮派活动' };
    if (!g.name || guildLevelOf(g.exp).level < num(act.guildLevel)) return { ok: false, reason: '帮派等级不足（需 Lv.' + act.guildLevel + '）' };
    if (g.donated < 1) return { ok: false, reason: '需先参与一次祭祀' };
    if (g.activityClaimed[k]) return { ok: false, reason: '已领取' };
    g.activityClaimed[k] = true;
    const lv = guildLevelOf(g.exp);
    const awards = awardTriplets(st, [[1, 0, num(lv.donate, 20) * 100], [35, 86, 5]], 'guild_activity_' + actId);
    g.contribution += num(lv.donate, 20) * 5;
    return { ok: true, awards, act };
  }
  function guildSkillKey(sk) { return String(sk.id) + '_' + String(sk.lv); }
  function guildSkillEffect(st) {
    const g = st.social.guild;
    return Object.keys(g.skills).reduce((sum, k) => {
      const sk = (CFG().guild.skills || []).find(x => guildSkillKey(x) === k);
      return sum + (sk ? num(sk.value) : 0);
    }, 0);
  }
  function guildLearnSkill(st, key) {
    ensure(st);
    const g = st.social.guild;
    const sk = (CFG().guild.skills || []).find(x => guildSkillKey(x) === String(key));
    if (!sk) return { ok: false, reason: '无此帮派技能' };
    if (!g.name) return { ok: false, reason: '未加入帮派' };
    if (guildLevelOf(g.exp).level < num(sk.guildLv)) return { ok: false, reason: '帮派等级不足' };
    if (g.skills[String(key)]) return { ok: false, reason: '已学习' };
    if (g.contribution < num(sk.cost)) return { ok: false, reason: '帮派贡献不足（需 ' + sk.cost + '）' };
    g.contribution -= num(sk.cost);
    g.skills[String(key)] = 1;
    log(st, 'guild_skill', sk.name + ' Lv.' + sk.lv);
    return { ok: true, skill: sk };
  }

  // ---------- 家园 ----------
  function homelandBuildingDefs() {
    const seen = {};
    return (CFG().homeland.buildings || []).filter(b => {
      if (seen[b.buildingId]) return false;
      seen[b.buildingId] = 1;
      return true;
    });
  }
  function homelandRowOf(buildingId, lv) {
    const rows = (CFG().homeland.buildings || []).filter(b => b.buildingId === num(buildingId));
    if (!rows.length) return null;
    return rows.find(b => b.level === num(lv)) || rows.find(b => b.level === 1) || rows[0];
  }
  function homelandStateOf(st, buildingId) {
    const k = String(buildingId);
    // 真机新服无已建家园建筑：初始 0 级，升级后才产出资源与全队属性
    const u = st.social.homeland.buildings[k] || { lv: 0, got: 0 };
    st.social.homeland.buildings[k] = u;
    return u;
  }
  function homelandUpgrade(st, buildingId) {
    ensure(st);
    const def = homelandBuildingDefs().find(b => b.buildingId === num(buildingId));
    if (!def) return { ok: false, reason: '无此建筑' };
    const u = homelandStateOf(st, buildingId);
    const next = homelandRowOf(buildingId, u.lv + 1);
    if (!next || next.level === u.lv) return { ok: false, reason: '已达最高等级' };
    if (num(next.playerLv) > num(st.level, 1)) return { ok: false, reason: '主角等级不足（需 Lv.' + next.playerLv + '）' };
    const pay = payTriplets(st, next.costs);
    if (!pay.ok) return pay;
    u.lv = next.level; u.got = 0;
    st.social.homeland.upgrades += 1;
    bump(st, 'cultivate', 1);
    log(st, 'homeland_upgrade', def.name + ' Lv.' + u.lv);
    return { ok: true, building: def.name, level: u.lv, cost: pay.cost };
  }
  function homelandHarvest(st, buildingId) {
    ensure(st);
    const def = homelandBuildingDefs().find(b => b.buildingId === num(buildingId));
    if (!def) return { ok: false, reason: '无此建筑' };
    const u = homelandStateOf(st, buildingId);
    if (u.got >= u.lv) return { ok: false, reason: '已收获' };
    const row = homelandRowOf(buildingId, u.lv);
    u.got = u.lv;
    st.social.homeland.harvests += 1;
    const awards = awardTriplets(st, row.outputs.map(o => [o[0], o[1], o[2] * u.lv]), 'homeland_harvest_' + buildingId);
    return { ok: true, awards, building: def.name, level: u.lv };
  }
  function homelandTaskClaim(st, taskId) {
    ensure(st);
    const h = st.social.homeland, k = String(taskId);
    const t = (CFG().homeland.tasks || []).find(x => x.id === num(taskId));
    if (!t) return { ok: false, reason: '无此家园任务' };
    if (h.tasksClaimed[k]) return { ok: false, reason: '已领取' };
    if (h.harvests + h.upgrades < num(t.taskValue, 9999)) return { ok: false, reason: '进度不足（' + (h.harvests + h.upgrades) + '/' + t.taskValue + '）' };
    h.tasksClaimed[k] = true;
    const awards = awardTriplets(st, t.rewards, 'homeland_task_' + taskId);
    return { ok: true, awards, task: t };
  }
  function homelandAttrs(st) {
    return homelandBuildingDefs().reduce((acc, def) => {
      const u = homelandStateOf(st, def.buildingId), row = homelandRowOf(def.buildingId, u.lv);
      (row.attrs || []).forEach(([t, v]) => { if (t && v) acc.push([t, v * u.lv]); });
      return acc;
    }, []);
  }

  // ---------- 仙灵 ----------
  function soulEntry(id) { return (CFG().soul.info || []).find(x => x.id === num(id)) || null; }
  function soulUnit(st, id) {
    const k = String(id), items = st.social.soul.items;
    if (!items[k]) items[k] = { level: 1, rank: 0, exp: 0 };
    return items[k];
  }
  function soulAttrs(st, id) {
    const e = soulEntry(id), u = soulUnit(st, id);
    if (!e) return [];
    return (e.attrs || []).filter(a => a[0] && (a[1] || a[2] || a[3]))
      .map(([t, base, lvup, rank]) => [t, num(base) + num(u.level - 1) * num(lvup) + num(u.rank) * num(rank)]);
  }
  function soulMaxLevel(id) {
    const e = soulEntry(id);
    if (!e) return 1;
    let lv = 1;
    while (CFG().soul.lvup[e.lvupId + '_' + (lv + 1)] != null) lv++;
    return lv;
  }
  function soulLevelUp(st, id) {
    ensure(st);
    const e = soulEntry(id), u = soulUnit(st, id);
    if (!e) return { ok: false, reason: '无此仙灵' };
    const max = soulMaxLevel(id);
    if (u.level >= max) return { ok: false, reason: '已满级' };
    const exp = num(CFG().soul.lvup[e.lvupId + '_' + (u.level + 1)], 0);
    const pay = payTriplets(st, [[1, 0, Math.max(10, exp)]]);
    if (!pay.ok) return pay;
    u.level += 1;
    bump(st, 'cultivate', 1);
    log(st, 'soul_levelUp', e.name + ' Lv.' + u.level);
    return { ok: true, level: u.level, exp };
  }
  function soulRankUp(st, id) {
    ensure(st);
    const e = soulEntry(id), u = soulUnit(st, id);
    if (!e) return { ok: false, reason: '无此仙灵' };
    const step = (CFG().soul.rank || []).find(r => r.id === e.rankId && r.level === u.rank + 1);
    if (!step) return { ok: false, reason: '已满阶' };
    if (u.level < num(step.lvupLevel)) return { ok: false, reason: '需强化至 Lv.' + step.lvupLevel };
    const costs = [[1, 0, num(step.silver)]].concat(step.costs || []);
    const pay = payTriplets(st, costs);
    if (!pay.ok) return pay;
    u.rank = step.level;
    bump(st, 'cultivate', 1);
    log(st, 'soul_rankUp', e.name + ' 突破 ' + u.rank);
    return { ok: true, rank: u.rank, step };
  }
  function soulEquip(st, id, slot) {
    ensure(st);
    const e = soulEntry(id);
    if (!e) return { ok: false, reason: '无此仙灵' };
    const team = st.social.soul.team, i = Math.max(0, Math.min(team.length - 1, num(slot)));
    const old = team[i];
    const dup = team.indexOf(String(id));
    if (dup >= 0 && dup !== i) team[dup] = old || null;
    team[i] = String(id);
    log(st, 'soul_equip', e.name + ' 上阵槽' + (i + 1));
    return { ok: true, slot: i, entry: e };
  }
  function soulTeamBonus(st) {
    return (st.social.soul.team || []).filter(Boolean).reduce((acc, id) => {
      soulAttrs(st, id).forEach(([t, v]) => acc.push([t, v]));
      return acc;
    }, []);
  }

  // ---------- 头衔 ----------
  function titleEntry(level) { return (CFG().title.info || []).find(x => x.id === num(level)) || null; }
  function titleCanUpgrade(st) {
    ensure(st);
    const next = titleEntry(st.social.title.level + 1);
    if (!next) return { ok: false, reason: '已达最高头衔', next: null };
    const power = window.KnightCultivate ? window.KnightCultivate.teamPowerOf(st) : num(st.power);
    const pts = num(st.taskStats && st.taskStats.points);
    const reason = [];
    if (power < num(next.needPower)) reason.push('战力不足（需 ' + next.needPower + '）');
    if (pts < num(next.costTaskPoint)) reason.push('目标点不足（需 ' + next.costTaskPoint + '）');
    if (num(next.needItemSize) > 0 && num(st.bag && st.bag[String(next.needItemValue)]) < num(next.needItemSize))
      reason.push('道具不足');
    return { ok: !reason.length, reason: reason.join('；'), next, power, pts };
  }
  function titleUpgrade(st) {
    ensure(st);
    const chk = titleCanUpgrade(st);
    if (!chk.ok) return chk;
    const next = chk.next;
    if (num(next.needItemSize) > 0) {
      const k = String(next.needItemValue);
      st.bag[k] = num(st.bag[k]) - num(next.needItemSize);
    }
    st.social.title.level = next.id;
    log(st, 'title_upgrade', next.name + ' (战力+' + titlePowerOf(st) + ')');
    return { ok: true, title: next };
  }
  function titleAttrs(st) {
    // 真机新服头衔等级为 0，未授予任何头衔属性
    const lv = num(st.social.title.level);
    if (lv <= 0) return [];
    const cur = titleEntry(lv);
    return cur ? (cur.attrs || []).filter(([t, v]) => t && v) : [];
  }
  function titlePowerOf(st) {
    return titleAttrs(st).reduce((s, [t, v]) => s + (t === 15 || t === 16 ? num(v) * 20 : num(v) * 0.5), 0);
  }

  // ---------- 西游真经（月光宝盒） ----------
  const MOON_TIERS = [['copper', 'copperboxStar', 'copperDrop', '铜宝箱'],
    ['silver', 'silverboxStar', 'silverDrop', '银宝箱'],
    ['gold', 'goldboxStar', 'goldDrop', '金宝箱']];
  function moonStars(st) {
    return Object.keys(st.stars || {}).reduce((s, k) => s + num(st.stars[k]), 0);
  }
  function moonBoxState(st, chId, tier) {
    const ch = (CFG().moon.chapters || []).find(x => x.id === num(chId));
    const cfg = MOON_TIERS.find(t => t[0] === tier);
    if (!ch || !cfg) return { ok: false, reason: '无此章节宝箱' };
    const k = ch.id + '_' + tier;
    return { ok: true, chapter: ch, tier, label: cfg[3], need: num(ch[cfg[1]]), drop: num(ch[cfg[2]]),
      claimed: !!st.social.moon.boxes[k], can: !st.social.moon.boxes[k] && moonStars(st) >= num(ch[cfg[1]]) };
  }
  function moonClaimBox(st, chId, tier) {
    ensure(st);
    const b = moonBoxState(st, chId, tier);
    if (!b.ok) return b;
    if (b.claimed) return { ok: false, reason: '已领取' };
    if (!b.can) return { ok: false, reason: '星数不足（需 ' + b.need + '）' };
    st.social.moon.boxes[b.chapter.id + '_' + tier] = true;
    // 章节宝箱按原版 drop_id 给出星数等价奖励（drop_id 为客户端特效/配置索引，离线等价为银两+元宝）
    const factor = tier === 'gold' ? 3 : tier === 'silver' ? 2 : 1;
    const awards = awardTriplets(st, [[1, 0, num(b.chapter.starSum) * 100 * factor],
      [2, 0, 20 * factor]], 'moon_box_' + chId + '_' + tier);
    return { ok: true, awards, box: b };
  }

  // ---------- 三界逐鹿 ----------
  const TG_PARAM = () => CFG().threegroup.parameters || {};
  function tgChallengeCost() { return num(TG_PARAM().challenge_cost_mobility, 10); }
  function tgMaxAttacks() { return num(TG_PARAM().monster_attack_count, 10); }
  function tgOpponentPower(group) { return 12000 + num(group) * 8000; }
  function tgChallenge(st, group) {
    ensure(st);
    const g = (CFG().threegroup.groups || []).find(x => x.group === num(group));
    if (!g) return { ok: false, reason: '无此阵营' };
    const t = st.social.threegroup;
    if (t.attackCount >= tgMaxAttacks()) return { ok: false, reason: '今日挑战次数已用完' };
    if (t.mobility < tgChallengeCost()) return { ok: false, reason: '行动力不足（需 ' + tgChallengeCost() + '）' };
    const cost = tgChallengeCost();
    t.mobility -= cost;
    t.attackCount += 1;
    t.group = g.group;
    const power = window.KnightCultivate ? window.KnightCultivate.teamPowerOf(st) : 0;
    const win = power >= tgOpponentPower(g.group);
    if (win) {
      t.wins += 1;
      const score = num(TG_PARAM().tower_score_value, 1000) / 10;
      t.score += score;
      t.mainExp += 1;
      const build = (CFG().threegroup.mainBuild || []).find(b => b.lv === t.mainLv);
      if (build && t.mainExp >= num(build.needExp)) { t.mainExp -= num(build.needExp); t.mainLv += 1; }
      const rk = (CFG().threegroup.ranks || []).find(r => r.type === 1 && t.score >= r.minRank && t.score <= r.maxRank);
      const awards = awardTriplets(st, rk ? [rk.rewards[1], [2, 0, num(rk.rewards[2][2]) / 100]] : [[1, 0, 5000]], 'tg_challenge');
      log(st, 'tg_challenge', '击败' + g.name + ' +' + score + ' 积分');
      return { ok: true, win: true, score, awards, group: g, rank: rk };
    }
    log(st, 'tg_challenge', '不敌' + g.name);
    return { ok: true, win: false, score: 0, group: g, needPower: tgOpponentPower(g.group), power };
  }
  function tgTaskClaim(st, taskId) {
    ensure(st);
    const t = st.social.threegroup, k = String(taskId);
    const task = (CFG().threegroup.tasks || []).find(x => x.id === num(taskId));
    if (!task) return { ok: false, reason: '无此三界任务' };
    if (t.taskClaimed[k]) return { ok: false, reason: '已领取' };
    if (t.score < num(task.scoreLimit)) return { ok: false, reason: '积分不足（需 ' + task.scoreLimit + '）' };
    if (task.preId && !t.taskClaimed[String(task.preId)]) return { ok: false, reason: '需先完成前置任务' };
    t.taskClaimed[k] = true;
    const awards = awardTriplets(st, task.rewards, 'tg_task_' + taskId);
    return { ok: true, awards, task };
  }

  // 供 KnightCultivate.collectAttrs 统一叠加：头衔 + 家园建筑 + 仙灵上阵 + 帮派技能
  function teamBonus(st) {
    ensure(st);
    const attrs = [].concat(titleAttrs(st), homelandAttrs(st), soulTeamBonus(st));
    const bonus = num(guildSkillEffect(st));
    if (bonus) attrs.push([6, bonus]);
    return attrs;
  }

  window.SocialKernel = {
    ensure, ATTR, nameOf: resourceName, awardTriplets, payTriplets, teamBonus,
    guild: { levelOf: guildLevelOf, create: guildCreate, feteOf: guildFeteOf, donate: guildDonate,
      feteClaim: guildFeteClaim, activityClaim: guildActivityClaim, learnSkill: guildLearnSkill,
      skillEffect: guildSkillEffect, skillKey: guildSkillKey },
    homeland: { defs: homelandBuildingDefs, rowOf: homelandRowOf, stateOf: homelandStateOf,
      upgrade: homelandUpgrade, harvest: homelandHarvest, taskClaim: homelandTaskClaim, attrs: homelandAttrs },
    soul: { entry: soulEntry, unit: soulUnit, attrs: soulAttrs, maxLevel: soulMaxLevel,
      levelUp: soulLevelUp, rankUp: soulRankUp, equip: soulEquip, teamBonus: soulTeamBonus },
    title: { entry: titleEntry, canUpgrade: titleCanUpgrade, upgrade: titleUpgrade,
      attrs: titleAttrs, powerOf: titlePowerOf },
    moon: { stars: moonStars, boxState: moonBoxState, claimBox: moonClaimBox },
    threegroup: { cost: tgChallengeCost, maxAttacks: tgMaxAttacks, opponentPower: tgOpponentPower,
      challenge: tgChallenge, taskClaim: tgTaskClaim }
  };
})();
