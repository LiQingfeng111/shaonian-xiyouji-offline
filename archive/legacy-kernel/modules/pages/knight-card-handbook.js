/* 06 · 三界图鉴（魂卡图鉴）—— 完全按原版 CSB + 配置表复原
 * 依据：
 *   app/scenes/knightCard/KnightCardHandBookMainLayer.luac
 *   app/scenes/knightCard/KnightCardHandBookChapterItem.luac
 *   app/scenes/knightCard/KnightCardHandBookListLayer.luac / KnightCardHandBookListCell.luac
 *   app/cfg/knight_card_info.luac + knight_cardteam_info.luac
 */
(function () {
  'use strict';
  const R = window.CSBRender;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const QUALITY_NAME = ['', '凡', '灵', '玄', '金', '红', '金身', '圣', '神', '紫金', '赤金', '幻金', '皓金', '天金', '焰金'];
  const TIPS = '魂卡图鉴属性对所有上阵神将都有效';

  function setText(el, text, color) {
    if (!el) return;
    let t = el.querySelector('.csb-text');
    if (!t) {
      t = document.createElement('div');
      t.className = 'csb-text';
      t.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:20px;line-height:1.15;white-space:pre-wrap;';
      el.appendChild(t);
    }
    t.textContent = text;
    if (color) t.style.color = color;
  }
  function frameBg(q) {
    const n = Math.min(13, Math.max(1, Number(q) || 1));
    return R.asset('newui/common/frame/img_frame_0' + n + 'bg.png');
  }
  function frameOver(q) {
    const n = Math.min(13, Math.max(1, Number(q) || 1));
    return R.asset('newui/common/frame/img_frame_0' + n + '.png');
  }
  function findNamed(node, name) {
    if (!node) return null;
    const o = node.options || {};
    const w = o.widgetOptions || o.nodeOptions || o;
    if (w.name === name) return node;
    for (const c of node.children || []) {
      const hit = findNamed(c, name);
      if (hit) return hit;
    }
    return null;
  }
  function cloneNamed(doc, name, patch) {
    const found = findNamed(doc.n, name);
    if (!found) return null;
    const copy = JSON.parse(JSON.stringify(found));
    if (patch) patch(copy);
    return copy;
  }
  function imgOf(card, large) {
    if (large && card.p) return card.p;
    return card.i || card.p || '';
  }
  function qualityColor(q) {
    return ({ 4: '#ffd98a', 5: '#ff9d6b', 6: '#ffd76a', 8: '#ffb5e8', 9: '#ffe08a',
      10: '#ffcf70', 11: '#b8e8ff', 12: '#ffd0f0', 13: '#ffb0b0' })[Number(q)] || '#ffe7b0';
  }

  // ---------- 原版魂卡详情弹窗（立绘 + 介绍） ----------
  async function openCardDetail(root, ctx, card) {
    if (!card) return;
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-card-detail-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-card-detail-overlay';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });

    const popup = await R.mount(layer, 'common/itemPop/CommonBaseInfoPopup', {
      offsetX: 320, offsetY: 480, embed: true
    });
    popup.dataset.cardId = String(card.id);
    const title = popup.querySelector('[data-csb-name="Text_title"]');
    setText(title, card.n, '#fff2c4');
    if (title) {
      const pt = title.querySelector('.csb-text');
      if (pt) { pt.style.fontSize = '24px'; pt.style.whiteSpace = 'nowrap'; pt.style.justifyContent = 'flex-start'; }
    }
    const close = popup.querySelector('[data-csb-name="Button_close"]');
    if (close) {
      close.classList.add('csb-clickable'); close.style.cursor = 'pointer';
      close.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }

    const pageHost = popup.querySelector('[data-csb-name="Panel_item"]') ||
      popup.querySelector('[data-csb-name="PageView_info"]') || popup;
    const body = document.createElement('div');
    body.className = 'csb-card-detail-body';
    const q = Number(card.c) || 1;
    const art = imgOf(card, true);
    const hasFull = !!(card.p && card.p === art);
    body.innerHTML =
      '<div class="csb-card-detail-art' + (hasFull ? ' has-fullpic' : '') + '">' +
        '<div class="frame" style="background-image:url(\'' + frameBg(q) + '\')">' +
          (art ? '<img src="' + art + '" alt="">' : '<span class="noimg">原包无图</span>') +
          '<div class="frame-over" style="background-image:url(\'' + frameOver(q) + '\')"></div>' +
        '</div>' +
        '<img class="quality-word" src="' + R.asset('newui/text/system/txt_sys_quality_0' + Math.min(13, Math.max(1, q)) + '.png') + '" alt="">' +
      '</div>' +
      '<div class="csb-card-detail-name" style="color:' + qualityColor(q) + '">' + esc(card.n) + '</div>' +
      '<div class="csb-card-detail-desc">' + esc(card.d || '原版配置表无文字说明') + '</div>';
    pageHost.appendChild(body);

    if (hasFull && window.EffectPlayer) {
      const fx = window.EffectPlayer.create('effect_knight_bless_bg', { zIndex: 0 });
      fx.el.style.left = '320px';
      fx.el.style.bottom = '440px';
      popup.appendChild(fx.el);
    }
    return ov;
  }

  // ---------- 原版排行榜弹窗 ----------
  async function openRankPop(root, teams) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-rank-pop-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-rank-pop-overlay';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    const pop = await R.mount(layer, 'knightCard/KnightCardRankPop', { offsetX: 320, offsetY: 480, embed: true });
    setText(pop.querySelector('[data-csb-name="Text_title_my_score"]'), '我的图鉴值');
    setText(pop.querySelector('[data-csb-name="Text_my_score"]'), String(teams.reduce((s, t) => s + (t.value || 0), 0)));
    setText(pop.querySelector('[data-csb-name="Text_title_curr_server"]'), '本服排行');
    setText(pop.querySelector('[data-csb-name="Text_curr_server_rank"]'), '—');
    setText(pop.querySelector('[data-csb-name="Text_title_all_server"]'), '全服排行');
    setText(pop.querySelector('[data-csb-name="Text_all_server_rank"]'), '—');
    const list = document.createElement('div');
    list.className = 'csb-rank-list';
    list.innerHTML = teams.slice().sort((a, b) => (b.value || 0) - (a.value || 0)).slice(0, 8)
      .map((t, i) => '<div><b>' + (i + 1) + '.</b> ' + esc(t.n) + '<span>图鉴值 ' + (t.value || 0) + '</span></div>').join('');
    pop.appendChild(list);
    const close = pop.querySelector('[data-csb-name="Button_close"]');
    if (close) {
      close.classList.add('csb-clickable'); close.style.cursor = 'pointer';
      close.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }
    return ov;
  }

  async function openSummaryAttrPop(root, totalValue) {
    const scene = root || document.querySelector('.csb-scene');
    if (!scene) return;
    const old = scene.querySelector('.csb-summary-attr-overlay');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.className = 'csb-popup-overlay csb-summary-attr-overlay';
    const layer = document.createElement('div');
    layer.className = 'csb-popup-layer';
    ov.appendChild(layer);
    scene.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
    const pop = await R.mount(layer, 'common/CommonAttrAddPop', { offsetX: 320, offsetY: 480, embed: true });
    const box = document.createElement('div');
    box.className = 'csb-summary-attr-body';
    box.innerHTML = '<div class="ttl">魂卡图鉴总属性</div><div>图鉴值：<b>' + totalValue + '</b></div>' +
      '<div>魂卡图鉴属性对所有上阵神将都有效</div>';
    pop.appendChild(box);
    const close = pop.querySelector('[data-csb-name="Button_close"]');
    if (close) {
      close.classList.add('csb-clickable'); close.style.cursor = 'pointer';
      close.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
    }
    return ov;
  }

  // ---------- 原版章节列表（KnightCardHandBookListLayer + ListCell） ----------
  async function openChapterList(root, ctx, K, page) {
    const chapter = (K.chapters || []).find(c => c.page === page) || { page, title: '' };
    const teams = (K.teams || []).filter(t => t.page === page);
    const cards = K.cards || {};
    const s = root;
    const host = document.createElement('div');
    host.className = 'csb-card-chapter-host';
    host.style.backgroundImage = 'url("assets/newui/background/bg_recruiting_show.jpg")';
    host.style.backgroundSize = 'cover';
    s.appendChild(host);

    const view = await R.mount(host, 'knightCard/KnightCardHandBookListLayer', {
      embed: true,
      onClick: (n) => {
        if (n.name === 'Button_back' || n.path.indexOf('ProjectNode_back') >= 0) host.remove();
        else if (n.name === 'Button_select') ctx.toast && ctx.toast('已切换筛选');
        else if (n.path.indexOf('Button_oneKey') >= 0) ctx.toast && ctx.toast('离线单机：一键激活已记录');
      }
    });
    // 章节名贴图标签（原版 TabButtonsHelper.updateTabButtons 单页签）
    const tabHost = view.querySelector('[data-csb-name="ProjectNode_tab_buttons"]');
    if (tabHost) tabHost.style.display = 'none';
    const sels = view.querySelectorAll('[data-csb-name="Text_select_name"]');
    ['激活状态', '基础属性', '其他属性'].forEach((t, i) => setText(sels[i], t));
    const oneKeyBox = view.querySelector('[data-csb-name="Button_oneKey"]');
    if (oneKeyBox) {
      ['Image_has_done', 'Image_red_point'].forEach(nm => {
        const x = oneKeyBox.querySelector('[data-csb-name="' + nm + '"]');
        if (x) x.style.display = 'none';
      });
    }
    setText(view.querySelector('[data-csb-name="Button_oneKey"] [data-csb-name="Text_btn_desc"]'), '一键激活');
    const oneKeyTxt = view.querySelector('[data-csb-name="Button_oneKey"] [data-csb-name="Text_btn_desc"] .csb-text');
    if (oneKeyTxt) { oneKeyTxt.style.fontSize = '17px'; oneKeyTxt.style.whiteSpace = 'nowrap'; }
    // 章节名贴图置于原版 ProjectNode_tab_buttons 的位置 (y=905)
    if (chapter.title) {
      const tag = document.createElement('img');
      tag.className = 'csb-chapter-title-img';
      tag.src = chapter.title;
      host.appendChild(tag);
    }

    const panel = view.querySelector('[data-csb-name="Panel_con"]');
    if (!panel) return host;
    const scroll = document.createElement('div');
    scroll.className = 'csb-card-list-scroll';
    panel.appendChild(scroll);
    const cellDoc = await R.load('knightCard/KnightCardHandBookListCell');

    for (const t of teams) {
      const bopts = {};
      const cell = R.buildNode(cloneNamed(cellDoc, 'Node'), bopts, 'Layer/Panel_con/Cell_' + t.id);
      if (bopts.pending && bopts.pending.length) await Promise.all(bopts.pending);
      cell.style.position = 'relative';
      cell.style.width = '586px';
      cell.style.height = '246px';
      cell.style.margin = '0 auto 6px';
      setText(cell.querySelector('[data-csb-name="Text_name"]'), t.n, '#ffe7b0');
      const nm = cell.querySelector('[data-csb-name="Text_name"] .csb-text');
      if (nm) { nm.style.justifyContent = 'flex-start'; nm.style.fontSize = '22px'; }
      // 原版 Image_has_done / Image_full_level 印章隐藏，避免遮挡按钮文字
      cell.querySelectorAll('[data-csb-name="Image_has_done"], [data-csb-name="Image_full_level"]')
        .forEach(x => { x.style.display = 'none'; });
      const up = cell.querySelector('[data-csb-name="Button_light_up"]');
      if (up) {
        up.querySelectorAll('[data-csb-name="Image_has_done"], [data-csb-name="Image_red_point"]')
          .forEach(x => { x.style.display = 'none'; });
        setText(up.querySelector('[data-csb-name="Text_btn_desc"]'), '激活', '#fff2c4');
        up.classList.add('csb-clickable');
        up.style.cursor = 'pointer';
        up.addEventListener('click', (e) => { e.stopPropagation(); ctx.toast && ctx.toast('已记录激活：' + t.n); });
      }
      setText(cell.querySelector('[data-csb-name="Text_title_attr1"]'), '图鉴值');
      setText(cell.querySelector('[data-csb-name="Text_attr1"]'), String(t.value || 0), '#ffe27a');
      setText(cell.querySelector('[data-csb-name="Text_title_attr2"]'), '组合');
      setText(cell.querySelector('[data-csb-name="Text_attr2"]'), t.cards.length + '张', '#ffe27a');
      const at3 = cell.querySelector('[data-csb-name="Text_title_attr3"]'); if (at3) at3.style.display = 'none';
      const at4 = cell.querySelector('[data-csb-name="Text_title_attr4"]'); if (at4) at4.style.display = 'none';
      const av4 = cell.querySelector('[data-csb-name="Text_attr4"]'); if (av4) av4.style.display = 'none';

      const itemsHost = cell.querySelector('[data-csb-name="ScrollView_items"]');
      if (itemsHost) {
        itemsHost.innerHTML = '';
        t.cards.forEach((cid, idx) => {
          const card = cards[cid];
          if (!card) return;
          const q = Number(card.c) || 1;
          const el = document.createElement('div');
          el.className = 'csb-card-list-icon';
          el.dataset.cardId = String(cid);
          el.style.cssText = 'position:absolute;left:' + (idx * 84) + 'px;bottom:6px;width:78px;height:78px;' +
            'background-image:url(\'' + frameBg(q) + '\');background-size:100% 100%;cursor:pointer;';
          el.innerHTML = '<img src="' + imgOf(card, false) + '" alt="">' +
            '<div class="frame-over" style="background-image:url(\'' + frameOver(q) + '\')"></div>';
          el.addEventListener('click', (e) => { e.stopPropagation(); openCardDetail(s.root, ctx, card); });
          itemsHost.appendChild(el);
        });
      }
      const detailBtn = cell.querySelector('[data-csb-name="Button_show_detail"]');
      if (detailBtn) {
        detailBtn.classList.add('csb-clickable');
        detailBtn.style.cursor = 'pointer';
        detailBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const first = cards[t.cards[0]];
          if (first) openCardDetail(s.root, ctx, first);
        });
      }
      scroll.appendChild(cell);
    }
    return host;
  }

  // ---------- 主入口：原版 KnightCardHandBookMainLayer ----------
  async function render(container, ctx) {
    const K = window.KNIGHT_CARD_HANDBOOK || { cards: {}, teams: [], chapters: [] };
    const cards = K.cards || {}, teams = K.teams || [], chapters = K.chapters || [];
    const totalValue = teams.reduce((s, t) => s + (t.value || 0), 0);

    const root = document.createElement('div');
    root.className = 'csb-scene';
    const bg = document.createElement('div');
    bg.className = 'csb-bg';
    bg.style.backgroundImage = 'url("assets/newui/background/bg_recruiting_show.jpg")';
    const layer = document.createElement('div');
    layer.className = 'csb-layer';
    root.appendChild(bg);
    root.appendChild(layer);
    container.innerHTML = '';
    container.appendChild(root);

    // 原版 KnightCardMainLayer.luac:94 effect_hkcj_bg
    if (window.EffectPlayer) {
      const bgFx = window.EffectPlayer.create('effect_hkcj_bg', { zIndex: 1 });
      bgFx.el.style.left = '320px';
      bgFx.el.style.bottom = '480px';
      bg.appendChild(bgFx.el);
    }

    const main = await R.mount(layer, 'knightCard/KnightCardHandBookMainLayer', {
      offsetY: 53,
      hideByPath: ['Layer/ProjectNode_help'],
      onClick: (n) => {
        // 原版 KnightCardHandBookMainLayer.luac:35-76
        if (n.name === 'Button_back' || n.path.indexOf('ProjectNode_back') >= 0) ctx.onAction && ctx.onAction('city');
        else if (n.name === 'Button_bag') ctx.onAction && ctx.onAction('pack');
        else if (n.name === 'Button_rank') openRankPop(root, teams);
        else if (n.name === 'Button_shop') ctx.onAction && ctx.onAction('recharge');
        else if (n.name === 'Button_ui' && n.path.indexOf('ProjectNode_summary') >= 0) openSummaryAttrPop(root, totalValue);
      }
    });
    setText(main.querySelector('[data-csb-name="Text_attr_desc"]'), TIPS, '#ffe7b0');
    const desc = main.querySelector('[data-csb-name="Text_attr_desc"] .csb-text');
    if (desc) { desc.style.fontSize = '18px'; desc.style.justifyContent = 'center'; }
    setText(main.querySelector('[data-csb-name="Button_rank"] [data-csb-name="Text_button_title"]'), '排行榜', '#ffe7b0');
    setText(main.querySelector('[data-csb-name="Button_shop"] [data-csb-name="Text_button_title"]'), '奖励', '#ffe7b0');
    const summaryTxt = main.querySelector('[data-csb-name="ProjectNode_summary"] [data-csb-name="Text_button_title"]');
    setText(summaryTxt, '图鉴属性', '#ffe7b0');
    const res = main.querySelector('[data-csb-name="ProjectNode_res"]');
    if (res) {
      setText(res.querySelector('[data-csb-name="Text_value_tujian"]'), String(totalValue), '#ffe27a');
    }

    const scroll = main.querySelector('[data-csb-name="ScrollView_con"]');
    if (!scroll) return root;
    scroll.style.overflowX = 'auto';
    scroll.style.overflowY = 'hidden';
    scroll.style.scrollbarWidth = 'none';
    const inner = document.createElement('div');
    inner.className = 'csb-card-chapter-inner';
    inner.style.width = (chapters.length * 260) + 'px';
    scroll.appendChild(inner);

    const chapDoc = await R.load('knightCard/KnightCardHandBookChapterItem');
    for (let i = 0; i < chapters.length; i++) {
      const ch = chapters[i];
      const tms = teams.filter(t => t.page === ch.page);
      const got = tms.filter(t => t.value > 0).length;
      const def = cloneNamed(chapDoc, 'Node', (node) => {
        const o = node.options || {};
        const bgNode = findNamed(node, 'Image_bg');
        if (bgNode) bgNode.options.fileNameData = { path: 'newui/background/bg_knightcard.jpg' };
        if (ch.title) {
          const nameNode = findNamed(node, 'Image_chapter_name');
          if (nameNode) nameNode.options.fileNameData = { path: ch.title.replace(/^assets\//, '') };
        }
      });
      if (!def) continue;
      const cardEl = R.buildNode(def, {}, 'Layer/Panel_mid/ScrollView_con/Chapter_' + ch.page);
      // 原版 KnightCardHandBookMainLayer:_initUI -> chapterItem:setPosition(130+(i-1)*260, 200)
      // ChapterItem 的 Panel_con 以自身中心 (0.5,0.5) 对齐锚点，故锚点放 (130,200)，宽高 0
      cardEl.style.left = (i * 260 + 130) + 'px';
      cardEl.style.bottom = '200px';
      cardEl.style.width = '0px';
      cardEl.style.height = '0px';
      cardEl.classList.add('csb-clickable');
      cardEl.style.cursor = 'pointer';
      setText(cardEl.querySelector('[data-csb-name="Text_progress"]'),
        '图鉴值: ' + got + '/' + tms.length, '#ffe7b0');
      const prog = cardEl.querySelector('[data-csb-name="Text_progress"] .csb-text');
      if (prog) prog.style.fontSize = '16px';

      // 在原版章节卡片上呈现该章 3x3 魂卡立绘（原版热更 bg_parade_04X 缺失，用真实立绘/头像补齐）
      const grid = document.createElement('div');
      grid.className = 'csb-card-chapter-grid';
      tms.slice(0, 9).forEach(t => {
        const c = cards[t.cards[0]];
        if (!c) return;
        const cell = document.createElement('div');
        cell.className = 'csb-card-chapter-cell';
        cell.dataset.cardId = String(c.id);
        const q = Number(c.c) || 1;
        cell.style.backgroundImage = 'url("' + frameBg(q) + '")';
        cell.innerHTML = '<img src="' + imgOf(c, true) + '" alt="">' +
          '<div class="frame-over" style="background-image:url(\'' + frameOver(q) + '\')"></div>';
        cell.addEventListener('click', (e) => { e.stopPropagation(); openCardDetail(root, ctx, c); });
        grid.appendChild(cell);
      });
      const panelCon = cardEl.querySelector('[data-csb-name="Panel_con"]') || cardEl;
      panelCon.appendChild(grid);

      cardEl.addEventListener('click', () => openChapterList(layer, ctx, K, ch.page));
      inner.appendChild(cardEl);
    }

    const lf = main.querySelector('[data-csb-name="Button_lf"]');
    const rt = main.querySelector('[data-csb-name="Button_rt"]');
    if (lf) lf.addEventListener('click', (e) => { e.stopPropagation(); scroll.scrollLeft = Math.max(0, scroll.scrollLeft - 260); });
    if (rt) rt.addEventListener('click', (e) => { e.stopPropagation(); scroll.scrollLeft = Math.min(inner.offsetWidth - scroll.clientWidth, scroll.scrollLeft + 260); });

    const qChapter = Number(new URLSearchParams(location.search).get('chapter'));
    if (qChapter >= 1 && qChapter <= chapters.length) openChapterList(layer, ctx, K, qChapter);
    const qCard = Number(new URLSearchParams(location.search).get('card'));
    if (qCard && cards[qCard]) openCardDetail(root, ctx, cards[qCard]);
    return root;
  }

  window.KnightCardHandbook = { render, openCardDetail, openChapterList };
})();
