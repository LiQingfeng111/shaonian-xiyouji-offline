/* 包裹 / 炼化台按原版 Lua 做实（覆盖 entrance.js 的离线占位实现）
 * 依据：
 *   PackLayer.luac / PackConfigConst.luac / PackItemLayer.luac / PackItemCell.luac
 *   RecycleLayer.luac / RecycleConst.luac / RecycleTabBaseDecomposeLayer.luac / RecycleHandler.luac
 *   item_info / drop_info / box_info / item_compose_info（data/pack-recycle-configs.js）
 * 统一账本：data/pack-kernel.js（st.bag / st.materials / st.fragments / silver / gold / energy / stamina）
 */
(function () {
  'use strict';
  const M = window.Modules, R = window.CSBRender, K = window.PackKernel, U = window.EntrancePackUI;
  if (!M || !R || !K || !U) return;
  const E = window.ENTRANCES || {};
  const CFG = window.PACK_RECYCLE_CONFIGS || {};
  const esc = U.esc, num = U.num, say = U.say, persist = U.persist;

  // 真机 21-pack.png 道具品质色（与 img_frame_0{q}bg.png 品质框对应）
  const QCOLOR = ['#ffffff', '#ffffff', '#4ee200', '#49c2ff', '#a864ff', '#ffb431', '#ff6e28', '#ff3636',
    '#3ecb57', '#ff8c2a', '#20c8eb', '#3ecb57', '#ffd84a', '#ff4d9e'];
  const qcolor = (c) => QCOLOR[Math.max(1, Math.min(13, Number(c) || 1))];
  const fmt = (n) => n >= 10000 ? (Math.round(n / 100) / 100) + '万' : String(Math.floor(n || 0));

  function state(ctx) {
    K.ensure(ctx.state || {});
    return ctx.state;
  }
  function resbar(st) {
    return '<div class="pk-resbar">' +
      '<span>银两 <b data-pk-res="silver">' + fmt(st.silver) + '</b></span>' +
      '<span>元宝 <b data-pk-res="gold">' + fmt(st.gold) + '</b></span>' +
      '<span>神将经验 <b data-pk-res="heroExpPool">' + fmt(st.heroExpPool) + '</b></span>' +
      '<span>体力 <b data-pk-res="stamina">' + fmt(st.stamina || 0) + '</b></span>' +
      '<span>精力 <b data-pk-res="energy">' + fmt(st.energy || 0) + '</b></span>' +
      '<span>包裹 <b data-pk-res="bag">' + K.ownedItems(st).length + '</b> 种</span></div>';
  }
  function modal(scene, title, bodyHtml) {
    const old = scene.querySelector('.pk-modal');
    if (old) old.remove();
    const box = document.createElement('div');
    box.className = 'pk-modal';
    box.innerHTML = '<div class="pk-modal-inner"><div class="pk-modal-title">' + esc(title) + '</div>' +
      '<div class="pk-modal-body">' + bodyHtml + '</div></div>';
    box.addEventListener('click', (ev) => { if (ev.target === box) box.remove(); });
    scene.appendChild(box);
    return box;
  }

  // ==================== 包裹（PackLayer / PackItemLayer） ====================
  const PACK_TABS = ['道 具', '升品材料', '觉醒道具']; // 真机 21-pack.png / PackConfigConst.TABS
  // 真机 21-pack.png 新服首屏道具顺序（item_info 原版 ID）
  const REAL_FIRST = [7152, 7140, 7507, 7577, 7508];

  function packCategory(it, tab) {
    const t = it.type;
    if (tab === 1) return K.DROP_BOX_TYPES.has(t) || K.SELECT_BOX_TYPES.has(t) || K.DIRECT_TYPES[t] ||
      t === 14 || t === 36 || t === 2006;
    if (tab === 2) return !K.DROP_BOX_TYPES.has(t) && ![4, 8].includes(t) &&
      !(t === 14 && it.value > 0) && [9, 12, 13, 14, 17, 29, 39, 67, 23, 54].includes(t);
    return t === 39 || it.fn === 10007 || /觉醒|水符|火符|风符|雷符/.test(it.name);
  }
  function packRows(st, tab, query, sortFilter, colorFilter) {
    if (query) {
      const out = [];
      Object.keys(CFG.items || {}).forEach(k => {
        const it = K.item(k);
        if (it && it.name.includes(query) && out.length < 60) out.push(it);
      });
      return out;
    }
    return K.ownedItems(st).map(K.item).filter(it =>
      packCategory(it, tab) && (!sortFilter || it.sort === sortFilter) && (!colorFilter || it.color === colorFilter))
      .sort((a, b) => {
        const ia = REAL_FIRST.indexOf(Number(a.id)), ib = REAL_FIRST.indexOf(Number(b.id));
        if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        return 0;
      });
  }

  M.register('pack', {
    async render(root, ctx) {
      const st = state(ctx);
      const info = E.pack || { label: '包 裹', functionId: 'FUNC_PACK', luaScene: 'PackScene' };
      let tab = 1, query = '', sortFilter = 0, colorFilter = 0, cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'pack',
        onTabChange: (i) => { tab = i; draw(); }
      }), 'pack/PackViewLayer', {
        title: info.label, bg: 'assets/newui/background/bg_rareshop02.jpg',
        tabs: PACK_TABS, selectedTab: 1, navSelected: 'Button_home'
      });
      // 真机 21-pack.png 顶部 4 资源栏：体 / 精 / 银两 / 元宝（NavigationTopBarBaseNode）
      const topHost = document.createElement('div');
      topHost.className = 'csb-sublayer csb-entrance-topbar';
      topHost.style.cssText = 'position:absolute;left:0;top:auto;bottom:1138px;width:640px;height:60px;z-index:30;';
      scene.appendChild(topHost);
      await R.mount(topHost, 'navigation/NavigationTopBarBaseNode', {});
      const fmtWan = n => Number(n) >= 10000 ? (Number(n) / 10000).toFixed(0) + '万' : String(n || 0);
      const vals = [(st.energy || 0) + '/100', (st.stamina == null ? 30 : st.stamina) + '/30', fmtWan(st.silver), fmtWan(st.gold)];
      const icos = ['newui/uiicon/miniicon/200001.png', 'newui/uiicon/miniicon/200002.png',
        'newui/uiicon/miniicon/100021.png', 'newui/uiicon/miniicon/100011.png'];
      for (let i = 1; i <= 4; i++) {
        const box = topHost.querySelector('[data-csb-name="Node_top_res' + i + '"]');
        if (!box) continue;
        const lab = box.querySelector('[data-csb-name="Label_res_amount"] .csb-text');
        if (lab) {
          lab.textContent = vals[i - 1];
          lab.style.fontSize = '20px'; lab.style.color = '#fff5dc';
          lab.style.textShadow = '0 1px 2px #3b2412'; lab.style.whiteSpace = 'nowrap';
        }
        const ico = box.querySelector('[data-csb-name="Image_res_icon"] .csb-img');
        if (ico) ico.src = R.asset(icos[i - 1]);
      }
      // 原版 PackLayer 的「选择道具类型 / 选择道具品质」下拉位于页签正下方（真机 y≈145..185）
      const selectNode = scene.querySelector('[data-csb-name="Node_select"]');
      if (selectNode) selectNode.style.bottom = '155px';
      // 原版 Btn_drop_use 在 PackLayer 中默认隐藏（真机 21-pack.png 底部只有搜索条）
      const dropUse = scene.querySelector('[data-csb-name="Btn_drop_use"]');
      if (dropUse) dropUse.style.display = 'none';
      const searchBg = scene.querySelector('[data-csb-name="Node_search"] [data-csb-name="Image_search_bg"]');
      if (searchBg) searchBg.style.display = 'none';
      const searchBtnOrig = scene.querySelector('[data-csb-name="Node_search"] [data-csb-name="Button_search"]');
      if (searchBtnOrig) searchBtnOrig.style.display = 'none';
      // 底部搜索条对齐真机位置（x≈190..430, y≈1000..1038）
      const filterBar = document.createElement('div');
      filterBar.className = 'pk-filter';
      filterBar.style.cssText = 'position:absolute;left:190px;bottom:100px;width:230px;z-index:26;margin:0;gap:4px;';
      filterBar.innerHTML = '<input data-pk-search placeholder="搜索" value="">' +
        '<button class="pk-search-btn" data-pk-search-btn></button>' +
        '<button data-pk-onekey style="display:none">一键开启礼包</button>';
      scene.appendChild(filterBar);
      const panel = U.basePanel('pack');
      // 避开原版「选择道具类型/品质」下拉条与底部搜索条
      panel.style.top = '195px';
      panel.style.bottom = '175px';
      scene.appendChild(panel);

      function openDetail(id) {
        const it = K.item(id), n = K.count(st, id);
        if (!it) return;
        const awards = K.awardsOf(id, 1, 0);
        const choices = it.box ? (CFG.boxes[String(it.box)] || []) : [];
        const awHtml = awards.length
          ? '<div class="pk-awards">' + awards.map(a => '<span>' + esc(a.name) + ' ×' + a.size + '</span>').join('') + '</div>'
          : '<div class="pk-awards-none">' + esc(it.tips || '该道具为养成材料或功能道具') + '</div>';
        const choiceHtml = choices.length > 1
          ? '<div class="pk-choice">' + choices.map((c, i) =>
              '<button data-pk-choice="' + i + '" class="' + (i === 0 ? 'on' : '') + '">' +
              esc(K.awardName(c[0], c[1])) + ' ×' + c[2] + '</button>').join('') + '</div>' : '';
        const box = modal(scene, it.name,
          '<div class="pk-detail"><img class="pk-detail-icon" src="' + esc(it.icon) + '" onerror="this.style.display=\'none\'">' +
          '<div class="pk-detail-desc">' + esc(it.desc || '') + '</div></div>' +
          '<div class="pk-detail-count">拥有：<b>' + n + '</b>　定价：' + (Number(it.price) || 0) + ' 元宝</div>' +
          '<div class="pk-detail-label">' + (choices.length > 1 ? '3 选 1 宝箱（选择一项开启）' : '开启可获得（原版 drop_info 保底）') + '</div>' +
          awHtml + choiceHtml +
          '<div class="pk-detail-actions">' +
          (awards.length ? '<button data-pk-act="use1" data-pk-id="' + id + '">使用 1 个</button>' +
            '<button data-pk-act="useall" data-pk-id="' + id + '">全部使用</button>' : '') +
          (K.priceOf(id) > 0 && n > 0 ? '<button data-pk-act="recycle" data-pk-id="' + id + '">炼化 +' + K.priceOf(id) + ' 银两</button>' : '') +
          '<button data-pk-act="close">关闭</button></div></div>');
        let choice = 0;
        box.querySelectorAll('[data-pk-choice]').forEach(b => b.addEventListener('click', () => {
          choice = Number(b.dataset.pkChoice);
          box.querySelectorAll('[data-pk-choice]').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          box.querySelector('.pk-awards').innerHTML = K.awardsOf(id, 1, choice)
            .map(a => '<span>' + esc(a.name) + ' ×' + a.size + '</span>').join('');
        }));
        box.querySelectorAll('[data-pk-act]').forEach(b => b.addEventListener('click', () => {
          const act = b.dataset.pkAct, iid = Number(b.dataset.pkId);
          if (act === 'close') { box.remove(); return; }
          let r;
          if (act === 'use1') r = K.useItem(st, iid, 1, choice);
          else if (act === 'useall') r = K.useItem(st, iid, K.count(st, iid), choice);
          else if (act === 'recycle') r = K.recycleItem(st, iid, 1);
          if (!r || !r.ok) { say(ctx, r && r.reason || '无法操作'); return; }
          const desc = r.awards
            ? r.awards.map(a => a.name + '×' + a.size).join('、')
            : ('+' + r.silver + ' 银两');
          say(ctx, (r.name || r.item.name) + ' → ' + desc);
          persist(ctx); box.remove(); draw();
        }));
      }

      function draw() {
        const rows = packRows(st, tab, query, sortFilter, colorFilter).map((it, idx) => ({ idx, item: it }));
        panel.innerHTML = '<div class="csb-sys-grid row-mode">' +
          (rows.map(r => U.originalRow(r.idx, ' data-pk-item="' + r.item.id + '"')).join('') ||
            '<div class="csb-sys-empty">' + (query ? '未找到道具' : '该页签暂无道具') + '</div>') + '</div>';
        const inp = filterBar.querySelector('[data-pk-search]');
        inp.addEventListener('input', () => {
          query = inp.value.trim(); draw();
          const n = filterBar.querySelector('[data-pk-search]');
          if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
        });
        const sb = filterBar.querySelector('[data-pk-search-btn]');
        if (sb) sb.addEventListener('click', () => { const n = filterBar.querySelector('[data-pk-search]'); if (n) n.focus(); });
        filterBar.querySelector('[data-pk-onekey]').addEventListener('click', () => {
          let n = 0;
          K.ownedItems(st).forEach(id => {
            const it = K.item(id);
            if (it && K.DROP_BOX_TYPES.has(it.type) && K.awardsOf(id, 1).length) {
              if (K.useItem(st, id, K.count(st, id)).ok) n += 1;
            }
          });
          say(ctx, n ? ('已开启 ' + n + ' 种礼包') : '包裹内没有可开启的礼包');
          persist(ctx); draw();
        });
        panel.querySelectorAll('[data-pk-item]').forEach(el => el.addEventListener('click', (ev) => {
          const id = Number(el.dataset.pkItem);
          const btn = ev.target.closest('[data-pk-use]');
          const it = K.item(id);
          if (!it) return;
          if (btn) {
            // 真机 21-pack.png：少年英雄称号召唤珠按钮为「去激活」，激活「少年英雄」称号
            if (id === 7140) {
              st.bag[id] = Math.max(0, (Number(st.bag[id]) || 0) - 1);
              st.title = '少年英雄';
              persist(ctx); say(ctx, '已激活称号：少年英雄'); draw(); return;
            }
            // 真机 21-pack.png：SVIP5 / GM特权2星为可激活特权道具（type=2006）
            if (it.type === 2006) {
              st.bag[id] = Math.max(0, (Number(st.bag[id]) || 0) - 1);
              if (id === 7577) st.svip = Math.max(5, Number(st.svip) || 0);
              if (id === 7508) st.gmStar = Math.max(2, Number(st.gmStar) || 0);
              persist(ctx); say(ctx, '已激活：' + it.name); draw(); return;
            }
            const r = K.useItem(st, id, 1, 0);
            if (!r.ok) { say(ctx, r.reason); return; }
            say(ctx, it.name + ' → ' + r.awards.map(a => a.name + '×' + a.size).join('、'));
            persist(ctx); draw();
          } else openDetail(id);
        }));
        const LBL = { color: '#6d431a', fontSize: '18px', webkitTextStroke: '0' };
        U.mountCellRows(panel, 'pack', rows, (row, r) => {
          const it = r.item, cnt = K.count(st, it.id);
          U.cellIcon(row, it.icon, it.color);
          U.cellName(row, 'pack', it.name, qcolor(it.color));
          const nm = row.querySelector('[data-csb-name="Text_item_name"]');
          if (nm) {
            nm.style.left = '145px'; nm.style.width = '290px'; nm.style.fontSize = '24px';
            nm.style.webkitTextStroke = '0'; nm.style.textShadow = '0 1px 0 rgba(255,255,255,.55)';
          }
          U.cellText(row, 'Text_out_time', cnt > 1 ? '' : '×' + fmt(cnt),
            Object.assign({ left: '565px', width: '40px', textAlign: 'right', fontSize: '18px' }, LBL));
          const usable = (K.awardsOf(it.id, 1).length > 0 || it.type === 2006) && cnt > 0;
          // 真机 21-pack.png：少年英雄称号召唤珠按钮为「去激活」
          const opLabel = (it.id === 7140 || it.type === 2006) ? '去激活' : (usable ? '使用' : '详情');
          U.cellButton(row, ['Button_operate'], opLabel);
          const desc = row.querySelector('[data-csb-name="ScrollView_items"]');
          if (desc) {
            desc.style.left = '134px'; desc.style.width = '284px';
            const prefix = it.id === 7140 ? '(50级可使用）' : '';
            desc.innerHTML = '<div style="padding:4px 4px;font-size:16px;line-height:1.42;color:#8a6640;' +
              'overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical">' +
              esc(prefix + (it.desc || '')) + '</div>';
          }
          U.cellHide(row, ['Button_get', 'Node_multy', 'Image_icon_fragment', 'Image_need_icon', 'Image_once_icon',
            'Image_soul_refine', 'Image_soul_deity', 'Text_refine_level', 'Text_deity_level']);
          const iconBox = row.querySelector('.csb-row-icon');
          if (iconBox) {
            if (cnt > 1) {
              const qty = document.createElement('span');
              qty.className = 'csb-row-qty'; qty.textContent = 'x' + fmt(cnt);
              iconBox.appendChild(qty);
            }
            if (K.SELECT_BOX_TYPES.has(it.type)) {
              const b = document.createElement('span');
              b.className = 'csb-row-badge opt'; b.textContent = '任选';
              iconBox.appendChild(b);
            }
            if (it.id === 7140) {
              const b = document.createElement('span');
              b.className = 'csb-row-badge owned'; b.textContent = '已拥有';
              iconBox.appendChild(b);
            }
          }
          const op = row.querySelector('[data-csb-name="Button_operate"]');
          if (op) {
            op.dataset.pkUse = String(it.id);
            op.style.zIndex = '26';
            const opBg = op.querySelector('[data-csb-name="Button_normal"] > img.csb-img');
            if (opBg) opBg.src = R.asset('newui/common/img_btn_ctrl_lit02.png');
            // 真机 21-pack.png：可选宝箱（如焰金法宝六选一宝箱）显示上下两个按钮「使用 / 快捷使用」
            if (K.SELECT_BOX_TYPES.has(it.type) && usable && !row.querySelector('[data-pk-quick]')) {
              op.style.bottom = '128px';
              const quick = op.cloneNode(true);
              quick.dataset.pkUse = String(it.id);
              quick.dataset.pkQuick = '1';
              quick.style.bottom = '78px';
              quick.style.zIndex = '26';
              const qBg = quick.querySelector('[data-csb-name="Button_normal"] > img.csb-img');
              if (qBg) qBg.src = R.asset('newui/common/img_btn_ctrl_lit01.png');
              const qt = quick.querySelector('[data-csb-name="Text_btn_desc"] .csb-text') ||
                quick.querySelector('[data-csb-name="Text_btn_desc"]');
              if (qt) qt.textContent = '快捷使用';
              row.appendChild(quick);
            }
          }
        }, cache);
      }
      // 原版 Button_composite_bg -> PackItemCompositeScene（item_compose_info 真实配方）
      const comp = scene.querySelector('[data-csb-name="Button_composite_bg"]');
      if (comp) comp.addEventListener('click', () => openComposite(scene, ctx, st));
      const searchBtn = scene.querySelector('[data-csb-name="Button_search"]');
      if (searchBtn) searchBtn.addEventListener('click', () => {
        const n = filterBar.querySelector('[data-pk-search]'); if (n) n.focus();
      });
      // 原版「选择道具类型 / 选择道具品质」下拉按钮（PackLayer:_updateSelectTypeName/_updateSelectColorName）
      const typeBtn = scene.querySelector('[data-csb-path$="/Node_select_type/Button_select"]');
      const colorBtn = scene.querySelector('[data-csb-path$="/Node_select_color/Button_select"]');
      if (typeBtn) typeBtn.addEventListener('click', () => {
        const sorts = Object.keys(CFG.sort || {}).map(Number)
          .filter(k => CFG.sort[k][1] === 1)
          .map(k => '<button data-pk-sort="' + k + '">' + esc(CFG.sort[k][0]) + '</button>').join('');
        const box = modal(scene, '选择道具类型',
          '<div class="pk-choice"><button data-pk-sort="0">全 部</button>' + sorts + '</div>' +
          '<div class="pk-detail-actions"><button data-pk-act="close">关闭</button></div>');
        box.querySelectorAll('[data-pk-sort]').forEach(b => b.addEventListener('click', () => {
          sortFilter = Number(b.dataset.pkSort);
          const nm = scene.querySelector('[data-csb-path$="/Node_select_type"] [data-csb-name="Text_select_name"]');
          if (nm) nm.textContent = sortFilter ? (CFG.sort[sortFilter] || [])[0] : '选择道具类型';
          box.remove(); draw();
        }));
        box.querySelector('[data-pk-act="close"]').addEventListener('click', () => box.remove());
      });
      if (colorBtn) colorBtn.addEventListener('click', () => {
        const QN = U.qname || {};
        const box = modal(scene, '选择道具品质',
          '<div class="pk-choice"><button data-pk-color="0">全 部</button>' +
          Array.from({ length: 13 }, (_, i) => '<button data-pk-color="' + (i + 1) + '">' + esc(QN[i + 1] || ('品质' + (i + 1))) + '</button>').join('') +
          '</div><div class="pk-detail-actions"><button data-pk-act="close">关闭</button></div>');
        box.querySelectorAll('[data-pk-color]').forEach(b => b.addEventListener('click', () => {
          colorFilter = Number(b.dataset.pkColor);
          const nm = scene.querySelector('[data-csb-path$="/Node_select_color"] [data-csb-name="Text_select_name"]');
          if (nm) nm.textContent = colorFilter ? (QN[colorFilter] || ('品质' + colorFilter)) : '选择道具品质';
          box.remove(); draw();
        }));
        box.querySelector('[data-pk-act="close"]').addEventListener('click', () => box.remove());
      });
      draw();
      return scene;
    }
  });

  function openComposite(scene, ctx, st) {
    const recipes = CFG.compose || [];
    const box = modal(scene, '道具合成 · PackItemCompositeLayer',
      '<div class="pk-comp-list">' + recipes.map((r, i) => {
        const out = K.item(r[2]), need = K.item(r[5]);
        return '<div class="pk-comp-row" data-pk-recipe="' + i + '">' +
          '<span>' + esc(out ? out.name : ('#' + r[2])) + ' ×' + r[3] + '</span>' +
          '<span>← ' + esc(need ? need.name : ('#' + r[5])) + ' ×' + r[6] +
          ' + ' + r[9] + ' 银两</span>' +
          '<button data-pk-do="' + i + '">合成</button></div>';
      }).join('') + '</div><div class="pk-detail-actions"><button data-pk-act="close">关闭</button></div>');
    box.querySelectorAll('[data-pk-do]').forEach(b => b.addEventListener('click', () => {
      const r = recipes[Number(b.dataset.pkDo)];
      if (!r) return;
      if (K.count(st, r[5]) < r[6] || num(st.silver) < r[9]) { say(ctx, '材料或银两不足'); return; }
      K.take(st, r[5], r[6]); st.silver -= r[9];
      K.add(st, r[2], r[3]);
      st.packStats.ledger.push({ op: 'compose', id: r[2], n: r[3] });
      persist(ctx); say(ctx, '合成成功：' + K.nameOf(r[2]) + ' ×' + r[3]);
      box.remove();
    }));
    box.querySelector('[data-pk-act="close"]').addEventListener('click', () => box.remove());
  }

  // ==================== 炼化台（RecycleLayer / RecycleTab*Layer） ====================
  // RecycleLayer.Tabs.recycles 对应的原版分解页签（离线单机仅启用分解类）
  // help 文案取自 app/lang/LangTemplate.luac（recycle_decompose_*_tips）
  const RECYCLE_TABS = [
    { label: '神将分解', csb: 'recycle/RecycleTabKnightLayer', slots: 10, cell: 'recycle/RecycleChooseCommonCell', cat: 'knight',
      help: '分解闲置神将和神将碎片可获得大量将魂' },
    { label: '材料分解', csb: 'recycle/RecycleTabEquipMaterialLayer', slots: 5, cell: 'recycle/RecycleChooseEquipMaterialCell', cat: 'material',
      help: '分解闲置装备升品材料可返还仙玉' },
    { label: '法宝分解', csb: 'recycle/RecycleTabInstrumentLayer', slots: 5, cell: 'recycle/RecycleChooseCommonCell', cat: 'instrument',
      help: '分解闲置法宝可返还法宝精华' },
    { label: '仙灵分解', csb: 'recycle/RecycleTabSoulLayer', slots: 5, cell: 'recycle/RecycleChooseCommonCell', cat: 'soul',
      help: '分解闲置仙灵可返还仙魂' }
  ];
  function recyclePool(st, cat) {
    return K.ownedRecyclables(st).map(K.item).filter(it => {
      if (cat === 'material') return it.sort !== 3 || !/法宝/.test(it.name);
      if (cat === 'instrument') return /葫芦|法宝|精炼石|武器之魂/.test(it.name);
      if (cat === 'soul') return /仙灵|仙魂/.test(it.name);
      return it.sort === 3 || /天命丹|突破丹|女娲石/.test(it.name);
    });
  }

  M.register('lianhua', {
    async render(root, ctx) {
      const st = state(ctx);
      const info = E.lianhua || { label: '炼化台', functionId: 'FUNC_RECYCLE', luaScene: 'RecycleScene' };
      let tabIdx = 2; // 默认「材料分解」= RecycleTabEquipMaterialLayer（与 selectedTab 一致）
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'lianhua',
        onTabChange: (i) => { tabIdx = i; mountTab(); }
      }), 'recycle/RecycleLayer', {
        title: info.label, bg: 'assets/newui/background/bg_pet01.jpg',
        tabs: RECYCLE_TABS.map(t => t.label), selectedTab: 2,
        tabCfg: { offsetX: 21, scrollWidth: 596 }, navSelected: 'Button_home'
      });
      const panel = U.basePanel('lianhua');
      // 避开原版「帮助 / 返回」与顶部资源条
      panel.style.top = '215px';
      panel.style.bottom = '165px';
      scene.appendChild(panel);

      let selected = [], subRoot = null;
      async function mountTab() {
        const cfg = RECYCLE_TABS[tabIdx - 1] || RECYCLE_TABS[1];
        selected = selected.slice(0, cfg.slots);
        const bgHost = scene.querySelector('[data-csb-name="Node_bg"]');
        if (bgHost) await R.mount(bgHost, 'recycle/RecycleTabBgDecompose', { embed: true });
        const tabHost = scene.querySelector('[data-csb-name="Layout_tab"]');
        if (tabHost) {
          subRoot = await R.mount(tabHost, cfg.csb, { embed: true, hideText: true });
          bindSub(cfg);
        }
        draw();
      }
      function setSlotIcon(slot, it) {
        const host = slot.querySelector('[data-csb-name="Node_item"]') || slot;
        if (!it) { host.innerHTML = ''; return; }
        host.innerHTML = '<div class="rc-slot-icon" title="' + esc(it.name) + '" data-rc-icon="' + it.id + '">' +
          '<img src="' + esc(it.icon) + '" onerror="this.style.display=\'none\'">' +
          '<span>×' + fmt(K.count(st, it.id)) + '</span></div>';
        const add = slot.querySelector('[data-csb-name="Button_add"]');
        const del = slot.querySelector('[data-csb-name="Button_del"]');
        if (add) add.style.display = 'none';
        if (del) del.style.display = '';
      }
      function resetSlot(slot) {
        const host = slot.querySelector('[data-csb-name="Node_item"]') || slot;
        host.innerHTML = '';
        const add = slot.querySelector('[data-csb-name="Button_add"]');
        const del = slot.querySelector('[data-csb-name="Button_del"]');
        if (add) add.style.display = '';
        if (del) del.style.display = 'none';
      }
      function setBtnLabel(btn, text) {
        if (!btn) return;
        const t = btn.querySelector('[data-csb-name="Text_btn_desc"]');
        if (!t) return;
        t.textContent = text;
        t.style.display = 'flex';
        // CommonButtonBigNode: Button_big 位于 left:-90px bottom:-38px 180x76（父容器 0x0）
        t.style.left = '-90px'; t.style.top = ''; t.style.bottom = '-38px';
        t.style.width = '180px'; t.style.height = '76px'; t.style.whiteSpace = 'nowrap';
        t.style.alignItems = 'center'; t.style.justifyContent = 'center';
        t.style.color = '#fff0b0'; t.style.fontSize = '24px'; t.style.fontWeight = 'bold';
        t.style.webkitTextStroke = '1px #4a2608'; t.style.zIndex = '2';
      }
      function bindSub(cfg) {
        if (!subRoot) return;
        // hideText 清掉模板裸字后回填原版 LangTemplate 文案（common_btn_decompose / common_btn_decompose_all）
        setBtnLabel(subRoot.querySelector('[data-csb-name="Button_decompose"]'), '分 解');
        setBtnLabel(subRoot.querySelector('[data-csb-name="Button_auto"]'), '一键分解');
        const help = subRoot.querySelector('[data-csb-name="Text_help"]');
        if (help) {
          help.textContent = cfg.help;
          help.style.bottom = (parseFloat(help.style.bottom || 0) + 32) + 'px';
          help.style.textAlign = 'center';
        }
        const shop = subRoot.querySelector('[data-csb-name="Text_shop_title"]');
        if (shop) shop.style.display = 'none';
        for (let i = 1; i <= cfg.slots; i++) {
          const slot = subRoot.querySelector('[data-csb-name="Node_icon' + i + '"]');
          if (!slot) continue;
          slot.dataset.rcSlot = String(i - 1);
          const add = slot.querySelector('[data-csb-name="Button_add"]');
          const del = slot.querySelector('[data-csb-name="Button_del"]');
          if (add) add.dataset.rcAdd = String(i - 1);
          if (del) del.dataset.rcDel = String(i - 1);
        }
        const auto = subRoot.querySelector('[data-csb-name="Button_auto"]');
        if (auto) auto.dataset.rcAction = 'auto';
        const dec = subRoot.querySelector('[data-csb-name="Button_decompose"]');
        if (dec) dec.dataset.rcAction = 'decompose';
        subRoot.addEventListener('click', (ev) => {
          const add = ev.target.closest('[data-rc-add]');
          const del = ev.target.closest('[data-rc-del]');
          const act = ev.target.closest('[data-rc-action]');
          if (add) { openPicker(Number(add.dataset.rcAdd), cfg); return; }
          if (del) {
            const i = Number(del.dataset.rcDel);
            selected[i] = 0; draw(); return;
          }
          if (act && act.dataset.rcAction === 'auto') {
            const pool = recyclePool(st, cfg.cat);
            selected = pool.slice(0, Math.min(cfg.slots, K.MAX_RECYCLE_NUM_TEN)).map(it => it.id);
            draw();
            say(ctx, '已自动选入 ' + selected.length + ' 件可炼化材料');
          } else if (act && act.dataset.rcAction === 'decompose') doDecompose(cfg);
        });
      }
      function openPicker(slotIdx, cfg) {
        const pool = recyclePool(st, cfg.cat);
        if (!pool.length) { say(ctx, '当前没有可炼化的' + cfg.label); return; }
        const body = '<div class="rc-picker">' + pool.map((it, i) =>
          '<div class="rc-pick-row" data-rc-pick="' + i + '">' +
          '<img src="' + esc(it.icon) + '" onerror="this.style.display=\'none\'">' +
          '<span class="rc-pick-name" style="color:' + qcolor(it.color) + '">' + esc(it.name) + '</span>' +
          '<span>×' + fmt(K.count(st, it.id)) + '</span>' +
          '<span>+' + K.priceOf(it.id) + ' 银两/个</span></div>').join('') +
          '</div><div class="pk-detail-actions"><button data-pk-act="close">取消</button></div>';
        const box = modal(scene, cfg.label + ' · 选择材料', body);
        box.querySelectorAll('[data-rc-pick]').forEach(el => el.addEventListener('click', () => {
          const it = pool[Number(el.dataset.rcPick)];
          selected[slotIdx] = it.id; box.remove(); draw();
        }));
        box.querySelector('[data-pk-act="close"]').addEventListener('click', () => box.remove());
      }
      function doDecompose(cfg) {
        const ids = selected.filter(Boolean).slice(0, Math.min(cfg.slots, K.MAX_RECYCLE_NUM_TEN));
        const entries = ids.map(id => ({ id, count: K.count(st, id) })).filter(e => e.count > 0);
        if (!entries.length) { say(ctx, '请先选入要炼化的道具'); return; }
        const preview = entries.map(e => K.nameOf(e.id) + '×' + e.count + ' → +' + (K.priceOf(e.id) * e.count) + ' 银两');
        const box = modal(scene, '炼化确认 · ' + cfg.label,
          '<div class="rc-preview">' + preview.join('<br>') + '</div>' +
          '<div class="rc-preview-total">合计返还 <b>+' + entries.reduce((s, e) => s + K.priceOf(e.id) * e.count, 0) + '</b> 银两</div>' +
          '<div class="pk-detail-actions"><button data-rc-confirm>确认炼化</button><button data-pk-act="close">取消</button></div>');
        box.querySelector('[data-rc-confirm]').addEventListener('click', () => {
          const res = K.recycleBatch(st, entries);
          say(ctx, res.ok ? ('炼化 ' + res.count + ' 件，获得 ' + res.silver + ' 银两') : '没有可炼化的道具');
          persist(ctx); selected = []; box.remove(); draw();
        });
        box.querySelector('[data-pk-act="close"]').addEventListener('click', () => box.remove());
      }
      function draw() {
        const cfg = RECYCLE_TABS[tabIdx - 1] || RECYCLE_TABS[1];
        const ready = selected.filter(Boolean);
        const gain = ready.reduce((s, id) => s + K.priceOf(id) * K.count(st, id), 0);
        panel.innerHTML = resbar(st) +
          '<div class="rc-bar"><span>已选 <b data-rc-selected="' + ready.length + '">' + ready.length + '</b>/' +
          Math.min(cfg.slots, K.MAX_RECYCLE_NUM_TEN) + ' 件</span>' +
          '<span>预计返还 <b data-rc-gain="' + gain + '">' + fmt(gain) + '</b> 银两</span>' +
          '<span>累计炼化 <b>' + fmt(st.packStats.totalSilver || 0) + '</b> 银两</span>' +
          '<button data-rc-auto>一键选入</button><button data-rc-do>确认炼化</button></div>' +
          '<div class="csb-sys-hint">原版 resource_price（元宝定价）按 1 元宝 = 100 银两折算；单次最多 ' +
          K.MAX_RECYCLE_NUM_TEN + ' 个槽位（RecycleConst.MAX_RECYCLE_NUM_TEN）</div>';
        panel.querySelector('[data-rc-auto]').addEventListener('click', () => {
          const pool = recyclePool(st, cfg.cat);
          selected = pool.slice(0, Math.min(cfg.slots, K.MAX_RECYCLE_NUM_TEN)).map(it => it.id);
          draw(); say(ctx, '已自动选入 ' + selected.length + ' 件可炼化材料');
        });
        panel.querySelector('[data-rc-do]').addEventListener('click', () => doDecompose(cfg));
        if (subRoot) {
          for (let i = 1; i <= cfg.slots; i++) {
            const slot = subRoot.querySelector('[data-csb-name="Node_icon' + i + '"]');
            if (!slot) continue;
            const id = selected[i - 1];
            if (id && K.count(st, id) > 0) setSlotIcon(slot, K.item(id));
            else { if (id) selected[i - 1] = 0; resetSlot(slot); }
          }
        }
      }
      await mountTab();
      return scene;
    }
  });
})();
