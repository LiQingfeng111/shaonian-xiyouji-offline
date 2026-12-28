/* 09 各玩法入口的独立离线模块（原版入口表 ENTRANCES 对应）
 * 每个模块挂载自己的原版主 CSB + NavigationBotMenu 底部导航，并把原来的
 * 「配置预览」升级为可交互、可存档的离线玩法；数据全部来自原包配置/图鉴，不臆造。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const E = window.ENTRANCES || {};
  const D = window.GAME_DATA || {};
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
    pack: ['道 具', '法 宝', '碎 片', '升品材料', '觉醒道具'],
    title: ['头 衔', '目 标'],
    task: ['日常任务', '帮 派', '三界悬赏', '成 就'],
    recharge: ['招 募', '道 具', '充 值', '无限资源', '礼 包'],
    adventure: ['冒险', '秘境', '巡山', '斗法']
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
    recharge: { top: 168, bottom: 140 },
    adventure:{ top: 214, bottom: 140 },
    soul:     { top: 185, bottom: 140 },
    title:    { top: 152, bottom: 140 },
    guild:    { top: 152, bottom: 140 },
    homeland: { top: 152, bottom: 140 },
    threegroup:{ top: 580, bottom: 150, left: 24, width: 592 }
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qname = (c) => QNAME[Math.max(1, Math.min(13, Number(c) || 1))];
  const qcolor = (c) => QCOLOR[Math.max(1, Math.min(13, Number(c) || 1))];
  const entriesOf = (key) => {
    const c = (window.HANDBOOK_DATA || []).find(x => x.key === key);
    return c ? c.entries : [];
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
    const n = key ? entriesOf(key).length : 0;
    if (id === 'pet') return '神兽数量：' + n + '/100';
    if (id === 'magic') return '法术数量：' + n;
    if (id === 'rune') return '神符数量：' + n;
    if (id === 'treasure') return '宝物数量：' + n + '/100';
    return '';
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
  // 原版列表单元：PetCommonListCell / MagicCommonCell / RuneCommonCell 均嵌入 CommonListCellNode
  const CELL_CSB = {
    pet: 'pet/PetCommonListCell',
    magic: 'magic/MagicCommonCell',
    rune: 'rune/RuneCommonCell'
  };
  function renderCollect(panel, ctx, id, cfg, info) {
    const sys = sysOf(ctx, id);
    sys.lv = sys.lv || {}; sys.equip = sys.equip || [];
    const entries = entriesOf(cfg.key).map((e, i) => Object.assign({ idx: i }, e));
    const rowMode = !!CELL_CSB[id];
    const rowCache = new Map();
    let filter = 'all', query = '';
    const totalPower = () => Object.keys(sys.lv).reduce((s, k) => s + (sys.lv[k] || 0) * cfg.power, 0);

    async function hydrateRows() {
      const R = window.CSBRender;
      if (!R) return;
      for (const card of panel.querySelectorAll('.csb-sys-original-row')) {
        const idx = Number(card.dataset.sysIdx), e = entries[idx];
        const slot = card.querySelector('.csb-row-slot');
        if (!slot) continue;
        let row = rowCache.get(idx);
        if (!row) {
          row = document.createElement('div');
          row.className = 'csb-row-csb';
          try { await R.mount(row, CELL_CSB[id]); } catch (_) { continue; }
          const qp = Math.max(1, Math.min(13, Number(e.c) || 1));
          const qp2 = String(qp);
          const iconHost = row.querySelector('[data-csb-name="Node_icon"]');
          if (iconHost) {
            iconHost.innerHTML = '<div class="csb-row-icon"' +
              ' style="background-image:url(\'assets/newui/common/frame/img_frame_0' + qp2 + 'bg.png\')">' +
              '<img src="' + e.i + '" onerror="this.style.display=\'none\'">' +
              '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + qp2 + '.png\')"></div></div>';
          }
          rowCache.set(idx, row);
        }
        slot.appendChild(row);
        const lv = sys.lv[idx] || 0;
        const eq = sys.equip.includes(idx);
        const nm = row.querySelector('[data-csb-name="Text_item_name"]');
        if (nm) {
          nm.textContent = e.n;
          nm.style.left = '135px'; nm.style.width = '280px';
          nm.style.color = qcolor(e.c); nm.style.fontSize = '24px';
          nm.style.webkitTextStroke = '1px #4a2608'; nm.style.textShadow = '0 1px 2px rgba(0,0,0,.35)';
        }
        const setLbl = (name, text) => {
          const el = row.querySelector('[data-csb-name="' + name + '"]');
          if (el) {
            el.textContent = text;
            el.style.display = '';
            el.style.color = '#6d431a';
            el.style.fontSize = '20px';
            el.style.webkitTextStroke = '0';
          }
        };
        // LangTemplate: common_text_level="等级：", lang_pet_smelt_title="炼魂："
        setLbl('Text_title_level', '等级：');
        setLbl('Text_level', String(lv || 1));
        if (id === 'rune') setLbl('Text_title_rank', '阶位：');
        else setLbl('Text_title_addition', id === 'magic' ? '星级：' : '神通：');
        setLbl('Text_addition', String(lv || 1));
        setLbl('Text_rank', eq ? '上阵' : qname(e.c));
        // 无服务端真实字段的高级属性保持隐藏，不臆造数值
        ['Text_swallow_title', 'Text_swallow_level', 'Text_smelt_title', 'Text_smelt_value',
         'Image_signet_use', 'Node_rank_flag', 'Text_item_num', 'Image_icon_fragment',
         'Image_need_icon', 'Image_once_icon', 'Image_soul_refine', 'Image_soul_deity',
         'Text_refine_level', 'Text_deity_level'].forEach(n => {
          const el = row.querySelector('[data-csb-name="' + n + '"]');
          if (el) el.style.display = 'none';
        });
      }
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
          return '<div class="csb-sys-card csb-sys-original-row' + (eq ? ' equipped' : '') + (lv ? ' owned' : '') +
            '" data-sys-idx="' + e.idx + '"><div class="csb-row-slot"></div></div>';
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
    return (window.CREATING_GIFTS || []).map((g, i) => ({
      id: 1000 + i, name: g.name, icon: g.icon, count: g.count,
      color: /元宝|银两/.test(g.name) ? 5 : 4, kind: /元宝|银两/.test(g.name) ? 'currency' : 'gift'
    }));
  }
  function renderPack(panel, ctx, info) {
    const sys = sysOf(ctx, 'pack');
    if (!sys.items) sys.items = defaultItems();
    let tab = 'own', query = '';
    function draw() {
      const total = sys.items.reduce((s, it) => s + it.count, 0);
      let body;
      if (tab === 'own') {
        const cells = sys.items.filter(it => it.count > 0).map(it =>
          '<div class="csb-sys-card owned" data-pack-use="' + it.id + '" style="border-color:' + qcolor(it.color) + '">' +
          '<img src="' + it.icon + '" onerror="this.style.display=\'none\'">' +
          '<span class="csb-sys-name" style="color:' + qcolor(it.color) + '">' + esc(it.name) + '</span>' +
          '<span class="csb-sys-lv">×' + num(it.count) + '</span></div>').join('') || '<div class="csb-sys-empty">包裹为空</div>';
        body = '<div class="csb-sys-grid">' + cells + '</div>' +
          '<div class="csb-sys-hint">点击道具使用/出售：元宝 +100，银两 +1000，其他道具出售 +600 银两</div>';
      } else {
        const all = entriesOf('item').filter(e => !query || String(e.n).includes(query)).slice(0, 48);
        body = '<div class="csb-sys-grid">' + all.map(e =>
          '<div class="csb-sys-card" style="border-color:' + qcolor(e.c) + '"><img src="' + e.i + '" onerror="this.style.display=\'none\'">' +
          '<span class="csb-sys-name" style="color:' + qcolor(e.c) + '">' + esc(e.n) + '</span><span class="csb-sys-lv">' + qname(e.c) + '</span></div>').join('') +
          '</div><div class="csb-sys-hint">原版道具图鉴共 ' + entriesOf('item').length + ' 条，当前匹配前 48 条</div>';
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
    }
    draw();
  }

  // ---------- 炼化台 ----------
  function renderRecycle(panel, ctx, info) {
    const pack = sysOf(ctx, 'pack');
    if (!pack.items) pack.items = defaultItems();
    const sys = sysOf(ctx, 'lianhua');
    sys.done = sys.done || 0;
    function draw() {
      const cells = pack.items.filter(it => it.count > 0 && it.kind !== 'currency').map(it =>
        '<div class="csb-sys-card owned" data-rec="' + it.id + '" style="border-color:' + qcolor(it.color) + '">' +
        '<img src="' + it.icon + '" onerror="this.style.display=\'none\'">' +
        '<span class="csb-sys-name" style="color:' + qcolor(it.color) + '">' + esc(it.name) + '</span>' +
        '<span class="csb-sys-lv">×' + num(it.count) + '</span>' +
        '<span class="csb-sys-tag">+800 银两</span></div>').join('') || '<div class="csb-sys-empty">没有可炼化的道具</div>';
      panel.innerHTML = headerHtml(ctx, info, '已炼化 <b>' + sys.done + '</b> 次') +
        '<div class="csb-sys-hint">点击道具即可炼化 1 个，获得 800 银两（原版 RecycleScene 离线还原）</div>' +
        '<div class="csb-sys-grid">' + cells + '</div>';
      panel.querySelectorAll('[data-rec]').forEach(c => c.addEventListener('click', () => {
        const it = pack.items.find(x => x.id === Number(c.dataset.rec));
        if (!it || it.count <= 0) return;
        it.count -= 1; ctx.state.silver = (ctx.state.silver || 0) + 800; sys.done += 1;
        persist(ctx); say(ctx, '炼化 ' + it.name + ' 获得 800 银两'); draw();
      }));
    }
    draw();
  }

  // ---------- 西游真经 ----------
  function renderMoon(panel, ctx, info) {
    const st = ctx.state || {};
    const sys = sysOf(ctx, 'moon');
    sys.claimed = sys.claimed || {};
    const chs = D.chapters || [];
    const totalStars = Object.keys(st.stars || {}).reduce((s, k) => s + (st.stars[k] || 0), 0);
    const rows = chs.map((c, i) => ({ c, i, need: c.copperbox_star || 9 }))
      .filter(x => totalStars >= x.need || x.c.id === st.chapter).slice(0, 40);
    function draw() {
      const html = rows.map(x => {
        const claimed = !!sys.claimed[x.c.id];
        const can = totalStars >= x.need && !claimed;
        return '<div class="csb-sys-row"><span>第' + (x.i + 1) + '章 ' + esc(x.c.name) + '</span>' +
          '<span>需 ' + x.need + ' 星</span><button data-moon="' + x.c.id + '" ' + (can ? '' : 'disabled') + '>' +
          (claimed ? '已领取' : (totalStars >= x.need ? '领取宝箱' : '星数不足')) + '</button></div>';
      }).join('') || '<div class="csb-sys-empty">暂无可领取章节</div>';
      panel.innerHTML = headerHtml(ctx, info, '累计星数 <b>' + totalStars + '</b>　当前进度 第 ' + (chs.findIndex(c => c.id === st.chapter) + 1) + ' 章') +
        '<div class="csb-sys-hint">通关主线关卡获得星数，达到章节宝箱要求即可领取（原版 UserBibleScene 真经进度）</div>' +
        '<div class="csb-sys-rows">' + html + '</div>';
      panel.querySelectorAll('[data-moon]').forEach(b => b.addEventListener('click', () => {
        const id = Number(b.dataset.moon), ch = chs.find(c => c.id === id);
        if (!ch || sys.claimed[id]) return;
        const need = ch.copperbox_star || 9;
        if (totalStars < need) return;
        sys.claimed[id] = true; ctx.state.silver = (ctx.state.silver || 0) + 1200; ctx.state.gold = (ctx.state.gold || 0) + 20;
        persist(ctx); say(ctx, '领取第' + (chs.indexOf(ch) + 1) + '章宝箱：1200 银两 + 20 元宝'); draw();
      }));
    }
    draw();
  }

  // ---------- 帮派 ----------
  function renderGuild(panel, ctx, info) {
    const sys = sysOf(ctx, 'guild');
    sys.lv = sys.lv || 1; sys.exp = sys.exp || 0; sys.contrib = sys.contrib || 0; sys.donated = sys.donated || 0;
    sys.taskClaimed = sys.taskClaimed || {};
    function draw() {
      const need = sys.lv * 100;
      const tasks = [
        { k: 'donate', name: '帮派捐献 1 次', ok: sys.donated >= 1, reward: '300 银两' },
        { k: 'donate3', name: '帮派捐献 3 次', ok: sys.donated >= 3, reward: '30 元宝' },
        { k: 'clear', name: '通关主线 1 次', ok: (ctx.state.cleared || []).length >= 1, reward: '500 银两' }
      ];
      const tHtml = tasks.map(t => '<div class="csb-sys-row"><span>' + t.name + '</span><span>奖励 ' + t.reward + '</span>' +
        '<button data-guild-task="' + t.k + '" ' + (t.ok && !sys.taskClaimed[t.k] ? '' : 'disabled') + '>' +
        (sys.taskClaimed[t.k] ? '已领取' : (t.ok ? '领取' : '未完成')) + '</button></div>').join('');
      panel.innerHTML = headerHtml(ctx, info, (sys.name ? '帮派「<b>' + esc(sys.name) + '</b>」' : '尚未加入帮派') +
        '　等级 <b>' + sys.lv + '</b>　经验 <b>' + sys.exp + '/' + need + '</b>　贡献 <b>' + sys.contrib + '</b>') +
        (sys.name ? '' : '<div class="csb-sys-row"><span>创建离线帮派「凌霄阁」</span><button data-guild-create>创建（1000 银两）</button></div>') +
        (sys.name ? '<div class="csb-sys-actions"><button data-guild-donate="100">捐献 100</button><button data-guild-donate="500">捐献 500</button><button data-guild-donate="1000">捐献 1000</button></div>' : '') +
        '<div class="csb-sys-hint">帮派任务（离线单机版）</div><div class="csb-sys-rows">' + tHtml + '</div>';
      panel.querySelector('[data-guild-create]')?.addEventListener('click', () => {
        if ((ctx.state.silver || 0) < 1000) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= 1000; sys.name = '凌霄阁'; sys.lv = 1; persist(ctx); say(ctx, '帮派「凌霄阁」创建成功'); draw();
      });
      panel.querySelectorAll('[data-guild-donate]').forEach(b => b.addEventListener('click', () => {
        const amt = Number(b.dataset.guildDonate);
        if ((ctx.state.silver || 0) < amt) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= amt; sys.contrib += amt; sys.exp += amt; sys.donated += 1;
        while (sys.exp >= sys.lv * 100) { sys.exp -= sys.lv * 100; sys.lv += 1; }
        persist(ctx); draw();
      }));
      panel.querySelectorAll('[data-guild-task]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.guildTask;
        const t = tasks.find(x => x.k === k); if (!t || !t.ok || sys.taskClaimed[k]) return;
        sys.taskClaimed[k] = true;
        if (t.reward.includes('元宝')) ctx.state.gold = (ctx.state.gold || 0) + 30;
        else ctx.state.silver = (ctx.state.silver || 0) + (k === 'donate' ? 300 : 500);
        persist(ctx); say(ctx, '领取帮派任务奖励：' + t.reward); draw();
      }));
    }
    draw();
  }

  // ---------- 头衔 ----------
  function renderTitle(panel, ctx, info) {
    const st = ctx.state || {};
    const sys = sysOf(ctx, 'title');
    const cleared = (st.cleared || []).length;
    const stars = Object.keys(st.stars || {}).reduce((s, k) => s + (st.stars[k] || 0), 0);
    const titles = [
      { id: 't1', name: '初出茅庐', need: '等级达到 1 级', ok: (st.level || 1) >= 1, power: 50 },
      { id: 't2', name: '降妖伏魔', need: '通关 1 个关卡', ok: cleared >= 1, power: 120 },
      { id: 't3', name: '齐天大圣', need: '通关 5 个关卡', ok: cleared >= 5, power: 260 },
      { id: 't4', name: '斗战胜佛', need: '累计 15 星', ok: stars >= 15, power: 520 },
      { id: 't5', name: '三界至尊', need: '通关 30 个关卡', ok: cleared >= 30, power: 1200 }
    ];
    if (!sys.current) sys.current = 't1';
    function draw() {
      const rowsHtml = titles.map(t => '<div class="csb-sys-row"><span style="color:' + (t.ok ? '#ffe08a' : '#8f7c60') + '">' + t.name +
        (sys.current === t.id ? ' · 当前' : '') + '</span><span>' + t.need + '（战力 +' + t.power + '）</span>' +
        '<button data-title="' + t.id + '" ' + (t.ok && sys.current !== t.id ? '' : 'disabled') + '>' +
        (sys.current === t.id ? '佩戴中' : (t.ok ? '佩戴' : '未解锁')) + '</button></div>').join('');
      panel.innerHTML = headerHtml(ctx, info, '当前头衔 <b>' + esc((titles.find(t => t.id === sys.current) || titles[0]).name) + '</b>') +
        '<div class="csb-sys-hint">头衔随主线通关、星级与等级解锁，佩戴后提供战力（原版 TitleScene 离线还原）</div>' +
        '<div class="csb-sys-rows">' + rowsHtml + '</div>';
      panel.querySelectorAll('[data-title]').forEach(b => b.addEventListener('click', () => {
        const t = titles.find(x => x.id === b.dataset.title);
        if (!t || !t.ok) return;
        sys.current = t.id; persist(ctx); say(ctx, '已佩戴头衔「' + t.name + '」'); draw();
      }));
    }
    draw();
  }

  // ---------- 家园 ----------
  function renderHomeland(panel, ctx, info) {
    const sys = sysOf(ctx, 'homeland');
    sys.b = sys.b || { farm: { lv: 1, got: 0 }, alchemy: { lv: 1, got: 0 }, vault: { lv: 1, got: 0 } };
    const defs = [
      { k: 'farm', name: '灵田', produce: 160, cost: 400 },
      { k: 'alchemy', name: '丹房', produce: 240, cost: 600 },
      { k: 'vault', name: '宝库', produce: 360, cost: 900 }
    ];
    function draw() {
      const rowsHtml = defs.map(d => {
        const b = sys.b[d.k], cost = d.cost * b.lv, gain = d.produce * b.lv;
        const can = b.got < b.lv;
        return '<div class="csb-sys-row"><span>' + d.name + ' Lv.' + b.lv + '</span><span>产出 ' + gain + ' 银两</span>' +
          '<button data-hm-claim="' + d.k + '" ' + (can ? '' : 'disabled') + '>' + (can ? '收获' : '已收获') + '</button>' +
          '<button data-hm-up="' + d.k + '">升级（' + num(cost) + '）</button></div>';
      }).join('');
      panel.innerHTML = headerHtml(ctx, info, '家园建筑提供离线银两产出') +
        '<div class="csb-sys-hint">每次升级后可收获一次产出（原版 HomelandScene 离线还原）</div>' +
        '<div class="csb-sys-rows">' + rowsHtml + '</div>';
      panel.querySelectorAll('[data-hm-claim]').forEach(btn => btn.addEventListener('click', () => {
        const d = defs.find(x => x.k === btn.dataset.hmClaim), b = sys.b[d.k];
        if (b.got >= b.lv) return;
        b.got = b.lv; ctx.state.silver = (ctx.state.silver || 0) + d.produce * b.lv;
        persist(ctx); say(ctx, d.name + ' 收获 ' + (d.produce * b.lv) + ' 银两'); draw();
      }));
      panel.querySelectorAll('[data-hm-up]').forEach(btn => btn.addEventListener('click', () => {
        const d = defs.find(x => x.k === btn.dataset.hmUp), b = sys.b[d.k], cost = d.cost * b.lv;
        if ((ctx.state.silver || 0) < cost) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= cost; b.lv += 1; persist(ctx); say(ctx, d.name + ' 升至 Lv.' + b.lv); draw();
      }));
    }
    draw();
  }

  // ---------- 三界逐鹿 ----------
  function renderThreeGroup(panel, ctx, info) {
    const sys = sysOf(ctx, 'threegroup');
    sys.score = sys.score || 0; sys.wins = sys.wins || 0;
    const factions = [
      { k: 'human', name: '人族阵营', power: 6800, reward: 600 },
      { k: 'demon', name: '妖族阵营', power: 12800, reward: 1000 },
      { k: 'immortal', name: '仙族阵营', power: 22800, reward: 1600 }
    ];
    function draw() {
      const my = ctx.power || 0;
      const rowsHtml = factions.map(f => '<div class="csb-sys-row"><span>' + f.name + '</span><span>守军 ' + num(f.power) + '</span>' +
        '<span>奖励 ' + f.reward + ' 银两</span><button data-tg="' + f.k + '">挑战</button></div>').join('');
      panel.innerHTML = headerHtml(ctx, info, '我方战力 <b>' + num(my) + '</b>　逐鹿积分 <b>' + sys.score + '</b>　胜场 <b>' + sys.wins + '</b>') +
        '<div class="csb-sys-hint">以当前上阵阵容挑战三界阵营，胜率随战力差变化，胜利获得积分与银两（原版 ThreeGroupMainLayer 离线还原）</div>' +
        '<div class="csb-sys-rows">' + rowsHtml + '</div>';
      panel.querySelectorAll('[data-tg]').forEach(b => b.addEventListener('click', () => {
        const f = factions.find(x => x.k === b.dataset.tg);
        const win = my * (0.85 + Math.random() * 0.3) >= f.power;
        if (win) { sys.wins += 1; sys.score += 100; ctx.state.silver = (ctx.state.silver || 0) + f.reward; say(ctx, '击败' + f.name + '，获得 ' + f.reward + ' 银两 + 100 积分'); }
        else say(ctx, '不敌' + f.name + '，请提升战力后再来');
        persist(ctx); draw();
      }));
    }
    draw();
  }

  // ---------- 充值（离线礼包兑换，不涉及真实支付） ----------
  function renderRecharge(panel, ctx, info) {
    const sys = sysOf(ctx, 'recharge');
    sys.claimed = sys.claimed || {};
    const packs = [
      { k: 'daily', name: '每日礼包', cost: 200, gold: 100, desc: '每日 1 次' },
      { k: 'weekly', name: '每周礼包', cost: 800, gold: 420, desc: '每周 1 次' },
      { k: 'monthly', name: '每月礼包', cost: 2000, gold: 1200, desc: '每月 1 次' }
    ];
    function draw() {
      const rowsHtml = packs.map(p => '<div class="csb-sys-row"><span>' + p.name + '（' + p.desc + '）</span><span>' + p.gold + ' 元宝</span>' +
        '<button data-rc="' + p.k + '" ' + (sys.claimed[p.k] ? 'disabled' : '') + '>' + (sys.claimed[p.k] ? '已兑换' : '用 ' + p.cost + ' 银两兑换') + '</button></div>').join('');
      panel.innerHTML = headerHtml(ctx, info, '离线单机版不接入任何真实支付渠道，仅提供银两兑换元宝礼包') +
        '<div class="csb-sys-hint">原版 ShopScene / VIP 充值入口的离线替代</div><div class="csb-sys-rows">' + rowsHtml + '</div>';
      panel.querySelectorAll('[data-rc]').forEach(b => b.addEventListener('click', () => {
        const p = packs.find(x => x.k === b.dataset.rc); if (!p || sys.claimed[p.k]) return;
        if ((ctx.state.silver || 0) < p.cost) { say(ctx, '银两不足'); return; }
        ctx.state.silver -= p.cost; ctx.state.gold = (ctx.state.gold || 0) + p.gold; sys.claimed[p.k] = true;
        persist(ctx); say(ctx, '兑换' + p.name + '：+' + p.gold + ' 元宝'); draw();
      }));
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
    const tasks = [
      { k: 't1', name: '通关 1 个主线关卡', ok: cleared >= 1, silver: 300, gold: 0 },
      { k: 't2', name: '将任意神将升级至 Lv.2', ok: maxLv >= 2, silver: 0, gold: 30 },
      { k: 't3', name: '上阵 5 位神将', ok: (st.team || []).length >= 5, silver: 500, gold: 0 },
      { k: 't4', name: '队伍战力达到 5000', ok: (ctx.power || 0) >= 5000, silver: 0, gold: 50 },
      { k: 't5', name: '累计获得 3 颗关卡星', ok: stars >= 3, silver: 600, gold: 0 }
    ];
    function draw() {
      const rowsHtml = tasks.map(t => {
        const got = !!sys.claimed[t.k];
        const reward = [t.silver ? t.silver + ' 银两' : '', t.gold ? t.gold + ' 元宝' : ''].filter(Boolean).join(' + ');
        return '<div class="csb-sys-row"><span>' + t.name + '</span><span>' + reward + '</span>' +
          '<button data-task="' + t.k + '" ' + (t.ok && !got ? '' : 'disabled') + '>' + (got ? '已领取' : (t.ok ? '领取' : '未完成')) + '</button></div>';
      }).join('');
      panel.innerHTML = headerHtml(ctx, info, '进度由真实存档计算（通关 ' + cleared + ' · 星数 ' + stars + ' · 最高等级 Lv.' + maxLv + '）') +
        '<div class="csb-sys-hint">原版 DailyTaskMainLayer 的离线任务进度，达成后可领取奖励</div>' +
        '<div class="csb-sys-rows">' + rowsHtml + '</div>';
      panel.querySelectorAll('[data-task]').forEach(b => b.addEventListener('click', () => {
        const t = tasks.find(x => x.k === b.dataset.task); if (!t || !t.ok || sys.claimed[t.k]) return;
        sys.claimed[t.k] = true; st.silver = (st.silver || 0) + t.silver; st.gold = (st.gold || 0) + t.gold;
        persist(ctx); say(ctx, '领取任务奖励'); draw();
      }));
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
        const scene = await M.mountEntrance(root, Object.assign({}, ctx, { moduleId: id }), info.csb, {
          title: info.label,
          bg: BG[id] || 'assets/newui/background/bg_mission03.jpg',
          tabs,
          selectedTab: 1,
          mountOpts,
          navSelected: NAV_BY_MODULE[id] || 'Button_home',
          onTabChange: (i) => {
            if (tabs[i - 1] === '图 鉴' && info.handbookKey) {
              ctx.onAction && ctx.onAction('handbook', { book: info.handbookKey });
            }
          }
        });
        const panel = basePanel(id);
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
    if (info.group === 'offline' || id === 'more' || id === 'handbook' || id === 'chapters' || id === 'battle' || id === 'create' || id === 'login' || id === 'city' || id === 'heroes') return;
    build(id, info);
  });
})();
