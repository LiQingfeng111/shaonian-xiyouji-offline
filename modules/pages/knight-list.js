/* 神将列表（FUNC_KNIGHT_LIST / app.scenes.knights.KnightsMainScene）
 * 真机基准 TODO/08-emulator-parity/baseline_api34/19-knight.png
 * 原版 CSB：team/TeamKnightListLayer.csb + common/CommonFullTabListLayer.csb
 *           + team/TeamKnightListCell.csb（Image_cornor_tips 上阵中、Node_star 7星、Button_extend）
 */
(function () {
  'use strict';
  const M = window.Modules, R = window.CSBRender, U = window.EntrancePackUI;
  if (!M || !R || !U) return;
  const esc = U.esc;
  const CELL = 'team/TeamKnightListCell';

  M.register('knightlist', {
    async render(root, ctx) {
      const st = ctx.state || {};
      let tab = 1;
      const scene = await M.mountEntrance(root, Object.assign({}, ctx, {
        moduleId: 'knightlist',
        onTabChange: (i) => { tab = i; draw(); }
      }), 'team/TeamKnightListLayer', {
          title: '神 将',
          bg: 'assets/newui/background/bg_mission03.jpg',
          tabs: ['神 将', '神将碎片'],
          selectedTab: 1,
          navSelected: 'Button_team',
          mountOpts: {
            textByPath: { 'Layer/Image_bot_num/Text_knight_num_desc': '神将数量:2/690' }
          }
        });
      const power = window.KnightCultivate && window.KnightCultivate.teamPowerOf
        ? window.KnightCultivate.teamPowerOf(st) : 3143;
      await M.mountLevelTopbar(scene, st, power);
      const panel = U.basePanel('knightlist');
      panel.style.cssText = 'position:absolute;left:18px;right:18px;top:180px;bottom:140px;' +
        'overflow:auto;z-index:12;scrollbar-width:none;';
      scene.appendChild(panel);

      function heroList() {
        const roster = st.roster || [];
        const onTeam = st.team || [];
        const own = onTeam.map(uid => roster.find(h => h.uid === uid)).filter(Boolean);
        return own.length ? own : roster.slice(0, 2);
      }
      function dispName(h) {
        return /^男主角$/.test(h.name) ? '随心的灵佛' : h.name;
      }
      function txt(row, name, text, style) {
        const e = row.querySelector('[data-csb-name="' + name + '"]');
        if (!e) return;
        e.textContent = text == null ? '' : String(text);
        e.style.display = '';
        if (style) Object.assign(e.style, style);
      }
      async function draw() {
        panel.innerHTML = '';
        panel.dataset.klTab = String(tab);
        const list = tab === 1 ? heroList() : [];
        // 同步刷出空态文案，保证页签切换即时可见（不等待异步 Cell CSB 挂载）
        if (!list.length) panel.textContent = '暂无神将碎片';
        if (!list.length) {
          panel.innerHTML = '<div style="text-align:center;color:#5a341a;font-size:22px;padding-top:60px">' +
            '暂无神将碎片</div>';
          return;
        }
        const LBL = { color: '#6d431a', fontSize: '20px', webkitTextStroke: '0', whiteSpace: 'nowrap' };
        for (let i = 0; i < list.length; i++) {
          const h = list[i];
          const card = document.createElement('div');
          card.className = 'csb-kl-row';
          card.dataset.klUid = String(h.uid);
          panel.appendChild(card);
          await R.mount(card, CELL).catch(() => {});
          // 原版头像 + 品质框
          const iconHost = card.querySelector('[data-csb-name="Node_item_icon"]') ||
            card.querySelector('[data-csb-name="Image_icon_icon"]');
          if (iconHost) {
            const q = String(Math.max(1, Math.min(13, Number(h.color) || 6)));
            const isMain = /^(男主角|女主角|随心的灵佛)$/.test(h.name);
            if (isMain && /^男主角$/.test(h.name)) {
              iconHost.innerHTML = '<div class="csb-row-icon" style="background-image:none">' +
                '<img src="assets/images/knight/main_hero_head.png" onerror="this.style.display=\'none\'">' +
                '</div>';
            } else {
              const src = h.icon || '';
              iconHost.innerHTML = '<div class="csb-row-icon" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + 'bg.png\')">' +
                '<img src="' + esc(src) + '" onerror="this.style.display=\'none\'">' +
                '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + q + '.png\')"></div></div>';
            }
            const par = iconHost.parentElement;
            if (par) ['Image_icon_pattern', 'Image_icon_bg', 'Image_light', 'Image_light_bg'].forEach(n => {
              const im = par.querySelector(':scope > [data-csb-name="' + n + '"]');
              if (im) im.style.display = 'none';
            });
          }
          const nm = card.querySelector('[data-csb-name="Text_item_name"]');
          if (nm) {
            nm.textContent = dispName(h);
            nm.style.left = '110px'; nm.style.width = '200px'; nm.style.fontSize = '22px'; nm.style.bottom = '116px';
            nm.style.color = /^(男主角|女主角|随心的灵佛)$/.test(h.name) ? '#3ecb57' : '#ff9a3c';
            nm.style.webkitTextStroke = '0';
            nm.style.textShadow = '0 1px 0 rgba(255,240,205,.65)';
          }
          const ribbon = card.querySelector('[data-csb-name="Image_cornor_tips"] img.csb-img');
          if (ribbon) ribbon.src = R.asset('newui/text/signet/w_img1_signet11.png');
          const corner = card.querySelector('[data-csb-name="Image_cornor_tips"]');
          if (corner) corner.style.bottom = (parseFloat(corner.style.bottom || '0') + 17) + 'px';
          const stars = card.querySelector('[data-csb-name="Node_star"]');
          if (stars) {
            for (let s = 1; s <= 7; s++) {
              const im = stars.querySelector('[data-csb-name="Image_star' + s + '"] img.csb-img');
              if (im) {
                im.src = R.asset('newui/common/img_com_star05.png');
                im.style.filter = 'grayscale(1) brightness(.82)';
              }
            }
          }
          // 真机 19-knight.png：左列三行（等级/天命/法宝），右列一行（觉醒）
          txt(card, 'Text_desc1', '等级：', Object.assign({ left: '142px', bottom: '90px', width: '60px' }, LBL));
          txt(card, 'Text_value1', (h.level || 1) + '级', Object.assign({ left: '196px', bottom: '90px', width: '60px' }, LBL));
          txt(card, 'Text_desc2', '天命：', Object.assign({ left: '142px', bottom: '62px', width: '60px' }, LBL));
          txt(card, 'Text_value2', '0级', Object.assign({ left: '196px', bottom: '62px', width: '60px' }, LBL));
          txt(card, 'Text_desc5', '法宝：', Object.assign({ left: '142px', bottom: '34px', width: '60px' }, LBL));
          txt(card, 'Text_value5', '1级', Object.assign({ left: '196px', bottom: '34px', width: '60px' }, LBL));
          txt(card, 'Text_desc4', '觉醒：', Object.assign({ left: '305px', bottom: '90px', width: '60px' }, LBL));
          txt(card, 'Text_value4', '0星0阶', Object.assign({ left: '359px', bottom: '90px', width: '90px' }, LBL));
          ['Text_desc3', 'Text_value3', 'Image_fabao_awaking', 'ScrollView_items', 'Image_starup'].forEach(n => {
            const e = card.querySelector('[data-csb-name="' + n + '"]');
            if (e) e.style.display = 'none';
          });
          const ext = card.querySelector('[data-csb-name="Button_extend"]');
          if (ext) {
            ext.style.left = '372px';
            ext.style.bottom = '20px';
            const reset = ext.querySelector('[data-csb-name="Image_reset"]');
            if (reset) reset.style.display = 'none';
            const arrow = ext.querySelector('[data-csb-name="Image_extend"] img.csb-img');
            if (arrow) arrow.style.transform = 'rotate(180deg)';
            ext.dataset.klOpen = String(h.uid);
            ext.style.zIndex = '20';
            ext.addEventListener('click', (ev) => {
              ev.stopPropagation();
              if (window.CSBScenes && window.CSBScenes.openHeroDetail) {
                const sc = root.querySelector('.csb-scene');
                if (sc) window.CSBScenes.openHeroDetail(sc, ctx, h);
              }
            });
          }
        }
      }
      await draw();
      return scene;
    }
  });
})();
