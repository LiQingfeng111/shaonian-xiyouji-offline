/* 93 个活动场景的真实内容填充引擎
 * 依据：tools/gen_activity_content_recipes.py 从原版 app/scenes/*.luac + app/cfg/*.luac
 *       + csb_json/*.json 生成的配方（容器、原版 Cell CSB、配置表、交互类型）。
 * 严格写入原版 Cell 的命名槽位（Text_day / Image_icon_icon / Text_cost / Text_is_buy 等），
 * 不叠加自造面板与重复图标；所有领取/购买/签到经 PackKernel / ActivityRuntime 统一账本。
 */
(function () {
  'use strict';
  const REC = () => window.ACTIVITY_CONTENT_RECIPES || {};
  const CFG = () => window.ACTIVITY_CFG_ALL || {};
  const R = () => window.CSBRender;
  const AR = () => window.ActivityRuntime;
  const PK = () => window.PackKernel;
  const MINI = () => new Set(window.ACTIVITY_MINIICON_SET || []);

  const SILVER_ICON = 'assets/newui/uiicon/miniicon/100021.png';
  const GOLD_ICON = 'assets/newui/uiicon/miniicon/100011.png';
  const HIDE_CELL = ['Image_corner', 'ProjectNode_new_flag', 'Image_has_done', 'Image_red_point',
    'Image_signet', 'Image_crit', 'Image_need_icon', 'Image_once_icon', 'Image_icon_fragment',
    'Text_refine_level', 'Text_deity_level', 'Image_soul_refine', 'Image_soul_deity',
    'Panel_cover', 'Image_tip', 'Image_new', 'Image_open'];
  const TEMPLATE_TEXT = /^(售罄|新品|直通集中|碎|V2双倍|已售罄|可补签|上仙，您还没有任何|标题四字|活动倒计时)/;

  function num(v) { return Number(v) || 0; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function st() { return window.GameDebug ? window.GameDebug.state() : {}; }
  function save() { if (window.GameDebug && window.GameDebug.save) window.GameDebug.save(); }
  function toast(scene, msg) { if (window.ActivityRuntimeUI) window.ActivityRuntimeUI.toast(scene, msg); }

  function rowsOf(table) {
    const t = (CFG() || {})[table];
    if (!t || !t.fields || !t.rows) return [];
    return t.rows.map(r => {
      const o = {};
      for (let i = 0; i < t.fields.length; i++) o[t.fields[i]] = r[i];
      return o;
    });
  }
  function validIcon(src) {
    if (!src) return '';
    const m = /^assets\/newui\/uiicon\/miniicon\/(\d+)\.png$/.exec(src);
    if (m && !MINI().has(m[1])) return '';
    return src;
  }
  function heroIcon(id) {
    const hs = (window.GAME_DATA || {}).heroes_unique || (window.GAME_DATA || {}).heroes || [];
    const h = hs.find(x => Number(x.id) === Number(id));
    return h ? h.icon : '';
  }
  function awardIcon(t, v) {
    t = num(t); v = num(v);
    if (t === 1) return SILVER_ICON;
    if (t === 2) return GOLD_ICON;
    if (t === 3) return heroIcon(v) || SILVER_ICON;
    if (t === 6) return heroIcon(v - 50000) || validIcon(PK() ? PK().iconOf(v) : '') || SILVER_ICON;
    if (t === 5 || t === 23) return validIcon(PK() ? PK().iconOf(v) : '') || SILVER_ICON;
    if (t === 35) return validIcon('assets/newui/uiicon/miniicon/' + v + '.png') || SILVER_ICON;
    if (t === 7) return validIcon('assets/newui/uiicon/miniicon/100024.png') || SILVER_ICON;
    if (t === 8) return validIcon('assets/newui/uiicon/miniicon/100025.png') || GOLD_ICON;
    return SILVER_ICON;
  }
  function awardText(rows) {
    return (rows || []).map(r => (AR() ? AR().awardName(num(r[0]), num(r[1])) : ('资源#' + r[0])) + '×' + num(r[2])).join(' + ');
  }
  function awardTriplets(row) {
    const out = [];
    for (const [kt, kv, ks] of [
      ['type', 'value', 'size'], ['type1', 'value1', 'size1'], ['type_1', 'value_1', 'size_1'],
      ['award_type', 'award_value', 'award_size'], ['reward_type', 'reward_value', 'reward_size']
    ]) {
      if (row[kt] != null && row[ks] != null && num(row[ks]) > 0) {
        out.push([num(row[kt]), num(row[kv]), num(row[ks])]);
        break;
      }
    }
    return out;
  }
  function costTriplet(row) {
    // shop_random_info.price_type=24 为原版商店专用货币，离线按银两 1:1 等价结算
    if (row.price != null && num(row.price) > 0) {
      const pt = num(row.price_type);
      return [pt === 2 ? 2 : 1, num(row.price_value || 0), num(row.price)];
    }
    if (row.cost != null && num(row.cost) > 0) return [num(row.cost_type || 1), num(row.cost_value || 0), num(row.cost)];
    if (row.cost_type_1 != null && num(row.cost_size_1) > 0) return [num(row.cost_type_1), num(row.cost_value_1), num(row.cost_size_1)];
    return null;
  }

  function findNode(root, name) {
    return root && root.querySelector('[data-csb-name="' + name + '"]');
  }
  function setText(root, name, text, style) {
    if (!root) return null;
    const el = findNode(root, name);
    if (!el) return null;
    el.textContent = String(text == null ? '' : text);
    el.style.display = '';
    if (style) Object.assign(el.style, style);
    return el;
  }
  function setImg(root, name, src, style) {
    if (!root || !src) return null;
    const el = findNode(root, name);
    if (!el) return null;
    const img = el.matches('img.csb-img') ? el : el.querySelector('img.csb-img');
    if (img) { img.src = src; img.style.display = ''; }
    el.style.display = '';
    if (style) Object.assign(el.style, style);
    return el;
  }
  function cleanCell(root) {
    if (!root) return;
    HIDE_CELL.forEach(n => {
      root.querySelectorAll('[data-csb-name="' + n + '"]').forEach(e => { e.style.display = 'none'; });
    });
    root.querySelectorAll('.csb-text').forEach(t => {
      const s = (t.textContent || '').trim();
      if (s && TEMPLATE_TEXT.test(s)) t.style.display = 'none';
    });
  }
  async function mountCell(host, cellCsb, css) {
    const wrap = document.createElement('div');
    wrap.className = 'csb-content-cell';
    wrap.style.cssText = 'position:absolute;' + (css || '');
    host.appendChild(wrap);
    try {
      const root = await R().mount(wrap, cellCsb);
      cleanCell(root);
      return root;
    } catch (e) { return null; }
  }

  // ---------- 月签到：30 天 × 5 列（原版 MonthLoginCell） ----------
  async function fillMonthLogin(scene, csbRoot, fn, rec) {
    const list = findNode(csbRoot, rec.container);
    if (!list) return;
    list.innerHTML = '';
    const rows = rowsOf(rec.table);
    const s = st();
    const a = s.activityRuntime = s.activityRuntime || {};
    a.monthSign = a.monthSign || {};
    const signed = a.monthSign[fn] || {};
    const signedCount = Object.keys(signed).length;
    const cols = rec.cols || 5;
    const lineCount = Math.ceil((rec.count || 30) / cols);
    let cells = 0;
    for (let r = 0; r < lineCount; r++) {
      const host = document.createElement('div');
      host.className = 'csb-month-row';
      host.style.cssText = 'position:absolute;left:0;top:' + (r * 110) + 'px;width:550px;height:110px;';
      list.appendChild(host);
      const cell = await mountCell(host, rec.cell, 'left:0;top:0;width:550px;height:110px;');
      if (!cell) continue;
      for (let c = 0; c < cols; c++) {
        const day = r * cols + c + 1;
        const item = rows[day - 1] || rows[(day - 1) % Math.max(1, rows.length)];
        const node = findNode(cell, 'ProjectNode_' + (c + 1));
        if (!node) continue;
        const trip = item ? awardTriplets(item) : [];
        const got = !!signed[day];
        const today = day === signedCount + 1;
        cleanCell(node);
        setText(node, 'Text_day', String(day));
        if (trip[0]) {
          setImg(node, 'Image_icon_icon', awardIcon(trip[0][0], trip[0][1]), { width: '66px', height: '66px' });
          setText(node, 'Text_item_num', '×' + trip[0][2], { fontSize: '16px', color: '#fff3c8', webkitTextStroke: '1px #4a2608' });
        }
        const chk = findNode(node, 'Image_check');
        if (chk) chk.style.display = got ? '' : 'none';
        const resign = findNode(node, 'Image_resign');
        if (resign) resign.style.display = 'none';
        const vip = findNode(node, 'Image_vip_flag');
        if (vip) vip.style.display = num(item && item.vip_level) > 0 ? '' : 'none';
        setText(node, 'Text_vip_show', num(item && item.vip_level) > 0 ? ('VIP' + item.vip_level + '双倍') : '');
        node.style.cursor = 'pointer';
        node.classList.toggle('is-today', today);
        node.addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = st(); const c2 = cur.activityRuntime = cur.activityRuntime || {};
          c2.monthSign = c2.monthSign || {}; const sg = c2.monthSign[fn] = c2.monthSign[fn] || {};
          if (sg[day]) { toast(scene, '第' + day + '天奖励已领取'); return; }
          if (day > Object.keys(sg).length + 1) { toast(scene, '需先领取前序签到'); return; }
          sg[day] = true;
          if (trip.length) PK().applyAwards(cur, trip.map(t => ({ type: t[0], value: t[1], size: t[2] })));
          save(); toast(scene, '第' + day + '天签到：+' + awardText(trip));
          fillMonthLogin(scene, csbRoot, fn, rec);
        });
        cells++;
      }
    }
    setText(csbRoot, 'Text_day1', '已签到 ' + signedCount + ' 天');
    setText(csbRoot, 'Text_day2', '累计 ' + (rec.count || 30) + ' 天');
    csbRoot.dataset.contentCells = String(cells);
  }

  // ---------- 随机商店：ScrollView_mid 下 6 个 ShopRandomItem ----------
  async function fillRandomShop(scene, csbRoot, fn, rec) {
    const parent = findNode(csbRoot, rec.container);
    if (!parent) return;
    const rows = rowsOf(rec.table);
    if (!rows.length) return;
    const s = st();
    const ar = s.activityRuntime = s.activityRuntime || {};
    ar.shopRefresh = ar.shopRefresh || {};
    const page = num(ar.shopRefresh[fn]);
    const start = (page * 6) % Math.max(1, rows.length);
    let count = 0;
    for (let i = 1; i <= 6; i++) {
      const slot = findNode(parent, 'Node_' + i);
      if (!slot) continue;
      const item = rows[(start + i - 1) % rows.length];
      const trip = awardTriplets(item);
      const cost = costTriplet(item);
      const key = fn + ':shop:' + (start + i - 1) + ':' + (item.id || i);
      const bought = num(ar.purchased[key]);
      const cell = await mountCell(slot, rec.cell, 'left:0;top:0;');
      if (!cell) continue;
      const name = item.name || (trip[0] ? (AR().awardName(trip[0][0], trip[0][1]) + '×' + trip[0][2]) : ('商品#' + (item.id || i)));
      if (trip[0]) {
        setImg(cell, 'Image_icon_icon', awardIcon(trip[0][0], trip[0][1]), { width: '86px', height: '86px' });
        setText(cell, 'Text_item_num', '×' + trip[0][2], { color: '#fff3c8', fontSize: '16px' });
      }
      const gn = findNode(cell, 'Text_goods_name');
      if (gn) gn.style.display = 'none';
      setText(cell, 'Text_icon_name', name, { left: '-85px', top: '45px', width: '170px', height: '26px', fontSize: '14px', color: '#4a2a0e', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' });
      setImg(cell, 'Icon_cost', cost && cost[0] === 2 ? GOLD_ICON : SILVER_ICON, { width: '26px', height: '26px' });
      setText(cell, 'Text_cost', bought ? '已购' : (cost ? '×' + cost[2] : '免费'), { color: '#ffe08a' });
      setText(cell, 'Text_is_buy', bought ? '已购买' : '');
      setText(cell, 'Text_btn_desc', bought ? '已购' : '购买');
      const touch = findNode(cell, 'Panel_touch') || cell;
      touch.addEventListener('click', (e) => {
        e.stopPropagation();
        const cur = st(); const a2 = cur.activityRuntime = cur.activityRuntime || {};
        if (num(a2.purchased[key]) > 0) { toast(scene, '该商品今日已购买'); return; }
        if (cost) {
          if (window.SocialKernel && window.SocialKernel.payTriplets) {
            const p = window.SocialKernel.payTriplets(cur, [cost]);
            if (!p.ok) { toast(scene, p.reason || '资源不足'); return; }
          } else if (cost[0] === 1) {
            if (num(cur.silver) < cost[2]) { toast(scene, '银两不足'); return; }
            cur.silver -= cost[2];
          } else if (cost[0] === 2) {
            if (num(cur.gold) < cost[2]) { toast(scene, '元宝不足'); return; }
            cur.gold -= cost[2];
          }
        }
        a2.purchased[key] = 1;
        if (trip.length) {
          const t = trip[0];
          if (t[0] === 3) {
            const hs = (window.GAME_DATA || {}).heroes_unique || [];
            const h = hs.find(x => Number(x.id) === Number(t[1]));
            if (h) {
              const fid = h.fragment_id || (50000 + Number(t[1]));
              cur.fragments = cur.fragments || {};
              cur.fragments[fid] = num(cur.fragments[fid]) + 10 * t[2];
            }
          } else PK().applyAwards(cur, trip.map(x => ({ type: x[0], value: x[1], size: x[2] })));
        }
        save(); toast(scene, '购买成功：' + name);
        fillRandomShop(scene, csbRoot, fn, rec);
      });
      count++;
    }
    const refresh = findNode(csbRoot, 'ProjectNode_refresh');
    if (refresh) refresh.addEventListener('click', (e) => {
      e.stopPropagation();
      const cur = st(); const a2 = cur.activityRuntime = cur.activityRuntime || {};
      a2.shopRefresh = a2.shopRefresh || {};
      a2.shopRefresh[fn] = num(a2.shopRefresh[fn]) + 1;
      save(); toast(scene, '商店已刷新'); fillRandomShop(scene, csbRoot, fn, rec);
    }, true);
    csbRoot.dataset.contentCells = String(count);
  }

  // ---------- 活动中心：Panel_listView 顶部活动入口 + PageView_activity 真实领奖 ----------
  async function fillActivityHub(scene, csbRoot, fn, rec) {
    const list = findNode(csbRoot, rec.container);
    const top = (window.ENTRANCE_MAP && window.ENTRANCE_MAP.topmenu) || [];
    const ctx = window.__gameCtx;
    let count = 0;
    const picks = top.filter(t => t.fn !== fn && ctx && ctx.onTopMenu);
    const PER = 5;
    let tabPage = 0;
    const maxPage = Math.max(0, Math.ceil(picks.length / PER) - 1);
    async function drawTabs() {
      if (!list) return;
      list.innerHTML = '';
      const slice = picks.slice(tabPage * PER, tabPage * PER + PER);
      for (let i = 0; i < slice.length; i++) {
        const it = slice[i];
        const host = document.createElement('div');
        host.className = 'csb-hub-tab';
        host.style.cssText = 'position:absolute;left:' + (i * 108 + 4) + 'px;top:-4px;width:108px;height:124px;cursor:pointer;';
        list.appendChild(host);
        const cell = await mountCell(host, rec.cell, 'left:0;top:0;width:108px;height:124px;');
        if (!cell) continue;
        setImg(cell, 'Image_icon_icon', it.ic, { width: '78px', height: '78px' });
        const tn = findNode(cell, 'Text_act_name');
        if (tn) { tn.style.display = 'none'; }
        const lbl = document.createElement('div');
        lbl.textContent = it.n.replace(/\s+/g, '');
        lbl.style.cssText = 'position:absolute;left:0;top:98px;width:108px;height:22px;z-index:9;text-align:center;' +
          'color:#fff0c0;font:12px/22px sans-serif;text-shadow:0 1px 2px #3a1c08;pointer-events:none;';
        host.appendChild(lbl);
        host.addEventListener('click', (e) => { e.stopPropagation(); ctx.onTopMenu(it); });
      }
    }
    await drawTabs();
    count += Math.min(PER, picks.length);
    const left = findNode(csbRoot, 'Button_left'), right = findNode(csbRoot, 'Button_right');
    if (left) left.addEventListener('click', (e) => { e.stopPropagation(); tabPage = Math.max(0, tabPage - 1); drawTabs(); }, true);
    if (right) right.addEventListener('click', (e) => { e.stopPropagation(); tabPage = Math.min(maxPage, tabPage + 1); drawTabs(); }, true);
    {
      // 活动中心主内容：原版 common_activity_login / day_login_reward 活动奖励行，真实可领取
      const s = AR().summaryOf(st(), fn);
      const tables = ['common_activity_login', 'day_login_reward', 'activity_mission_info'];
      let srcRows = [];
      let table = '';
      for (const t of tables) {
        const rs = rowsOf(t).filter(r => awardTriplets(r).length).slice(0, 6);
        if (rs.length) { srcRows = rs; table = t; break; }
      }
      const holder = document.createElement('div');
      holder.className = 'csb-hub-rewards';
      holder.style.cssText = 'position:absolute;left:32px;right:32px;top:400px;bottom:170px;overflow-y:auto;z-index:20;';
      csbRoot.appendChild(holder);
      srcRows.forEach((r, i) => {
        const trip = awardTriplets(r);
        const key = fn + ':' + table + ':' + (r.id || i + 1);
        const got = !!st().activityRuntime.claimed[key];
        const item = document.createElement('div');
        item.className = 'csb-hub-reward-row';
        item.dataset.key = key;
        item.style.cssText = 'display:flex;align-items:center;height:78px;margin:0 0 10px;padding:8px 14px;' +
          'background:linear-gradient(90deg,rgba(74,38,18,.86),rgba(112,60,24,.72));' +
          'border:1px solid #c79a4e;border-radius:8px;color:#ffe9b8;font:15px/1.4 sans-serif;cursor:pointer;';
        const ic = trip[0] ? awardIcon(trip[0][0], trip[0][1]) : '';
        item.innerHTML = (ic ? '<img src="' + esc(ic) + '" style="width:52px;height:52px;object-fit:contain;margin-right:12px">' : '') +
          '<div style="flex:1"><div style="font-weight:bold">' + esc(awardText(trip) || '活动奖励') + '</div>' +
          '<div style="font-size:12px;color:#d8c08e">' + esc(r.name || s.name || '日常活动') + ' · 原版 ' + table + '</div></div>' +
          '<span style="padding:5px 11px;border-radius:6px;background:' + (got ? '#6a5a44' : '#b43a22') + '">' + (got ? '已领取' : '领取') + '</span>';
        item.addEventListener('click', (e) => {
          e.stopPropagation();
          const cur = st();
          const ar = cur.activityRuntime = cur.activityRuntime || {};
          ar.claimed = ar.claimed || {};
          if (ar.claimed[key]) { toast(scene, '该奖励已领取'); return; }
          ar.claimed[key] = true;
          PK().applyAwards(cur, trip.map(x => ({ type: x[0], value: x[1], size: x[2] })));
          save(); toast(scene, '获得 ' + awardText(trip));
          fillActivityHub(scene, csbRoot, fn, rec);
        });
        holder.appendChild(item);
        count++;
      });
    }
    csbRoot.dataset.contentCells = String(count);
  }

  // ---------- 通用兜底：按原版配置表生成真实可领/可购行 ----------
  async function fillGeneric(scene, csbRoot, fn, rec) {
    const list = findNode(csbRoot, rec.container) || csbRoot;
    const rows = rowsOf(rec.table);
    if (!rows.length) return;
    const n = Math.min(rec.count || 6, rows.length);
    let count = 0;
    const holder = document.createElement('div');
    holder.className = 'csb-generic-content';
    holder.style.cssText = 'position:absolute;left:30px;right:30px;top:310px;bottom:165px;overflow-y:auto;z-index:20;';
    csbRoot.appendChild(holder);
    for (let i = 0; i < n; i++) {
      const row = rows[i];
      const trip = awardTriplets(row);
      const key = rec.table + ':' + (row.id || i + 1);
      const got = !!st().activityRuntime.claimed[key];
      const box = document.createElement('div');
      box.className = 'csb-generic-row';
      box.dataset.key = key;
      box.style.cssText = 'display:flex;align-items:center;height:76px;margin-bottom:8px;padding:6px 12px;' +
        'background:linear-gradient(90deg,rgba(88,46,20,.88),rgba(132,74,30,.72));' +
        'border:1px solid #c89b4f;border-radius:8px;color:#ffe9b8;font:15px/1.4 sans-serif;cursor:pointer;';
      const ic = trip[0] ? awardIcon(trip[0][0], trip[0][1]) : '';
      const label = trip.length ? awardText(trip) : (row.name || rec.name + ' 第' + (i + 1) + '项');
      box.innerHTML = (ic ? '<img src="' + esc(ic) + '" style="width:50px;height:50px;object-fit:contain;margin-right:10px">' : '') +
        '<div style="flex:1"><div style="font-weight:bold">' + esc(label) + '</div>' +
        '<div style="font-size:12px;color:#d8c08e">' + esc(rec.name || fn) + ' · 原版 ' + rec.table + '</div></div>' +
        '<span style="padding:5px 10px;border-radius:6px;background:' + (got ? '#6a5a44' : '#b43a22') + '">' +
        (got ? '已领取' : (rec.action === 'buy' ? '购买' : '领取')) + '</span>';
      box.addEventListener('click', (e) => {
        e.stopPropagation();
        const res = rec.action === 'buy' ? AR().purchase(st(), fn, key, i) : AR().claim(st(), fn, key, i);
        if (!res.ok) toast(scene, res.reason || '暂不可操作');
        else { toast(scene, '获得 ' + awardText(res.awards)); save(); fillGeneric(scene, csbRoot, fn, rec); }
      });
      holder.appendChild(box);
      count++;
    }
    csbRoot.dataset.contentCells = String(count);
  }

  async function apply(scene, csbRoot, fn) {
    if (!scene || !csbRoot || !fn) return;
    const s = st();
    s.activityRuntime = s.activityRuntime || {};
    const rec = (REC() || {})[fn];
    if (!rec) return;
    try {
      if (rec.kind === 'monthlogin') await fillMonthLogin(scene, csbRoot, fn, rec);
      else if (rec.kind === 'randomshop') await fillRandomShop(scene, csbRoot, fn, rec);
      else if (rec.kind === 'activityhub') await fillActivityHub(scene, csbRoot, fn, rec);
      else await fillGeneric(scene, csbRoot, fn, rec);
      scene.dataset.contentRecipe = rec.kind;
      scene.dataset.contentTable = rec.table || (rec.tables && rec.tables[0]) || '';
      scene.dataset.contentCells = csbRoot.dataset.contentCells || '0';
      // 按原版 Lua 点击点清单接入每个 CSB 按钮的真实行为
      if (window.ActivityBehaviors) {
        try {
          scene.dataset.behaviorFn = fn;
          // ActivityInject 的注入层与主 CSB 并列挂在 scene 下，需按整个 scene 绑定原版按钮
          window.ActivityBehaviors.bind(scene, scene, fn, rec);
        }
        catch (e) { scene.dataset.behaviorError = String(e); }
      }
    } catch (e) {
      scene.dataset.contentError = String(e);
    }
  }

  window.ActivityContent = { apply, rowsOf, awardIcon, awardText, awardTriplets, costTriplet };
})();
