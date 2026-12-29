/* 原版功能解锁总览：复刻 FunctionCheck 封锁过程，可观察每一级解锁什么
 * 数据源：app/cfg/function_level_info.luac + app/cfg/role_info.luac
 */
(function () {
  'use strict';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function show(state, onClose) {
    const G = window.FunctionGate;
    if (!G) return;
    const stage = document.getElementById('stage') || document.body;
    const old = stage.querySelector('.unlock-panel');
    if (old) { old.remove(); return; }
    const lv = Number(state.level) || 1;
    const need = (window.ROLE_LEVEL_INFO || {}).expToNext || {};
    const needExp = need[String(lv)] || 0;
    const next = G.nextUnlocks(lv);
    const levels = Object.keys((window.FUNCTION_LEVEL_INFO || {}).unlocksByLevel || {})
      .map(Number).sort((a, b) => a - b);
    const d = document.createElement('div');
    d.className = 'dialog unlock-panel';
    d.innerHTML = '<div class="panel" style="position:relative;width:560px;max-height:880px;overflow:hidden;padding:18px 20px;' +
      'background:linear-gradient(#3a2414,#231408);border:2px solid #d4a658;border-radius:10px;color:#ffe9b8;' +
      'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #8b6531;padding-bottom:10px">' +
      '<b style="font-size:22px;color:#ffd97a">功能解锁 · 当前 Lv.' + lv + '</b>' +
      '<button class="btn ghost" data-close style="height:34px;padding:0 14px">关闭</button></div>' +
      '<div style="font:13px/1.7 sans-serif;color:#d8c08e;margin:8px 0">' +
      '主角经验 ' + (Number(state.exp) || 0) + ' / ' + needExp +
      (next ? '　·　下一解锁 Lv.' + next.level + '：' + next.items.slice(0, 4).map(u => esc(u.name)).join('、') : '　·　已全部解锁') +
      '<br>通关主线副本、扫荡与完成任务获得主角经验，达到原版等级后自动开放对应功能。</div>' +
      '<div style="height:620px;overflow-y:auto;padding-right:6px">' +
      levels.map(l => {
        const items = G.unlocksAt(l);
        const opened = l <= lv;
        return '<div style="margin:8px 0;padding:8px 10px;border-radius:6px;border:1px solid ' +
          (opened ? '#7a9a52' : '#665138') + ';background:' + (opened ? 'rgba(72,104,44,.28)' : 'rgba(30,18,8,.55)') + '">' +
          '<div style="font-weight:bold;color:' + (opened ? '#b8f29a' : '#ffd97a') + '">Lv.' + l +
          (opened ? ' · 已解锁' : ' · 还差 ' + (l - lv) + ' 级') + '</div>' +
          '<div style="font:12px/1.65 sans-serif;color:' + (opened ? '#d9ecc8' : '#c8b28c') + '">' +
          items.map(u => esc(u.name) + '（' + esc(u.comment || ('Lv.' + l + '开启')) + '）').join('<br>') +
          '</div></div>';
      }).join('') + '</div></div>';
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]') || e.target === d) { d.remove(); if (onClose) onClose(); }
    });
    stage.appendChild(d);
  }
  window.UnlockPanel = { show };
})();
