/* 帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿按原版 Lua 与配置表做实
 * 主 CSB + 原版 Cell CSB + SocialKernel 统一数值内核；真实点击、资源消耗、入账与存档。
 */
(function () {
  'use strict';
  const M = window.Modules, U = window.EntrancePackUI || {}, E = window.ENTRANCES || {};
  const K = () => window.SocialKernel;
  const C = () => window.SOCIAL_CONFIGS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d) => (v == null || v === '' ? (d || 0) : (Number(v) || 0));
  const fmt = (n) => String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const LBL = { color: '#6d431a', fontSize: '18px', webkitTextStroke: '0', whiteSpace: 'nowrap' };
  const LBL_LIGHT = { color: '#ffe6b0', fontSize: '17px', webkitTextStroke: '0', whiteSpace: 'nowrap' };

  function panelOf(scene, id, top, rect) {
    const panel = U.basePanel(id);
    const r = rect || {};
    panel.style.cssText = 'position:absolute;left:' + (r.left != null ? r.left : 14) + 'px;right:' +
      (r.right != null ? r.right : 14) + 'px;width:auto;top:' + (top || 224) + 'px;bottom:' +
      (r.bottom != null ? r.bottom : 140) + 'px;overflow:auto;z-index:12;';
    scene.appendChild(panel);
    return panel;
  }
  function hideNodes(scene, names) {
    names.forEach(n => scene.querySelectorAll('[data-csb-name="' + n + '"]').forEach(el => {
      el.style.display = 'none';
    }));
  }
  function bar(panel, id, tabs, active) {
    return '<div class="ts-bar"><span class="cl-filter" data-sys-actions></span>' +
      '<span class="cl-filter">' + tabs.map((t, i) =>
        '<button data-' + id + '-tab="' + (i + 1) + '"' + (active === i + 1 ? ' class="on"' : '') +
        '>' + t + '</button>').join('') + '</span>' +
      '<span class="cl-filter" data-sys-search></span></div>';
  }
  function bindTabs(panel, id, fn) {
    panel.querySelectorAll('[data-' + id + '-tab]').forEach(b =>
      b.addEventListener('click', () => fn(Number(b.getAttribute('data-' + id + '-tab')))));
  }
  function bust(ctx) {
    if (ctx.onCultivate) ctx.onCultivate();
    U.persist(ctx);
  }
  function register(id, def) { M.register(id, def); }

  // ---------- 帮派 ----------
  register('guild', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.guild || {};
      let tab = 1;
      const cache = new Map();
      const mountOpts = {
        textByPath: {}, hideByPath: [],
        hideText: ['Text_guild_name', 'Text_guild_level', 'Text_contribution', 'Text_exp']
      };
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'guild', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '帮派', tabs: ['帮 派', '祭 祀', '技 能'], selectedTab: 1,
        tabCfg: { step: 120, width: 120 }, navSelected: 'Button_guild', mountOpts,
        bg: 'assets/newui/background/bg_guild.jpg'
      });
      hideNodes(scene, ['UIButtton_redpacket']);
      const panel = panelOf(scene, 'guild', 224);

      function rows() {
        const g = st.social.guild, lv = K().guild.levelOf(g.exp);
        if (tab === 2) return (lv.fete || []).map((need, i) => ({
          kind: 'fete', idx: i, name: (lv.feteRewards[i] || []).filter(r => r[2])
            .map(r => K().nameOf(r[0], r[1]) + '×' + r[2]).join(' + ') || ('祭祀档位 ' + (i + 1)),
          sub: '帮派祭祀进度 ' + g.fete + '/' + need,
          reward: g.feteClaimed[String(i)] ? '已领取' : (g.fete >= need ? '可领取' : '未达成'),
          ok: !g.feteClaimed[String(i)] && g.fete >= need
        }));
        if (tab === 3) return (C().guild.skills || []).filter(s => s.guildLv <= lv.level).slice(0, 30).map(s => ({
          kind: 'skill', id: K().guild.skillKey(s), name: s.name + ' Lv.' + s.lv,
          sub: '帮派 Lv.' + s.guildLv + ' · 技能加成 ' + s.value + ' · 帮贡 ' + s.cost,
          reward: g.skills[K().guild.skillKey(s)] ? '已学习' : '学习',
          ok: !g.skills[K().guild.skillKey(s)] && g.contribution >= s.cost
        }));
        return (C().guild.activities || []).map(a => ({
          kind: 'act', id: a.id, name: a.describe || ('帮派活动 ' + a.id),
          sub: '帮派 Lv.' + a.guildLevel + ' 开放 · ' + a.day,
          reward: g.activityClaimed[String(a.id)] ? '已领取' : '可领取',
          ok: !g.activityClaimed[String(a.id)] && g.donated >= 1 && lv.level >= a.guildLevel
        }));
      }
      function draw() {
        const g = st.social.guild, lv = K().guild.levelOf(g.exp), list = rows();
        const fetes = C().guild.fete || [];
        const actions = g.name
          ? fetes.map(f => '<button data-g-donate="' + f.id + '">' + esc(f.name) +
              '（' + (f.priceType === 2 ? '元宝 ' : '银两 ') + fmt(f.priceSize) + ' → 祭祀+' + f.feteExp + '）</button>').join('')
          : '<button data-g-create>创建帮派「凌霄阁」（元宝 ' + fmt(num(C().guild.parameters.found_guild_gold, 50000)) + '）</button>';
        panel.innerHTML = U.headerHtml(ctx, info, (g.name ? '帮派「<b>' + esc(g.name) + '</b>」' : '尚未加入帮派') +
          '　Lv.<b>' + lv.level + '</b>（成员上限 ' + lv.number + '）　经验 <b>' + fmt(g.exp) + '/' + fmt(lv.exp || 0) + '</b>' +
          '　贡献 <b>' + fmt(g.contribution) + '</b>　祭祀 <b>' + fmt(g.fete) + '</b>　全队攻击 <b>+' + fmt(K().guild.skillEffect(st)) + '</b>') +
          bar(panel, 'guild', ['帮 派', '祭 祀', '技 能'], tab) +
          '<div class="csb-sys-hint">guild_info / guild_fete_info / guild_activity_info / guild_skill · GuildActivityTaskCell</div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((r, i) => U.originalRow(i, ' data-g-row="' + i + '"')).join('') + '</div>';
        bindTabs(panel, 'guild', (i) => { tab = i; draw(); });
        const actBox = panel.querySelector('[data-sys-actions]');
        actBox.innerHTML = actions;
        actBox.querySelector('[data-g-create]')?.addEventListener('click', () => {
          const r = K().guild.create(st, '凌霄阁');
          U.say(ctx, r.ok ? ('帮派「' + r.name + '」创建成功，消耗 ' + r.cost + ' 元宝') : r.reason);
          bust(ctx); draw();
        });
        actBox.querySelectorAll('[data-g-donate]').forEach(b => b.addEventListener('click', () => {
          const r = K().guild.donate(st, b.dataset.gDonate);
          U.say(ctx, r.ok ? (r.fete.name + '：祭祀+' + r.feteAdd + (r.crit ? ' 暴击!' : '') +
            ' 贡献+' + r.fete.perContribution + (r.levelUp ? ' 帮派升级 Lv.' + r.level : '')) : r.reason);
          bust(ctx); draw();
        }));
        panel.querySelectorAll('[data-g-row]').forEach(b => b.addEventListener('click', () => {
          const r = list[Number(b.dataset.gRow)];
          if (!r || !r.ok) return;
          const res = r.kind === 'fete' ? K().guild.feteClaim(st, r.idx)
            : r.kind === 'act' ? K().guild.activityClaim(st, r.id)
              : K().guild.learnSkill(st, r.id);
          U.say(ctx, res.ok ? (r.name + ' 已领取/学习') : res.reason);
          bust(ctx); draw();
        }));
        U.mountCellRows(panel, 'guild', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const r = o.item;
          U.cellIcon(row, 'assets/newui/uiicon/miniicon/100021.png', 6);
          U.cellName(row, 'guild', r.name, '#ffe08a');
          U.cellText(row, 'Text_award_txt', '奖励：', LBL);
          U.cellText(row, 'Text_res1', r.sub, Object.assign({ left: '215px', width: '240px' }, LBL));
          U.cellText(row, 'Text_progress', r.reward, Object.assign({ left: '470px', width: '130px' }, LBL));
          U.cellButton(row, ['Button_goto', 'Button_normal'], r.ok ? '领取' : r.reward);
          U.cellHide(row, ['Image_icon2', 'Image_icon3', 'Image_icon4', 'Text_res2', 'Text_res3', 'Text_res4',
            'Text_extra_exp', 'Text_progress_txt', 'Text_item_num', 'Image_need_icon', 'Image_once_icon']);
          const done = row.querySelector('[data-csb-name="Image_complete"]');
          if (done) done.style.display = r.ok ? 'none' : '';
          const notOpen = row.querySelector('[data-csb-name="Text_not_open"]');
          if (notOpen) { notOpen.textContent = r.ok ? '' : '未达成'; notOpen.style.display = r.ok ? 'none' : ''; }
        }, cache);
      }
      draw();
    }
  });

  // ---------- 家园 ----------
  register('homeland', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.homeland || {};
      let tab = 1;
      const cache = new Map();
      const boom = K().homeland.defs().reduce((s, d) =>
        s + num(K().homeland.rowOf(d.buildingId, K().homeland.stateOf(st, d.buildingId).lv).boom), 0);
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'homeland', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '家园',
        tabs: ['建 筑', '家 园 任 务'], selectedTab: 1,
        tabCfg: { step: 140, width: 140 }, navSelected: 'Button_homeland',
        mountOpts: {
          hideByPath: ['Node_top_other', 'Node_other_catch', 'Node_top_skill'],
          textByPath: {
            'Layer/Panel_top/Node_top_my/Text_num_my_boom': String(boom),
            'Layer/Panel_top/Node_top_my/Text_num_material1': String(num(st.social.res['35_12'])),
            'Layer/Panel_top/Node_top_my/Text_num_material2': String(num(st.social.res['35_11'])),
            'Layer/Panel_top/Node_top_my/Text_num_material3': String(num(st.social.res['35_36']))
          }
        }
      });
      hideNodes(scene, ['Button_visit_friend', 'Button_back_home', 'Button_other_addCount',
        'Button_close_friend', 'Button_add_fruit_count', 'Node_top_other', 'Node_other_catch', 'Node_top_skill']);
      const panel = panelOf(scene, 'homeland', 340, { bottom: 340 });

      function rows() {
        if (tab === 2) return (C().homeland.tasks || []).slice(0, 30).map(t => ({
          kind: 'task', id: t.id, name: t.name,
          sub: t.desc.replace('%d', String(t.taskValue)) + ' · 奖励 ' +
            t.rewards.filter(r => r[2]).map(r => K().nameOf(r[0], r[1]) + '×' + r[2]).join(' + '),
          ok: !st.social.homeland.tasksClaimed[String(t.id)] && st.social.homeland.harvests + st.social.homeland.upgrades >= t.taskValue,
          reward: st.social.homeland.tasksClaimed[String(t.id)] ? '已领取' : '领取'
        }));
        return K().homeland.defs().slice(0, 10).map(def => {
          const u = K().homeland.stateOf(st, def.buildingId), row = K().homeland.rowOf(def.buildingId, u.lv);
          const next = K().homeland.rowOf(def.buildingId, u.lv + 1);
          const cost = next && next.level > u.lv ? next.costs.filter(c => c[2]).map(c =>
            K().nameOf(c[0], c[1]) + '×' + c[2]).join(' + ') : '已满级';
          return { kind: 'building', id: def.buildingId, name: def.name,
            sub: 'Lv.' + u.lv + ' · 产出 ' + row.outputs.filter(o => o[2]).map(o => o[2] * u.lv).join(' / ') +
              ' · 升级 ' + cost,
            ok: u.got < u.lv, reward: u.got >= u.lv ? '已收获' : '收获' };
        });
      }
      function draw() {
        const h = st.social.homeland, list = rows();
        const res = Object.keys(st.social.res).filter(k => st.social.res[k] > 0)
          .map(k => K().nameOf(35, k.split('_')[1]) + '×' + fmt(st.social.res[k])).join('　');
        panel.innerHTML = U.headerHtml(ctx, info, '收获 <b>' + h.harvests + '</b>　升级 <b>' + h.upgrades +
          '</b>　奖励进度 <b>' + (h.harvests + h.upgrades) + '</b>　材料 ' + (res || '无')) +
          bar(panel, 'homeland', ['建 筑', '家 园 任 务'], tab) +
          '<div class="csb-sys-hint">home_building 425 行 / home_task 76 条 · HomelandAchieveListCell</div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((r, i) => U.originalRow(i, ' data-hm-row="' + i + '"')).join('') + '</div>';
        bindTabs(panel, 'homeland', (i) => { tab = i; draw(); });
        const actBox = panel.querySelector('[data-sys-actions]');
        actBox.innerHTML = '<button data-hm-all>一键收获</button>';
        actBox.querySelector('[data-hm-all]').addEventListener('click', () => {
          let n = 0;
          K().homeland.defs().forEach(d => { if (K().homeland.harvest(st, d.buildingId).ok) n++; });
          U.say(ctx, '收获 ' + n + ' 座建筑'); bust(ctx); draw();
        });
        panel.querySelectorAll('[data-hm-row]').forEach(b => b.addEventListener('click', () => {
          const r = list[Number(b.dataset.hmRow)];
          if (!r) return;
          const res = r.kind === 'task' ? K().homeland.taskClaim(st, r.id) : K().homeland.harvest(st, r.id);
          U.say(ctx, res.ok ? (r.name + ' ' + r.reward + '成功') : res.reason);
          bust(ctx); draw();
        }));
        panel.querySelectorAll('.csb-sys-original-row').forEach((card, i) => {
          const r = list[i]; if (r.kind !== 'building') return;
          const up = document.createElement('button');
          up.className = 'csb-row-extra-btn';
          up.dataset.hmUp = r.id;
          up.textContent = '升级';
          card.appendChild(up);
          up.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const res = K().homeland.upgrade(st, r.id);
            U.say(ctx, res.ok ? (r.name + ' 升至 Lv.' + res.level) : res.reason);
            bust(ctx); draw();
          });
        });
        U.mountCellRows(panel, 'homeland', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const r = o.item;
          U.cellText(row, 'Text_condition', r.name + '　' + r.sub,
            Object.assign({ left: '20px', width: '460px', bottom: '54px', color: '#ffe08a' }, LBL));
          U.cellText(row, 'Text_progress', r.reward, Object.assign({ left: '495px', width: '85px', whiteSpace: 'nowrap' }, LBL));
          U.cellButton(row, ['Button_getAward', 'Button_normal'], r.reward);
          const got = row.querySelector('[data-csb-name="Image_gotAward"]');
          if (got) got.style.display = r.ok ? 'none' : '';
          const btn = row.querySelector('[data-csb-name="Button_getAward"]');
          if (btn) btn.style.display = r.ok ? '' : 'none';
          U.cellHide(row, ['Text_progress_txt']);
        }, cache);
      }
      draw();
    }
  });

  // ---------- 仙灵 ----------
  register('soul', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.soul || {};
      let tab = 1, query = '', sel = 101, slot = 0;
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'soul', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '仙灵', tabs: ['仙 灵', '灵 修', '上 阵'], selectedTab: 1,
        tabCfg: { step: 120, width: 120 }, navSelected: 'Button_soul',
        mountOpts: { hideText: ['Text_title', 'Text_name'] }
      });
      const panel = panelOf(scene, 'soul', 224);

      function visible() {
        const team = st.social.soul.team;
        let list = C().soul.info.slice();
        if (tab === 2) list = list.filter(e => K().soul.unit(st, e.id).level > 1 || K().soul.unit(st, e.id).rank > 0);
        else if (tab === 3) list = list.filter(e => team.includes(String(e.id)));
        if (query) list = list.filter(e => e.name.includes(query));
        return list.slice(0, 60);
      }
      function detailHtml(e) {
        const u = K().soul.unit(st, e.id), max = K().soul.maxLevel(e.id);
        const exp = num(C().soul.lvup[e.lvupId + '_' + (u.level + 1)], 0);
        const step = (C().soul.rank || []).find(r => r.id === e.rankId && r.level === u.rank + 1);
        const attrs = K().soul.attrs(st, e.id).map(([t, v]) => (K().ATTR[t] || ('属性' + t)) + ' +' + v).join('　');
        return '<div class="cl-detail"><div class="cl-detail-h"><b>' + esc(e.name) + '</b><span>Lv.' + u.level +
          '/' + max + ' · 突破 ' + u.rank + ' · ' + esc(K().ATTR[e.attrs[0][0]] || '属性') +
          '</span></div><div class="cl-attrs">' + attrs + '</div><div class="cl-actions">' +
          '<button class="cl-act" data-s-lv>升级<em>银两 ' + fmt(Math.max(10, exp)) + '</em></button>' +
          '<button class="cl-act" data-s-rank>突破<em>' + (step ? ('Lv.' + step.lvupLevel + ' · 银两 ' + fmt(step.silver)) : '已满阶') + '</em></button>' +
          '<button data-s-equip>上阵至槽' + (slot + 1) + '</button></div></div>';
      }
      function draw() {
        const list = visible();
        if (!list.some(e => e.id === sel)) sel = list.length ? list[0].id : null;
        const e = C().soul.info.find(x => x.id === sel);
        const slots = st.social.soul.team.map((id, i) => {
          const s = C().soul.info.find(x => String(x.id) === String(id));
          return '<button class="cl-slot' + (i === slot ? ' on' : '') + '" data-s-slot="' + i + '">槽' + (i + 1) + ' <b>' +
            (s ? esc(s.name) : '空') + '</b></button>';
        }).join('');
        panel.innerHTML = U.headerHtml(ctx, info, '仙灵 <b>' + C().soul.info.length + '</b> 只　全队加成战力 <b>' +
          fmt(Math.round(K().soul.teamBonus(st).reduce((s, [t, v]) => s + v * 0.5, 0))) + '</b>') +
          '<div class="ts-bar"><span class="cl-slots">' + slots + '</span>' +
          '<span class="cl-filter">' + ['仙 灵', '灵 修', '上 阵'].map((t, i) =>
            '<button data-soul-tab="' + (i + 1) + '"' + (tab === i + 1 ? ' class="on"' : '') + '>' + t + '</button>').join('') +
          '</span><span><input data-s-q placeholder="搜索仙灵" value="' + esc(query) + '"></span></div>' +
          (e ? detailHtml(e) : '') +
          '<div class="csb-sys-grid row-mode">' + list.map((x, i) => U.originalRow(i, ' data-soul-id="' + x.id + '"')).join('') + '</div>';
        bindTabs(panel, 'soul', (i) => { tab = i; draw(); });
        panel.querySelectorAll('[data-s-slot]').forEach(b => b.addEventListener('click', () => { slot = Number(b.dataset.sSlot); draw(); }));
        const inp = panel.querySelector('[data-s-q]');
        inp.addEventListener('input', () => { query = inp.value.trim(); draw(); });
        panel.querySelector('[data-s-lv]')?.addEventListener('click', () => {
          const r = K().soul.levelUp(st, sel);
          U.say(ctx, r.ok ? (e.name + ' 升至 Lv.' + r.level) : r.reason); bust(ctx); draw();
        });
        panel.querySelector('[data-s-rank]')?.addEventListener('click', () => {
          const r = K().soul.rankUp(st, sel);
          U.say(ctx, r.ok ? (e.name + ' 突破至 ' + r.rank) : r.reason); bust(ctx); draw();
        });
        panel.querySelector('[data-s-equip]')?.addEventListener('click', () => {
          const r = K().soul.equip(st, sel, slot);
          U.say(ctx, r.ok ? (e.name + ' 上阵槽' + (slot + 1)) : r.reason); bust(ctx); draw();
        });
        panel.querySelectorAll('[data-soul-id]').forEach(b => b.addEventListener('click', () => {
          sel = Number(b.dataset.soulId); draw();
        }));
        U.mountCellRows(panel, 'soul', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const en = o.item, u = K().soul.unit(st, en.id);
          const icon = 'assets/icon/soul_head/' + en.resId + '.png';
          const q = Math.max(1, Math.min(13, num(en.color, 1)));
          const host = row.querySelector('[data-csb-name="Image_extend"]');
          if (host) {
            host.innerHTML = '<div class="csb-row-icon" style="width:80px;height:80px;' +
              'background-image:url(\'assets/newui/common/frame/img_frame_0' + q + 'bg.png\')">' +
              '<img src="' + esc(icon) + '" onerror="this.style.display=\'none\'">' +
              '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + '.png\')"></div></div>';
            host.style.left = '8px'; host.style.bottom = '12px'; host.style.width = '80px'; host.style.height = '80px';
          }
          U.cellHide(row, ['Image_reset']);
          U.cellText(row, 'Text_item_name', en.name, Object.assign({ left: '125px', bottom: '118px', width: '190px' }, LBL));
          U.cellText(row, 'Text_title_1', '等级：', Object.assign({ left: '125px', bottom: '90px', width: '60px' }, LBL));
          U.cellText(row, 'Text_value_1', 'Lv.' + u.level, Object.assign({ left: '185px', bottom: '90px', width: '90px' }, LBL));
          U.cellText(row, 'Text_title_2', '突破：', Object.assign({ left: '290px', bottom: '90px', width: '60px' }, LBL));
          U.cellText(row, 'Text_value_2', String(u.rank), Object.assign({ left: '350px', bottom: '90px', width: '80px' }, LBL));
          U.cellText(row, 'Text_equip_state', st.social.soul.team.includes(String(en.id)) ? '已上阵' : '',
            Object.assign({ left: '450px', bottom: '90px' }, LBL));
          U.cellHide(row, ['Text_title_3', 'Text_title_4', 'Text_title_5', 'Text_value_3', 'Text_value_4',
            'Text_value_5', 'Text_title_devour', 'Text_level_devour', 'Text_title_practice', 'Text_level_practice']);
        }, cache);
      }
      draw();
    }
  });

  // ---------- 头衔 ----------
  register('title', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.title || {};
      let tab = 1;
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'title', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '头衔', tabs: ['头 衔', '目 标'], selectedTab: 1,
        tabCfg: { step: 140, width: 140 }, navSelected: 'Button_title',
        mountOpts: { hideText: ['Text_title', 'Text_progress_title'] }
      });
      const panel = panelOf(scene, 'title', 224);
      function draw() {
        const cur = K().title.entry(st.social.title.level), chk = K().title.canUpgrade(st);
        const list = tab === 2 ? (C().title.tasks || []) : (C().title.info || []);
        panel.innerHTML = U.headerHtml(ctx, info, '当前头衔 <b>' + esc(cur ? cur.name : '无') +
          '</b>　进阶战力 <b>' + fmt(Math.round(K().title.powerOf(st))) + '</b>　目标点 <b>' +
          fmt(st.taskStats && st.taskStats.points) + '</b>') +
          bar(panel, 'title', ['头 衔', '目 标'], tab) +
          '<div class="csb-sys-hint">title_info 40 级 / title_task_info 44 项目标 · TitleTargetCellNode</div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((t, i) =>
            U.originalRow(i, ' data-t-id="' + t.id + '"' + (tab === 1 && t.id === st.social.title.level ? ' equipped' : ''))).join('') + '</div>';
        bindTabs(panel, 'title', (i) => { tab = i; draw(); });
        const actBox = panel.querySelector('[data-sys-actions]');
        actBox.innerHTML = '<button data-t-up>' + (chk.ok ? '进阶头衔：' + esc(chk.next.name) : esc(chk.reason || '已满级')) + '</button>';
        actBox.querySelector('[data-t-up]').addEventListener('click', () => {
          const r = K().title.upgrade(st);
          U.say(ctx, r.ok ? ('进阶头衔「' + r.title.name + '」，全队属性提升') : r.reason);
          bust(ctx); draw();
        });
        panel.querySelectorAll('[data-t-id]').forEach(b => b.addEventListener('click', () => {
          if (tab !== 1) return;
          const t = K().title.entry(b.dataset.tId);
          if (!t || t.id > st.social.title.level + 1) return;
          const r = K().title.upgrade(st);
          U.say(ctx, r.ok ? ('进阶头衔「' + r.title.name + '」') : r.reason);
          bust(ctx); draw();
        }));
        U.mountCellRows(panel, 'title', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const t = o.item;
          if (tab === 2) {
            U.cellText(row, 'Text_title', t.labelName || ('目标 ' + t.id), Object.assign({ left: '120px', width: '280px' }, LBL));
            U.cellText(row, 'Text_progress', '周任务 · 类型 ' + t.requireType, Object.assign({ left: '410px', width: '190px' }, LBL));
            U.cellHide(row, ['Text_reward_title', 'Text_reward_1', 'Text_week_progress_title', 'Text_week_progress', 'Image_reward_icon_1', 'Image_reward_icon_2']);
          } else {
            const attrs = (t.attrs || []).filter(([ty, v]) => ty && v)
              .map(([ty, v]) => (K().ATTR[ty] || ('属性' + ty)) + ' +' + v).join('　');
            U.cellText(row, 'Text_title', t.name + (t.id === st.social.title.level ? ' · 当前' : ''), '#ffe08a');
            U.cellText(row, 'Text_progress_title', '解锁条件：', Object.assign({ left: '120px', width: '110px' }, LBL));
            U.cellText(row, 'Text_progress', '战力 ≥ ' + fmt(t.needPower) + (t.costTaskPoint ? ' · 目标点 ' + t.costTaskPoint : ''),
              Object.assign({ left: '230px', width: '260px' }, LBL));
            U.cellText(row, 'Text_reward_title', '属性：', Object.assign({ left: '120px', width: '70px' }, LBL));
            U.cellText(row, 'Text_reward_1', attrs, Object.assign({ left: '190px', width: '410px', fontSize: '15px' }, LBL));
            U.cellHide(row, ['Text_reward_2', 'Image_reward_icon_1', 'Image_reward_icon_2',
              'Text_week_progress_title', 'Text_week_progress']);
            const notOpen = row.querySelector('[data-csb-name="Text_not_open"]');
            if (notOpen) { notOpen.textContent = t.id <= st.social.title.level ? '' : '未解锁'; notOpen.style.display = t.id <= st.social.title.level ? 'none' : ''; }
            const getBtn = row.querySelector('[data-csb-name="ProjectNode_get"]');
            if (getBtn) getBtn.style.display = t.id <= st.social.title.level + 1 ? '' : 'none';
          }
        }, cache);
      }
      draw();
    }
  });

  // ---------- 西游真经（月光宝盒） ----------
  register('moon', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.moon || {};
      const chs = C().moon.chapters || [];
      let tab = 1, tier = 'copper';
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'moon', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '西游真经', tabs: ['真 经', '宝 箱'], selectedTab: 1,
        tabCfg: { step: 140, width: 140 }, navSelected: 'Button_moon',
        mountOpts: { hideByPath: ['Text_clear', 'Text_closed', 'Panel_limit_con'], hideText: ['Text_title'] }
      });
      const panel = panelOf(scene, 'moon', 260, { left: 60, right: 60, bottom: 280 });
      function rows() {
        const stars = K().moon.stars(st);
        const cur = Math.max(0, chs.findIndex(c => c.id === st.chapter));
        return chs.map((c, i) => ({ c, i, b: K().moon.boxState(st, c.id, tier) }))
          .filter(x => Math.abs(x.i - cur) <= 2 || x.b.can || x.b.claimed)
          .slice(0, 12);
      }
      function draw() {
        const stars = K().moon.stars(st), list = rows();
        panel.innerHTML = U.headerHtml(ctx, info, '累计星数 <b>' + stars + '</b>　当前进度 第 ' +
          (chs.findIndex(c => c.id === st.chapter) + 1) + ' 章　' +
          ({ copper: '铜宝箱', silver: '银宝箱', gold: '金宝箱' }[tier])) +
          bar(panel, 'moon', ['真 经', '宝 箱'], tab) +
          '<div class="csb-sys-hint">story_chapter 730 章 · 铜/银/金宝箱星数门槛与掉落 · UserBiblePageCell</div>' +
          '<div class="csb-sys-grid page-mode">' + list.map((x, i) =>
            U.originalRow(i, ' data-moon="' + x.c.id + '"', 'page-cell')).join('') + '</div>';
        bindTabs(panel, 'moon', (i) => { tab = i; draw(); });
        const actBox = panel.querySelector('[data-sys-actions]');
        actBox.innerHTML = ['copper', 'silver', 'gold'].map(t =>
          '<button data-m-tier="' + t + '">' + ({ copper: '铜', silver: '银', gold: '金' }[t]) + '宝箱</button>').join('');
        actBox.querySelectorAll('[data-m-tier]').forEach(b => {
          b.classList.toggle('on', b.dataset.mTier === tier);
          b.addEventListener('click', () => { tier = b.dataset.mTier; draw(); });
        });
        panel.querySelectorAll('[data-moon]').forEach(b => b.addEventListener('click', () => {
          const x = list.find(r => r.c.id === Number(b.dataset.moon));
          if (!x) return;
          const r = K().moon.claimBox(st, x.c.id, tier);
          U.say(ctx, r.ok ? ('领取第' + (x.i + 1) + '章 ' + x.b.label + '：' +
            r.awards.map(a => a.name + '×' + a.size).join(' + ')) : r.reason);
          bust(ctx); draw();
        }));
        U.mountCellRows(panel, 'moon', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const x = o.item, c = x.c, b = x.b;
          const ic = row.querySelector('[data-csb-name="Image_icon"]');
          if (ic) {
            ic.style.left = '6px'; ic.style.bottom = '26px'; ic.style.width = '120px'; ic.style.height = '120px';
            const img = ic.querySelector('img.csb-img');
            if (img) { img.src = 'assets/newui/uiicon/miniicon/100021.png'; img.style.objectFit = 'contain'; }
          }
          U.cellText(row, 'Text_name', '第' + (x.i + 1) + '章 ' + c.name,
            Object.assign({ left: '2px', bottom: '6px', width: '128px', fontSize: '12px', textAlign: 'center',
              color: b.can ? '#ffe08a' : '#d8c79e' }, LBL));
          U.cellHide(row, ['Panel_front', 'Image_light', 'Image_light_bg']);
          const badge = document.createElement('button');
          badge.className = 'csb-row-extra-btn moon-btn';
          badge.style.cssText = 'position:absolute;left:2px;bottom:24px;width:128px;padding:1px 0;font-size:11px;';
          badge.textContent = b.claimed ? '已领取' : (b.can ? '领取' + b.label : b.need + ' 星');
          row.appendChild(badge);
        }, cache);
      }
      draw();
    }
  });

  // ---------- 三界逐鹿 ----------
  register('threegroup', {
    async render(root, ctx) {
      const st = ctx.state || {};
      K().ensure(st);
      const info = E.threegroup || {};
      let tab = 1;
      const cache = new Map();
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'threegroup', onTabChange: (i) => { tab = i; draw(); }
      }), info.csb || '', {
        title: info.label || '三界逐鹿', tabs: ['任 务', '排 名', '阵 营'], selectedTab: 1,
        tabCfg: { step: 120, width: 120 }, navSelected: 'Button_threegroup',
        mountOpts: { hideText: ['txt_sys_title_threegroup'] }
      });
      const panel = panelOf(scene, 'threegroup', 380);
      function rows() {
        const t = st.social.threegroup;
        if (tab === 2) return (C().threegroup.ranks || []).filter(r => r.type === 1).map(r => ({
          rank: r, name: '第 ' + r.minRank + (r.maxRank > r.minRank ? '-' + r.maxRank : '') + ' 名',
          sub: '奖励：' + (r.rewards[1][2] ? '三界令×' + r.rewards[1][2] : '') +
            (r.rewards[2][2] ? ' 银两×' + r.rewards[2][2] : ''),
          ok: !t.rankClaimed[String(r.id)] && t.score >= r.minRank,
          reward: t.rankClaimed[String(r.id)] ? '已领取' : '领取'
        }));
        if (tab === 3) return (C().threegroup.groups || []).map(g => ({
          group: g, name: g.name + ' · ' + g.dailyTask,
          sub: g.slogan + ' · 守军战力 ' + fmt(K().threegroup.opponentPower(g.group)),
          ok: true, reward: '挑战'
        }));
        return (C().threegroup.tasks || []).slice(0, 24).map(tk => ({
          task: tk, name: tk.desc.replace('%d', String(tk.value)),
          sub: '积分门槛 ' + tk.scoreLimit + ' · 奖励 ' + tk.rewards.filter(r => r[2]).map(r => r[2]).join(' / '),
          ok: !t.taskClaimed[String(tk.id)] && t.score >= tk.scoreLimit,
          reward: t.taskClaimed[String(tk.id)] ? '已领取' : '领取'
        }));
      }
      function draw() {
        const t = st.social.threegroup, list = rows();
        const groups = C().threegroup.groups || [];
        panel.innerHTML = U.headerHtml(ctx, info, '行动力 <b>' + t.mobility + '</b>　今日挑战 <b>' +
          t.attackCount + '/' + K().threegroup.maxAttacks() + '</b>　积分 <b>' + fmt(t.score) +
          '</b>　胜场 <b>' + t.wins + '</b>　基地 Lv.' + t.mainLv) +
          bar(panel, 'threegroup', ['任 务', '排 名', '阵 营'], tab) +
          '<div class="csb-sys-hint">threegroup_group_info / task_info / rank_info / parameter_info · ThreeGroupRankScoreCell</div>' +
          '<div class="csb-sys-grid row-mode">' + list.map((r, i) =>
            U.originalRow(i, ' data-tg-row="' + i + '"')).join('') + '</div>';
        bindTabs(panel, 'threegroup', (i) => { tab = i; draw(); });
        const actBox = panel.querySelector('[data-sys-actions]');
        actBox.innerHTML = groups.map(g => '<button data-tg-ch="' + g.group + '">挑战' + esc(g.name) +
          '（行动力 ' + K().threegroup.cost() + '）</button>').join('');
        actBox.querySelectorAll('[data-tg-ch]').forEach(b => b.addEventListener('click', () => {
          const r = K().threegroup.challenge(st, b.dataset.tgCh);
          if (!r.ok) U.say(ctx, r.reason);
          else if (r.win) U.say(ctx, '击败' + r.group.name + '，积分 +' + r.score +
            '，获得 ' + r.awards.map(a => a.name + '×' + a.size).join(' + '));
          else U.say(ctx, '不敌' + r.group.name + '（需战力 ' + fmt(r.needPower) + '，当前 ' + fmt(r.power) + '）');
          bust(ctx); draw();
        }));
        panel.querySelectorAll('[data-tg-row]').forEach(b => b.addEventListener('click', () => {
          const r = list[Number(b.dataset.tgRow)]; if (!r) return;
          if (r.task) {
            const res = K().threegroup.taskClaim(st, r.task.id);
            U.say(ctx, res.ok ? ('领取任务奖励 ' + res.awards.map(a => a.name + '×' + a.size).join(' + ')) : res.reason);
          } else if (r.rank) {
            if (!r.ok) { U.say(ctx, '积分或次数不足'); return; }
            st.social.threegroup.rankClaimed[String(r.rank.id)] = true;
            const awards = K().awardTriplets(st, [r.rank.rewards[1], r.rank.rewards[2]], 'tg_rank_' + r.rank.id);
            U.say(ctx, '领取排名奖励 ' + awards.map(a => a.name + '×' + a.size).join(' + '));
          } else if (r.group) {
            const res = K().threegroup.challenge(st, r.group.group);
            U.say(ctx, res.ok ? (res.win ? ('击败' + r.group.name + ' 积分+' + res.score) : ('不敌' + r.group.name)) : res.reason);
          }
          bust(ctx); draw();
        }));
        U.mountCellRows(panel, 'threegroup', list.map((x, i) => ({ idx: i, item: x })), (row, o) => {
          const r = o.item;
          U.cellText(row, 'BitmapFontLabel_rank', String(o.idx + 1), { color: '#ffe27a', fontSize: '26px' });
          U.cellText(row, 'txt_name', r.name, Object.assign({ left: '100px', width: '280px' }, LBL_LIGHT));
          U.cellText(row, 'txt_title_process', '说明', Object.assign({ left: '100px', width: '70px', bottom: '40px' }, LBL_LIGHT));
          U.cellText(row, 'txt_process', r.sub, Object.assign({ left: '170px', width: '390px', bottom: '40px', fontSize: '15px' }, LBL_LIGHT));
          U.cellText(row, 'txt_title_power', '状态', Object.assign({ left: '470px', width: '70px' }, LBL_LIGHT));
          U.cellText(row, 'txt_power', r.reward, Object.assign({ left: '540px', width: '80px' }, LBL_LIGHT));
          const btn = row.querySelector('[data-csb-name="Button_show_formation"]');
          const bt = btn && btn.querySelector('.csb-text');
          if (bt) bt.textContent = r.reward;
          U.cellHide(row, ['Image_self', 'Image_self_bg', 'Image_empty', 'txt_server']);
        }, cache);
      }
      draw();
    }
  });
})();
