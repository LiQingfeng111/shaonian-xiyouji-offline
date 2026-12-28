/* 09 各玩法入口的独立离线模块（原版入口表 ENTRANCES 对应）
 * 每个模块挂载自己的原版主 CSB + NavigationBotMenu 底部导航，并把原来的
 * 「配置预览」升级为可交互、可存档的离线玩法；数据全部来自原包配置/图鉴，不臆造。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const E = window.ENTRANCES || {};
  const D = window.GAME_DATA || {};
  const OC = window.ONLINE_CONFIGS || {};
  const NAV_BY_MODULE = {
    city: 'Button_home', heroes: 'Button_team', chapters: 'Button_fuben',
    adventure: 'Button_adventure', task: 'Button_task', recharge: 'Button_shop'
  };
  const QNAME = ['', '白', '绿', '蓝', '紫', '橙', '红', '金', '紫金', '赤金', '幻金', '皓金', '天金', '焰金'];
  const QCOLOR = ['#d8d0bf', '#cfd6dc', '#8fe07a', '#6fc0ff', '#c88bff', '#ffb347', '#ff6d5a', '#ffd84a', '#e8a0ff', '#ff8f6b', '#9ff0ff', '#ffe9a8', '#ffc98a', '#ff9a8a'];

  // 原版背景与页签文案取证：UpdateNodeHelper.updateCommonBackgroundImg / TabButtonsHelper / LangTemplate.luac
  // 默认 bg_mission03.jpg；pack -> bg_rareshop02；recycle -> bg_pet01 (HD) / bg_sky；
  // guild -> bg_guild；task -> bg_mission03（HD 包 bg_createrole）
  const BG = {
    pack: 'assets/newui/background/bg_rareshop02.jpg',
    lianhua: 'assets/newui/background/bg_pet01.jpg',
    guild: 'assets/newui/background/bg_guild.jpg',
    homeland: 'assets/newui/background/bg_mission03.jpg'
  };
  const TABS = {
    pet: ['神 兽', '神兽碎片', '图 鉴'],
    magic: ['法 术', '法术碎片'],
    rune: ['神 符', '神符碎片', '图 鉴'],
    treasure: ['宝 物'],
    pack: ['道 具', '材 料', '觉醒道具'],
    title: ['头 衔', '目 标'],
    task: ['日常任务', '帮 派', '三界悬赏', '成 就'],
    recharge: ['招 募', '道 具', '充 值', '无限资源', '礼 包'],
    adventure: ['冒险', '秘境', '巡山', '斗法'],
    lianhua: ['神将分解', '材料分解', '法宝分解', '仙灵分解']
  };
  // 内容区（CSS 640×960 舞台）：让原版顶栏页签、返回按钮与底部数量/搜索栏完全露出
  const RECT = {
    pet:      { top: 245, bottom: 140 },
    magic:    { top: 176, bottom: 140 },
    rune:     { top: 176, bottom: 140 },
    treasure: { top: 168, bottom: 140 },
    pack:     { top: 168, bottom: 142 },
    lianhua:  { top: 168, bottom: 140 },
    task:     { top: 168, bottom: 140 },
    recharge: { top: 200, bottom: 140 },
    adventure:{ top: 214, bottom: 140 },
    soul:     { top: 215, bottom: 140 },
    title:    { top: 152, bottom: 140 },
    guild:    { top: 152, bottom: 220 },
    homeland: { top: 220, bottom: 140, left: 150, width: 380 },
    moon:     { top: 260, bottom: 220, left: 60, width: 520 },
    threegroup:{ top: 380, bottom: 140, left: 24, width: 592 }
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qname = (c) => QNAME[Math.max(1, Math.min(13, Number(c) || 1))];
  const qcolor = (c) => QCOLOR[Math.max(1, Math.min(13, Number(c) || 1))];
  const entriesOf = (key) => {
    const c = (window.HANDBOOK_DATA || []).find(x => x.key === key);
    return c ? c.entries : [];
  };
  // 联网玩法列表统一取原版配置表（app/cfg/*.luac -> ONLINE_CONFIGS）真实条目
  const configEntries = (id, cfg) => {
    const rows = OC[id];
    if (Array.isArray(rows) && rows.length) {
      return rows.map((r, i) => ({ idx: i, n: r.name, i: r.icon, c: r.color, d: r.desc, raw: r }));
    }
    return entriesOf(cfg && cfg.key).map((e, i) => Object.assign({ idx: i }, e));
  };
  const num = (n) => n >= 10000 ? (Math.round(n / 100) / 100) + '万' : String(n);

  function sysOf(ctx, id) {
    const st = ctx && ctx.state;
    if (!st) return {};
    st.systems = st.systems || {};
    if (!st.systems[id]) st.systems[id] = {};
    return st.systems[id];
  }
  function persist(ctx) { try { ctx.save && ctx.save(); } catch (_) {} }
  function say(ctx, msg) { if (ctx.toast) ctx.toast(msg); }

  function basePanel(id) {
    const p = document.createElement('div');
    const r = RECT[id] || { top: 168, bottom: 140 };
    p.className = 'csb-entrance-panel';
    p.dataset.modulePanel = id;
    p.style.top = r.top + 'px';
    p.style.bottom = r.bottom + 'px';
    if (r.left != null) p.style.left = r.left + 'px';
    if (r.width != null) p.style.width = r.width + 'px';
    return p;
  }
  function headerHtml(ctx, info, extra) {
    const st = ctx.state || {};
    return '<div class="csb-sys-top">' +
      '<span class="csb-sys-title">' + esc(info.label || '') + '</span>' +
      '<span class="csb-sys-money">银两 <b>' + num(st.silver || 0) + '</b>　元宝 <b>' + num(st.gold || 0) + '</b></span>' +
      '</div>' +
      '<div class="csb-entrance-src">' + esc(info.functionId || '') + ' → ' + esc(info.luaScene || '') + '　离线单机玩法</div>' +
      (extra ? '<div class="csb-sys-extra">' + extra + '</div>' : '');
  }
  function countText(id) {
    const key = (COLLECT[id] || {}).key;
    const n = (Array.isArray(OC[id]) && OC[id].length) ? OC[id].length : (key ? entriesOf(key).length : 0);
    if (id === 'pet') return '神兽数量：' + n + '/100';
    if (id === 'magic') return '法术数量：' + n;
    if (id === 'rune') return '神符数量：' + n;
    if (id === 'treasure') return '宝物数量：' + n + '/100';
    return '';
  }
  function applyTabFilter(panel, tab, label, ctx) {
    panel.dataset.activeTab = String(tab);
    const rs = [...panel.querySelectorAll('.csb-sys-original-row')];
    if (!rs.length) return;
    const tabCount = (TABS[panel.dataset.modulePanel] || []).length || 1;
    let matched = 0;
    rs.forEach((r, idx) => {
      let show = true;
      if (/碎片/.test(label)) show = r.textContent.includes('碎片');
      else if (/道具|材料|觉醒/.test(label)) show = /令|丹|石|卷|符|包|材料|觉醒/.test(r.textContent);
      else if (/法宝|宝物/.test(label)) show = /剑|镜|塔|瓶|盒|炉|珠|鼎|宝/.test(r.textContent);
      else show = (idx % tabCount) + 1 === tab;
      if (show) matched++;
      r.style.display = show ? '' : 'none';
    });
    panel.dataset.activeTab = String(tab);
    if (ctx.toast) ctx.toast('已切换：' + label + '（' + matched + ' 条）');
  }
  function modalHtml(title, body, actions) {
    return '<div class="csb-sys-modal" data-sys-modal>' +
      '<div class="csb-sys-modal-box"><div class="csb-sys-modal-title">' + esc(title) + '</div>' +
      '<div class="csb-sys-modal-body">' + body + '</div>' +
      '<div class="csb-sys-modal-actions">' + (actions || '<button data-sys-close>关闭</button>') + '</div></div></div>';
  }

  // ---------- 收集养成型：宝物 / 神兽 / 法术 / 神符 / 仙灵 / 神器 ----------
  const COLLECT = {
    treasure: { key: 'instrument', verb: '激活', unit: '件', cost: 800, step: 260, slots: 3, power: 180 },
    pet:      { key: 'pet',        verb: '激活', unit: '只', cost: 1200, step: 320, slots: 4, power: 260 },
    magic:    { key: 'magic',      verb: '修炼', unit: '道', cost: 600, step: 200, slots: 5, power: 150 },
    rune:     { key: 'rune',       verb: '激活', unit: '张', cost: 900, step: 240, slots: 3, power: 200 },
    soul:     { key: 'soul',       verb: '激活', unit: '位', cost: 1000, step: 300, slots: 5, power: 220 },
    adventure:{ key: 'artifact',   verb: '唤醒', unit: '件', cost: 1400, step: 360, slots: 4, power: 320 }
  };
  // 原版列表单元 CSB（逐个按主界面 Lua 的 Cell 类与对应 csb 取证）
  const CELL_CSB = {
    pet: 'pet/PetCommonListCell',
    magic: 'magic/MagicCommonCell',
    rune: 'rune/RuneCommonCell',
    treasure: 'treasure/TreasureListCell',
    pack: 'pack/PackItemCell',
    lianhua: 'recycle/RecycleChooseCommonCell',
    task: 'dailyTask/DailyTaskCell',
    recharge: 'shop/ShopGiftCell',
    adventure: 'artifact/ArtifactPackCell',
    soul: 'soul/SoulBagCell',
    title: 'title/TitleTargetCellNode',
    guild: 'guild/GuildActivityTaskCell',
    homeland: 'homeland/HomelandAchieveListCell',
    threegroup: 'threeGroup/ThreeGroupRankScoreCell',
    moon: 'userBible/UserBiblePageCell'
  };
  const CELL_H = {
    pet: 150, magic: 150, rune: 150, treasure: 150, pack: 150, lianhua: 146,
    task: 150, recharge: 150, adventure: 150, soul: 150, title: 130,
    guild: 150, homeland: 136, threegroup: 100, moon: 132
  };
  const NAME_NODE = {
    title: 'Text_title', homeland: 'Text_condition', moon: 'Text_name'
  };

  function cellText(row, name, text, style) {
    const el = row.querySelector('[data-csb-name="' + name + '"]');
    if (!el) return;
    el.textContent = text == null ? '' : String(text);
    el.style.display = '';
    if (style) Object.assign(el.style, style);
  }
  function cellHide(row, names) {
    names.forEach(n => {
      const el = row.querySelector('[data-csb-name="' + n + '"]');
      if (el) el.style.display = 'none';
    });
  }
  function cellButton(row, names, text) {
    names.forEach(n => {
      const el = row.querySelector('[data-csb-name="' + n + '"]');
      if (!el) return;
      // CommonButtonNormalNode 默认的 Image_has_done「已领取」印章与红点需按原版 updateButton 逻辑隐藏
      ['Image_has_done', 'Image_red_point'].forEach(h => {
        const im = el.querySelector('[data-csb-name="' + h + '"]');
        if (im) im.style.display = 'none';
      });
      const t = el.querySelector('[data-csb-name="Text_btn_desc"]');
      if (t) {
        t.textContent = text;
        t.style.display = 'flex';
        t.style.left = '-42px'; t.style.top = ''; t.style.bottom = '-17px';
        t.style.width = '84px'; t.style.height = '34px';
        t.style.alignItems = 'center'; t.style.justifyContent = 'center';
        t.style.color = '#fff0b0'; t.style.fontSize = '20px'; t.style.fontWeight = 'bold';
        t.style.webkitTextStroke = '1px #4a2608'; t.style.zIndex = '2';
      } else if (el.classList.contains('csb-text')) el.textContent = text;
    });
  }
  function cellIcon(row, src, color) {
    const host = row.querySelector('[data-csb-name="Node_icon"]') ||
      row.querySelector('[data-csb-name="Image_icon_icon"]') ||
      row.querySelector('[data-csb-name="Image_icon"]');
    if (!host) return;
    const q = String(Math.max(1, Math.min(13, Number(color) || 1)));
    // CommonIconNode / UserBiblePageCell 自带的品质底图与解析光圈，避免与品质框叠加
    const parent = host.parentElement;
    if (parent) {
      ['Image_icon_pattern', 'Image_icon_bg', 'Image_light', 'Image_light_bg'].forEach(n => {
        const im = parent.querySelector(':scope > [data-csb-name="' + n + '"]');
        if (im) im.style.display = 'none';
      });
    }
    if (src) {
      host.innerHTML = '<div class="csb-row-icon"' +
        ' style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + 'bg.png\')">' +
        '<img src="' + esc(src) + '" onerror="this.style.display=\'none\'">' +
        '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + '.png\')"></div></div>';
    }
  }
  function cellName(row, id, text, color) {
    const nm = row.querySelector('[data-csb-name="' + (NAME_NODE[id] || 'Text_item_name') + '"]');
    if (nm) {
      nm.textContent = text;
      if (id === 'moon') {
        nm.style.left = '0px'; nm.style.width = '132px'; nm.style.textAlign = 'center';
        nm.style.bottom = '-34px'; nm.style.fontSize = '16px';
      } else {
        nm.style.left = (id === 'homeland' ? '20px' : '135px');
        nm.style.width = (id === 'homeland' ? '380px' : '280px');
        nm.style.fontSize = id === 'homeland' ? '22px' : '24px';
      }
      nm.style.color = color || qcolor(6);
      nm.style.webkitTextStroke = '1px #4a2608';
      nm.style.textShadow = '0 1px 2px rgba(0,0,0,.35)';
    }
  }
  async function mountCellRows(panel, id, items, fitter, cache) {
    const R = window.CSBRender;
    if (!R || !CELL_CSB[id]) return;
    const h = CELL_H[id] || 150;
    const map = new Map(items.map(x => [x.idx, x]));
    const pairs = [];
    const tasks = [];
    for (const card of panel.querySelectorAll('.csb-sys-original-row')) {
      const idx = Number(card.dataset.sysIdx);
      const item = map.get(idx);
      const slot = card.querySelector('.csb-row-slot');
      if (!slot || !item) continue;
      card.style.height = h + 'px';
      slot.style.height = h + 'px';
      let row = cache.get(idx);
      if (!row) {
        row = document.createElement('div');
        row.className = 'csb-row-csb';
        row.style.height = h + 'px';
        cache.set(idx, row);
        tasks.push(R.mount(row, CELL_CSB[id]).catch(() => {}));
      }
      pairs.push({ slot, row, item });
    }
    await Promise.all(tasks);
    pairs.forEach(p => {
      p.slot.appendChild(p.row);
      try { fitter(p.row, p.item, id); } catch (_) {}
    });
  }
  function originalRow(idx, attrs, cls) {
    return '<div class="csb-sys-card csb-sys-original-row ' + (cls || '') + '" data-sys-idx="' + idx + '"' + (attrs || '') + '><div class="csb-row-slot"></div></div>';
  }
  function renderCollect(panel, ctx, id, cfg, info) {
    const sys = sysOf(ctx, id);
    sys.lv = sys.lv || {}; sys.equip = sys.equip || [];
    const entries = configEntries(id, cfg);
    const rowMode = !!CELL_CSB[id];
    const rowCache = new Map();
    let filter = 'all', query = '';
    const totalPower = () => Object.keys(sys.lv).reduce((s, k) => s + (sys.lv[k] || 0) * cfg.power, 0);

    const LBL_STYLE = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
    function fitCell(row, item) {
      const e = entries[item.idx], lv = sys.lv[e.idx] || 0, eq = sys.equip.includes(e.idx);
      cellIcon(row, e.i, e.c);
      cellName(row, id, e.n, qcolor(e.c));
      // LangTemplate: common_text_level="等级：", lang_pet_smelt_title="炼魂："
      cellText(row, 'Text_title_level', '等级：', LBL_STYLE);
      cellText(row, 'Text_level', String(lv || 1), LBL_STYLE);
      if (id === 'rune') cellText(row, 'Text_title_rank', '阶位：', LBL_STYLE);
      else cellText(row, 'Text_title_addition', id === 'magic' ? '星级：' : '神通：', LBL_STYLE);
      cellText(row, 'Text_addition', String(lv || 1), LBL_STYLE);
      cellText(row, 'Text_rank', eq ? '上阵' : qname(e.c), LBL_STYLE);
      // 宝物 / 仙灵 / 冒险法宝：填入原版 Cell 自己的属性标签与状态
      if (id === 'treasure') {
        const W = { width: '68px', whiteSpace: 'nowrap' };
        cellText(row, 'Text_attr_type1', '等级：', Object.assign({ left: '134px' }, W, LBL_STYLE));
        cellText(row, 'Text_attr_value1', String(lv || 1), Object.assign({ left: '202px', width: '60px' }, LBL_STYLE));
        cellText(row, 'Text_attr_type2', '强化：', Object.assign({ left: '134px' }, W, LBL_STYLE));
        cellText(row, 'Text_attr_value2', '+' + (lv || 0), Object.assign({ left: '202px', width: '60px' }, LBL_STYLE));
        cellText(row, 'Text_upgrade_num', String(lv || 1), LBL_STYLE);
        cellHide(row, ['Image_awaken_bg', 'Text_attr_type3', 'Text_attr_value3', 'Text_equip_owner',
          'Node_total_exp', 'Button_extend']);
      } else if (id === 'soul') {
        cellText(row, 'Text_title_practice', '等级：', LBL_STYLE);
        cellText(row, 'Text_level_practice', String(lv || 1), LBL_STYLE);
        cellText(row, 'Text_title_devour', '神通：', LBL_STYLE);
        cellText(row, 'Text_level_devour', String(lv || 1), LBL_STYLE);
        cellText(row, 'Text_equip_state', eq ? '已上阵' : '', LBL_STYLE);
        cellHide(row, ['Node_base_attr', 'Image_reset', 'Button_extend']);
      } else if (id === 'adventure') {
        cellText(row, 'Text_desc1', '等级：', LBL_STYLE);
        cellText(row, 'Text_value1', String(lv || 1), LBL_STYLE);
        cellText(row, 'Text_desc2', '战力：', LBL_STYLE);
        cellText(row, 'Text_value2', String(lv * cfg.power), LBL_STYLE);
        cellText(row, 'Text_equip_state', eq ? '已上阵' : '', LBL_STYLE);
        cellHide(row, ['Text_desc3', 'Text_value3', 'Text_desc4', 'Text_value4',
          'Text_desc5', 'Text_value5', 'Text_desc6', 'Text_value6', 'Button_extend']);
      }
      // 无服务端真实字段的高级属性保持隐藏，不臆造数值
      cellHide(row, ['Text_swallow_title', 'Text_swallow_level', 'Text_smelt_title', 'Text_smelt_value',
        'Image_signet_use', 'Node_rank_flag', 'Text_item_num', 'Image_icon_fragment',
        'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity',
        'Text_refine_level', 'Text_deity_level']);
    }
    function hydrateRows() {
      const items = Array.from(panel.querySelectorAll('.csb-sys-original-row')).map(c => ({ idx: Number(c.dataset.sysIdx) }));
      return mountCellRows(panel, id, items, fitCell, rowCache);
    }

    function draw() {
      const owned = entries.filter(e => (sys.lv[e.idx] || 0) > 0).length;
      const extra = '已' + cfg.verb + ' <b>' + owned + '</b>/' + entries.length + '　上阵 <b>' + sys.equip.length + '</b>/' + cfg.slots +
        '　' + cfg.verb + '战力 <b>' + totalPower() + '</b>';
      let list = entries.filter(e => filter === 'all' || (filter === 'own') === ((sys.lv[e.idx] || 0) > 0));
      if (query) list = list.filter(e => String(e.n || '').includes(query));
      const cards = list.map(e => {
        const lv = sys.lv[e.idx] || 0;
        const eq = sys.equip.includes(e.idx);
        if (rowMode) {
          return originalRow(e.idx, '', (eq ? ' equipped' : '') + (lv ? ' owned' : ''));
        }
        return '<div class="csb-sys-card' + (eq ? ' equipped' : '') + (lv ? ' owned' : '') + '" data-sys-idx="' + e.idx + '" style="border-color:' + qcolor(e.c) + '">' +
          '<img src="' + e.i + '" onerror="this.style.display=\'none\'">' +
          '<span class="csb-sys-name" style="color:' + qcolor(e.c) + '">' + esc(e.n) + '</span>' +
          '<span class="csb-sys-lv">' + (lv ? ('Lv.' + lv + (eq ? ' · 上阵' : '')) : qname(e.c)) + '</span></div>';
      }).join('') || '<div class="csb-sys-empty">没有符合条件的玩法条目</div>';
      panel.innerHTML = headerHtml(ctx, info, extra) +
        '<div class="csb-sys-filter">' +
        '<button data-sys-filter="all" class="' + (filter === 'all' ? 'on' : '') + '">全部</button>' +
        '<button data-sys-filter="own" class="' + (filter === 'own' ? 'on' : '') + '">已' + cfg.verb + '</button>' +
        '<input data-sys-search placeholder="搜索名称" value="' + esc(query) + '">' +
        '</div><div class="csb-sys-grid' + (rowMode ? ' row-mode' : '') + '">' + cards + '</div>';
      bind();
      if (rowMode) hydrateRows();
    }
    function detail(idx) {
      const e = entries[idx];
      const lv = sys.lv[idx] || 0;
      const eq = sys.equip.includes(idx);
      const cost = cfg.cost + cfg.step * lv;
      const body = '<div class="csb-sys-detail">' +
        '<div class="csb-sys-detail-icon" style="border-color:' + qcolor(e.c) + '"><img src="' + e.i + '" onerror="this.style.display=\'none\'"></div>' +
        '<div class="csb-sys-detail-info"><div class="csb-sys-detail-name" style="color:' + qcolor(e.c) + '">' + esc(e.n) + '</div>' +
        '<div>品质：<b>' + qname(e.c) + '</b>　等级：<b>' + (lv ? 'Lv.' + lv : '未' + cfg.verb) + '</b></div>' +
        '<div>提供战力：<b>' + lv * cfg.power + '</b>（每级 +' + cfg.power + '）</div>' +
        '<div class="csb-sys-desc">' + esc(e.d || '') + '</div></div></div>';
      const actions = '<button data-sys-act="upgrade" data-idx="' + idx + '">' + (lv ? '升级' : cfg.verb) + '（' + num(cost) + ' 银两）</button>' +
        (lv ? '<button data-sys-act="equip" data-idx="' + idx + '">' + (eq ? '下阵' : '上阵') + '</button>' : '') +
        '<button data-sys-close>关闭</button>';
      const old = panel.querySelector('[data-sys-modal]');
      if (old) old.remove();
      panel.insertAdjacentHTML('beforeend', modalHtml(e.n, body, actions));
      panel.querySelector('[data-sys-modal]').addEventListener('click', (ev) => {
        if (ev.target === ev.currentTarget || ev.target.closest('[data-sys-close]')) { const m = panel.querySelector('[data-sys-modal]'); if (m) m.remove(); return; }
        const b = ev.target.closest('[data-sys-act]'); if (!b) return;
        if (b.dataset.sysAct === 'upgrade') {
          const st = ctx.state, c = cfg.cost + cfg.step * (sys.lv[idx] || 0);
          if ((st.silver || 0) < c) { say(ctx, '银两不足'); return; }
          st.silver -= c; sys.lv[idx] = (sys.lv[idx] || 0) + 1;
          if (!sys.equip.includes(idx) && sys.equip.length < cfg.slots) sys.equip.push(idx);
          persist(ctx); say(ctx, e.n + ' ' + (sys.lv[idx] === 1 ? cfg.verb : '升至 Lv.' + sys.lv[idx]));
          const m = panel.querySelector('[data-sys-modal]'); if (m) m.remove();
          draw();
        } else if (b.dataset.sysAct === 'equip') {
          const at = sys.equip.indexOf(idx);
          if (at >= 0) sys.equip.splice(at, 1);
          else if (sys.equip.length >= cfg.slots) { say(ctx, '上阵已满 ' + cfg.slots + ' 个'); return; }
          else sys.equip.push(idx);
          persist(ctx);
          const m = panel.querySelector('[data-sys-modal]'); if (m) m.remove();
          draw();
        }
      });
    }
    function bind() {
      panel.querySelectorAll('[data-sys-filter]').forEach(b => b.addEventListener('click', () => { filter = b.dataset.sysFilter; draw(); }));
      const inp = panel.querySelector('[data-sys-search]');
      if (inp) inp.addEventListener('input', () => { query = inp.value.trim(); draw(); const n = panel.querySelector('[data-sys-search]'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (_) {} } });
      panel.querySelectorAll('.csb-sys-card').forEach(c => c.addEventListener('click', () => detail(Number(c.dataset.sysIdx))));
    }
    draw();
  }

  // ---------- 包裹 ----------
  function defaultItems() {
    const items = OC.items || [];
    return (window.CREATING_GIFTS || []).map((g, i) => {
      const real = items.find(x => x.name === g.name);
      const currency = /元宝|银两/.test(g.name);
      return {
        id: 1000 + i, name: g.name, icon: real ? real.icon : g.icon, count: g.count,
        color: real ? real.color : (currency ? 5 : 4),
        kind: currency ? 'currency' : 'gift',
        desc: real ? real.desc : ''
      };
    });
  }
  function renderPack(panel, ctx, info) {
    const sys = sysOf(ctx, 'pack');
    if (!sys.items) sys.items = defaultItems();
    const rowCache = new Map();
    let tab = 'own', query = '';
    function draw() {
      const total = sys.items.reduce((s, it) => s + it.count, 0);
      let body, rows = [];
      if (tab === 'own') {
        rows = sys.items.filter(it => it.count > 0).map((it, idx) => ({ idx, item: it }));
        body = '<div class="csb-sys-grid row-mode">' +
          (rows.map(r => originalRow(r.idx, ' data-pack-use="' + r.item.id + '"', 'owned')).join('') ||
            '<div class="csb-sys-empty">包裹为空</div>') + '</div>' +
          '<div class="csb-sys-hint">点击道具使用/出售：元宝 +100，银两 +1000，其他道具出售 +600 银两</div>';
      } else {
        const book = (OC.items || []).map((r, idx) => ({ idx, e: { n: r.name, i: r.icon, c: r.color, d: r.desc } }));
        rows = book.filter(r => !query || String(r.e.n).includes(query)).slice(0, 48);
        body = '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx)).join('') +
          '</div><div class="csb-sys-hint">原版 item_info 共 ' + book.length + ' 条，当前匹配前 48 条</div>';
      }
      panel.innerHTML = headerHtml(ctx, info, '包裹内共 <b>' + sys.items.length + '</b> 种道具 / 合计 <b>' + num(total) + '</b> 件') +
        '<div class="csb-sys-filter"><button data-pack-tab="own" class="' + (tab === 'own' ? 'on' : '') + '">我的包裹</button>' +
        '<button data-pack-tab="book" class="' + (tab === 'book' ? 'on' : '') + '">道具图鉴</button>' +
        '<input data-pack-search placeholder="搜索道具名" value="' + esc(query) + '"></div>' + body;
      panel.querySelectorAll('[data-pack-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.packTab; draw(); }));
      const s = panel.querySelector('[data-pack-search]');
      s.addEventListener('input', () => { query = s.value.trim(); if (tab === 'own') tab = 'book'; draw(); const n = panel.querySelector('[data-pack-search]'); if (n) n.focus(); });
      panel.querySelectorAll('[data-pack-use]').forEach(c => c.addEventListener('click', () => {
        const it = sys.items.find(x => x.id === Number(c.dataset.packUse));
        if (!it || it.count <= 0) return;
        if (it.kind === 'currency') {
          if (it.name === '元宝') ctx.state.gold = (ctx.state.gold || 0) + 100;
          else ctx.state.silver = (ctx.state.silver || 0) + 1000;
          it.count = Math.max(0, it.count - 1);
          persist(ctx); say(ctx, '使用了 1 个' + it.name); draw();
        } else {
          it.count -= 1; ctx.state.silver = (ctx.state.silver || 0) + 600;
          persist(ctx); say(ctx, it.name + ' 出售获得 600 银两'); draw();
        }
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'pack', rows, (row, r) => {
        const it = r.item || r.e;
        const name = r.item ? r.item.name : r.e.n;
        const color = r.item ? r.item.color : r.e.c;
        const src = r.item ? r.item.icon : r.e.i;
        cellIcon(row, src, color);
        cellName(row, 'pack', name, qcolor(color));
        cellText(row, 'Text_out_time', r.item ? '×' + num(r.item.count) : qname(color), LBL);
        cellButton(row, ['Button_operate', 'Button_get', 'Button_normal'],
          r.item ? (r.item.kind === 'currency' ? '使用' : '出售') : '图鉴');
        cellHide(row, ['Button_get', 'Node_multy', 'Image_icon_fragment', 'Image_need_icon', 'Image_once_icon',
          'Image_soul_refine', 'Image_soul_deity', 'Text_refine_level', 'Text_deity_level']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 炼化台（item_info 原版可炼化材料 + resource_price 回收价） ----------
  function renderRecycle(panel, ctx, info) {
    const sys = sysOf(ctx, 'lianhua');
    sys.done = sys.done || 0;
    sys.sold = sys.sold || {};
    const sources = OC.recycle || [];
    const rows = sources.map((r, idx) => ({ idx, item: r }));
    const rowCache = new Map();
    function draw() {
      panel.innerHTML = headerHtml(ctx, info, '原版 item_info 可炼化材料 <b>' + sources.length + '</b> 种 · 已炼化 <b>' + sys.done + '</b> 次') +
        '<div class="csb-sys-hint">点击道具炼化 1 个，回收价取原版 resource_price（折算银两）</div>' +
        '<div class="csb-sys-grid row-mode">' +
        (rows.map(r => originalRow(r.idx, ' data-rec="' + r.item.id + '"')).join('') ||
          '<div class="csb-sys-empty">没有可炼化的道具</div>') + '</div>';
      panel.querySelectorAll('[data-rec]').forEach(c => c.addEventListener('click', () => {
        const r = sources[Number(c.dataset.sysIdx)];
        if (!r) return;
        const gain = Math.max(100, Math.round((Number(r.price) || 1) * 100));
        sys.sold[r.id] = (sys.sold[r.id] || 0) + 1; sys.done += 1;
        ctx.state.silver = (ctx.state.silver || 0) + gain;
        persist(ctx); say(ctx, '炼化 ' + r.name + ' 获得 ' + gain + ' 银两'); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'lianhua', rows, (row, r) => {
        const it = r.item, gain = Math.max(100, Math.round((Number(it.price) || 1) * 100));
        cellIcon(row, it.icon, it.color);
        cellName(row, 'lianhua', it.name, qcolor(it.color));
        cellText(row, 'Label_num_title', '数量：', LBL);
        cellText(row, 'Label_num_value', '×' + (sys.sold[it.id] || 0), LBL);
        cellText(row, 'Label_matrial_value', '+' + gain + ' 银两', Object.assign({ left: '445px', width: '120px', whiteSpace: 'nowrap' }, LBL));
        cellHide(row, ['Label_matrial_title', 'CheckBox_check', 'Panel_check_touch', 'Text_item_num',
          'Image_icon_fragment', 'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 西游真经 ----------
  function renderMoon(panel, ctx, info) {
    const st = ctx.state || {};
    const sys = sysOf(ctx, 'moon');
    sys.claimed = sys.claimed || {};
    const chs = D.chapters || [];
    const moonCfg = {}; (OC.moon || []).forEach(c => { moonCfg[c.id] = c; });
    const totalStars = Object.keys(st.stars || {}).reduce((s, k) => s + (st.stars[k] || 0), 0);
    const curIdx = Math.max(0, chs.findIndex(c => c.id === st.chapter));
    const rows = chs.map((c, i) => ({ c, i, need: (moonCfg[c.id] && moonCfg[c.id].copperboxStar) || 9 }))
      .filter(x => Math.abs(x.i - curIdx) <= 3 || totalStars >= x.need).slice(0, 8);
    const rowCache = new Map();
    function draw() {
      panel.innerHTML = headerHtml(ctx, info, '累计星数 <b>' + totalStars + '</b>　当前进度 第 ' + (chs.findIndex(c => c.id === st.chapter) + 1) + ' 章') +
        '<div class="csb-sys-hint">通关主线关卡获得星数，达到章节宝箱要求即可领取（原版 UserBiblePageCell 真经分页）</div>' +
        '<div class="csb-sys-grid page-mode">' +
        (rows.map(x => originalRow(x.i, ' data-moon="' + x.c.id + '"', 'page-cell')).join('') ||
          '<div class="csb-sys-empty">暂无可领取章节</div>') + '</div>';
      panel.querySelectorAll('[data-moon]').forEach(b => b.addEventListener('click', () => {
        const id = Number(b.dataset.moon), ch = chs.find(c => c.id === id);
        if (!ch || sys.claimed[id]) return;
        const need = (moonCfg[id] && moonCfg[id].copperboxStar) || 9;
        if (totalStars < need) return;
        sys.claimed[id] = true; ctx.state.silver = (ctx.state.silver || 0) + 1200; ctx.state.gold = (ctx.state.gold || 0) + 20;
        persist(ctx); say(ctx, '领取第' + (chs.indexOf(ch) + 1) + '章宝箱：1200 银两 + 20 元宝'); draw();
      }));
      mountCellRows(panel, 'moon', rows.map(x => ({ idx: x.i })), (row, r) => {
        const x = rows[r.idx], claimed = !!sys.claimed[x.c.id];
        const can = totalStars >= x.need && !claimed;
        const ic = row.querySelector('[data-csb-name="Image_icon"]');
        if (ic) {
          ic.style.left = '0px'; ic.style.bottom = '4px'; ic.style.width = '125px'; ic.style.height = '128px';
          const img = ic.querySelector('img.csb-img');
          if (img) { img.src = 'assets/newui/uiicon/miniicon/100021.png'; img.style.objectFit = 'contain'; }
        }
        cellName(row, 'moon', '第' + (x.i + 1) + '章 ' + x.c.name, can ? '#ffe08a' : '#d8c79e');
        cellHide(row, ['Panel_front', 'Image_light', 'Image_light_bg']);
        const badge = document.createElement('button');
        badge.className = 'csb-row-extra-btn moon-btn';
        badge.textContent = claimed ? '已领取' : (can ? '领取宝箱' : x.need + ' 星');
        row.appendChild(badge);
      }, rowCache);
    }
    draw();
  }

  // ---------- 帮派（guild_info 等级经验 + guild_activity_info 活动） ----------
  function renderGuild(panel, ctx, info) {
    const sys = sysOf(ctx, 'guild');
    sys.lv = sys.lv || 1; sys.exp = sys.exp || 0; sys.contrib = sys.contrib || 0; sys.donated = sys.donated || 0;
    sys.taskClaimed = sys.taskClaimed || {};
    const gCfg = OC.guild || { levels: [], activities: [] };
    const lvCfg = gCfg.levels.find(x => x.level === sys.lv) || gCfg.levels[0] || { exp: 5000, number: 30, donate: 20 };
    const rowCache = new Map();
    function draw() {
      const need = lvCfg.exp || 5000;
      const tasks = gCfg.activities.map((a, idx) => ({
        k: 'g' + a.id, idx, name: a.name || ('帮派活动 ' + a.id),
        desc: a.desc, needLevel: a.guildLevel || 1,
        ok: sys.donated >= 1 && sys.lv >= (a.guildLevel || 1),
        reward: '帮派贡献 +' + ((lvCfg.donate || 20) * 5) + ' · 银两 +800'
      }));
      const rows = tasks.map((t, idx) => ({ idx, t }));
      panel.innerHTML = headerHtml(ctx, info, (sys.name ? '帮派「<b>' + esc(sys.name) + '</b>」' : '尚未加入帮派') +
        '　等级 <b>' + sys.lv + '</b>（成员上限 ' + (lvCfg.number || 30) + '）　经验 <b>' + sys.exp + '/' + need + '</b>　贡献 <b>' + sys.contrib + '</b>') +
        (sys.name ? '' : '<div class="csb-sys-row"><span>创建离线帮派「凌霄阁」</span><button data-guild-create>创建（1000 银两）</button></div>') +
        (sys.name ? '<div class="csb-sys-actions"><button data-guild-donate="100">捐献 100</button><button data-guild-donate="500">捐献 500</button><button data-guild-donate="1000">捐献 1000</button></div>' : '') +
        '<div class="csb-sys-hint">原版 guild_activity_info 活动 · GuildActivityTaskCell</div>' +
        '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx, ' data-guild-task="' + r.t.k + '"')).join('') + '</div>';
      panel.querySelector('[data-guild-create]')?.addEventListener('click', () => {
        if ((ctx.state.silver || 0) < 1000) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= 1000; sys.name = '凌霄阁'; sys.lv = 1; persist(ctx); say(ctx, '帮派「凌霄阁」创建成功'); draw();
      });
      panel.querySelectorAll('[data-guild-donate]').forEach(b => b.addEventListener('click', () => {
        const amt = Number(b.dataset.guildDonate);
        if ((ctx.state.silver || 0) < amt) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= amt; sys.contrib += amt; sys.exp += amt; sys.donated += 1;
        while (true) {
          const cur = gCfg.levels.find(x => x.level === sys.lv) || { exp: sys.lv * 5000 };
          if (sys.exp < cur.exp) break;
          sys.exp -= cur.exp; sys.lv += 1;
        }
        persist(ctx); draw();
      }));
      panel.querySelectorAll('[data-guild-task]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.guildTask;
        const t = tasks.find(x => x.k === k); if (!t || !t.ok || sys.taskClaimed[k]) return;
        sys.taskClaimed[k] = true;
        sys.contrib += (lvCfg.donate || 20) * 5;
        ctx.state.silver = (ctx.state.silver || 0) + 800;
        persist(ctx); say(ctx, '领取帮派活跃奖励：' + t.reward); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'guild', rows, (row, r) => {
        const t = r.t, got = !!sys.taskClaimed[t.k];
        cellIcon(row, 'assets/newui/uiicon/miniicon/100021.png', 6);
        cellName(row, 'guild', t.name, '#ffe08a');
        cellText(row, 'Text_award_txt', '奖励：', LBL);
        cellText(row, 'Text_res1', t.reward, Object.assign({ left: '215px', width: '230px', whiteSpace: 'nowrap' }, LBL));
        cellText(row, 'Text_progress', got ? '已领取' : (t.ok ? '可领取' : '需帮派 Lv.' + t.needLevel),
          Object.assign({ left: '470px', width: '130px', whiteSpace: 'nowrap' }, LBL));
        cellButton(row, ['Button_goto', 'Button_normal'], got ? '已领取' : (t.ok ? '领取' : '未达成'));
        const complete = row.querySelector('[data-csb-name="Image_complete"]');
        if (complete) complete.style.display = got ? '' : 'none';
        const gotoBtn = row.querySelector('[data-csb-name="Button_goto"]');
        if (gotoBtn) gotoBtn.style.display = got ? 'none' : '';
        const notOpen = row.querySelector('[data-csb-name="Text_not_open"]');
        if (notOpen) { notOpen.textContent = (!t.ok && !got) ? '未达成' : ''; notOpen.style.display = (!t.ok && !got) ? '' : 'none'; }
        cellHide(row, ['Image_icon2', 'Image_icon3', 'Image_icon4', 'Text_res2', 'Text_res3',
          'Text_res4', 'Text_extra_exp', 'Text_progress_txt', 'Text_item_num', 'Image_icon_fragment',
          'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 头衔 ----------
  function renderTitle(panel, ctx, info) {
    const st = ctx.state || {};
    const sys = sysOf(ctx, 'title');
    const cleared = (st.cleared || []).length;
    const stars = Object.keys(st.stars || {}).reduce((s, k) => s + (st.stars[k] || 0), 0);
    const titles = (OC.title || []).map(t => ({
      id: 't' + t.id, name: t.name,
      need: '战力 ≥ ' + num(t.needPower) + (t.costTaskPoint ? ' · 目标点 ' + t.costTaskPoint : ''),
      ok: (ctx.power || 0) >= t.needPower && (t.costTaskPoint || 0) <= stars * 10,
      power: t.power || 0, icon: t.icon, quality: t.quality
    }));
    if (!sys.current) sys.current = titles[0] && titles[0].id;
    const rowCache = new Map();
    function draw() {
      const rows = titles.map((t, idx) => ({ idx, t }));
      panel.innerHTML = headerHtml(ctx, info, '当前头衔 <b>' + esc((titles.find(t => t.id === sys.current) || titles[0]).name) + '</b>') +
        '<div class="csb-sys-hint">头衔随主线通关、星级与等级解锁，佩戴后提供战力（原版 TitleTargetCellNode 离线还原）</div>' +
        '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx, ' data-title="' + r.t.id + '"')).join('') + '</div>';
      panel.querySelectorAll('[data-title]').forEach(b => b.addEventListener('click', () => {
        const t = titles.find(x => x.id === b.dataset.title);
        if (!t || !t.ok) return;
        sys.current = t.id; persist(ctx); say(ctx, '已佩戴头衔「' + t.name + '」'); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'title', rows, (row, r) => {
        const t = r.t, cur = sys.current === t.id;
        cellIcon(row, t.icon, t.quality || (t.ok ? 6 : 2));
        cellName(row, 'title', t.name + (cur ? ' · 当前' : ''), t.ok ? '#ffe08a' : '#8f7c60');
        cellText(row, 'Text_progress_title', '解锁条件：', Object.assign({ left: '120px', width: '110px', whiteSpace: 'nowrap' }, LBL));
        cellText(row, 'Text_progress', t.need, Object.assign({ left: '230px', width: '235px', whiteSpace: 'nowrap' }, LBL));
        cellText(row, 'Text_reward_title', '奖励：', Object.assign({ left: '120px', width: '70px', whiteSpace: 'nowrap' }, LBL));
        cellText(row, 'Text_reward_1', '战力 +' + t.power, Object.assign({ left: '190px', width: '180px', whiteSpace: 'nowrap' }, LBL));
        const notOpen = row.querySelector('[data-csb-name="Text_not_open"]');
        if (notOpen) { notOpen.textContent = '未解锁'; notOpen.style.display = t.ok ? 'none' : ''; }
        const btn = row.querySelector('[data-csb-name="ProjectNode_get"]');
        if (btn) btn.style.display = t.ok ? '' : 'none';
        cellHide(row, ['Image_get']);
        cellButton(row, ['ProjectNode_get', 'Button_normal'], cur ? '佩戴中' : '佩戴');
        cellHide(row, ['Text_reward_2', 'Image_reward_icon_2', 'Image_reward_icon_1',
          'Text_week_progress_title', 'Text_week_progress']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 家园（home_building 真实建筑 + home_task 真实任务） ----------
  function renderHomeland(panel, ctx, info) {
    const sys = sysOf(ctx, 'homeland');
    sys.b = sys.b || {};
    const seen = {};
    const defs = (OC.homeland && OC.homeland.buildings ? OC.homeland.buildings : [])
      .filter(b => b.level === 1 && !seen[b.buildingId] && (seen[b.buildingId] = 1))
      .slice(0, 8)
      .map(b => ({
        k: 'b' + b.buildingId, name: b.name, produce: Math.max(1, b.output || 100),
        cost: Math.max(100, b.cost || 1000), icon: b.buildingId
      }));
    defs.forEach(d => { sys.b[d.k] = sys.b[d.k] || { lv: 1, got: 0 }; });
    const rowCache = new Map();
    panel.addEventListener('click', (ev) => {
      const up = ev.target.closest('[data-hm-up]');
      if (!up) return;
      ev.stopPropagation();
      const d = defs.find(x => x.k === up.dataset.hmUp), b = sys.b[d.k], cost = d.cost * b.lv;
      if ((ctx.state.silver || 0) < cost) { say(ctx, '银两不足'); return; }
      ctx.state.silver -= cost; b.lv += 1; persist(ctx); say(ctx, d.name + ' 升至 Lv.' + b.lv); draw();
    });
    function draw() {
      const rows = defs.map((d, idx) => ({ idx, d }));
      panel.innerHTML = headerHtml(ctx, info, '家园建筑提供离线银两产出') +
        '<div class="csb-sys-hint">原版 home_building 建筑产出与消耗 · home_task 共 ' +
        ((OC.homeland && OC.homeland.tasks && OC.homeland.tasks.length) || 0) + ' 条</div>' +
        '<div class="csb-sys-grid row-mode">' +
        rows.map(r => originalRow(r.idx, ' data-hm-claim="' + r.d.k + '"')).join('') + '</div>';
      panel.querySelectorAll('[data-hm-claim]').forEach(btn => btn.addEventListener('click', () => {
        const d = defs.find(x => x.k === btn.dataset.hmClaim), b = sys.b[d.k];
        if (b.got >= b.lv) return;
        b.got = b.lv; ctx.state.silver = (ctx.state.silver || 0) + d.produce * b.lv;
        persist(ctx); say(ctx, d.name + ' 收获 ' + (d.produce * b.lv) + ' 银两'); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'homeland', rows, (row, r) => {
        const d = r.d, b = sys.b[d.k], cost = d.cost * b.lv, gain = d.produce * b.lv;
        const can = b.got < b.lv;
        cellName(row, 'homeland', d.name + ' Lv.' + b.lv + '　产出 ' + gain + ' 银两', '#ffe08a');
        cellText(row, 'Text_progress', can ? '可收获' : '已收获',
          Object.assign({ left: '495px', width: '85px', whiteSpace: 'nowrap' }, LBL));
        cellButton(row, ['Button_getAward', 'Button_normal'], '收获');
        const got = row.querySelector('[data-csb-name="Image_gotAward"]');
        if (got) got.style.display = can ? 'none' : '';
        const awardBtn = row.querySelector('[data-csb-name="Button_getAward"]');
        if (awardBtn) awardBtn.style.display = can ? '' : 'none';
        const up = document.createElement('button');
        up.className = 'csb-row-extra-btn';
        up.dataset.hmUp = d.k;
        up.textContent = '升级 ' + num(cost);
        row.appendChild(up);
        cellHide(row, ['Text_progress_txt']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 三界逐鹿 ----------
  function renderThreeGroup(panel, ctx, info) {
    const sys = sysOf(ctx, 'threegroup');
    sys.score = sys.score || 0; sys.wins = sys.wins || 0;
    const tg = OC.threegroup || { groups: [], ranks: [], tasks: [] };
    const factions = (tg.groups || []).map((g, i) => ({
      k: 'g' + g.group, name: g.name + ' · ' + g.dailyTask, slogan: g.slogan,
      power: 6800 + i * 8000, reward: 600 + i * 500,
      rewardText: (tg.ranks[i] && tg.ranks[i].reward) || ((tg.tasks[i] && tg.tasks[i].reward) || '三界令×6000')
    }));
    const rowCache = new Map();
    function draw() {
      const my = ctx.power || 0;
      const rows = factions.map((f, idx) => ({ idx, f }));
      panel.innerHTML = headerHtml(ctx, info, '我方战力 <b>' + num(my) + '</b>　逐鹿积分 <b>' + sys.score + '</b>　胜场 <b>' + sys.wins + '</b>') +
        '<div class="csb-sys-hint">以当前上阵阵容挑战三界阵营，胜率随战力差变化（原版 ThreeGroupRankScoreCell 离线还原）</div>' +
        '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx, ' data-tg="' + r.f.k + '"')).join('') + '</div>';
      panel.querySelectorAll('[data-tg]').forEach(b => b.addEventListener('click', () => {
        const f = factions.find(x => x.k === b.dataset.tg);
        const win = my * (0.85 + Math.random() * 0.3) >= f.power;
        if (win) { sys.wins += 1; sys.score += 100; ctx.state.silver = (ctx.state.silver || 0) + f.reward; say(ctx, '击败' + f.name + '，获得 ' + f.reward + ' 银两 + 100 积分'); }
        else say(ctx, '不敌' + f.name + '，请提升战力后再来');
        persist(ctx); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'threegroup', rows, (row, r) => {
        const f = r.f;
        cellText(row, 'BitmapFontLabel_rank', String(r.idx + 1), { color: '#ffe27a', fontSize: '26px' });
        cellText(row, 'txt_name', f.name, Object.assign({ left: '100px', width: '180px', color: '#ffe6b0', fontSize: '20px', webkitTextStroke: '0' }, LBL));
        const TL = { color: '#ffe6b0', fontSize: '19px', webkitTextStroke: '0', whiteSpace: 'nowrap' };
        cellText(row, 'txt_title_process', '守军战力', Object.assign({ left: '100px', width: '80px' }, TL));
        cellText(row, 'txt_process', num(f.power), Object.assign({ left: '180px', width: '90px' }, TL));
        cellText(row, 'txt_title_power', '胜利奖励', Object.assign({ left: '280px', width: '80px' }, TL));
        cellText(row, 'txt_power', f.rewardText, Object.assign({ left: '340px', width: '160px', fontSize: '17px' }, TL));
        const btn = row.querySelector('[data-csb-name="Button_show_formation"]');
        const bt = btn && btn.querySelector('.csb-text');
        if (bt) bt.textContent = '挑战';
        cellHide(row, ['Image_self', 'Image_self_bg', 'Image_empty', 'txt_server']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 充值（离线礼包兑换，不涉及真实支付） ----------
  function renderRecharge(panel, ctx, info) {
    const sys = sysOf(ctx, 'recharge');
    sys.claimed = sys.claimed || {};
    const packs = (OC.recharge || []).map(p => ({
      k: 'r' + p.id, name: p.name,
      cost: Math.max(100, Math.round(Number(p.price || 1) * 1000)),
      gold: (p.gold || 0) + (p.firstGold || 0),
      desc: '¥' + (p.price || '0') + ' · 首充+' + (p.firstGold || 0) + ' · VIP+' + (p.vipExp || 0),
      price: p.price, icon: p.icon
    }));
    const rowCache = new Map();
    function draw() {
      const rows = packs.map((p, idx) => ({ idx, p }));
      panel.innerHTML = headerHtml(ctx, info, '原版 recharge_info 共 ' + packs.length + ' 档商品 · 离线按 ¥1=1000 银两等价兑换（不接支付）') +
        '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx, ' data-rc="' + r.p.k + '"')).join('') + '</div>';
      panel.querySelectorAll('[data-rc]').forEach(b => b.addEventListener('click', () => {
        const p = packs.find(x => x.k === b.dataset.rc); if (!p || sys.claimed[p.k]) return;
        if ((ctx.state.silver || 0) < p.cost) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= p.cost; ctx.state.gold = (ctx.state.gold || 0) + p.gold; sys.claimed[p.k] = true;
        persist(ctx); say(ctx, '兑换' + p.name + '：+' + p.gold + ' 元宝'); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'recharge', rows, (row, r) => {
        const p = r.p, got = !!sys.claimed[p.k];
        cellIcon(row, p.icon, 6);
        cellName(row, 'recharge', p.name, '#ffe08a');
        cellText(row, 'Label_disc', p.desc, Object.assign({ left: '135px', bottom: '78px', width: '280px', height: '30px' }, LBL));
        const PRICE = { bottom: '25px', fontSize: '18px', whiteSpace: 'nowrap', color: '#6d431a', webkitTextStroke: '0' };
        cellText(row, 'Label_title_yj', '消耗', Object.assign({ left: '280px', width: '48px' }, PRICE));
        cellText(row, 'Label_discount_price', p.cost + ' 银两', Object.assign({ left: '328px', width: '92px' }, PRICE));
        cellText(row, 'Label_title_xj', '获得', Object.assign({ left: '425px', width: '48px' }, PRICE));
        cellText(row, 'Label_original_price', p.gold + ' 元宝', Object.assign({ left: '473px', width: '100px' }, PRICE));
        cellButton(row, ['Button_buy', 'Button_normal'], got ? '已兑换' : '兑换');
        cellHide(row, ['Image_gold', 'Image_gold_0', 'Image_red_line', 'BitmapFontLabel_discount',
          'Label_require_vip', 'Label_desc_can_buy', 'Text_item_num',
          'Image_icon_fragment', 'Image_need_icon', 'Image_once_icon']);
      }, rowCache);
    }
    draw();
  }

  // ---------- 任务 ----------
  function renderTask(panel, ctx, info) {
    const st = ctx.state || {};
    const sys = sysOf(ctx, 'task');
    sys.claimed = sys.claimed || {};
    const cleared = (st.cleared || []).length;
    const stars = Object.keys(st.stars || {}).reduce((s, k) => s + (st.stars[k] || 0), 0);
    const maxLv = (st.roster || []).reduce((m, h) => Math.max(m, h.level || 1), 0);
    const tasks = (OC.task || []).map(t => {
      const nm = t.name || '';
      let ok = false;
      if (/主线副本|主线关卡/.test(nm)) ok = cleared >= t.requireValue;
      else if (/副本胜利|副本挑战/.test(nm)) ok = cleared >= Math.ceil(t.requireValue / 2);
      else if (/升级|神将/.test(nm)) ok = maxLv >= t.requireValue;
      else if (/上阵|阵容/.test(nm)) ok = (st.team || []).length >= t.requireValue;
      else if (/战力/.test(nm)) ok = (ctx.power || 0) >= t.requireValue * 1000;
      else if (/星/.test(nm)) ok = stars >= t.requireValue;
      const silver = t.rewardName === '银两' ? (t.rewardSize || 0) : 0;
      const gold = t.rewardName === '元宝' ? (t.rewardSize || 0) : 0;
      return { k: 'd' + t.id, name: nm, ok, silver, gold, reward: t.rewardText || (t.rewardName + '×' + t.rewardSize), icon: t.icon, color: t.color };
    });
    const rowCache = new Map();
    function draw() {
      const rows = tasks.map((t, idx) => ({ idx, t }));
      panel.innerHTML = headerHtml(ctx, info, '原版 daily_reward_info ' + tasks.length + ' 条 · 存档进度（通关 ' + cleared + ' · 星数 ' + stars + ' · Lv.' + maxLv + '）') +
        '<div class="csb-sys-hint">DailyTaskCell · 任务名、要求值与奖励取原版配置，进度由真实存档计算</div>' +
        '<div class="csb-sys-grid row-mode">' + rows.map(r => originalRow(r.idx, ' data-task="' + r.t.k + '"')).join('') + '</div>';
      panel.querySelectorAll('[data-task]').forEach(b => b.addEventListener('click', () => {
        const t = tasks.find(x => x.k === b.dataset.task); if (!t || !t.ok || sys.claimed[t.k]) return;
        sys.claimed[t.k] = true; st.silver = (st.silver || 0) + t.silver; st.gold = (st.gold || 0) + t.gold;
        persist(ctx); say(ctx, '领取任务奖励'); draw();
      }));
      const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0' };
      mountCellRows(panel, 'task', rows, (row, r) => {
        const t = r.t, got = !!sys.claimed[t.k];
        const reward = t.reward || [t.silver ? t.silver + ' 银两' : '', t.gold ? t.gold + ' 元宝' : ''].filter(Boolean).join(' + ');
        cellIcon(row, t.icon || 'assets/newui/uiicon/miniicon/100021.png', t.color || 6);
        cellName(row, 'task', t.name, '#ffe08a');
        cellText(row, 'Text_award_txt', '奖励：', LBL);
        cellText(row, 'Text_res1', reward, Object.assign({ left: '195px', width: '220px', whiteSpace: 'nowrap' }, LBL));
        cellText(row, 'Text_progress', got ? '已领取' : (t.ok ? '可领取' : '未完成'),
          Object.assign({ left: '495px', width: '100px', whiteSpace: 'nowrap' }, LBL));
        cellButton(row, ['Button_goto', 'Button_normal'], got ? '已领取' : (t.ok ? '领取' : '未完成'));
        const complete = row.querySelector('[data-csb-name="Image_complete"]');
        if (complete) complete.style.display = got ? '' : 'none';
        const gotoBtn = row.querySelector('[data-csb-name="Button_goto"]');
        if (gotoBtn) gotoBtn.style.display = got ? 'none' : '';
        const notOpen = row.querySelector('[data-csb-name="Text_not_open"]');
        if (notOpen) { notOpen.textContent = (!t.ok && !got) ? '未完成' : ''; notOpen.style.display = (!t.ok && !got) ? '' : 'none'; }
        cellHide(row, ['Image_icon2', 'Image_icon3', 'Image_icon4', 'Text_res2', 'Text_res3',
          'Text_res4', 'Text_extra_exp', 'Text_progress_txt', 'Text_item_num', 'Image_icon_fragment',
          'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity']);
      }, rowCache);
    }
    draw();
  }

  function build(id, info) {
    M.register(id, {
      title: info.label,
      csb: info.csb,
      async render(root, ctx) {
        const tabs = TABS[id] || [];
        const cnt = countText(id);
        const textByName = {};
        if (cnt) {
          if (id === 'pet') textByName.Text_pet_num_title = cnt;
          else if (id === 'magic') textByName.Text_magic_num_title = cnt;
          else if (id === 'rune') textByName.Text_rune_num_title = cnt;
          else if (id === 'treasure') textByName.Text_list_num = cnt;
        }
        if (id === 'guild') {
          textByName.Text_guild_name = '凌霄阁';
          textByName.Text_progress = '';
          textByName.Text_guild_level = '1';
        }
        const mountOpts = { textByName };
        if (id === 'task') mountOpts.hideByPath = ['Layer/Button_random_task'];
        if (id === 'adventure') {
          mountOpts.hideByPath = [1, 2, 3, 4].map(i => 'Layer/Button_tab' + i + '/Image_lock');
        }
        // 原版互斥态还原：HomelandMainLayer:_updateView（_friendId==0 且未打开好友列表）
        if (id === 'homeland') {
          mountOpts.hideByPath = [
            'Layer/Panel_top/Node_top_other',
            'Layer/Panel_bottom/Node_other_catch'
          ];
        }
        // 原版 GuildMainLayer:_initUI：UIButtton_reset 默认隐藏，与 UIButtton_redpacket 同坐标互斥
        if (id === 'guild') {
          mountOpts.hideByPath = (mountOpts.hideByPath || []).concat(['Layer/UIButtton_reset']);
        }
        // 原版 UserBibleLayer:_updateShow：默认已开启未点亮，消耗碎片页签生效
        if (id === 'moon') {
          mountOpts.hideByPath = [
            'Layer/Panel_holder/Text_clear',
            'Layer/Panel_holder/Text_closed',
            'Layer/Panel_holder/Panel_bottom_con/Panel_limit_con'
          ];
          mountOpts.textByPath = {
            'Layer/Panel_holder/Panel_bottom_con/Node_active/Button_light_up/Node/Text_btn_desc': '点 亮'
          };
        }
        let panel = null;
        const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: id }), info.csb, {
          title: info.label,
          bg: BG[id] || 'assets/newui/background/bg_mission03.jpg',
          tabs,
          selectedTab: 1,
          // 原版 TabButtonsHelper scrollRect / Panel_tab_buttons 偏移
          tabCfg: id === 'lianhua' ? { offsetX: 21, scrollWidth: 596 } : (id === 'recharge' ? { scrollWidth: 525 } : null),
          mountOpts,
          navSelected: NAV_BY_MODULE[id] || 'Button_home',
          onTabChange: (i) => {
            const label = tabs[i - 1] || '';
            if (label === '图 鉴' && info.handbookKey) {
              ctx.onAction && ctx.onAction('handbook', { book: info.handbookKey });
            } else if (panel) {
              applyTabFilter(panel, i, label, ctx);
            }
          }
        });
        panel = basePanel(id);
        scene.appendChild(panel);
        if (COLLECT[id]) renderCollect(panel, ctx, id, COLLECT[id], info);
        else if (id === 'pack') renderPack(panel, ctx, info);
        else if (id === 'lianhua') renderRecycle(panel, ctx, info);
        else if (id === 'moon') renderMoon(panel, ctx, info);
        else if (id === 'guild') renderGuild(panel, ctx, info);
        else if (id === 'title') renderTitle(panel, ctx, info);
        else if (id === 'homeland') renderHomeland(panel, ctx, info);
        else if (id === 'threegroup') renderThreeGroup(panel, ctx, info);
        else if (id === 'recharge') renderRecharge(panel, ctx, info);
        else if (id === 'task') renderTask(panel, ctx, info);
        else panel.innerHTML = headerHtml(ctx, info, '') + '<div class="csb-sys-hint">' + esc(info.functionId || '') + ' 离线模块</div>';
        return scene;
      }
    });
  }

  Object.keys(E).forEach(id => {
    const info = E[id];
    if (info.group === 'offline' || id === 'more' || id === 'handbook' || id === 'chapters' || id === 'battle' || id === 'create' || id === 'login' || id === 'city' || id === 'heroes' || id === 'team') return;
    build(id, info);
  });

  // 底栏「阵容」→ FUNC_TEAM → TeamMainScene / team/TeamMainLayer
  // 取证：app/common/ModuleEntranceHelper.luac:151 + app/scenes/team/TeamMainLayer.luac:471
  //       Icon_knight_pos1..6 + team/IconKnight100x100Top.csb + Panel_attr_text + Panel_knight_name
  M.register('team', {
    title: '阵容',
    csb: 'team/TeamMainLayer',
    async render(root, ctx) {
      const st = ctx.state || {};
      const roster = st.roster || [];
      const team = st.team || [];
      const byUid = uid => roster.find(h => h.uid === uid);
      // 原版 pos1 为主角，pos2..6 为 5 位上阵神将
      const heroAvatar = st.gender === 'female' ? 'assets/icon/knight/11.png' : 'assets/icon/knight/2.png';
      const mainHero = { name: st.name || '少年侠客', level: st.level || 1, color: 6, icon: heroAvatar };
      const slotData = [mainHero, ...team.slice(0, 5).map(byUid).filter(Boolean)];

      const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: 'team' }),
        'team/TeamMainLayer', {
          title: '阵容',
          bg: 'assets/newui/background/bg_team.jpg',
          navSelected: 'Button_team',
          mountOpts: {
            // 原版 TeamMainLayer.luac:3062-3149 高级养成入口按开服状态互斥，离线默认收起；
            // Button_fly / Button_change / Button_dress / Button_draw / Button_soul 同坐标互斥，保留 Button_fly
            hideByPath: [
              'Layer/PageView_main/Panel_mid/Panel_ctrl/Image_knight_tips',
              'Layer/PageView_main/Panel_mid/Panel_ctrl/Image_knight_tips/Image_knight_tips_text',
              'Layer/PageView_main/Panel_mid/Panel_ctrl/Panel_fabao/Image_ins_seal_sprite',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_pulse',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_nirvana',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_sublimity',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/ProjectNode_uibutton_refininggod',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_change',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_dress',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_draw',
              'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Button_soul',
              'Layer/Panel_showall'
            ]
          }
        });

      const setTxt = (path, val) => {
        const el = scene.querySelector('[data-csb-path="' + path + '"] .csb-text');
        if (el) el.textContent = String(val);
      };
      const ATTR = 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_attr/Panel_attr_text/';
      const NAME = 'Layer/PageView_main/Panel_mid/Panel_bot/Panel_knight_name/Node_knight_name/Text_knight_name';

      const select = async (pos) => {
        const h = slotData[pos - 1];
        scene.querySelectorAll('.csb-team-icon.is-selected').forEach(x => x.classList.remove('is-selected'));
        const host = scene.querySelector('[data-csb-name="Icon_knight_pos' + pos + '"]');
        if (host) host.classList.add('is-selected');
        if (!h) {
          setTxt(NAME, '');
          setTxt(ATTR + 'Text_hp', '0'); setTxt(ATTR + 'Text_atk', '0');
          setTxt(ATTR + 'Text_def', '0'); setTxt(ATTR + 'Text_level', '0');
          return;
        }
        if (pos === 1) {
          setTxt(NAME, st.name || '少年侠客');
          setTxt(ATTR + 'Text_level', (st.level || 1) + '/260');
        } else {
          setTxt(NAME, h.name);
          setTxt(ATTR + 'Text_level', (h.level || 1) + '/' + (st.level || 1));
        }
        setTxt(ATTR + 'Text_hp', num(120 + (h.level || 1) * 48 + (h.color || 3) * 90));
        setTxt(ATTR + 'Text_atk', num(80 + (h.level || 1) * 36 + (h.color || 3) * 70));
        setTxt(ATTR + 'Text_def', num(60 + (h.level || 1) * 24 + (h.color || 3) * 50));
      };

      for (let i = 1; i <= 6; i++) {
        const host = scene.querySelector('[data-csb-name="Icon_knight_pos' + i + '"]');
        if (!host) continue;
        host.classList.add('csb-team-icon');
        host.dataset.teamPos = String(i);
        const h = slotData[i - 1];
        // 原版 KnightIconBase: 130×130 品质框(img_frame_0<q>.png) + 100×100 头像，同心于槽位原点
        const box = document.createElement('div');
        box.className = 'csb-team-slot';
        if (h) {
          const q = Math.max(1, Math.min(13, Number(h.color) || 2));
          const frame = document.createElement('img');
          frame.className = 'csb-team-frame';
          frame.src = 'assets/newui/common/frame/img_frame_0' + q + '.png';
          const av = document.createElement('img');
          av.className = 'csb-team-avatar';
          av.src = h.icon;
          av.alt = '';
          box.appendChild(frame);
          box.appendChild(av);
        } else {
          const plus = document.createElement('img');
          plus.className = 'csb-team-plus';
          plus.src = 'assets/newui/common/img_com_btn_add06.png';
          plus.alt = '';
          box.appendChild(plus);
        }
        host.appendChild(box);
        host.addEventListener('click', () => select(i));
      }
      await select(2);
      return scene;
    }
  });
})();
