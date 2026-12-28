/* 04 神将养成的原版数值规则（对照 app/scenes/team/TeamUtils.luac、TeamShengjiLayer.luac、TeamTupoLayer.luac）
 * 数据源：data/game-data.js 的 knight_ranks / knight_exp / lvup_silver（由 rea_work/gen_full_data.py 从原包提取）
 *
 * 原版口径：
 *  - 三围：hp = base_hp + develop_hp*(level-1)，atk/def 同理（TeamShengjiLayer:_updateBaseAttrValue）
 *  - 升级：knight_exp_info.get(level, exp_type).exp 为当前等级升到下一级所需经验；
 *          经验来自吞噬其他神将（离线单机等价为「神将经验池」state.heroExpPool，战斗胜利进入）；
 *          银两 = 实际消耗经验 * lvup_silver（parameter_info lvup_silver=1000 → 1 经验 1 银两）。
 *  - 等级上限：不能超过主角等级，且不超过经验表最高等级 260（TeamShengjiLayer:_checkKnightLevel）。
 *  - 主角卡（exp_type=0）：等级/经验直接跟随主角（TeamUtils.getKnightLevelUpPreview 的 expType==0 分支）。
 *  - 突破：需 当前等级 >= 当前突破行的 level_limit；消耗 当前突破行 cost_money 银两；
 *          成功后突破等级 +1，三围改用新突破行（TeamTupoLayer:_tupoCheck / _updateView）。
 */
(function () {
  'use strict';
  const G = () => (window.GAME_DATA || {});
  const MAX_LEVEL = 260;

  function rows(h) { const id = h && (h.id != null ? h.id : h.uid); return (G().knight_ranks || {})[String(id)] || []; }
  function rankOf(h) { return Math.max(0, Number(h && h.rank) || 0); }
  function rowByRank(h, rank) {
    const arr = rows(h);
    for (let i = 0; i < arr.length; i++) if (arr[i][0] === rank) return arr[i];
    return arr[Math.min(rank, arr.length - 1)] || null;
  }
  function rankRow(h) { return rowByRank(h, rankOf(h)); }
  function nextRow(h) {
    const arr = rows(h);
    const r = rankOf(h);
    for (let i = 0; i < arr.length; i++) if (arr[i][0] === r + 1) return arr[i];
    return null;
  }
  // 原版 knight_info.max_rank 为突破上限
  function maxRank(h) { return Math.max(0, Number(h && h.max_rank) || 0); }
  function attrs(h) {
    const r = rankRow(h);
    const lv = Math.max(1, Number(h && h.level) || 1);
    if (!r) return { hp: 0, atk: 0, def: 0, row: null };
    return {
      hp: r[4] + r[7] * (lv - 1),
      atk: r[2] + r[5] * (lv - 1),
      def: r[3] + r[6] * (lv - 1),
      row: r
    };
  }
  function isMainRole(h) { return !!h && (Number(h.exp_type) || 0) === 0; }
  function expNeed(h) {
    if (!h || isMainRole(h)) return 0;
    const t = (G().knight_exp || {})[String(h.exp_type)];
    return (t && t[Math.max(0, (h.level || 1) - 1)]) || 0;
  }
  function levelCap(state) { return Math.min(MAX_LEVEL, Math.max(1, Number(state && state.level) || 1)); }
  function silverFactor() { return Number(G().lvup_silver) || 1; }

  // 升级：从神将经验池投入经验，按原版经验曲线逐级结算，银两 = 消耗经验 * lvup_silver
  function levelUp(h, state) {
    if (!h) return { ok: false, reason: 'hero' };
    if (isMainRole(h)) return { ok: false, reason: 'main' };
    const cap = levelCap(state);
    if ((h.level || 1) >= cap) return { ok: false, reason: 'cap', cap: cap };
    const pool = Math.floor(Number(state.heroExpPool) || 0);
    if (pool <= 0) return { ok: false, reason: 'exp' };
    const factor = silverFactor();
    const afford = Math.floor((Number(state.silver) || 0) / factor);
    let budget = Math.min(pool, afford);
    if (budget <= 0) return { ok: false, reason: 'silver' };
    h.exp = Math.max(0, Number(h.exp) || 0);
    let used = 0, levels = 0;
    while (budget > 0 && h.level < cap) {
      const need = expNeed(h);
      if (!need) break;
      if (h.exp + budget >= need) {
        const use = need - h.exp;
        h.exp = 0; h.level++; levels++; used += use; budget -= use;
      } else {
        h.exp += budget; used += budget; budget = 0;
      }
    }
    if (used <= 0) return { ok: false, reason: levels ? 'cap' : 'exp' };
    const silver = Math.floor(used * factor);
    state.heroExpPool = Math.max(0, pool - used);
    state.silver = Math.max(0, (Number(state.silver) || 0) - silver);
    return { ok: true, levels: levels, expUsed: used, silver: silver, level: h.level };
  }

  // 「升级」按钮的预览数值（未扣除）：本次可投入经验 / 消耗银两 / 预计可升等级
  function preview(h, state) {
    const cap = levelCap(state);
    if (!h || isMainRole(h) || h.level >= cap) return { exp: 0, silver: 0, levels: 0, cap: cap };
    const factor = silverFactor();
    const pool = Math.floor(Number(state.heroExpPool) || 0);
    const afford = Math.floor((Number(state.silver) || 0) / factor);
    let budget = Math.min(pool, afford), lv = h.level, ex = Math.max(0, Number(h.exp) || 0), used = 0, levels = 0;
    while (budget > 0 && lv < cap) {
      const t = (G().knight_exp || {})[String(h.exp_type)];
      const need = (t && t[lv - 1]) || 0;
      if (!need) break;
      if (ex + budget >= need) { const use = need - ex; ex = 0; lv++; levels++; used += use; budget -= use; }
      else { ex += budget; used += budget; budget = 0; }
    }
    return { exp: used, silver: Math.floor(used * factor), levels: levels, cap: cap };
  }

  function tupoCheck(h, state) {
    const row = rankRow(h), nx = nextRow(h), mr = maxRank(h);
    if (!row) return { ok: false, reason: 'none' };
    if (rankOf(h) >= mr || !nx) return { ok: false, reason: 'max', row: row, next: nx };
    if ((Number(h.level) || 1) < row[1]) return { ok: false, reason: 'level', need: row[1], row: row, next: nx };
    const cost = row[8] || 0;
    if ((Number(state && state.silver) || 0) < cost) return { ok: false, reason: 'silver', cost: cost, row: row, next: nx };
    return { ok: true, cost: cost, row: row, next: nx };
  }
  function tupo(h, state) {
    const chk = tupoCheck(h, state);
    if (!chk.ok) return chk;
    state.silver = Math.max(0, (Number(state.silver) || 0) - chk.cost);
    h.rank = rankOf(h) + 1;
    // 原版突破后 cfgRankData 切换为新行；形态 res_id 变化时同步更新头像/立绘
    const newRes = chk.next[10];
    if (newRes && newRes !== h.res_id) {
      h.res_id = newRes;
      const p = (G().perf || {})[String(newRes)];
      if (p && p.icon) h.icon = 'assets/icon/knight/' + p.icon + '.png';
      if (p && p.fullpic) h.fullpic = p.fullpic;
    }
    return { ok: true, cost: chk.cost, rank: h.rank, next: chk.next };
  }
  // 原版「升级」按钮文案：可升等级 / 消耗
  window.HeroRules = {
    MAX_LEVEL: MAX_LEVEL, rows: rows, rankRow: rankRow, nextRow: nextRow, maxRank: maxRank,
    attrs: attrs, isMainRole: isMainRole, expNeed: expNeed, levelCap: levelCap,
    silverFactor: silverFactor, levelUp: levelUp, preview: preview,
    tupoCheck: tupoCheck, tupo: tupo
  };
})();
