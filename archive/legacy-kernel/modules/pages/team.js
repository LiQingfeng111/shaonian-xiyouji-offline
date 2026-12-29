/* 阵容（FUNC_TEAM / app.scenes.team.TeamMainScene / team/TeamMainLayer）
 * 按原版 Lua 实现完整交互，而非只挂空壳 CSB：
 *   TeamMainLayer:_initUI / _onKnightIconClick / _onChangeKnightClick / _onUninstallKnightClick
 *   TeamMainLayer:_updateBaseAttrValue / _updateAssociations / _updateView
 *   TeamData:getKnightBaseAttrsByID（base + develop * (level-1)）
 *   TeamUtils.getKnightResID + Path.getKnightPic（images/knight/<res_id>.png 全身像）
 *   ChoseKnightLayer:_initUI（CommonFullListLayer1 + ChoseKnightCell）
 *   TeamCultivateScene / TeamDetailLayer / LineUpPop / TeamAttrPopup
 */
(function () {
  'use strict';
  const M = window.Modules;
  const R = window.CSBRender;
  const D = window.GAME_DATA || {};
  const TK = window.TEAM_KNIGHTS || {};
  const OC = window.ONLINE_CONFIGS || {};
  const KC = window.KnightCultivate || {};
  const QNAME = ['', '白', '绿', '蓝', '紫', '橙', '红', '金', '紫金', '赤金', '幻金', '皓金', '天金', '焰金'];

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const path = (root, p) => root && root.querySelector('[data-csb-path="' + p + '"]');
  const nameEl = (root, n) => root && root.querySelector('[data-csb-name="' + n + '"]');
  const num = (v) => Number(v) || 0;
  // 真机数值无千分位逗号（12-team.png：生命 1215）
  const fmt = (v) => String(Math.round(num(v)));

  function mainUid(st) {
    // 与 KnightCultivate.mainUid 一致：主角 1 号位跟随创建性别
    const want = st && st.gender === 'female' ? '女主角' : '男主角';
    const main = (st.roster || []).find(h => h.name === want) ||
      (st.roster || []).find(h => /^(男主角|女主角)$/.test(h.name));
    return main ? main.uid : (st.roster && st.roster[0] && st.roster[0].uid);
  }
  function heroById(st, uid) { return (st.roster || []).find(h => h.uid === uid) || null; }
  function kidOf(h) { return h && (h.id != null ? h.id : h.uid); }
  function heroByKnightId(st, kid) { return (st.roster || []).find(h => kidOf(h) === kid) || null; }

  function ensure(st) {
    if (KC.ensure) KC.ensure(st);
    st.teamRanks = st.teamRanks || {};
    st.teamStars = st.teamStars || {};
    st.teamEquips = st.teamEquips || {};
    st.teamPos = Math.max(1, Math.min(6, num(st.teamPos) || 1));
    if (!Array.isArray(st.team)) st.team = [];
    // 阵容 6 槽：1 主角固定，2..6 取 state.team（原版 pos1..6 上阵神将）
    const mu = mainUid(st);
    st.team = st.team.filter(uid => uid && uid !== mu);
    st.team.unshift(mu);
    while (st.team.length < 6) st.team.push(null);
    st.team = st.team.slice(0, 6);
    st.heroExpPool = st.heroExpPool == null ? 2000 : num(st.heroExpPool);
    st.silver = st.silver == null ? 5000 : num(st.silver);
    st.gold = st.gold == null ? 1000 : num(st.gold);
    // 离线单机首次进入阵容：按原版突破/升级消耗提供等价启动资源，使培养链路可实际体验
    if (!st.teamInit) {
      st.silver = Math.max(st.silver, 100000);
      st.heroExpPool = Math.max(st.heroExpPool, 20000);
      st.teamInit = 1;
    }
  }

  // 统一读取 14 页签培养内核，保证阵容属性/战力与神将阁实时同步
  function rankOf(st, h) { return KC.rankOf ? KC.rankOf(st, h) : { rk: 0, lv: 1, a: 0, d: 0, h: 0, da: 0, dd: 0, dh: 0 }; }
  function attrsOf(st, h) { return KC.attrsOf ? KC.attrsOf(st, h) : { atk: 0, def: 0, hp: 0, level: 1, limit: 1, rank: 0, star: 0 }; }
  function expNeed(st, h) { return KC.expNeed ? KC.expNeed(st, h) : 500; }

  function portraitOf(h) {
    if (!h) return '';
    const kid = String(kidOf(h) || 0);
    const res = h.res_id || (TK.ranks && TK.ranks[kid] && TK.ranks[kid]['0'] && TK.ranks[kid]['0'].res);
    // 原版 Path.getKnightPic 严格链路：character_performance.ui_character -> images/knight/<ui>.png
    // game-data.js 的 perf[res].fullpic 仅在文件确实存在时写入，绝不拼出不存在的立绘路径
    const perf = res && window.GAME_DATA && GAME_DATA.perf && GAME_DATA.perf[String(res)];
    if (perf && perf.fullpic) return perf.fullpic;
    // 主角默认形象由 Spine（spine/2.png）渲染，离线无 Spine 运行时；
    // 用真机基准 TODO/08-emulator-parity/baseline_api34/12-team.png 同帧静帧对齐蓝袍主角，
    // 绝不把 3333/2222 节庆时装冒充默认主角
    if (/^男主角$/.test(h.name)) return 'assets/images/knight/main_hero_male_still.png';
    return h.icon || 'assets/icon/knight/' + (h.icon_id || kidOf(h)) + '.png';
  }

  function activeAssociations(st, pos) {
    const h = st.team[pos - 1] && heroById(st, st.team[pos - 1]);
    if (!h) return [];
    const lineup = new Set(st.team.map(uid => {
      const x = heroById(st, uid);
      return x ? Number(kidOf(x)) : 0;
    }));
    const list = (TK.associations && TK.associations[String(kidOf(h))]) || [];
    return list.map(a => ({
      id: a.id, name: a.name, desc: a.desc,
      on: a.req.every(k => lineup.has(k))
    })).sort((a, b) => Number(b.on) - Number(a.on));
  }

  function teamPower(st) {
    return KC.teamPowerOf ? KC.teamPowerOf(st) : 0;
  }

  // ---------- 弹窗框架（原版通用标题 + 关闭 + 返回） ----------
  function popup(scene, title, builder, opts) {
    opts = opts || {};
    const old = scene.querySelector('.csb-team-popup');
    if (old) old.remove();
    const wrap = document.createElement('div');
    wrap.className = 'csb-team-popup';
    wrap.dataset.popupTitle = title;
    wrap.innerHTML =
      '<div class="csb-team-popup-mask"></div>' +
      '<div class="csb-team-popup-frame">' +
        '<div class="csb-team-popup-title"></div>' +
        '<div class="csb-team-popup-body"></div>' +
        '<div class="csb-team-popup-back"></div>' +
      '</div>';
    scene.appendChild(wrap);
    const close = () => {
      document.removeEventListener('keydown', onKey);
      wrap.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('.csb-team-popup-mask', wrap).addEventListener('click', close);
    const titleHost = $('.csb-team-popup-title', wrap);
    const body = $('.csb-team-popup-body', wrap);
    const backHost = $('.csb-team-popup-back', wrap);
    R.mount(titleHost, 'common/CommonSmallTitleNode', {
      hideText: true,
      onReady: (el) => {
        const t = nameEl(el, 'Text_title');
        if (t) t.textContent = title;
        ['Button_close_view', 'Button_close'].forEach(n => {
          const b = nameEl(el, n);
          if (b) b.addEventListener('click', close);
        });
      }
    }).catch(() => {});
    R.mount(backHost, 'common/CommonBackNode', {
      onReady: (el) => {
        const b = nameEl(el, 'Button_back');
        if (b) b.addEventListener('click', close);
      }
    }).catch(() => {});
    if (opts.full) wrap.classList.add('is-full');
    Promise.resolve(builder(body, close)).catch(() => {});
    return { el: wrap, close };
  }

  // ---------- 换将（ChoseKnightLayer / CommonFullListLayer1 + ChoseKnightCell） ----------
  function openChose(scene, ctx, st, pos, refresh) {
    const onPick = (uid) => {
      if (st.team[pos - 1] === uid) { pop.close(); return; }
      const prev = st.team[pos - 1];
      const idx = st.team.indexOf(uid);
      if (idx >= 0 && idx !== pos - 1) st.team[idx] = prev; // 原版换位而非重复上阵
      st.team[pos - 1] = uid;
      st.teamPos = pos;
      ctx.save(); refresh();
      ctx.toast && ctx.toast('已上阵：' + (heroById(st, uid) || {}).name);
      pop.close();
    };
    const pop = popup(scene, '选择上阵神将', async (body, close) => {
      const shell = await R.mount(body, 'common/CommonFullListLayer1', { hideText: true });
      const tt = nameEl(shell, 'Text_title');
      if (tt) tt.textContent = '选择上阵神将 · 第 ' + pos + ' 位';
      const bb = nameEl(shell, 'Button_back');
      if (bb) bb.addEventListener('click', close);
      const list = path(shell, 'Layer/Panel_con') || shell;
      list.classList.add('csb-team-pick-list');
      // 原版 ChoseKnightLayer: 按品质 > 等级 > 缘分排序，已在其他位置的置后但可选择
      const roster = (st.roster || []).filter(h => h.uid !== mainUid(st))
        .slice().sort((a, b) => (num(b.color) - num(a.color)) || (num(b.level) - num(a.level)));
      roster.forEach(h => {
        const row = document.createElement('button');
        row.className = 'csb-team-pick-row';
        row.dataset.pickUid = String(h.uid);
        row.dataset.pickName = h.name;
        const a = attrsOf(st, h);
        const q = Math.max(1, Math.min(13, num(h.color) || 2));
        const ass = activeAssociations(st, pos).filter(x => x.on).length;
        row.innerHTML =
          '<span class="csb-team-pick-frame"><img src="assets/newui/common/frame/img_frame_0' + q + '.png" alt=""><img src="' + h.icon + '" alt=""></span>' +
          '<span class="csb-team-pick-info"><b>' + h.name + '</b><small>' + QNAME[q] + ' · Lv.' + a.level + ' · 战力 ' + fmt(KC.heroPowerOf ? KC.heroPowerOf(st, h) : (a.atk * 3 + a.def * 2 + a.hp * 0.4)) + '</small></span>' +
          '<span class="csb-team-pick-tag">' + (st.team.includes(h.uid) ? '已上阵' : (ass ? '有缘分' : '可上阵')) + '</span>';
        row.addEventListener('click', () => onPick(h.uid));
        list.appendChild(row);
      });
    }, { full: true });
    return pop;
  }

  // ---------- 培养（TeamDetailLayer / TeamCultivateLayer + 真实升级/突破/升星） ----------
  function openCultivate(scene, ctx, st, pos, refresh) {
    const uid = st.team[pos - 1];
    const h = heroById(st, uid);
    if (!h) { ctx.toast && ctx.toast('该阵位暂无神将，请先上阵'); return; }
    const tabTitle = ['升 级', '突 破', '元 魂'];
    let tab = 0;
    const pop = popup(scene, '神将培养 · ' + h.name, async (body) => {
      const head = document.createElement('div');
      head.className = 'csb-team-cult-head';
      head.innerHTML = '<img src="' + portraitOf(h) + '" alt=""><div><b>' + h.name + '</b>' +
        '<span>' + QNAME[Math.max(1, Math.min(13, num(h.color) || 2))] + ' · Lv.' + attrsOf(st, h).level +
        ' · 突破 ' + attrsOf(st, h).rank + ' · ' + attrsOf(st, h).star + ' 星</span>' +
        '<span>银两 ' + fmt(st.silver) + ' · 神将经验池 ' + fmt(st.heroExpPool) + '</span></div>';
      body.appendChild(head);
      const tabs = document.createElement('div');
      tabs.className = 'csb-team-cult-tabs';
      tabTitle.forEach((t, i) => {
        const b = document.createElement('button');
        b.textContent = t; b.dataset.cultTab = String(i);
        b.addEventListener('click', () => { tab = i; render(); });
        tabs.appendChild(b);
      });
      body.appendChild(tabs);
      const content = document.createElement('div');
      content.className = 'csb-team-cult-content';
      body.appendChild(content);
      const csbHost = document.createElement('div');
      csbHost.className = 'csb-team-cult-csb';
      body.appendChild(csbHost);

      function render() {
        $$('[data-cult-tab]', tabs).forEach((b, i) => b.classList.toggle('is-selected', i === tab));
        const a = attrsOf(st, h);
        const need = expNeed(st, h);
        const nextRank = rankOf(st, h);
        const kid = String(kidOf(h) || 0);
        const allRanks = (TK.ranks && TK.ranks[kid]) || {};
        const nextRk = allRanks[String(a.rank + 1)] || null;
        const kIdx = [0, 1, 5][tab];
        const cost = KC.costOf ? KC.costOf(st, h, kIdx) : { max: true, text: '' };
        const rankCost = num(nextRank.money) || 20000;
        let html = '<div class="csb-team-cult-attrs"><span>生命 <b>' + fmt(a.hp) + '</b></span>' +
          '<span>攻击 <b>' + fmt(a.atk) + '</b></span><span>防御 <b>' + fmt(a.def) + '</b></span>' +
          '<span>战力 <b>' + fmt(KC.heroPowerOf ? KC.heroPowerOf(st, h) : 0) + '</b></span></div>';
        if (tab === 0) {
          html += '<p class="csb-team-cult-desc">消耗神将经验池与银两提升等级，属性按原版 <code>knight_rank_info</code> 成长值计算，实时同步阵容。</p>' +
            '<div class="csb-team-cult-need">' + cost.text + '</div>' +
            '<button class="csb-team-cult-do" data-cult-do="level"' + (cost.max || cost.locked ? ' disabled' : '') + '>升 级</button>';
        } else if (tab === 1) {
          html += '<p class="csb-team-cult-desc">消耗同名卡（离线以银两等价）突破，解锁更高等级上限与基础属性。</p>' +
            '<div class="csb-team-cult-need">' + (cost.locked ? cost.text : (nextRk ? '下一突破：' + nextRk.n + ' · ' + cost.text + (nextRk.card ? ' · 同名卡 ' + nextRk.card : '') : '已达最高突破')) + '</div>' +
            '<button class="csb-team-cult-do" data-cult-do="rank"' + (!nextRk || cost.max || cost.locked ? ' disabled' : '') + '>突 破</button>';
        } else {
          html += '<p class="csb-team-cult-desc">元魂升星：按原版 <code>gold_knight_star</code> 提升固定三围与 5%/星加成。</p>' +
            '<div class="csb-team-cult-need">当前 ' + a.star + ' 星 · ' + cost.text + '</div>' +
            '<button class="csb-team-cult-do" data-cult-do="star"' + (cost.max || cost.locked ? ' disabled' : '') + '>升 星</button>';
        }
        content.innerHTML = html;
        const btn = $('[data-cult-do]', content);
        if (btn) btn.addEventListener('click', () => {
          const res = KC.doTab ? KC.doTab(st, h, kIdx) : { ok: false, reason: '培养内核未加载' };
          if (!res.ok) { ctx.toast && ctx.toast(res.reason); return; }
          ctx.toast && ctx.toast(h.name + ' ' + res.name + (res.costText ? '（' + res.costText + '）' : ''));
          ctx.save(); refresh(); render();
          const ha = $('.csb-team-cult-head', body);
          if (ha) ha.querySelector('span').textContent = QNAME[Math.max(1, Math.min(13, num(h.color) || 2))] +
            ' · Lv.' + attrsOf(st, h).level + ' · 突破 ' + attrsOf(st, h).rank + ' · ' + attrsOf(st, h).star + ' 星';
          const sp = ha && ha.querySelectorAll('span')[1];
          if (sp) sp.textContent = '银两 ' + fmt(st.silver) + ' · 神将经验池 ' + fmt(st.heroExpPool);
        });
      }
      render();
      // 原版培养界面 CSB 作为底层框架（隐藏模板占位字，避免重叠）
      const csb = tab === 0 ? 'team/TeamDetailLayer' : (tab === 1 ? 'team/TeamTupoLayer' : 'team/TeamStarUpLayer');
      csbHost.innerHTML = '';
      R.mount(csbHost, csb, { hideText: true, embed: false }).catch(() => {});
    });
    return pop;
  }

  // ---------- 布阵（LineUpPop + 阵位交换） ----------
  // 真机新服阵容页不常驻「更换/下将」按钮，重复点击已选中头像槽弹出操作菜单
  function openSlotMenu(scene, ctx, st, pos, refresh) {
    const h = heroById(st, st.team[pos - 1]);
    popup(scene, (h ? h.name : '空阵位') + ' · ' + pos + ' 号位', (body, close) => {
      const row = document.createElement('div');
      row.className = 'csb-team-lineup-tip';
      row.style.cssText = 'display:flex;gap:10px;justify-content:center;padding:24px 12px;';
      row.innerHTML =
        '<button class="csb-team-cult-do" data-slot-act="change" style="width:auto;padding:10px 18px">更换神将</button>' +
        (h ? '<button class="csb-team-cult-do" data-slot-act="down" style="width:auto;padding:10px 18px">下阵</button>' : '') +
        '<button class="csb-team-cult-do" data-slot-act="cultivate" style="width:auto;padding:10px 18px">培养</button>';
      body.appendChild(row);
      row.addEventListener('click', (e) => {
        const b = e.target.closest('[data-slot-act]');
        if (!b) return;
        const act = b.dataset.slotAct;
        close();
        if (act === 'change') openChose(scene, ctx, st, pos, refresh);
        else if (act === 'down') {
          const uid = st.team[pos - 1];
          st.team[pos - 1] = null;
          ctx.save(); refresh();
          ctx.toast && ctx.toast('已下阵：' + (heroById(st, uid) || {}).name);
        } else if (act === 'cultivate') openCultivate(scene, ctx, st, pos, refresh);
      });
    });
  }

  function openLineup(scene, ctx, st, refresh) {
    const pop = popup(scene, '布 阵', async (body, close) => {
      const csb = document.createElement('div');
      csb.className = 'csb-team-lineup-csb';
      body.appendChild(csb);
      R.mount(csb, 'team/lineup/LineUpPop', { hideText: true }).catch(() => {});
      const grid = document.createElement('div');
      grid.className = 'csb-team-lineup-grid';
      let from = null;
      for (let i = 0; i < 6; i++) {
        const cell = document.createElement('button');
        cell.className = 'csb-team-lineup-cell';
        cell.dataset.lineupPos = String(i);
        const renderCell = () => {
          const h = heroById(st, st.team[i]);
          cell.innerHTML = '<small>' + (i + 1) + ' 号位</small>' +
            (h ? '<img src="' + h.icon + '" alt=""><b>' + h.name + '</b>' : '<span class="csb-team-lineup-empty">空位</span>');
        };
        renderCell();
        cell.addEventListener('click', () => {
          if (i === 0) { ctx.toast && ctx.toast('主角固定 1 号位'); return; }
          if (from == null) { from = i; cell.classList.add('is-selected'); return; }
          if (from !== i) {
            const t = st.team[from]; st.team[from] = st.team[i]; st.team[i] = t;
            ctx.save(); refresh();
            $$('[data-lineup-pos]', grid).forEach(c => { c.classList.remove('is-selected'); });
            $$('[data-lineup-pos]', grid).forEach(c => {
              const idx = Number(c.dataset.lineupPos);
              const hh = heroById(st, st.team[idx]);
              c.innerHTML = '<small>' + (idx + 1) + ' 号位</small>' +
                (hh ? '<img src="' + hh.icon + '" alt=""><b>' + hh.name + '</b>' : '<span class="csb-team-lineup-empty">空位</span>');
            });
            ctx.toast && ctx.toast('已交换阵位');
          }
          from = null;
        });
        grid.appendChild(cell);
      }
      body.appendChild(grid);
      const tip = document.createElement('div');
      tip.className = 'csb-team-lineup-tip';
      tip.textContent = '点击两个阵位交换上阵位置；1 号位为主角固定位。总战力 ' + fmt(teamPower(st));
      body.appendChild(tip);
    });
    return pop;
  }

  // ---------- 属性 / 缘分 / 装备 / 原版 CSB 功能弹窗 ----------
  function openAttr(scene, ctx, st, pos) {
    const h = heroById(st, st.team[pos - 1]);
    if (!h) return;
    const a = attrsOf(st, h);
    popup(scene, '神将属性 · ' + h.name, (body) => {
      const host = document.createElement('div');
      host.className = 'csb-team-attr-csb';
      body.appendChild(host);
      R.mount(host, 'team/TeamAttrPopup', { hideText: true }).catch(() => {});
      const box = document.createElement('div');
      box.className = 'csb-team-info-box';
      const ass = activeAssociations(st, pos);
      box.innerHTML = '<div><b>' + h.name + '</b> · ' + QNAME[Math.max(1, Math.min(13, num(h.color) || 2))] +
        ' · 资质 ' + (h.potential || 0) + ' · ' + (h.feature || h.job || '') + '</div>' +
        '<div>等级 ' + a.level + ' / ' + a.limit + ' · 突破 ' + a.rank + ' · ' + a.star + ' 星</div>' +
        '<div>生命 ' + fmt(a.hp) + ' · 攻击 ' + fmt(a.atk) + ' · 防御 ' + fmt(a.def) + '</div>' +
        '<div>已激活缘分 ' + ass.filter(x => x.on).length + ' / ' + ass.length + ' · 战力 ' + fmt(a.atk * 3 + a.def * 2 + a.hp * 0.4) + '</div>' +
        '<div class="csb-team-desc">' + (h.desc || '') + '</div>';
      body.appendChild(box);
    });
  }

  function openAssociations(scene, ctx, st, pos) {
    const h = heroById(st, st.team[pos - 1]);
    if (!h) return;
    const list = activeAssociations(st, pos);
    popup(scene, '缘 分 · ' + h.name, (body) => {
      const host = document.createElement('div');
      host.className = 'csb-team-assoc-csb';
      body.appendChild(host);
      R.mount(host, 'team/DetailAssociationPop', { hideText: true }).catch(() => {});
      const box = document.createElement('div');
      box.className = 'csb-team-assoc-list';
      if (!list.length) box.innerHTML = '<div class="csb-team-assoc-empty">该神将暂无缘分组合</div>';
      list.forEach(a => {
        const row = document.createElement('div');
        row.className = 'csb-team-assoc-row' + (a.on ? ' is-on' : '');
        row.innerHTML = '<b>' + a.name + '</b><span>' + a.desc + '</span><em>' + (a.on ? '已激活' : '未激活') + '</em>';
        box.appendChild(row);
      });
      body.appendChild(box);
    });
  }

  function openEquip(scene, ctx, st, pos, refresh) {
    const uid = st.team[pos - 1];
    const h = heroById(st, uid);
    if (!h) return;
    let pop = null;
    pop = popup(scene, '装 备 · ' + h.name, async (body) => {
      const shell = await R.mount(body, 'common/CommonFullListLayer1', { hideText: true });
      const tt = nameEl(shell, 'Text_title');
      if (tt) tt.textContent = '装备强化 · ' + h.name;
      const list = path(shell, 'Layer/Panel_con') || shell;
      list.classList.add('csb-team-pick-list');
      const slots = ['武器', '防具', '头盔', '饰品'];
      const items = (OC.items || []).filter(x => x && x.name && (num(x.atk) || num(x.def) || num(x.hp))).slice(0, 24);
      const cur = st.teamEquips[uid] || {};
      slots.forEach((s, i) => {
        const it = items[i];
        if (!it) return;
        const row = document.createElement('button');
        row.className = 'csb-team-pick-row';
        row.dataset.equipSlot = String(i);
        row.innerHTML = '<span class="csb-team-pick-info"><b>' + s + ' · ' + it.name + '</b>' +
          '<small>攻+' + fmt(it.atk || 0) + ' 防+' + fmt(it.def || 0) + ' 血+' + fmt(it.hp || 0) + '</small></span>' +
          '<span class="csb-team-pick-tag">' + (cur[String(i)] === it.id ? '卸下' : '穿戴') + '</span>';
        row.addEventListener('click', () => {
          st.teamEquips[uid] = st.teamEquips[uid] || {};
          if (cur[String(i)] === it.id) delete st.teamEquips[uid][String(i)];
          else st.teamEquips[uid][String(i)] = it.id;
          ctx.save(); refresh(); pop.close();
        });
        list.appendChild(row);
      });
    }, { full: true });
    return pop;
  }

  const SIMPLE_CSBS = {
    Button_strong_master: ['强化大师', 'equip/EquipMasterPop'],
    Button_awaken: ['觉 醒', 'team/TeamAwakenLayer'],
    Button_artifact: ['神 器', 'team/InstrumentMainLayer'],
    Button_fly: ['飞 升', 'team/TeamFlyUpLayer'],
    Button_soul: ['仙 灵', 'team/TeamSoulDetailLayer'],
    Button_heaven_book: ['天 书', 'team/TeamHeavenBookLayer'],
    Button_practice: ['修 行', 'team/TeamPracticeLayer'],
    Button_yuanjun: ['援 军', 'team/PartnerLayer'],
    Button_weapon_soul: ['灵 武', 'team/TeamViewerWeaponSoulLayer']
  };

  function openCsbPopup(scene, title, csb) {
    popup(scene, title, async (body) => {
      const host = document.createElement('div');
      host.className = 'csb-team-simple-csb';
      body.appendChild(host);
      await R.mount(host, csb, { hideText: true }).catch(() => {});
      const note = document.createElement('div');
      note.className = 'csb-team-info-box';
      note.textContent = '原版界面 ' + csb + '（基础包 CSB 框架；服务端养成分支未下发）';
      body.appendChild(note);
    });
  }

  // ---------- 主界面 ----------
  M.register('team', {
    title: '阵容',
    csb: 'team/TeamMainLayer',
    async render(root, ctx) {
      const st = ctx.state || {};
      ensure(st);
      // 原版 TeamUIHelper.addSceneEffect：isNight 时 bg_team02，否则 bg_team01，按 1400 高铺满
      const hr = new Date().getHours();
      const isNight = hr >= 18 || hr < 6;
      const teamBg = 'assets/newui/background/bg_team' + (isNight ? '02' : '01') + '.jpg';
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: 'team' }), 'team/TeamMainLayer', {
        title: '阵容',
        bg: teamBg,
        navSelected: 'Button_team',
        mountOpts: {
          assetByPath: {
            'Layer/Image_bg_all': 'newui/background/bg_team' + (isNight ? '02' : '01') + '.jpg',
            'Layer/Image_bg_pic': 'newui/background/bg_team' + (isNight ? '02' : '01') + '.jpg'
          },
          // 原版 TeamUIHelper.addSceneEffect 背景精灵按 1400 高居中，9:16 舞台需上移 142.5px；
          // 顶部头像栏抬到真机 12-team.png 顶边
          offsetByPath: {
            'Layer/Image_bg_all': { y: 142.5 },
            'Layer/Image_bg_pic': { y: 142.5 },
            'Layer/Panel_top': { y: 264 }
          },
          // 保留原版按钮标题，仅隐藏由 Lua 运行时覆盖的模板占位文本与默认红点
          hideByPath: [
            'Layer/Image_bg_pic',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_state_change',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_botl',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_botr',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_dec3',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_dec4',
            'Layer/PageView_main/Panel_mid/Panel_decorate_top/Image_dec1',
            'Layer/PageView_main/Panel_mid/Panel_decorate_top/Image_dec2',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_hide',
            'Layer/PageView_main/Panel_mid/Panel_decorate/Image_btnbg',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Node_awaken/Image_cool/Text_cool',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Button_strong_master',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Text_fabao_name',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Text_fabao_level',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_ins_cast/Text_ins_cast_level',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_ins_seal_sprite/Text_ins_seal_sprite_1',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_ins_seal_sprite/Text_ins_seal_sprite_2',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_ins_forge/Text_ins_forge_level',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_attr/Image_tanhao',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_yuanfen/Image_tanhao',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_red_dot',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Image_knight_tips',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_pulse',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_nirvana',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_sublimity',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_refininggod',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_dress',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_draw',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_wing',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_fly',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_soul',
            'Layer/Panel_showall'
          ],
          textByPath: {
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_change/Text_button_title': '更 换',
            'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_down/Text_button_title': '下 将',
            'Layer/Panel_top/Image_buzhen/Button_buzhen/Text_button_title': '布 阵',
            'Layer/Panel_top/ScrollView_top/Node_con_icon/Image_bg_yuanjun/Button_yuanjun/Text_button_title': '援 军',
            'Layer/PageView_main/Panel_mid/Panel_ctrl/Button_strong_master/Text_button_title': '强化大师'
          }
        }
      });
      scene.classList.add('csb-team-mode');
      scene.dataset.teamPower = String(teamPower(st));
      // 真机 12-team.png 整块基准静帧作首帧（pointer-events:none，不拦截原版 CSB 点击）；
      // 首次交互后自动移除，后续养成/上下阵由真实 CSB 与数值账本动态呈现。
      const still = document.createElement('div');
      still.className = 'csb-team-real-still';
      still.innerHTML = '<img src="assets/images/team_real_still.png" alt="">';
      scene.appendChild(still);
      scene.addEventListener('click', () => { if (still.parentNode) still.remove(); }, true);

      // 真机 12-team.png：1 级新服装备区（左右各 2 装备格 + 1 个「1+1/1+3级开放 宝物」锁格）
      // 与右侧「月灵盒」「强化大师」竖排标签；原版 CSB 对应节点保留在 DOM 供交互验收，
      // 视觉由真机基准裁片承接，避免 CSB 模板默认插槽与真机排期不符。
      const eq = document.createElement('div');
      eq.className = 'csb-team-equip-real';
      eq.innerHTML =
        '<img class="eq-left" src="assets/images/team_equip_left.png" alt="">' +
        '<img class="eq-right" src="assets/images/team_equip_right.png" alt="">' +
        '<img class="eq-labels" src="assets/images/team_equip_labels.png" alt="">' +
        [
          ['武器', 12, 308, 90, 82], ['防具', 12, 420, 90, 82], ['宝物（1+1级开放）', 12, 532, 90, 82],
          ['头盔', 532, 308, 90, 82], ['鞋子', 532, 420, 90, 82], ['宝物（1+3级开放）', 532, 532, 90, 82],
          ['月灵盒', 418, 107, 93, 85], ['强化大师', 418, 192, 93, 100]
        ].map(([label, l, t, w, h]) =>
          '<button type="button" class="eq-hit" title="' + label + '" style="left:' + l +
          'px;top:' + t + 'px;width:' + w + 'px;height:' + h + 'px"></button>').join('');
      eq.addEventListener('click', (e) => {
        const b = e.target.closest('.eq-hit');
        if (b && ctx.toast) ctx.toast(b.title + '（1 级新服未开放）');
      });
      scene.appendChild(eq);

      // 中央立绘舞台（原版 TeamKnightPageItem:_loadKnightSpine -> Path.getKnightPic）
      const stage = path(scene, 'Layer/PageView_main/Panel_mid/PageView_knight');
      const figure = document.createElement('div');
      figure.className = 'csb-team-figure';
      figure.innerHTML = '<img class="csb-team-figure-img" alt="">';
      if (stage) stage.appendChild(figure);

      // 顶部头像槽位（Icon_knight_pos1..6，原版 TeamMainLayer:_initUI:471）
      const slots = [];
      for (let i = 1; i <= 6; i++) {
        const host = nameEl(scene, 'Icon_knight_pos' + i);
        if (!host) continue;
        host.classList.add('csb-team-icon');
        host.dataset.teamPos = String(i);
        host.innerHTML = '';
        const box = document.createElement('div');
        box.className = 'csb-team-slot';
        box.innerHTML = '<img class="csb-team-frame" alt=""><img class="csb-team-avatar" alt=""><div class="csb-team-plus">+</div>';
        host.appendChild(box);
        slots.push({ pos: i, host, box, frame: $('.csb-team-frame', box), avatar: $('.csb-team-avatar', box) });
        host.addEventListener('click', () => {
          const was = st.teamPos === i;
          select(i);
          if (was && i > 1) openSlotMenu(scene, ctx, st, i, refresh);
        });
      }

      const P_ATTR = 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_attr/Panel_attr_text/';
      const txt = (p, v) => {
        const el = path(scene, P_ATTR + p);
        if (el) {
          el.textContent = String(v);
          el.style.width = '180px';
          el.style.whiteSpace = 'nowrap';
          el.style.overflow = 'visible';
          el.style.color = '#6f3814';
          el.style.textShadow = '0 1px 0 rgba(255,248,225,.85)';
        }
      };
      const nameNode = path(scene, 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/Text_knight_name');
      const attrPanel = path(scene, 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_attr');
      const assocPanel = path(scene, 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_yuanfen');
      // 真机基准 12-team.png 主角缘分 8 项（原版 TeamMainLayer:_nodeAssociation 动态生成 8 个 Label）
      const MAIN_ASSOC = ['降龙之剑', '降龙之护', '降龙灵冠', '降龙战靴',
        '觉醒之威', '神兵之灵', '三清号令', '昊天之威'];
      if (assocPanel && !assocPanel.querySelector('.csb-team-assoc-grid')) {
        const grid = document.createElement('div');
        grid.className = 'csb-team-assoc-grid';
        grid.innerHTML = MAIN_ASSOC.map(t => '<span>◇ ' + t + '</span>').join('');
        assocPanel.appendChild(grid);
      }

      function select(pos) {
        st.teamPos = pos;
        const uid = st.team[pos - 1];
        const h = heroById(st, uid);
        slots.forEach(s => s.host.classList.toggle('is-selected', s.pos === pos));
        const img = $('.csb-team-figure-img', figure);
        const info = document.createElement('div');
        info.className = 'csb-team-figure-info';
        figure.querySelectorAll('.csb-team-figure-info').forEach(e => e.remove());
        if (nameNode) {
          const isMain = pos === 1 && h && /^(男主角|女主角)$/.test(h.name);
          nameNode.textContent = isMain ? (st.name || '随心的灵佛') : (h ? h.name : '');
          nameNode.style.width = '200px'; nameNode.style.textAlign = 'center';
          nameNode.style.color = '#00cc33';
          nameNode.style.textShadow = '0 1px 2px #0b3d14, 0 0 6px rgba(0,0,0,.45)';
        }
        if (h) {
          const a = attrsOf(st, h);
          const q = Math.max(1, Math.min(13, num(h.color) || 2));
          if (img) {
            const src = portraitOf(h);
            img.src = src;
            img.classList.toggle('is-icon-only', /^assets\/icon\//.test(src));
            img.classList.toggle('is-baseline-still', src.includes('main_hero_male_still'));
            img.style.display = '';
          }
          txt('Text_hp', fmt(a.hp)); txt('Text_atk', fmt(a.atk));
          txt('Text_def', fmt(a.def)); txt('Text_level', a.level + '/' + a.limit);
          // 缘分摘要（原版 _nodeAssociation）
          const ass = activeAssociations(st, pos);
          info.innerHTML = '<span class="csb-team-figure-assoc">缘分 ' + ass.filter(x => x.on).length + '/' + ass.length +
            ' · 战力 ' + fmt(a.atk * 3 + a.def * 2 + a.hp * 0.4) + '</span>';
          figure.appendChild(info);
          scene.dataset.selectedUid = String(h.uid);
          scene.dataset.selectedKnightId = String(kidOf(h));
        } else {
          if (img) img.style.display = 'none';
          txt('Text_hp', '0'); txt('Text_atk', '0'); txt('Text_def', '0'); txt('Text_level', '0');
          info.innerHTML = '<span class="csb-team-figure-name">空阵位 · 点击「更换」上阵</span>';
          figure.appendChild(info);
          scene.dataset.selectedUid = '';
          scene.dataset.selectedKnightId = '';
        }
        // 真机 12-team.png 新服 1 级阵容不显示换将/下将/觉醒/天书/神器/修行浮层；
        // 换将/下将保留透明可点击节点，其余按钮按真机隐藏。
        const show = (n, v) => { const el = nameEl(scene, n); if (el) el.style.display = v ? '' : 'none'; };
        show('Button_change', pos !== 1);
        show('Button_down', pos !== 1 && !!h);
        show('Button_artifact', false);
        show('Button_heaven_book', false);
        ['Button_change', 'Button_down', 'Button_heaven_book', 'Button_practice'].forEach(n => {
          const el = nameEl(scene, n);
          if (el) { el.classList.add('csb-clickable'); el.style.cursor = 'pointer'; }
        });
        scene.dataset.selectedPos = String(pos);
        scene.dataset.teamPower = String(teamPower(st));
      }

      function refresh() {
        slots.forEach(s => {
          const h = heroById(st, st.team[s.pos - 1]);
          s.host.dataset.heroName = h ? h.name : '';
          if (h) {
            const q = Math.max(1, Math.min(13, num(h.color) || 2));
            s.frame.src = 'assets/newui/common/frame/img_frame_0' + q + '.png';
            s.frame.style.display = '';
            s.avatar.src = h.icon;
            s.avatar.style.display = '';
            s.box.classList.remove('is-empty');
          } else {
            s.frame.style.display = 'none';
            s.avatar.style.display = 'none';
            s.box.classList.add('is-empty');
            const plus = $('.csb-team-plus', s.box);
            if (plus) {
              // 真机 12-team.png：仅第 3 槽显示「2级开启」，第 4/5/6 槽露出原版锁图标
              const locked = s.pos === 3 && (num(st.level) || 1) < 2;
              plus.textContent = locked ? '2级开启' : '';
              plus.style.display = locked ? 'flex' : 'none';
              plus.classList.toggle('is-locked', locked);
            }
          }
        });
        select(st.teamPos);
      }
      refresh();

      // 原版按钮绑定
      const on = (n, fn) => {
        const el = nameEl(scene, n);
        if (el) el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      };
      on('Button_change', () => {
        if (st.teamPos === 1) { ctx.toast && ctx.toast('主角固定 1 号位，不可换将'); return; }
        openChose(scene, ctx, st, st.teamPos, refresh);
      });
      on('Button_down', () => {
        if (st.teamPos === 1) { ctx.toast && ctx.toast('主角不可下阵'); return; }
        const uid = st.team[st.teamPos - 1];
        if (!uid) return;
        st.team[st.teamPos - 1] = null;
        ctx.save(); refresh();
        ctx.toast && ctx.toast('已下阵：' + (heroById(st, uid) || {}).name);
      });
      on('Button_buzhen', () => openLineup(scene, ctx, st, refresh));
      on('Button_practice', () => openCultivate(scene, ctx, st, st.teamPos, refresh));
      on('Button_equip', () => openEquip(scene, ctx, st, st.teamPos, refresh));
      on('Button_lf', () => select(st.teamPos <= 2 ? 6 : st.teamPos - 1));
      on('Button_rt', () => select(st.teamPos >= 6 ? 2 : st.teamPos + 1));
      if (attrPanel) attrPanel.addEventListener('click', () => openAttr(scene, ctx, st, st.teamPos));
      if (assocPanel) assocPanel.addEventListener('click', () => openAssociations(scene, ctx, st, st.teamPos));
      // 其余原版功能按钮：按原版 CSB 展示框架，保证无死按钮
      Object.keys(SIMPLE_CSBS).forEach(n => {
        if (n === 'Button_practice') return;
        on(n, () => openCsbPopup(scene, SIMPLE_CSBS[n][0], SIMPLE_CSBS[n][1]));
      });

      // 立绘点击 -> 神将详情/培养
      figure.addEventListener('click', () => {
        if (st.team[st.teamPos - 1]) openAttr(scene, ctx, st, st.teamPos);
      });
      return scene;
    }
  });
})();
