/* 神兽 / 法术 / 神符 / 宝物按原版 Lua 与配置表做实
 * 原版主 CSB + 原版 Cell；等级/进阶/附灵/精炼消耗、装备槽位与全队属性加成联动阵容战力。
 */
(function () {
  'use strict';
  const M = window.Modules, U = window.EntrancePackUI || {}, E = window.ENTRANCES || {};
  const K = () => window.CollectKernel;
  const C = () => window.COLLECT_CONFIGS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const fmt = (n) => String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const ATTR_NAME = { 1: '生命', 6: '攻击', 7: '防御', 8: '生命%', 13: '攻击%', 14: '防御%', 15: '伤害', 16: '免伤' };
  // LangTemplate / PetPackMainLayer.luac:_initTabView / MagicPackMainLayer / RunePackMainLayer / TreasureListLayer
  const TABS = {
    pet: ['神 兽', '神兽碎片', '图 鉴'],
    magic: ['法 术', '法术碎片'],
    rune: ['神 符', '神符碎片', '图 鉴'],
    treasure: ['宝 物']
  };
  const FILTERS = [['all', '全部'], ['equipped', '已装备'], ['red', '红色'], ['orange', '橙色'], ['gold', '金色']];
  const ACTIONS = { pet: ['levelUp', 'rankUp', 'boost'], magic: ['levelUp', 'rankUp'],
    rune: ['levelUp', 'rankUp'], treasure: ['levelUp', 'rankUp'] };

  ['pet', 'magic', 'rune', 'treasure'].forEach(type => {
    M.register(type, {
      async render(root, ctx) {
        const st = ctx.state || {};
        K().ensure(st);
        const info = E[type] || {};
        let tab = 1, filter = 'all', query = '', sel = null, slot = 0;
        const cache = new Map();
        const TEXT_PATH = {
          pet: 'Layer/Image_bot_num/Text_pet_num_title',
          magic: 'Layer/Image_bot_num/Text_magic_num_title',
          rune: 'Layer/Image_bot_num/Text_rune_num_title',
          treasure: 'Layer/Image_bot_bg/Text_list_num'
        };
        const mountOpts = {
          textByPath: { [TEXT_PATH[type]]: (info.label || K().LABEL[type].name) + ' ' + K().listOf(type).length + '/100' },
          hideByPath: type === 'treasure' ? [] : ['Layer/Button_handbook', 'Layer/Node_handbook/Button_handbook']
        };
        const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
          moduleId: type,
          onTabChange: (i) => { tab = i; filter = 'all'; draw(); }
        }), info.csb || '', {
          title: info.label || K().LABEL[type].name,
          tabs: TABS[type], selectedTab: 1,
          tabCfg: type === 'treasure' ? null : { step: 120, width: 120 },
          navSelected: 'Button_' + type,
          mountOpts
        });
        const panel = U.basePanel(type);
        panel.style.cssText = 'position:absolute;left:14px;right:14px;top:224px;bottom:140px;overflow:auto;z-index:12;';
        scene.appendChild(panel);
        if (type === 'treasure') {
          const pw = window.KnightCultivate && window.KnightCultivate.teamPowerOf
            ? window.KnightCultivate.teamPowerOf(st) : 3143;
          await M.mountLevelTopbar(scene, st, pw);
        }

        function equippedIds() {
          return (st.collect.equip[type] || []).filter(Boolean).map(String);
        }
        function visible() {
          const eq = equippedIds();
          // 真机 20-treasure.png 新服尚无宝物：只显示实际拥有的宝物，不裸露全量配置表
          if (type === 'treasure') {
            const owned = new Set(Object.keys(st.collect.items || {})
              .filter(k => k.indexOf('treasure:') === 0).map(k => Number(k.slice(9))));
            return K().listOf(type).slice().filter(x => owned.has(Number(x.id))).slice(0, 100);
          }
          let list = K().listOf(type).slice();
          // 原版页签：碎片页仅显示可升阶/已获碎片条目，图鉴页显示全部并按品质排序
          if (tab === 2) list = list.filter(x => num(x.color) >= 5 || eq.includes(String(x.id)));
          else if (tab === 3) list = list.sort((a, b) => num(b.color) - num(a.color));
          if (filter === 'equipped') list = list.filter(x => eq.includes(String(x.id)));
          else if (filter === 'red') list = list.filter(x => num(x.color) >= 8);
          else if (filter === 'orange') list = list.filter(x => num(x.color) === 7);
          else if (filter === 'gold') list = list.filter(x => num(x.color) === 6);
          if (query) list = list.filter(x => x.name.includes(query));
          return list.slice(0, 100);
        }
        function attrsText(a) {
          const parts = [];
          if (a.atk) parts.push('攻击 +' + fmt(a.atk));
          if (a.def) parts.push('防御 +' + fmt(a.def));
          if (a.hp) parts.push('生命 +' + fmt(a.hp));
          if (a.atkPer) parts.push('攻击 +' + a.atkPer / 10 + '%');
          if (a.defPer) parts.push('防御 +' + a.defPer / 10 + '%');
          if (a.hpPer) parts.push('生命 +' + a.hpPer / 10 + '%');
          (a.other || []).forEach(([t, v]) => parts.push((ATTR_NAME[t] || ('属性' + t)) + ' +' + v));
          return parts.join('　') || '无加成';
        }
        function draw() {
          const list = visible();
          if (type === 'treasure') {
            const bot = scene.querySelector('[data-csb-name="Image_bot_bg"]');
            if (bot) bot.style.display = list.length ? '' : 'none';
            if (!list.length) {
              panel.style.display = 'none';
              let empty = scene.querySelector('.csb-treasure-empty');
              if (!empty) {
                empty = document.createElement('div');
                empty.className = 'csb-treasure-empty';
                empty.innerHTML = '<img src="assets/images/treasure_empty.png" alt="少年，您还没有任何宝物哦！">';
                scene.appendChild(empty);
              }
              return;
            }
            panel.style.display = '';
            const oldEmpty = scene.querySelector('.csb-treasure-empty');
            if (oldEmpty) oldEmpty.remove();
          }
          if (!sel || !list.some(x => x.id === sel)) sel = list.length ? list[0].id : null;
          const bonus = K().teamBonus(st);
          const eq = st.collect.equip[type] || [];
          const slotHtml = eq.map((id, i) => {
            const e = id ? K().entryOf(type, id) : null;
            return '<button class="cl-slot' + (i === slot ? ' on' : '') + '" data-cl-slot="' + i + '">' +
              '槽' + (i + 1) + ' <b>' + (e ? esc(e.name) : '空') + '</b></button>';
          }).join('');
          const selEntry = sel ? K().entryOf(type, sel) : null;
          const selUnit = sel ? K().unitOf(st, type, sel) : null;
          const selAttrs = sel ? K().attrsOf(type, sel, st) : null;
          const actionHtml = sel ? ACTIONS[type].map(act => {
            const c = K().costOf(st, type, sel, act);
            const chk = K().canDo(st, type, sel, act);
            return '<button class="cl-act" data-cl-act="' + act + '" title="' + esc(c.detail || c.reason) + '"' +
              (c.ok && chk.ok ? '' : ' data-disabled="1"') + '>' +
              K().LABEL[type][act] + '<em>' + esc(c.detail || c.reason) + '</em></button>';
          }).join('') : '';
          const detail = selEntry ? '<div class="cl-detail">' +
            '<div class="cl-detail-h"><b>' + esc(selEntry.name) + '</b><span>Lv.' + selUnit.level +
            ' · ' + K().LABEL[type].rank + selUnit.rank + (type === 'pet' ? ' · 附灵' + selUnit.boost : '') +
            ' · 战力 ' + fmt(K().powerOf(selAttrs)) + '</span></div>' +
            '<div class="cl-attrs">' + attrsText(selAttrs) + '</div>' +
            '<div class="cl-actions">' + actionHtml +
            '<button data-cl-equip>' + (eq.includes(sel) ? '卸 下' : '装 备 至 槽' + (slot + 1)) + '</button></div></div>' : '';
          panel.innerHTML = U.headerHtml(ctx, { label: info.label || K().LABEL[type].name },
            '银两 <b>' + fmt(st.silver) + '</b>　元宝 <b>' + fmt(st.gold) + '</b>　全队加成战力 <b>' +
            fmt(K().powerOf(bonus)) + '</b>') +
            '<div class="ts-bar"><span class="cl-slots">' + slotHtml + '</span>' +
            '<span class="cl-filter">' + FILTERS.map(([k, label]) =>
              '<button data-cl-filter="' + k + '"' + (filter === k ? ' class="on"' : '') + '>' + label + '</button>').join('') +
            '<button data-cl-book>图鉴</button><input data-cl-q placeholder="搜索名称" value="' + esc(query) + '"></span></div>' +
            detail +
            '<div class="csb-sys-grid row-mode">' + list.map((x, i) =>
              U.originalRow(i, ' data-cl-id="' + x.id + '"', x.id === sel ? ' equipped' : '')).join('') +
            '</div>';
          panel.querySelectorAll('[data-cl-slot]').forEach(el => el.addEventListener('click', () => {
            slot = Number(el.dataset.clSlot); draw();
          }));
          panel.querySelectorAll('[data-cl-filter]').forEach(el => el.addEventListener('click', () => {
            filter = el.dataset.clFilter; draw();
          }));
          const inp = panel.querySelector('[data-cl-q]');
          if (inp) inp.addEventListener('input', () => { query = inp.value.trim(); draw(); });
          const bookBtn = panel.querySelector('[data-cl-book]');
          if (bookBtn) bookBtn.addEventListener('click', () => ctx.onAction && ctx.onAction('handbook'));
          const eqBtn = panel.querySelector('[data-cl-equip]');
          if (eqBtn) eqBtn.addEventListener('click', () => {
            if (eq.includes(sel)) K().unequip(st, type, eq.indexOf(sel));
            else K().equip(st, type, sel, slot);
            ctx.onCultivate && ctx.onCultivate();
            ctx.toast && ctx.toast('已更新装备：' + (K().entryOf(type, sel) || {}).name);
            draw();
          });
          panel.querySelectorAll('[data-cl-act]').forEach(el => el.addEventListener('click', () => {
            const act = el.dataset.clAct;
            const r = K().doAction(st, type, sel, act, true);
            if (r.ok) {
              ctx.onCultivate && ctx.onCultivate();
              ctx.toast && ctx.toast(K().LABEL[type][act] + '成功：' + (K().entryOf(type, sel) || {}).name +
                ' 战力 +' + r.power + '　消耗 ' + r.detail);
              draw();
            } else ctx.toast && ctx.toast(r.reason);
          }));
          U.mountCellRows(panel, type, list.map((x, i) => ({ idx: i, item: x })), fitRow, cache);
        }
        function cellIconOf(row, src, color) {
          const host = row.querySelector('[data-csb-name="Node_item_icon"]');
          if (!host || !src) return;
          const q = Math.max(1, Math.min(13, num(color, 6)));
          host.innerHTML = '<div class="csb-row-icon"' +
            ' style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + 'bg.png\')">' +
            '<img src="' + esc(src) + '" onerror="this.style.display=\'none\'">' +
            '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + '.png\')"></div></div>';
        }
        function fitRow(row, o) {
          const e = o.item, u = K().unitOf(st, type, e.id), a = K().attrsOf(type, e.id, st);
          cellIconOf(row, e.icon, e.color);
          U.cellName(row, type, e.name, '#6d431a');
          const nm = row.querySelector('[data-csb-name="Text_item_name"]');
          if (nm) { nm.style.bottom = '118px'; nm.style.webkitTextStroke = '0'; }
          U.cellHide(row, ['Text_title_level', 'Text_swallow_title', 'Text_swallow_level',
            'Text_title_addition', 'Text_addition', 'Text_smelt_title', 'Text_smelt_value', 'Node_rank_flag',
            'Text_title_rank', 'Text_rank', 'Image_upgrade_bg', 'Image_awaken_bg', 'Node_total_exp', 'Text_equip_owner']);
          const signet = row.querySelector('[data-csb-name="Image_signet_use"]');
          if (signet) signet.style.display = 'none';
          if (type !== 'treasure') {
            U.cellText(row, 'Text_level', 'Lv.' + u.level + ' · 战力 ' + fmt(K().powerOf(a)),
              { left: '135px', bottom: '70px', width: '320px', height: '26px', whiteSpace: 'nowrap',
                color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
          } else {
            U.cellText(row, 'Text_attr_type1', '战力', { left: '134px', bottom: '88px', width: '46px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
            U.cellText(row, 'Text_attr_value1', fmt(K().powerOf(a)), { left: '180px', bottom: '88px', width: '90px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
            U.cellText(row, 'Text_attr_type2', '强化', { left: '134px', bottom: '63px', width: '46px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
            U.cellText(row, 'Text_attr_value2', 'Lv.' + u.level, { left: '180px', bottom: '63px', width: '90px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
            U.cellText(row, 'Text_attr_type3', '精炼', { left: '134px', bottom: '38px', width: '46px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
            U.cellText(row, 'Text_attr_value3', String(u.refine), { left: '180px', bottom: '38px', width: '90px',
              color: '#6d431a', fontSize: '16px', webkitTextStroke: '0' });
          }
          const card = row.closest('.csb-sys-original-row');
          if (card) {
            card.style.cursor = 'pointer';
            card.onclick = () => { sel = e.id; draw(); };
          }
        }
        draw();
        return scene;
      }
    });
  });
})();
