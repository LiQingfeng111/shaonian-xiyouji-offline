/* 原版功能封锁/解锁链 1:1 复刻
 * 取证：app/responder/FunctionCheck.luac（funcIsOpened / funcIsVisible / getFunctionDesc）
 *      app/responder/ConditionCheck.luac（match -> G_Popup.tip(errMsg)）
 *      app/responder/UserCheck.luac（enoughLevel -> G_Me.userData.level >= needLv）
 *      app/cfg/function_level_info.luac（727 条功能，含每级精确飘字 comment）
 *      app/cfg/role_info.luac（130 级主角经验曲线）
 */
(function () {
  'use strict';
  const INFO = () => window.FUNCTION_LEVEL_INFO || { byId: {}, unlocksByLevel: {} };
  const ROLE = () => window.ROLE_LEVEL_INFO || { expToNext: {} };

  // 与 FunctionCheck.funcIsOpened(funcId, callback, level) 同语义
  function funcIsOpened(fid, state, level) {
    const f = INFO().byId[String(fid)];
    if (!f) return { ok: true, needLv: 1, comment: '默认开启', vip: false };
    let needLv = f.level || 1;
    // 离线单机非超服、无永久卡加成，super_level 仅超服生效
    const userLv = typeof level === 'number' ? level : (Number(state && state.level) || 1);
    const userCheck = userLv >= needLv;
    const isVip = (f.vip || 0) > 0;
    const needVipLevel = isVip ? (f.vip_level || 0) : 99;
    const userVipLevel = Number(state && state.vipLevel) || 0;
    const ok = userCheck || (isVip && userVipLevel >= needVipLevel);
    return { ok, needLv, comment: f.comment || '等级不足', vip: isVip,
      vipLevel: needVipLevel, name: f.name || '', desc: f.description || '', fid: Number(fid) };
  }

  // 与 FunctionCheck.funcIsVisible(functionId, level) 同语义
  function funcIsVisible(fid, level) {
    const f = INFO().byId[String(fid)];
    if (!f) return true;
    return (Number(level) || 1) >= (f.show_level || 1);
  }

  // 与 FunctionCheck.getFunctionDesc(functionId, isOrigin) 同语义
  function getFunctionDesc(fid, isOrigin) {
    const f = INFO().byId[String(fid)];
    if (!f) return '默认开启';
    if (isOrigin) return f.comment || '';
    if ((f.vip || 0) > 0) return f.level + '级且VIP' + f.vip_level + '开启';
    return 'Lv.' + f.level + ' 开启';
  }

  // G_Popup.tip(errMsg) 的等价飘字
  function tip(msg) {
    if (window.showHelperBanner) window.showHelperBanner(msg);
    else if (window.ActivityRuntimeUI && window.ActivityRuntimeUI.toast) window.ActivityRuntimeUI.toast(null, msg);
  }

  // 顶部 108 格入口门槛检查：失败按原版 comment 飘字并拦截
  function gateTopMenu(it, state) {
    if (!it || it.fid == null) return { ok: true };
    const r = funcIsOpened(it.fid, state);
    if (!r.ok) tip(r.comment);
    return r;
  }

  // 主城底部/更多按钮门槛：按 act 名称映射到 function_level_info 的权威功能 ID
  const ACT_FID = {
    'adventure': 1011, '冒险': 1011,
    'task': 1150, '任务': 1150,
    'scripture': 2130, '西游真经': 2130,
    'guild': 6000, '帮派': 6000,
    'reborn': 112002, '重生': 112002
  };
  function gateAction(act, state) {
    const fid = ACT_FID[act];
    if (!fid) return { ok: true };
    const r = funcIsOpened(fid, state);
    if (!r.ok) tip(r.comment);
    return r;
  }

  // 升级：按原版 role_info.experience 累计经验曲线，返回跨级与解锁清单
  function gainExp(state, exp) {
    const curve = ROLE().expToNext;
    const before = Number(state.level) || 1;
    state.exp = (Number(state.exp) || 0) + (Number(exp) || 0);
    let lv = before;
    while (curve[String(lv)] && state.exp >= curve[String(lv)] && lv < 130) {
      state.exp -= curve[String(lv)];
      lv++;
    }
    state.level = lv;
    const unlocked = [];
    if (lv > before) {
      for (let l = before + 1; l <= lv; l++) {
        (INFO().unlocksByLevel[String(l)] || []).forEach(u => unlocked.push(Object.assign({ level: l }, u)));
      }
      // 主角卡等级跟随主角（与 game.js:syncMainHeroes 同口径）
      if (window.HeroRules && window.HeroRules.isMainRole) {
        (state.roster || []).forEach(h => {
          if (window.HeroRules.isMainRole(h)) h.level = Math.min(260, lv);
        });
      }
    }
    return { levelUp: lv > before, before, level: lv, unlocked };
  }

  function unlocksAt(level) {
    const out = (INFO().unlocksByLevel[String(level)] || []).slice();
    return out.sort((a, b) => a.id - b.id);
  }

  function nextUnlocks(level) {
    const keys = Object.keys(INFO().unlocksByLevel).map(Number).filter(l => l > (Number(level) || 1)).sort((a, b) => a - b);
    return keys.length ? { level: keys[0], items: unlocksAt(keys[0]) } : null;
  }

  window.FunctionGate = {
    funcIsOpened, funcIsVisible, getFunctionDesc,
    gateTopMenu, gateAction, gainExp, unlocksAt, nextUnlocks, tip, ACT_FID
  };
})();
