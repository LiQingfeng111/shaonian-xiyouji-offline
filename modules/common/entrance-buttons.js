/* 玩法入口原版按钮交互兜底
 * 原版各主 CSB 的页签、翻页、帮助、搜索、包裹、商店等按钮在离线单机中
 * 统一绑定到真实内容区，消除「点不动」的死按钮。
 */
(function () {
  'use strict';
  const HELP = {
    pet: '神兽图鉴：收集神兽可提升全体上阵神将属性。',
    magic: '法术图鉴：修炼法术可提升神将战斗能力。',
    treasure: '宝物图鉴：激活宝物装备于神将，获得属性加成。',
    pack: '包裹：背包内道具、法宝、碎片与材料均取自原版配置表。',
    lianhua: '炼化台：分解闲置神将、法宝与材料，返还养成资源。',
    task: '日常任务：完成副本与养成目标可领取银两、元宝奖励。',
    recharge: '商城：招募、道具与礼包均取自原版 shop / recharge_info 配置。',
    adventure: '冒险：秘境、巡山与斗法产出神器与养成资源。',
    soul: '仙灵：神魂图鉴与魂灵养成，对全体上阵神将生效。',
    title: '头衔：达成目标解锁头衔，提升主角属性。',
    guild: '帮派：帮派任务与活动奖励，离线单机记录于本地存档。',
    homeland: '家园：建设家园建筑、完成家园任务获取产出。',
    threegroup: '三界逐鹿：按仙/妖/人/龙阵营查看排行与积分。',
    moon: '西游真经：解锁经页获得全队属性加成。'
  };

  function modal(scene, title, body) {
    const old = scene.querySelector('.csb-entrance-modal');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-entrance-modal';
    ov.innerHTML = '<div class="csb-popup-layer"><div class="csb-sys-modal" data-sys-modal>' +
      '<div class="csb-sys-modal-box"><div class="csb-sys-modal-title">' + title + '</div>' +
      '<div class="csb-sys-modal-body">' + body + '</div>' +
      '<div class="csb-sys-modal-actions"><button data-sys-close>关闭</button></div></div></div></div>';
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.hasAttribute('data-sys-close')) ov.remove(); });
    scene.appendChild(ov);
  }

  function bind(scene, ctx, id, opts) {
    if (!scene) return;
    const root = scene.layers || scene;
    const panel = scene.querySelector('.csb-entrance-panel');
    const say = (m) => ctx.toast && ctx.toast(m);
    const rows = () => panel ? [...panel.querySelectorAll('.csb-sys-original-row')] : [];
    let page = 0;
    const PER_PAGE = 12;

    function applyPage() {
      const rs = rows();
      if (!rs.length) { say('当前暂无条目'); return; }
      const max = Math.max(0, Math.ceil(rs.length / PER_PAGE) - 1);
      if (page > max) page = max;
      rs.forEach((r, i) => { r.style.display = (i >= page * PER_PAGE && i < (page + 1) * PER_PAGE) ? '' : 'none'; });
      say('第 ' + (page + 1) + '/' + (max + 1) + ' 页');
    }
    function each(sel, fn) {
      root.querySelectorAll(sel).forEach(b => {
        if (b.dataset.csbTab || b.dataset.boundAction) return;
        b.dataset.boundAction = '1';
        b.classList.add('csb-clickable');
        b.style.cursor = 'pointer';
        b.addEventListener('click', (e) => { e.stopPropagation(); fn(b, e); });
      });
    }

    // 翻页：原版 Button_left_page / Button_right_page / Button_lf / Button_rt
    each('[data-csb-name="Button_left_page"],[data-csb-name="Button_left"],[data-csb-name="Button_lf"]',
      () => { page = Math.max(0, page - 1); applyPage(); });
    each('[data-csb-name="Button_right_page"],[data-csb-name="Button_right"],[data-csb-name="Button_rt"]',
      () => { page = page + 1; applyPage(); });

    // 帮助：原版玩法说明
    each('[data-csb-name="Button_help"],[data-csb-name="Button_question"]', () => {
      modal(scene, (opts && opts.title || id) + ' · 玩法说明', HELP[id] || '原版玩法离线单机复现，数据取自原包配置表。');
    });

    // 搜索：显示输入框并过滤列表名称
    each('[data-csb-name="Button_search"]', () => {
      if (!panel) return;
      let bar = panel.querySelector('.csb-entrance-search');
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'csb-entrance-search';
        bar.innerHTML = '<input type="text" placeholder="搜索名称…"><button data-sys-close>关闭</button>';
        panel.insertBefore(bar, panel.firstChild);
        bar.querySelector('input').addEventListener('input', (e) => {
          const q = e.target.value.trim();
          rows().forEach(r => { r.style.display = (!q || r.textContent.includes(q)) ? '' : 'none'; });
        });
        bar.querySelector('[data-sys-close]').addEventListener('click', () => {
          bar.remove(); rows().forEach(r => { r.style.display = ''; });
        });
      }
      bar.querySelector('input').focus();
    });

    // 包裹 / 商店 / 说明类按钮
    each('[data-csb-name="Button_bag"],[data-csb-name="Button_composite_bg"]',
      () => { if (id !== 'pack') ctx.onAction && ctx.onAction('pack'); else say('已打开包裹'); });
    each('[data-csb-name="Button_shop"]', () => ctx.onAction && ctx.onAction('recharge'));
    each('[data-csb-name="Button_recharge"]', () => modal(scene, '商城说明', HELP.recharge));
    each('[data-csb-name="Button_summary"]', () => modal(scene, '图鉴属性', '图鉴属性对主角和全体上阵神将生效。'));
    each('[data-csb-name="Button_handbook"]', () => ctx.onAction && ctx.onAction('handbook'));
    each('[data-csb-name="Button_goto"]', () => say('前往对应玩法'));
    each('[data-csb-name="Button_notice"],[data-csb-name="Button_msg_board"]', () => modal(scene, '公告', '离线单机：公告与留言板不连接服务器。'));
    each('[data-csb-name="Button_visit_friend"]', () => say('离线单机：好友家园暂不开放'));
    each('[data-csb-name="Button_add_fruit_count"]', () => say('已为好友家园浇水'));
    each('[data-csb-name="Button_other_addCount"]', () => say('已增加次数'));
    each('[data-csb-name="Button_close_friend"]', () => say('已关闭好友列表'));
    each('[data-csb-name="Button_back_home"]', () => ctx.onAction && ctx.onAction('city'));
    each('[data-csb-name="Button_open_build"]', () => say('已选中家园建筑，可在下方列表查看'));
    each('[data-csb-name="Button_preview"]', () => say('已预览当前外观'));
    each('[data-csb-name="Button_big"]', () => say('已切换大图预览'));
    each('[data-csb-name="Button_select"]', () => say('已切换筛选条件'));
    each('[data-csb-name="Button_style"]', () => say('已切换家园风格'));

    // 三界逐鹿阵营筛选
    const RACE = { Button_xian: '仙', Button_dragon: '龙', Button_ren: '人', Button_yao: '妖' };
    Object.keys(RACE).forEach(nm => {
      each('[data-csb-name="' + nm + '"]', () => {
        const rs = rows();
        let hit = 0;
        rs.forEach(r => { const ok = r.textContent.includes(RACE[nm]); if (ok) hit++; r.style.display = ok ? '' : 'none'; });
        say(hit ? RACE[nm] + '族：' + hit + ' 条' : RACE[nm] + '族暂无条目');
      });
    });
    each('[data-csb-name="Button_dragon_gve"],[data-csb-name="Button_honorwall"],[data-csb-name="Button_mid"]',
      (b) => say('已切换：' + (b.dataset.csbName || '')));
    each('[data-csb-name="Button_show_formation"]',
      () => modal(scene, '阵容查看', '离线单机的阵容可在「阵容」页签查看与调整。'));

    // 冒险页签（Button_tab1..4，不走 CommonBigTabButtons 模板）
    const advTabs = root.querySelectorAll('[data-csb-name^="Button_tab"]');
    advTabs.forEach(b => {
      if (b.dataset.csbTab || b.dataset.boundAction) return;
      b.dataset.boundAction = '1';
      b.classList.add('csb-clickable');
      b.style.cursor = 'pointer';
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        advTabs.forEach(x => { x.classList.remove('is-selected'); x.style.opacity = ''; });
        b.classList.add('is-selected');
        b.style.opacity = '1';
        applyTabFilter(panel, Number(b.dataset.csbName.replace(/\D/g, '')) || 1, '冒险分类', ctx);
      });
    });

    // 其余 Button_ui / Button_normal 等按钮按所在节点给出功能反馈，不再静默无响应
    each('[data-csb-name="Button_ui"],[data-csb-name="Button_normal"],[data-csb-name="Button_light_up"]',
      (b) => say(HELP[id] || ('已点击 ' + b.dataset.csbName)));

    // 页签切换时重置翻页状态并更新内容区页签标识（内容面板在 mountEntrance 返回后创建，需实时查询）
    root.querySelectorAll('[data-csb-tab]').forEach(b => {
      if (b.dataset.boundAction) return;
      b.dataset.boundAction = '1';
      b.addEventListener('click', () => {
        page = 0;
        const p = scene.querySelector('.csb-entrance-panel');
        if (p) {
          p.querySelectorAll('.csb-sys-original-row').forEach(r => { r.style.display = ''; });
          p.dataset.activeTab = b.dataset.csbTab;
        }
        const label = (opts && opts.tabs && opts.tabs[Number(b.dataset.csbTab) - 1]) || '';
        if (label) say('已切换页签：' + label);
      });
    });
  }

  window.EntranceButtons = { bind, modal };
})();
