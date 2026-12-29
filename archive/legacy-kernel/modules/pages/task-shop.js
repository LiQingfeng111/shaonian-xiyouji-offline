/* 任务 / 商城 / 首充（原版 DailyTaskMainLayer / ShopScene / NewFirstRechargePopup）
 * 按 daily_reward_info / recharge_info / first_recharge_info / shop_fixed_info 做实领奖状态机与购买消耗。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const U = window.EntrancePackUI || {};
  const R = window.CSBRender;
  const K = () => window.TaskShopKernel;
  const C = () => window.TASK_SHOP_CONFIGS;
  const PK = () => window.PackKernel;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const fmt = (n) => String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const TASK_TABS = ['日常任务', '帮 派', '三界悬赏', '成 就'];
  // 真机 23-shop.png：招募 / 道具 / 充值 / 无限抽 / 礼包（第 4 格被返回按钮部分遮挡）
  const SHOP_TABS = ['招 募', '道 具', '充 值', '无限抽', '礼 包'];

  function toast(st, msg) {
    if (st && st.toast) st.toast(msg);
    else if (ctxToast) ctxToast(msg);
  }
  let ctxToast = null;

  // ---------- 任务 ----------
  M.register('task', {
    async render(root, ctx) {
      ctxToast = ctx.toast;
      const st = ctx.state || {};
      K().ensure(st);
      K().resetDaily(st);
      let tab = 1, query = '', onlyReady = false;
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'task',
        onTabChange: (i) => { tab = i; query = ''; draw(); }
      }), 'dailyTask/DailyTaskMainLayer', {
          title: '任 务',
          bg: 'assets/newui/background/bg_mission03.jpg',
          tabs: TASK_TABS, selectedTab: 1,
          tabCfg: { step: 120, width: 120 },
          navSelected: 'Button_task'
        });
      const panel = U.basePanel('task');
      panel.style.cssText = 'position:absolute;left:14px;right:14px;top:168px;bottom:140px;overflow:auto;z-index:12;';
      scene.appendChild(panel);

      function tasks() {
        const lv = num(st.level, 1);
        let list = (C().daily || []).filter(t => lv >= num(t[6], 1) && lv <= num(t[7], 999));
        if (tab === 2) list = [];
        else if (tab === 3) list = [];
        else if (tab === 4) list = (C().achievement || []).map(a => [
          a[0], a[2], '', a[1], 99, num(a[5]) || 1, 1, 999, 0, 0, a[6], a[7], a[8], a[9]
        ]);
        if (query) list = list.filter(t => t[1].includes(query));
        if (onlyReady) list = list.filter(t => K().statusOf(st, t) === 'ready');
        return list.slice(0, 60);
      }
      function draw() {
        const taskStats = st.taskStats;
        const lv = num(st.level, 1);
        const visible = (C().daily || []).filter(t => lv >= num(t[6], 1) && lv <= num(t[7], 999));
        const ready = visible.filter(t => K().statusOf(st, t) === 'ready').length;
        const boxes = (C().boxes || []).filter(b => String(b[0]).startsWith('10101')).slice(0, 6);
        const boxHtml = boxes.map(b => {
          const s = K().boxStatus(st, b);
          return '<button class="ts-box ' + s + '" data-ts-box="' + b[0] + '"' +
            (s === 'ready' ? '' : ' disabled') + '>' + b[2] + '<em>' +
            (s === 'claimed' ? '已领' : (s === 'ready' ? '可领取' : b[1] + '分')) + '</em></button>';
        }).join('');
        const list = tasks();
        panel.innerHTML = U.headerHtml(ctx, { label: '任 务' },
          '活跃积分 <b>' + num(taskStats.points) + '</b>　可领 <b>' + ready + '</b>　重置 <b>' +
          K().fmtCountdown(K().countdown()) + '</b>') +
          '<div class="ts-bar"><span class="ts-pts">活跃积分 <b>' + num(taskStats.points) + '</b>' +
          '<i class="ts-boxes">' + boxHtml + '</i></span></div>' +
          '<div class="ts-bar"><span>当前等级段任务 <b>' + visible.length + '</b> 条</span>' +
          '<span><button data-ts-all' + (ready ? '' : ' disabled') + '>一键领取（' + ready + '）</button>' +
          '<input data-ts-q placeholder="搜索任务" value="' + esc(query) + '">' +
          '<button data-ts-ready class="' + (onlyReady ? 'on' : '') + '">仅看可领</button></span></div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((t, i) =>
            U.originalRow(i, ' data-ts-id="' + t[0] + '"')) .join('') +
          '</div>';
        panel.querySelectorAll('[data-ts-box]').forEach(el => el.addEventListener('click', () => {
          const r = K().claimBox(st, Number(el.dataset.tsBox));
          if (r.ok) { ctx.onCultivate && ctx.onCultivate(); toast(ctx, '领取 ' + r.name + '：' + r.awards.map(a => a.name + '×' + a.size).join('、')); draw(); }
          else toast(ctx, r.reason);
        }));
        const allBtn = panel.querySelector('[data-ts-all]');
        if (allBtn) allBtn.addEventListener('click', () => {
          const r = K().claimAll(st);
          if (r.ok) {
            ctx.onCultivate && ctx.onCultivate();
            toast(ctx, '一键领取 ' + r.count + ' 项任务奖励');
            draw();
          } else toast(ctx, '暂无可领取的任务');
        });
        const inp = panel.querySelector('[data-ts-q]');
        if (inp) inp.addEventListener('input', () => { query = inp.value.trim(); draw(); });
        const readyBtn = panel.querySelector('[data-ts-ready]');
        if (readyBtn) readyBtn.addEventListener('click', () => { onlyReady = !onlyReady; draw(); });

        U.mountCellRows(panel, 'task', list.map((t, i) => ({ idx: i, item: t })), fitRow, cache);
      }
      function fitRow(row, o) {
        const t = o.item;
        const status = K().statusOf(st, t);
        const name = String(t[1] || '').replace('%d', String(t[5]));
        const cur = K().progressOf(st, t), need = num(t[5], 1);
        U.cellName(row, 'task', name, status === 'ready' ? '#ffe27a' : '#f4dfb6');
        U.cellText(row, 'Text_progress', status === 'locked' ? '需 ' + num(t[6], 1) + ' 级'
          : (cur + '/' + need), { left: '420px', bottom: '108px', width: '120px', height: '28px',
            whiteSpace: 'nowrap', textAlign: 'right', color: '#6d431a', fontSize: '18px', webkitTextStroke: '0' });
        U.cellText(row, 'Text_award_txt', num(t[9]) ? '+' + num(t[9]) + ' 积分' : '',
          { left: '132px', bottom: '70px', width: '82px', height: '24px', whiteSpace: 'nowrap',
            color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
        U.cellText(row, 'Text_res1', t[13] && t[13][0] ? (PK().awardName(t[13][0][0], t[13][0][1]) + '×' + t[13][0][2]) : '',
          { left: '220px', bottom: '70px', width: '200px', height: '24px', whiteSpace: 'nowrap',
            color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
        U.cellHide(row, ['Text_progress_txt', 'Image_complete', 'Text_extra_exp', 'Text_not_open',
          'Image_icon1', 'Image_icon2', 'Image_icon3', 'Image_icon4', 'Text_res2', 'Text_res3', 'Text_res4']);
        let btn = row.querySelector('[data-csb-name="Button_goto"]');
        if (btn) {
          btn.style.display = '';
          btn.classList.add('csb-clickable');
          btn.style.cursor = 'pointer';
          U.cellButton(row, ['Button_goto'], status === 'ready' ? '领 取' : status === 'claimed' ? '已领取'
            : status === 'locked' ? '未开放' : '前 往');
          if (status === 'claimed' || status === 'locked') { btn.style.opacity = '.5'; btn.style.pointerEvents = 'none'; }
          btn.onclick = () => {
            if (status === 'ready') {
              const r = K().claim(st, t[0]);
              if (r.ok) {
                ctx.onCultivate && ctx.onCultivate();
                toast(ctx, '领取「' + r.name + '」：' + r.awards.map(a => a.name + '×' + a.size).join('、'));
                draw();
              } else toast(ctx, r.reason);
            } else if (status === 'doing' && ctx.onTopMenu) {
              ctx.onTopMenu({ fn: 'FUNC_' + t[3], label: name });
            } else toast(ctx, status === 'locked' ? '等级不足' : '任务尚未完成');
          };
        }
      }
      draw();
      return scene;
    }
  });

  // ---------- 商城 / 充值 / 首充 ----------
  M.register('recharge', {
    async render(root, ctx) {
      ctxToast = ctx.toast;
      const st = ctx.state || {};
      K().ensure(st);
      let tab = 1, query = '';
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'recharge',
        onTabChange: (i) => { tab = i; query = ''; draw(); }
      }), 'shop/ShopScene', {
          title: '商 城',
          bg: 'assets/newui/background/bg_mission03.jpg',
          tabs: SHOP_TABS, selectedTab: 1,
          tabCfg: { step: 95, width: 95 },
          navSelected: 'Button_shop'
        });
      const panel = U.basePanel('recharge');
      panel.style.cssText = 'position:absolute;left:14px;right:14px;top:200px;bottom:140px;overflow:auto;z-index:12;';
      scene.appendChild(panel);

      function goods() {
        let list = [];
        if (tab === 3) {
          list = (C().recharge || []).map(r => ({
            kind: 'recharge', id: r[0], name: r[1], price: r[2], gold: r[3],
            first: r[4], normal: r[5], vip: r[6], rewards: r[10]
          }));
        } else {
          const shopIds = tab === 1 ? [4, 21] : tab === 2 ? [1, 3] : tab === 4 ? [1, 12] : [160, 161];
          list = (C().shopFixed || []).filter(g => shopIds.includes(g[1])).map(g => ({
            kind: 'shop', id: g[0], shopId: g[1], name: K().shopGoodsOf(st, g[0]).name,
            size: g[5], currency: g[8], currencyVal: g[9], price: g[10],
            type: g[3], value: g[4], levelMin: g[11]
          }));
        }
        if (query) list = list.filter(g => g.name.includes(query));
        return list.slice(0, 60);
      }
      // 真机 23-shop.png 两张招募横幅点击 → 真实消耗免费次数/银两并入包令牌
      function doRecruit(kind) {
        const cost = kind === 'red' ? 1000 : 2000;
        const token = kind === 'red' ? 100091 : 100092;
        const tokenName = kind === 'red' ? '招募令' : '神将令';
        st.taskStats.recruitFree = st.taskStats.recruitFree || {};
        const used = num(st.taskStats.recruitFree[kind]);
        if (used < 3) {
          st.taskStats.recruitFree[kind] = used + 1;
        } else {
          if (num(st.silver) < cost) { ctxToast && ctxToast('银两不足，无法招募'); return; }
          st.silver = num(st.silver) - cost;
        }
        st.bag = st.bag || {};
        st.bag[token] = num(st.bag[token]) + 1;
        ctx.save();
        const left = Math.max(0, 3 - Math.min(3, used + 1));
        ctxToast && ctxToast('招募成功：' + tokenName + ' ×1 · 剩余免费次数 ' + left + '/3 · 银两 ' + fmt(st.silver));
      }
      function draw() {
        // 真机 23-shop.png：招募页默认展示两张神将招募横幅（真机基准静帧 + 可点热区）
        let still = scene.querySelector('.csb-shop-recruit-still');
        if (tab === 1) {
          panel.innerHTML = '<div class="ts-bar"><span>' + SHOP_TABS[0] +
            ' · 真机 23-shop.png 招募横幅</span></div>';
          if (!still) {
            still = document.createElement('div');
            still.className = 'csb-shop-recruit-still';
            still.innerHTML = '<img src="assets/images/shop_recruit_still.png" alt="">' +
              '<button type="button" class="csb-recruit-hit" data-recruit="red" style="left:9px;top:142px;width:302px;height:249px" title="红色神将"></button>' +
              '<button type="button" class="csb-recruit-hit" data-recruit="gold" style="left:9px;top:404px;width:302px;height:258px" title="金色神将"></button>' +
              '<button type="button" class="csb-recruit-hit" data-recruit-tab="2" style="left:70px;top:62px;width:90px;height:60px" title="道具"></button>' +
              '<button type="button" class="csb-recruit-hit" data-recruit-tab="3" style="left:165px;top:62px;width:90px;height:60px" title="充值"></button>' +
              '<button type="button" class="csb-recruit-hit" data-recruit-tab="4" style="left:260px;top:62px;width:90px;height:60px" title="无限抽"></button>' +
              '<button type="button" class="csb-recruit-hit" data-recruit-back="1" style="left:530px;top:62px;width:100px;height:60px" title="返回主城"></button>';
            still.addEventListener('click', (e) => {
              const b = e.target.closest('[data-recruit],[data-recruit-tab],[data-recruit-back]');
              if (!b) return;
              if (b.dataset.recruitTab) { tab = Number(b.dataset.recruitTab); query = ''; draw(); return; }
              if (b.dataset.recruitBack) { ctx.onAction && ctx.onAction('city'); return; }
              doRecruit(b.dataset.recruit);
            });
            scene.appendChild(still);
          }
          return;
        }
        if (still) { still.remove(); }
        const fq = K().firstRechargeState(st);
        const list = goods();
        // 选中态与内容同源：任何路径刷新内容都同步页签高亮，杜绝“高亮道具、内容充值”
        scene.querySelectorAll('[data-csb-tab]').forEach(b =>
          b.classList.toggle('is-selected', Number(b.dataset.csbTab) === tab));
        // 原版 ShopScene 右上角 Button_recharge：点击直达充值页签（与页签同坐标互斥）
        const rcBtn = scene.querySelector('[data-csb-name="Button_recharge"]');
        if (rcBtn) {
          rcBtn.classList.add('csb-clickable');
          rcBtn.style.cursor = 'pointer';
          rcBtn.onclick = (ev) => { ev.stopPropagation(); tab = 3; query = ''; draw(); };
        }
        panel.innerHTML = U.headerHtml(ctx, { label: '商 城' },
          '元宝 <b>' + fmt(st.gold) + '</b>　银两 <b>' + fmt(st.silver) + '</b>　VIP <b>' +
          K().vipLevelOf(st.vipExp) + '</b>　首充 <b>' + (fq.paid ? '已开启' : '未开启') + '</b>') +
          '<div class="ts-bar"><span>' + SHOP_TABS[tab - 1] + ' · 原版配置 <b>' + list.length + '</b> 件</span>' +
          '<span><button data-shop-first>首充三日奖励' + (fq.paid ? '（可领）' : '') + '</button>' +
          '<input data-shop-q placeholder="搜索商品" value="' + esc(query) + '"></span></div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((g, i) =>
            U.originalRow(i, ' data-shop-id="' + g.id + '" data-shop-kind="' + g.kind + '"')).join('') +
          '</div>';
        const inp = panel.querySelector('[data-shop-q]');
        if (inp) inp.addEventListener('input', () => { query = inp.value.trim(); draw(); });
        const fb = panel.querySelector('[data-shop-first]');
        if (fb) fb.addEventListener('click', () => openFirstRecharge(root, ctx));
        U.mountCellRows(panel, 'recharge', list.map((g, i) => ({ idx: i, item: g })), fitCell, cache);
      }
      const HIDDEN_CELL_NODES = ['Label_require_vip', 'BitmapFontLabel_discount',
        'Label_title_yj', 'Label_original_price', 'Image_gold', 'Image_red_line', 'Label_desc_can_buy'];
      const PRICE_STYLE = { left: '524px', bottom: '13px', width: '60px', height: '24px',
        color: '#6d431a', fontSize: '17px', webkitTextStroke: '0', textAlign: 'right', whiteSpace: 'nowrap' };
      const DESC_STYLE = { left: '143px', bottom: '68px', width: '300px', height: '26px',
        color: '#6d431a', fontSize: '16px', webkitTextStroke: '0', textAlign: 'left', whiteSpace: 'nowrap' };
      const PRICE_TITLE_STYLE = { left: '442px', bottom: '13px', width: '54px', height: '24px',
        color: '#6d431a', fontSize: '18px', webkitTextStroke: '0', textAlign: 'left', whiteSpace: 'nowrap' };
      function cellIconOf(row, src, q) {
        const host = row.querySelector('[data-csb-name="Node_item_icon"]');
        if (!host || !src) return;
        host.innerHTML = '<div class="csb-row-icon"' +
          ' style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + 'bg.png\')">' +
          '<img src="' + esc(src) + '" onerror="this.style.display=\'none\'">' +
          '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + '.png\')"></div></div>';
      }
      function fitCell(row, o) {
        const g = o.item;
        U.cellHide(row, HIDDEN_CELL_NODES);
        if (g.kind === 'recharge') {
          const bought = num(st.taskStats.recharge[String(g.id)]);
          cellIconOf(row, 'assets/newui/uiicon/miniicon/100011.png', 6);
          U.cellName(row, 'recharge', g.name, '#ffe27a');
          U.cellText(row, 'Label_disc', '¥' + g.price + ' · 首充赠 ' + fmt(g.first) + ' 元宝 · VIP+' + g.vip,
            DESC_STYLE);
          U.cellText(row, 'Label_title_xj', '现价:', PRICE_TITLE_STYLE);
          U.cellText(row, 'Label_discount_price', fmt(g.gold), PRICE_STYLE);
          U.cellButton(row, ['Button_buy'], bought ? '再次兑换' : '立即兑换');
          let btn = row.querySelector('[data-csb-name="Button_buy"]');
          if (btn) {
            btn.classList.add('csb-clickable'); btn.style.cursor = 'pointer';
            btn.onclick = () => {
              const r = K().recharge(st, g.id);
              if (r.ok) {
                ctx.onCultivate && ctx.onCultivate();
                toast(ctx, '兑换成功：元宝 +' + fmt(r.gold) + (r.first ? '（含首充赠送）' : '') + '　VIP经验 +' + r.vipExp);
                draw();
              } else toast(ctx, r.reason);
            };
          }
        } else {
          const info = K().shopGoodsOf(st, g.id);
          const item = PK().item(g.value);
          cellIconOf(row, item ? item.icon : 'assets/newui/uiicon/miniicon/100011.png',
            item ? Math.max(1, Math.min(13, num(item.color, 6))) : 6);
          U.cellName(row, 'recharge', g.name + (g.size > 1 ? ' ×' + g.size : ''), '#f4dfb6');
          U.cellText(row, 'Label_disc', g.costPrice ? '原价 ' + fmt(g.costPrice) + ' ' + info.currencyName
            : '限等级 ' + g.levelMin + '+', DESC_STYLE);
          U.cellText(row, 'Label_title_xj', '现价:', PRICE_TITLE_STYLE);
          U.cellText(row, 'Label_discount_price', fmt(g.price), PRICE_STYLE);
          U.cellButton(row, ['Button_buy'], '购 买');
          let btn = row.querySelector('[data-csb-name="Button_buy"]');
          if (btn) {
            btn.classList.add('csb-clickable'); btn.style.cursor = 'pointer';
            btn.onclick = () => {
              const r = K().buyShop(st, g.id, 1);
              if (r.ok) {
                ctx.onCultivate && ctx.onCultivate();
                toast(ctx, '购买 ' + g.name + '：' + r.awards.map(a => a.name + '×' + a.size).join('、') +
                  '　消耗 ' + r.cost.filter(c => c.size > 0).map(c => c.size + ' ' + K().shopGoodsOf(st, g.id).currencyName).join('、'));
                draw();
              } else toast(ctx, r.reason);
            };
          }
        }
      }
      draw();
      return scene;
    }
  });

  // 原版 NewFirstRechargePopup 三日首充弹窗
  async function openFirstRecharge(root, ctx) {
    const st = ctx.state || {};
    const scene = root.querySelector('.csb-scene') || root;
    const old = scene.querySelector('.ts-first-overlay');
    if (old) old.remove();
    const fq = K().firstRechargeState(st);
    const overlay = document.createElement('div');
    overlay.className = 'ts-first-overlay';
    overlay.innerHTML = '<div class="ts-first-pop"></div>';
    scene.appendChild(overlay);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
    const host = overlay.querySelector('.ts-first-pop');
    const textByPath = {};
    [1, 2, 3].forEach(d => {
      const s = !fq.paid ? '未开启' : fq.claimed[String(d)] ? '已领取' : d <= fq.day ? '可领取' : '未解锁';
      textByPath['Node/Panel_content/Button_day' + d + '/Text_button_day' + d] = '第' + d + '天 · ' + s;
    });
    await R.mount(host, 'firstRecharge/NewFirstRechargePopup', {
      textByPath,
      onClick: (n) => {
        if (n.name === 'Button_exit') { overlay.remove(); return; }
        const m = /^Button_day([123])$/.exec(n.name || '');
        if (m) {
          const r = K().claimFirstRecharge(st, Number(m[1]));
          if (r.ok) {
            ctx.onCultivate && ctx.onCultivate();
            toast(ctx, '领取首充第 ' + m[1] + ' 天：' + r.awards.map(a => a.name + '×' + a.size).join('、'));
            overlay.remove();
          } else toast(ctx, r.reason);
        } else if (n.name === 'Button_big' || n.path.indexOf('ProjectNode_recharge') >= 0) {
          const r = K().recharge(st, (C().recharge || [])[0] && C().recharge[0][0]);
          if (r.ok) {
            ctx.onCultivate && ctx.onCultivate();
            toast(ctx, '已完成首次兑换：元宝 +' + fmt(r.gold));
            openFirstRecharge(root, ctx);
          } else toast(ctx, r.reason);
        }
      }
    });
    const strip = document.createElement('div');
    strip.className = 'ts-first-days';
    strip.innerHTML = (C().firstRecharge || []).map(d => {
      const s = !fq.paid ? '待充值' : fq.claimed[String(d[0])] ? '已领取' : d[0] <= fq.day ? '可领取' : '未解锁';
      return '<div><b>第 ' + d[0] + ' 天 · ' + s + '</b><span>' +
        K().awardList(d[1]).map(a => a.name + '×' + a.size).join('　') + '</span></div>';
    }).join('');
    host.appendChild(strip);
  }
})();
