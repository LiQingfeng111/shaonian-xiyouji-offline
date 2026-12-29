/* 少年西游记 · 8.8.01 全量离线单机版
 * 素材与配置来自 Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk / assets/package.was
 * 资源链路：knight_rank_info.res_id -> character_performance.icon_id -> icon/knight/<icon_id>.png
 * 纯离线运行，无 SDK、无网络请求，存档在 localStorage。
 */
(function () {
  'use strict';
  const D = window.GAME_DATA;
  const H = window.HANDBOOK_DATA || [];
  const SAVE_KEY = 'shaonian_xiyouji_offline_v881';
  const DATA_VERSION = 2;
  const SKILL_NAMES = Object.values(D.skills || {}).filter(n => typeof n === 'string' && n.length >= 2);
  const QUALITY_NAME = { 1: '白', 2: '灵', 3: '玄', 4: '金', 5: '红', 6: '金身', 7: '金身', 8: '圣', 9: '神' };
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STAGE_FIELDS = D.stage_fields;

  function stageObj(row) {
    const o = {};
    for (let i = 0; i < STAGE_FIELDS.length; i++) o[STAGE_FIELDS[i]] = row[i];
    o.icon = 'assets/icon/knight/' + (o.icon_id || '1001') + '.png';
    // 原版 Path.getKnightPic / TypeConverter._temp.pic 严格全身立绘链路
    o.fullpic = (D.perf[String(o.res_id)] || {}).fullpic || '';
    return o;
  }

  function fitStage() {
    const k = Math.min(window.innerWidth / 640, window.innerHeight / 1138);
    const st = $('#stage');
    // 用 zoom 按最终尺寸重新布局与栅格化，避免 transform:scale 对 640x1138 合成层做二次采样而整体发糊
    if (window.CSS && CSS.supports && CSS.supports('zoom', String(k))) {
      st.style.zoom = String(k);
      st.style.transform = '';
    } else {
      st.style.zoom = '';
      st.style.transform = 'scale(' + k + ')';
    }
    // 原版资源按 640x960 下发的低分辨率贴图在非 1:1 缩放时会二次采样发糊，
    // 用轻度 unsharp 卷积恢复缩放后的边缘锐度
    st.classList.toggle('stage-sharpen', Math.abs(k - 1) > 0.01);
  }
  window.addEventListener('resize', fitStage);
  fitStage();

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    // 原版 CommonPopup.luac:102：Sequence(PopupAction.tipAction(), RemoveSelf, CallFunc)
    // tipAction() = MoveBy(0.15,0,40)+FadeIn(0.15) → Delay(0.8) → MoveBy(0.4,0,100)+FadeOut(0.4)
    if (window.CocosAction && window.CocosPresets) {
      const CA = window.CocosAction;
      CA.stopAll(t);
      delete t.__caBase;
      CA.setBase(t, { sx: 1, sy: 1, opacity: 1 });
      CA.run(t, CA.Sequence(window.CocosPresets.PopupAction.tipAction(),
        CA.CallFunc(() => t.classList.remove('show'))));
      t.dataset.aniSrc = 'CommonPopup.luac:102 / PopupAction.luac:8-15';
      return;
    }
    toastTimer = setTimeout(() => t.classList.remove('show'), 1900);
  }

  // 真机 27/28/30/31：1 级点击未开放入口时，小助手横幅提示并停留在主城
  let helperTimer = null;
  function showHelperBanner(msg) {
    const stage = $('#stage');
    if (!stage) return;
    const old = stage.querySelector('.csb-helper-banner');
    if (old) old.remove();
    const d = document.createElement('div');
    d.className = 'csb-helper-banner';
    d.innerHTML = '<img class="portrait" src="assets/images/helper_banner_portrait.png" alt="">' +
      '<div class="msg"></div>';
    d.querySelector('.msg').textContent = msg;
    stage.appendChild(d);
    // 真机 27/28/30/31：提示条出现时右侧「专属福利」竖条同步收起
    const scene = stage.querySelector('.csb-scene');
    if (scene && state.scene === 'city') {
      const mask = document.createElement('img');
      mask.className = 'csb-refine-exclusive-strip csb-helper-mask';
      mask.src = 'assets/images/refine_exclusive_mask.png';
      mask.alt = '';
      scene.appendChild(mask);
    }
    clearTimeout(helperTimer);
    if (!new URLSearchParams(location.search).get('hold')) {
      helperTimer = setTimeout(() => {
        d.remove();
        const m = stage.querySelector('.csb-helper-mask');
        if (m) m.remove();
      }, 2400);
    }
  }
  window.toast = toast;
  window.showHelperBanner = showHelperBanner;

  // 原版 FunctionCheck.funcIsOpened + function_level_info 权威门槛（真机 1 级文案逐字吻合）
  function gateAction(act) {
    return !!(window.FunctionGate && !window.FunctionGate.gateAction(act, state).ok);
  }

  // 真机 22-refine-popup.png：主城点击炼化台弹出「分解 / 重生」悬浮菜单
  function toggleRefinePopup() {
    const stage = $('#stage');
    if (!stage) return;
    const old = stage.querySelector('.csb-refine-popup');
    if (old) {
      old.remove();
      const om = stage.querySelector('.csb-refine-exclusive-mask');
      if (om) om.remove();
      stage.classList.remove('refine-open');
      return;
    }
    stage.classList.add('refine-open');
    const scene = stage.querySelector('.csb-scene');
    if (scene) {
      const mask = document.createElement('img');
      mask.className = 'csb-refine-exclusive-strip csb-refine-exclusive-mask';
      mask.src = 'assets/images/refine_exclusive_mask.png';
      mask.alt = '';
      scene.appendChild(mask);
    }
    const p = document.createElement('div');
    p.className = 'csb-refine-popup';
    p.innerHTML = '<img src="assets/images/refine_popup_still.png" alt="">' +
      '<button type="button" class="rp-hit" data-act="decompose" title="分解"></button>' +
      '<button type="button" class="rp-hit" data-act="rebirth" title="重生"></button>';
    p.addEventListener('click', (e) => {
      const b = e.target.closest('.rp-hit');
      if (!b) return;
      p.remove();
      const m = stage.querySelector('.csb-refine-exclusive-mask');
      if (m) m.remove();
      stage.classList.remove('refine-open');
      if (b.dataset.act === 'decompose') render('lianhua');
      else { showHelperBanner('少年，重生功能请先在炼化台选择需要重生的神将或法宝'); render('lianhua'); }
    });
    stage.appendChild(p);
  }

  // ---------- 音频（原包素材） ----------
  let bgm = new Audio('assets/audio/bgm_city.mp3');
  bgm.loop = true; bgm.volume = 0.45;
  let audioOn = true;
  function playBgm(src) {
    if (!audioOn || bgm.src.endsWith(src)) return;
    bgm.pause(); bgm = new Audio(src); bgm.loop = true; bgm.volume = 0.45;
    bgm.play().catch(() => {});
  }
  function sfx(freq, dur) {
    if (!audioOn) return;
    try {
      const ctx = sfx.ctx || (sfx.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = freq || 520;
      g.gain.setValueAtTime(.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + (dur || .12));
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + (dur || .12));
    } catch (e) {}
  }
  $('#btn-audio').addEventListener('click', () => {
    audioOn = !audioOn;
    $('#btn-audio').textContent = audioOn ? '♪ 音乐' : '✕ 静音';
    if (audioOn) playBgm(state.scene === 'battle' ? 'assets/audio/bgm_fight.mp3' : 'assets/audio/bgm_city.mp3');
    else bgm.pause();
  });
  document.addEventListener('click', () => { if (audioOn && bgm.paused) bgm.play().catch(() => {}); }, { once: true });

  // ---------- 全量数据建模 ----------
  function buildRoster() {
    return (D.heroes_unique || D.heroes).map((h, i) => ({
      uid: h.id, name: h.name, icon: h.icon, color: h.color || 1,
      potential: h.potential || 100, feature: h.feature || '', job: h.job || '',
      desc: h.description || '', res_id: h.res_id,
      skill: SKILL_NAMES.length ? SKILL_NAMES[(Number(h.id) + i * 13) % SKILL_NAMES.length] : '无双',
      level: 1, exp: 0,
      // 原版养成字段（knight_info / knight_rank_info）
      exp_type: h.exp_type || 0, max_rank: h.max_rank || 0, rank: h.base_rank || 0,
      re_knight_id: h.re_knight_id, fragment_id: h.fragment_id
    }));
  }
  function newState(name, gender, keep) {
    const roster = buildRoster();
    const byName = (n) => roster.find(h => h.name === n);
    // 真机基准 TODO/08-emulator-parity/baseline_api34/12-team.png（S422 新服 1 级）：
    // 初始阵容仅主角 + 少年小紫，3~5 号位显示「2级开启」；其余 260 位神将保留在名册中，
    // 可在神将阁「更换」真实上阵/下阵。
    const start = [gender === 'female' ? '女主角' : '男主角', '少年小紫'].map(byName).filter(Boolean);
    const team = (start.length >= 2 ? start : roster.slice(0, 2)).map(h => h.uid);
    const s = {
      dataVersion: DATA_VERSION,
      name: name || '随心的灵佛', gender: gender || 'male',
      // 真机新服初始态（TODO/08-emulator-parity/baseline_api34/13-mission.png）：银两 8888万、元宝 888万、体力 100/100
      level: 1, exp: 0, silver: 88880000, gold: 8880000, energy: 100, stamina: 30,
      chapter: D.chapters[0] ? D.chapters[0].id : 1001,
      stageIndex: 0, cleared: [], stars: {},
      // 原版神将升级靠吞噬其他神将取得经验（TeamShengjiLayer:_doNormalLvup）；离线单机以「神将经验池」等价承载，战斗胜利入池
      heroExpPool: 2000,
      roster: roster, team: team, scene: 'city', created: true
    };
    if (keep) {
      s.name = keep.name || s.name; s.gender = keep.gender || s.gender;
      s.level = keep.level || 1; s.exp = keep.exp || 0;
      s.silver = keep.silver == null ? s.silver : keep.silver;
      s.gold = keep.gold == null ? s.gold : keep.gold;
      s.energy = keep.energy == null ? s.energy : keep.energy;
      s.stamina = keep.stamina == null ? s.stamina : keep.stamina;
      s.cleared = keep.cleared || []; s.stars = keep.stars || {};
      s.chapter = keep.chapter || s.chapter;
      s.heroExpPool = keep.heroExpPool == null ? s.heroExpPool : keep.heroExpPool;
      s.cultivate = keep.cultivate || {};
      s.teamRanks = keep.teamRanks || {};
      s.teamStars = keep.teamStars || {};
      s.teamEquips = keep.teamEquips || {};
      s.fragments = keep.fragments || {};
      s.materials = keep.materials || {};
    }
    if (window.KnightCultivate) window.KnightCultivate.ensure(s);
    return s;
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.created) {
          if (s.dataVersion === DATA_VERSION && s.roster && s.roster.length === (D.heroes_unique || D.heroes).length) return s;
          return newState(s.name, s.gender, s); // 旧存档迁移到全量数据
        }
      }
    } catch (e) {}
    return { created: false, scene: 'login' };
  }
  let state = load();
  if (window.KnightCultivate) window.KnightCultivate.ensure(state);
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { toast('存档空间不足'); }
  }
  function heroById(uid) { return (state.roster || []).find(h => h.uid === uid); }
  // 自动化测试/调试钩子：读取当前存档对象（闭包内 state 会被整体替换，故用 getter）
  window.GameDebug = { state: () => state, save: () => save(), render: (s) => render(s || state.scene) };
  function heroPower(h) {
    return window.KnightCultivate ? window.KnightCultivate.heroPowerOf(state, h)
      : Math.round((120 + h.level * 48 + h.potential * 1.6 + (h.color || 3) * 90));
  }
  function teamPower() {
    return window.KnightCultivate ? window.KnightCultivate.teamPowerOf(state)
      : (state.team || []).reduce((s, uid) => s + (heroById(uid) ? heroPower(heroById(uid)) : 0), 0);
  }
  function gainHeroExp(h, amt) {
    // 战斗胜利的经验进入「神将经验池」（原版吞噬神将取得经验的离线等价）
    if (!h) { state.heroExpPool = (Number(state.heroExpPool) || 0) + Math.max(0, amt | 0); return; }
    // 原版主角卡（exp_type=0）等级直接跟随主角
    if (window.HeroRules && HeroRules.isMainRole(h)) { h.level = Math.min(HeroRules.MAX_LEVEL, Math.max(1, state.level || 1)); return; }
    state.heroExpPool = (Number(state.heroExpPool) || 0) + Math.max(0, amt | 0);
  }
  function syncMainHeroes() {
    if (!window.HeroRules) return;
    (state.roster || []).forEach(h => { if (HeroRules.isMainRole(h)) h.level = Math.min(HeroRules.MAX_LEVEL, Math.max(1, state.level || 1)); });
  }

  // ---------- 原版 CSB 场景渲染 ----------
  let csbSeq = 0;
  function randomName(gender) {
    const N = window.RANDOM_NAMES;
    if (!N || !N.surname.length) return '少年侠客';
    const given = (gender === 'female' ? N.girl : N.boy);
    return N.surname[Math.floor(Math.random() * N.surname.length)] +
      given[Math.floor(Math.random() * given.length)];
  }
  function renderCSB(scene, root) {
    const seq = ++csbSeq;
    const CS = window.CSBScenes;
    if (!CS || !window.CSBRender || !window.CSB_LIST) {
      if (scene === 'login') root.innerHTML = viewLogin();
      else if (scene === 'create') root.innerHTML = viewCreate();
      else root.innerHTML = viewCity();
      bind(root);
      return;
    }
    const prevName = document.querySelector('input[name=rolename]');
    const ctx = {
      state,
      heroById,
      toast,
      save,
      power: teamPower(),
      gender: createGender,
      name: (prevName && prevName.value.trim()) || '少年侠客',
      info: '全量 ' + (D.heroes_unique || D.heroes).length + ' 将 · ' + D.chapters.length + ' 章 · ' +
        D.stages.length + ' 关 · ' + H.reduce((a, c) => a + c.entries.length, 0) + ' 条图鉴',
      userLabel: state.created ? state.name : '离线单机',
      serverLabel: state.created ? '本地存档' : '单机服',
      // 唯一权威入口映射（modules/entrances.js，取证自 MainCityConfig + ModuleEntranceHelper）
      bottomMap: Object.assign({}, window.BOTTOM_MAP),
      onEnter: () => render(state.created ? 'city' : 'create'),
      onIntroEnd: () => render('login'),
      onServer: () => toast('离线单机版 · 全量资源来自原包'),
      onAgreement: () => toast('用户协议：仅用于离线单机测试'),
      onPrivacy: () => toast('隐私政策：本地存档，不联网'),
      onGender: (g) => {
        createGender = g;
        const sc = root.querySelector('.csb-scene');
        if (sc && sc.setGender) sc.setGender(g);
      },
      onRandom: () => {
        const inp = root.querySelector('.csb-rolename');
        if (inp) inp.value = randomName(createGender);
      },
      onCreate: () => {
        const inp = root.querySelector('.csb-rolename');
        const nm = (inp && inp.value.trim()) || '少年侠客';
        state = newState(nm, createGender); save(); toast('欢迎来到少年西游记！');
        const p = render('city');
        const showGifts = () => {
          if (!window.CSBScenes || !CSBScenes.openCreatingCornerGifts) return;
          CSBScenes.openCreatingCornerGifts(null, {
            onClaimGifts: (gifts) => {
              state.gold = (state.gold || 0) + gifts.filter(g => g.name === '元宝').reduce((n, g) => n + g.count, 0);
              state.silver = (state.silver || 0) + gifts.filter(g => g.name === '银两').reduce((n, g) => n + g.count, 0);
              save(); toast('创角礼包已领取！');
            }
          });
        };
        if (p && p.then) p.then(showGifts); else showGifts();
      },
      onHeroDetail: (uid) => heroDialog(uid),
      kc: window.KnightCultivate,
      onCultivate: () => { save(); },
      onFightStage: (stage) => startBattle(stage),
      onSweepDone: (r, stage) => {
        save();
        toast('扫荡 ' + r.count + ' 次：银两 +' + r.silver + '　经验 +' + r.exp +
          (r.awards.length ? '　掉落 ' + r.awards.filter(a => a.type !== 1 && a.type !== 16).map(a => a.name + '×' + a.size).join('、') : ''));
        if (window.CSBScenes && window.CSBScenes.chapters) {
          const sc = root.querySelector('.csb-scene');
          if (sc) render('chapters');
        }
      },
      chapterIndex: viewChapterId != null ? Math.max(0, D.chapters.findIndex(c => c.id === viewChapterId)) : 0,
      bookKey,
      onBookCat: (k) => { bookKey = k; },
      onAction: (act) => {
        if (gateAction(act)) return;
        if (act === 'recycle' && scene === 'city') { toggleRefinePopup(); return; }
        if (act === 'goto-chapters') { viewChapterId = state.chapter; render('chapters'); }
        else if (act === 'goto-heroes' || act === 'heroes') render('heroes');
        else if (act === 'goto-handbook' || act === 'handbook') render('handbook');
        else if (act === 'chapters') { viewChapterId = state.chapter; render('chapters'); }
        else if (act === 'city') render('city');
        else if (act === 'chapter-prev' || act === 'chapter-next') {
          const i = Math.max(0, D.chapters.findIndex(c => c.id === viewChapterId));
          const ni = Math.max(0, Math.min(D.chapters.length - 1, i + (act === 'chapter-next' ? 1 : -1)));
          viewChapterId = D.chapters[ni].id; render('chapters');
        }
        else if (act === 'open-chapter-list') openChapterListDialog();
        else if (act === 'open-heroes-handbook') render('handbook');
        else if (act === 'open-heroes-bag') {
          if (CS.openHeroBag) CS.openHeroBag(root, ctx);
          else openHeroBagDialog();
        }
        else if (act === 'open-csb') window.open('csb.html', '_blank');
        else if (act === 'open-entrances') window.open('modules/entrance-audit.html', '_blank');
        else if (act === 'save') { save(); toast('存档已保存到本机'); }
        else if (window.OfflineModules && window.OfflineModules.get(act)) {
          render(act);
        }
        else if (ctx.onLockedButton) ctx.onLockedButton(act);
      },
      onTopMenu: (it) => {
        // 原版 FunctionCheck.funcIsOpened：按 function_level_info.comment 原句飘字拦截
        if (window.FunctionGate && !window.FunctionGate.gateTopMenu(it, state).ok) return;
        // 图鉴入口统一到魂卡图鉴（KnightCardHandBookMainLayer）：
        // FUNC_KNIGHT_CARD_HANDBOOK / FUNC_KNIGHT_CARD_STAR 为原版魂卡图鉴；
        // 顶部/更多面板的「神将图鉴」入口同样按客户端实际图鉴界面（魂卡图鉴）打开，避免两套图鉴错配。
        if (it.fn === 'FUNC_KNIGHT_HANDBOOK' || it.fn === 'FUNC_KNIGHT_CARD_HANDBOOK' ||
            it.fn === 'FUNC_KNIGHT_CARD_STAR') {
          render('handbook');
          return;
        }
        // 1. 原版 ModuleEntranceHelper + 场景主 CSB 权威映射：每个 functionId 独立场景，禁止合并到别的页面
        const EM = (window.ENTRANCE_MAP && window.ENTRANCE_MAP.map) || {};
        const exact = 'top_' + String(it.fn || '').toLowerCase();
        if (window.OfflineModules && window.OfflineModules.get(exact)) { render(exact); return; }
        // 2. 权威表有原版场景类但基础包无对应 CSB（热更活动）：如实提示真实场景，不再误跳商城/任务
        const info = EM[it.fn];
        if (info && info.luaScene) {
          toast('原版「' + it.n + '」→ ' + info.luaScene + '（' + it.fn + ' / ' + it.fid +
            '）为服务端限时活动，离线单机无对应 CSB');
          return;
        }
        const E = window.ENTRANCES || {};
        const hit = Object.keys(E).find(k => E[k].functionId === it.fn);
        if (hit) { render(hit); return; }
        toast('原版顶部入口「' + it.n + '」（' + it.fn + ' / ' + it.fid +
          '，MainCityConfig.TOPMENU[' + it.i + ']）为服务端限时活动，离线单机不可用');
      },
      onLockedButton: (name) => {
        // 真机锁定入口统一走小助手横幅（见 gateAction）
        if (gateAction(name)) return;
        const E = window.ENTRANCES || {};
        const hit = Object.keys(E).find(k => E[k].button === name || E[k].label === name);
        const info = hit ? E[hit] : null;
        toast('原版「' + (info ? info.label : name) + '」' +
          (info ? '（' + info.functionId + ' → ' + info.luaScene + '）' : '') +
          '为联网玩法，离线模式暂不可用');
      }
    };
    window.__gameCtx = ctx;
    const openScene = (window.OfflineModules && window.OfflineModules.get(scene))
      ? window.OfflineModules.open(scene, root, ctx)
      : CS[scene](root, ctx);
    openScene.then(() => {
      const qPopup = new URLSearchParams(location.search).get('popup');
      if (qPopup === 'handbook' && scene === 'heroes' && CS.openHandbook) {
        const sc = root.querySelector('.csb-scene');
        if (sc) {
          const p = CS.openHandbook(sc, ctx);
          const qBookHero = Number(new URLSearchParams(location.search).get('bookhero'));
          if (qBookHero) {
            let tries = 0;
            const tryClick = () => {
              const ic = sc.querySelector('.csb-book-overlay [data-hero-id="' + qBookHero + '"]');
              if (ic) ic.click();
              else if (++tries < 40) setTimeout(tryClick, 100);
            };
            if (p && p.then) p.then(tryClick); else tryClick();
          }
        }
      }
      if (qPopup === 'bag' && scene === 'heroes' && CS.openHeroBag) {
        const sc = root.querySelector('.csb-scene');
        if (sc) CS.openHeroBag(sc, ctx);
      }
      const qs = new URLSearchParams(location.search);
      const qHero = Number(qs.get('hero'));
      if (qHero && scene === 'heroes' && CS.openHeroDetail) {
        const h = heroById(qHero);
        const sc = root.querySelector('.csb-scene');
        if (h && sc) {
          const p = CS.openHeroDetail(sc, ctx, h);
          // 深链：?scene=heroes&hero=<id>&tab=<0..13> 直接切到对应养成页签（截图/复现用）
          const qTab = qs.get('tab');
          if (qTab != null && p && p.then) p.then(() => {
            const b = sc.querySelector('#hero-dialog [data-tab-idx="' + Number(qTab) + '"]');
            if (b) b.click();
          });
        }
      }
    }).catch((e) => {
      if (seq !== csbSeq) return;
      console.error(e);
      toast('原版布局加载失败，已回退兼容界面');
      if (scene === 'login') root.innerHTML = viewLogin();
      else if (scene === 'create') root.innerHTML = viewCreate();
      else if (scene === 'heroes') { root.innerHTML = viewHeroes(); heroSearch(); bind(root); }
      else if (scene === 'chapters') { root.innerHTML = viewChapters(); stageSearch(); bind(root); }
      else if (scene === 'handbook') { root.innerHTML = viewHandbook(); bookFilter(); bind(root); }
      else root.innerHTML = viewCity();
      bind(root);
    });
  }

  // ---------- 场景渲染 ----------
  function render(scene) {
    state.scene = scene;
    const stageEl = $('#stage');
    if (stageEl) stageEl.classList.toggle('in-battle', scene === 'battle');
    const root = $('#scene');
    if (scene !== 'battle') playBgm('assets/audio/bgm_city.mp3');
    if (window.OfflineModules && window.OfflineModules.get(scene)) return renderCSB(scene, root);
    if (scene === 'login' || scene === 'create' || scene === 'city' || scene === 'heroes' || scene === 'chapters' || scene === 'handbook') return renderCSB(scene, root);
    if (scene === 'heroes') { root.innerHTML = viewHeroes(); heroSearch(); }
    else if (scene === 'chapters') { root.innerHTML = viewChapters(); stageSearch(); }
    else if (scene === 'handbook') { root.innerHTML = viewHandbook(); bookFilter(); }
    else if (scene === 'battle') root.innerHTML = viewBattle();
    bind(root);
  }

  function viewLogin() {
    return `<div class="bg" style="background-image:url('assets/maincity2.jpg')"></div>
      <div class="layer center">
        <img src="assets/logo.png" style="width:360px;margin-top:150px;filter:drop-shadow(0 8px 12px #000)">
        <div style="font-size:20px;letter-spacing:6px;color:#ffe3a0;margin-top:12px;text-shadow:0 2px 6px #000">少 年 西 游 记</div>
        <div class="panel login-panel">
          <div class="login-title">离线单机版</div>
          <div style="font-size:14px;color:#d7c5a4;margin:8px 0 16px;line-height:1.6">
            全量还原 ${(D.heroes_unique || D.heroes).length} 位神将（${D.heroes.length} 条形态）· ${D.chapters.length} 章 · ${D.stages.length} 关<br>
            ${H.reduce((a, c) => a + c.entries.length, 0)} 条图鉴 · 无需联网 · 本地存档
          </div>
          <button class="btn" style="width:100%;height:58px;font-size:24px" data-act="login-enter">${state.created ? '继续冒险' : '开始游戏'}</button>
          ${state.created ? '<button class="btn ghost" style="width:100%;height:44px;margin-top:12px;font-size:17px" data-act="reset-ask">重置存档</button>' : ''}
          <div style="font-size:12px;color:#a89270;margin-top:10px">v8.8.01 · 原版资源还原 · 本地存档</div>
        </div>
      </div>`;
  }

  let createGender = 'male';
  function viewCreate() {
    return `<div class="bg" style="background-image:url('assets/maincity.jpg')"></div>
      <div class="layer">
        <div class="panel" style="margin:110px 40px 0;padding:18px">
          <div class="panel-title center">创建角色 · 选择主角</div>
          <div class="row" style="justify-content:center;margin:18px 0">
            <div class="card quality-6" data-act="pick-gender" data-g="male" style="width:150px;padding:8px;cursor:pointer;${createGender === 'male' ? 'box-shadow:0 0 18px #ffd76a' : 'opacity:.6'}">
              <img class="hero-icon" src="${(state.roster || []).find(h => h.name === '男主角')?.icon || 'assets/icon/knight/2.png'}"><div class="center" style="margin-top:6px">男主角</div></div>
            <div class="card quality-6" data-act="pick-gender" data-g="female" style="width:150px;padding:8px;cursor:pointer;${createGender === 'female' ? 'box-shadow:0 0 18px #ffd76a' : 'opacity:.6'}">
              <img class="hero-icon" src="${(state.roster || []).find(h => h.name === '女主角')?.icon || 'assets/icon/knight/11.png'}"><div class="center" style="margin-top:6px">女主角</div></div>
          </div>
          <div style="font-size:15px;color:#e5d3b0;margin:10px 0 6px">自时空之门走出的神秘少年，发誓以手中之剑斩妖除魔、匡扶三界！</div>
          <input name="rolename" maxlength="10" placeholder="请输入角色名" value="少年侠客">
          <button class="btn" style="width:100%;height:54px;margin-top:16px;font-size:22px" data-act="create-start">踏上西游路</button>
        </div>
      </div>`;
  }

  function topBar() {
    const av = heroById(state.team[0]) || state.roster[0];
    return `<div class="topbar">
      <img class="avatar" src="${av ? av.icon : 'assets/icon/knight/2.png'}">
      <div class="stat"><b>${esc(state.name)}</b><br><span class="tag">Lv.${state.level}</span> <span class="tag">战力 ${teamPower()}</span></div>
      <div style="margin-left:auto;text-align:right" class="stat">
        银两 <b>${state.silver}</b><br>元宝 <b>${state.gold}</b> · 精力 <b>${state.energy}</b>
      </div>
    </div>`;
  }
  function bottomBar() {
    const items = [['主城', '🏯', 'city'], ['神将', '⚔', 'heroes'], ['主线', '🗺', 'chapters'],
      ['图鉴', '📖', 'handbook'], ['存档', '💾', 'save'], ['重置', '↺', 'reset-ask']];
    return `<div class="bottombar">${items.map(([n, i, a]) =>
      `<button class="btn menu-btn" data-act="${a}"><span class="ico">${i}</span>${n}</button>`).join('')}</div>`;
  }

  function currentChapter() { return D.chapters.find(c => c.id === state.chapter) || D.chapters[0]; }
  function chapterStages(chId) { return D.stages.map(stageObj).filter(s => s.chapter_id === chId); }
  function currentStage() { return chapterStages(state.chapter)[Math.min(state.stageIndex, 9)] || stageObj(D.stages[0]); }

  function viewCity() {
    const ch = currentChapter();
    const stage = currentStage();
    return `<div class="bg" style="background-image:url('assets/maincity.jpg')"></div>${topBar()}
      <div class="layer">
        <div class="panel" style="position:absolute;top:108px;left:14px;right:14px;padding:12px 16px">
          <div style="font-size:20px;color:#ffd76a;font-weight:bold">${esc(ch ? ch.name : '南天门试炼')}</div>
          <div style="font-size:14px;color:#f2dfb8;margin-top:4px">${esc(ch ? ch.poetry1 : '')}　${esc(ch ? ch.poetry2 : '')}</div>
          <div style="font-size:13px;color:#cbb694;margin-top:6px">${esc(ch ? ch.subtitle : '')}</div>
          <div class="row" style="margin-top:10px">
            <button class="btn" style="flex:1;height:44px;font-size:18px" data-act="goto-chapters">征战主线 · ${esc(stage ? stage.name : '挑战')}</button>
            <button class="btn secondary" style="width:120px;height:44px" data-act="goto-heroes">神将养成</button>
          </div>
        </div>
        <div style="position:absolute;top:340px;left:26px;display:flex;gap:8px">
          ${state.team.slice(0, 3).map(uid => {
            const h = heroById(uid); return h ? `<div class="card quality-${h.color}" style="width:78px;height:78px;box-shadow:0 4px 12px #000"><img class="hero-icon" src="${h.icon}"></div>` : '';
          }).join('')}
        </div>
      </div>${bottomBar()}`;
  }

  let heroQuery = '', heroQuality = 0;
  function viewHeroes() {
    return `<div class="bg" style="background-image:url('assets/maincity2.jpg')"></div>${topBar()}
      <div class="layer">
        <div class="panel-title center" style="position:absolute;top:96px;left:14px;right:14px">神将谱 · 共 ${state.roster.length} 将 · 上阵 ${state.team.length}/5</div>
        <div class="filter-bar">
          <input name="hero-q" placeholder="搜索神将姓名…" value="${esc(heroQuery)}">
          <select name="hero-color">
            <option value="0">全部品质</option>
            ${[6, 5, 4, 3, 2, 1].map(q => `<option value="${q}" ${heroQuality === q ? 'selected' : ''}>${QUALITY_NAME[q]}品</option>`).join('')}
          </select>
        </div>
        <div class="list-info" id="hero-info"></div>
        <div class="scroll grid-heroes" id="hero-grid" style="position:absolute;top:206px;bottom:124px;left:14px;right:14px"></div>
      </div>${bottomBar()}`;
  }
  function heroSearch() {
    const grid = $('#hero-grid'); if (!grid) return;
    const q = heroQuery.trim();
    const list = state.roster.filter(h => (!q || h.name.includes(q)) && (!heroQuality || h.color === heroQuality));
    $('#hero-info').textContent = '显示 ' + list.length + ' / ' + state.roster.length + ' 位神将';
    grid.innerHTML = list.map(h => {
      const inTeam = state.team.includes(h.uid);
      return `<div class="hero-cell quality-${h.color} ${inTeam ? 'in-team' : ''}" data-act="select-hero" data-uid="${h.uid}">
        <div class="card"><img class="hero-icon" src="${h.icon}" onerror="this.src='assets/icon/knight/1001.png'"></div>
        <div class="nm">${esc(h.name)}</div><div class="lv">Lv.${h.level}</div></div>`;
    }).join('') || '<div class="empty">没有匹配的神将</div>';
    bind(grid);
  }

  function heroDialog(uid) {
    const h = heroById(uid); if (!h) return;
    const sc = document.querySelector('.csb-scene');
    if (sc && window.CSBScenes && window.CSBScenes.openHeroDetail) {
      window.CSBScenes.openHeroDetail(sc, {
        state, heroById, power: teamPower(), onHeroDetail: heroDialog,
        toast, save,
        onLockedButton: (n) => toast('原版「' + n + '」为联网养成玩法')
      }, h);
      return;
    }
    const inTeam = state.team.includes(h.uid);
    const pv = window.HeroRules ? HeroRules.preview(h, state) : { exp: 0, silver: 0, levels: 0 };
    const at = window.HeroRules ? HeroRules.attrs(h) : { hp: 0, atk: 0, def: 0 };
    const d = document.createElement('div');
    d.className = 'dialog'; d.id = 'hero-dialog';
    d.innerHTML = `<div class="panel">
      <div class="panel-title center">${esc(h.name)} <span class="tag">${QUALITY_NAME[h.color] || '玄'}品</span></div>
      <div class="row" style="padding:14px 0;align-items:flex-start">
        <div class="card quality-${h.color}" style="width:124px;height:124px;flex:none"><img class="hero-icon" src="${h.icon}" onerror="this.src='assets/icon/knight/1001.png'"></div>
        <div style="font-size:15px;line-height:1.7">
          <div>等级：<b class="gold">Lv.${h.level}</b>　资质：<b class="gold">${h.potential}</b></div>
          <div>攻击 <b class="gold">${at.atk}</b>　防御 <b class="gold">${at.def}</b>　生命 <b class="gold">${at.hp}</b></div>
          <div>战力：<b class="gold">${heroPower(h)}</b>　技能：<b class="gold">${esc(h.skill)}</b></div>
          <div>定位：${esc(h.job || h.feature || '三界神将')}</div>
          <div style="color:#e8d5b0;font-size:13px;margin-top:4px">${esc(h.desc || h.feature || '')}</div>
        </div>
      </div>
      <div class="row" style="margin-top:6px">
        <button class="btn" style="flex:1;height:48px" data-act="level-up" data-uid="${h.uid}">${pv.levels > 0 ? '升级 +' + pv.levels + '（经验 ' + pv.exp + ' · 银两 ' + pv.silver + '）' : '升级（经验池 ' + (state.heroExpPool || 0) + '）'}</button>
        <button class="btn ${inTeam ? 'ghost' : 'secondary'}" style="flex:1;height:48px" data-act="toggle-team" data-uid="${h.uid}">${inTeam ? '下阵' : '上阵'}</button>
      </div>
      <button class="btn ghost" style="width:100%;margin-top:12px;height:40px" data-act="close-dialog">返回</button>
    </div>`;
    $('#scene').appendChild(d);
    bind(d);
  }

  // 神将阁：260 位全量神将列表 + 升级/上下阵（挂载在 KnightsMainLayer「神将阁」建筑上）
  function openHeroBagDialog() {
    const sc = document.querySelector('.csb-scene');
    if (sc && window.CSBScenes && window.CSBScenes.openHeroBag) {
      window.CSBScenes.openHeroBag(sc, {
        state, heroById, power: teamPower(), onHeroDetail: heroDialog,
        toast, save,
        onLockedButton: (n) => toast('原版「' + n + '」为联网玩法')
      });
      return;
    }
    const old = $('#hero-bag-dialog'); if (old) old.remove();
    const d = document.createElement('div');
    d.className = 'dialog'; d.id = 'hero-bag-dialog';
    d.innerHTML = `<div class="panel" style="padding:14px 16px;max-height:860px">
      <div class="row">
        <div class="panel-title">神将阁 · 共 ${state.roster.length} 将 · 上阵 ${state.team.length}/5</div>
        <button class="btn ghost" style="margin-left:auto;width:80px;height:36px" data-act="close-hero-bag">返回</button>
      </div>
      <div class="filter-bar" style="position:static;margin:10px 0">
        <input name="hero-q" placeholder="搜索神将姓名…" value="${esc(heroQuery)}">
        <select name="hero-color">
          <option value="0">全部品质</option>
          ${[6, 5, 4, 3, 2, 1].map(q => `<option value="${q}" ${heroQuality === q ? 'selected' : ''}>${QUALITY_NAME[q]}品</option>`).join('')}
        </select>
      </div>
      <div class="list-info" id="hero-info"></div>
      <div class="scroll grid-heroes" id="hero-grid" style="position:static;height:600px"></div>
    </div>`;
    $('#scene').appendChild(d);
    bind(d);
    heroSearch();
  }

  let viewChapterId = null, stageQuery = '';
  function viewChapters() {
    if (viewChapterId == null) viewChapterId = state.chapter;
    const ch = D.chapters.find(c => c.id === viewChapterId) || D.chapters[0];
    return `<div class="bg" style="background-image:url('assets/battle2.jpg')"></div>${topBar()}
      <div class="layer">
        <div class="panel-title center" style="position:absolute;top:96px;left:14px;right:14px">主线副本 · ${D.chapters.length} 章 / ${D.stages.length} 关</div>
        <div class="filter-bar">
          <select name="chapter-sel">
            ${D.chapters.map((c, i) => `<option value="${c.id}" ${c.id === ch.id ? 'selected' : ''}>${i + 1}. ${esc(c.name)} (Lv.${c.need_level})</option>`).join('')}
          </select>
          <input name="stage-q" placeholder="搜关卡…" value="${esc(stageQuery)}">
        </div>
        <div class="list-info" id="stage-info"></div>
        <div class="scroll" id="stage-list" style="position:absolute;top:206px;bottom:124px;left:14px;right:14px"></div>
      </div>${bottomBar()}`;
  }
  function stageSearch() {
    const el = $('#stage-list'); if (!el) return;
    const q = stageQuery.trim();
    const ch = D.chapters.find(c => c.id === viewChapterId) || D.chapters[0];
    const list = q ? D.stages.map(stageObj).filter(s => s.name.includes(q)).slice(0, 80) : chapterStages(ch.id);
    $('#stage-info').textContent = q ? '搜索「' + q + '」：' + list.length + ' 关（最多显示 80）' :
      '第 ' + (D.chapters.indexOf(ch) + 1) + ' 章 ' + ch.name + ' · 共 ' + chapterStages(ch.id).length + ' 关 · ' + (ch.poetry1 || '');
    const first = chapterStages(ch.id)[0];
    el.innerHTML = list.map(s => {
      const stars = state.stars['st_' + s.id] || 0;
      const cleared = state.cleared.includes(s.id);
      const locked = ch.need_level > state.level ||
        (!q && !cleared && first && s.id !== first.id && !state.cleared.includes(first.id));
      return `<div class="panel row" style="padding:9px 12px;margin-bottom:8px;opacity:${locked ? .5 : 1}">
        <div class="card quality-${s.color}" style="width:54px;height:54px;flex:none">
          <img class="hero-icon" src="${s.icon}" onerror="this.src='assets/icon/knight/1001.png'"></div>
        <div style="flex:1"><div style="font-size:17px;color:#ffeba8">${esc(s.name)} ${s.type === 1 ? '<span class="tag">BOSS</span>' : ''}</div>
          <div style="font-size:12px;color:#c9b694">精力 ${s.cost} · 波次 ${s.wave} · ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div></div>
        <button class="btn" style="height:40px;width:92px;font-size:16px" data-act="fight-stage" data-id="${s.id}" ${locked ? 'disabled' : ''}>${cleared ? '再战' : '挑战'}</button>
      </div>`;
    }).join('') || '<div class="empty">没有匹配的关卡</div>';
    bind(el);
  }

  // 主线关卡列表抽屉：保留 730 章 / 5245 关全量检索与进度存档
  function openChapterListDialog() {
    const old = $('#chapter-list-dialog'); if (old) old.remove();
    const d = document.createElement('div');
    d.className = 'dialog'; d.id = 'chapter-list-dialog';
    d.innerHTML = `<div class="panel" style="padding:14px 16px;max-height:860px">
      <div class="row">
        <div class="panel-title">主线副本 · ${D.chapters.length} 章 / ${D.stages.length} 关</div>
        <button class="btn ghost" style="margin-left:auto;width:80px;height:36px" data-act="close-chapter-list">返回</button>
      </div>
      <div class="filter-bar" style="position:static;margin:10px 0">
        <select name="chapter-sel">
          ${D.chapters.map((c, i) => `<option value="${c.id}" ${c.id === viewChapterId ? 'selected' : ''}>${i + 1}. ${esc(c.name)} (Lv.${c.need_level})</option>`).join('')}
        </select>
        <input name="stage-q" placeholder="搜关卡…" value="${esc(stageQuery)}">
      </div>
      <div class="list-info" id="stage-info"></div>
      <div class="scroll" id="stage-list" style="position:static;height:600px"></div>
    </div>`;
    $('#scene').appendChild(d);
    bind(d);
    stageSearch();
  }

  // ---------- 全量图鉴 ----------
  let bookKey = H[0] ? H[0].key : '', bookQuery = '', bookLimit = 120;
  function viewHandbook() {
    const cat = H.find(c => c.key === bookKey) || H[0];
    return `<div class="bg" style="background-image:url('assets/maincity2.jpg')"></div>${topBar()}
      <div class="layer">
        <div class="panel-title center" style="position:absolute;top:96px;left:14px;right:14px">三界图鉴 · 共 ${H.reduce((a, c) => a + c.entries.length, 0)} 条</div>
        <div class="book-tabs" id="book-tabs">
          ${H.map(c => `<button class="book-tab ${c.key === cat.key ? 'on' : ''}" data-act="book-cat" data-key="${c.key}">${esc(c.name)} <em>${c.entries.length}</em></button>`).join('')}
        </div>
        <div class="filter-bar" style="top:186px">
          <input name="book-q" placeholder="搜索 ${esc(cat.name)}…" value="${esc(bookQuery)}">
          <span class="list-info-inline" id="book-count"></span>
        </div>
        <div class="scroll grid-book" id="book-grid" style="position:absolute;top:232px;bottom:124px;left:14px;right:14px"></div>
      </div>${bottomBar()}`;
  }
  function bookFilter() {
    const grid = $('#book-grid'); if (!grid) return;
    const cat = H.find(c => c.key === bookKey) || H[0];
    const q = bookQuery.trim();
    const list = cat.entries.filter(e => !q || e.n.includes(q));
    $('#book-count').textContent = list.length + ' 条';
    const shown = list.slice(0, bookLimit);
    grid.innerHTML = shown.map((e, i) => `<div class="book-cell quality-${e.c || 1}" data-act="book-detail" data-cat="${cat.key}" data-idx="${list.indexOf(e)}">
      <div class="card"><img class="hero-icon" src="${e.i || 'assets/icon/knight/1001.png'}" onerror="this.src='assets/icon/knight/1001.png'"></div>
      <div class="nm">${esc(e.n)}</div></div>`).join('') || '<div class="empty">没有匹配的图鉴条目</div>';
    if (list.length > shown.length) {
      grid.innerHTML += `<button class="btn ghost" style="width:100%;height:44px;margin:8px 0" data-act="book-more">显示更多（剩余 ${list.length - shown.length} 条）</button>`;
    }
    bind(grid);
  }
  function bookDetail(catKey, idx) {
    const cat = H.find(c => c.key === catKey); if (!cat) return;
    const e = cat.entries[idx]; if (!e) return;
    const d = document.createElement('div');
    d.className = 'dialog'; d.id = 'book-dialog';
    d.innerHTML = `<div class="panel center" style="padding:22px">
      <div class="panel-title center">${esc(cat.name)}</div>
      <div class="card quality-${e.c || 1}" style="width:150px;height:150px;margin:16px auto"><img class="hero-icon" src="${e.i || 'assets/icon/knight/1001.png'}" onerror="this.src='assets/icon/knight/1001.png'"></div>
      <div style="font-size:24px;color:#ffd76a">${esc(e.n)} <span class="tag">${QUALITY_NAME[e.c] || '玄'}品</span></div>
      <div style="font-size:14px;color:#e6d5b4;line-height:1.7;margin:12px 0">${esc(e.d || '原版图鉴条目 · 来自 ' + cat.name + ' 配置表')}</div>
      <button class="btn ghost" style="width:200px;height:44px" data-act="close-book">返回图鉴</button>
    </div>`;
    $('#scene').appendChild(d);
    bind(d);
  }

  // ---------- 07 战斗（按原版 BattleLayer.luac / CardInfoLayer.luac / Location.luac） ----------
  // 640x960 下按 app/scenes/battle/Location.luac 计算：前 3 位后排、后 3 位前排
  const BATTLE_SLOTS = {
    ally: [
      { x: 142.9, y: 105.6, s: .879 }, { x: 320.0, y: 105.6, s: .879 }, { x: 497.1, y: 105.6, s: .879 },
      { x: 157.6, y: 296.3, s: .806 }, { x: 320.0, y: 296.3, s: .806 }, { x: 482.4, y: 296.3, s: .806 }
    ],
    enemy: [
      { x: 192.0, y: 742.8, s: .636 }, { x: 320.0, y: 742.8, s: .636 }, { x: 448.0, y: 742.8, s: .636 },
      { x: 181.0, y: 600.4, s: .690 }, { x: 320.0, y: 600.4, s: .690 }, { x: 459.0, y: 600.4, s: .690 }
    ]
  };
  const BATTLE_BGS = [
    'assets/newui/background/bg_boss01.jpg',
    'assets/newui/background/bg_fightthreerealms.jpg',
    'assets/newui/background/bg_mission03.jpg'
  ];
  // BattleFieldConst.cfg.KNIGHT_ANGER_BOOM_LIMIT = 4（4 格怒气满放技能，不是 0~100）
  const ANGER_BOOM = 4;
  const BATTLE_ROUND_LIMIT = 20;
  // app/setting/Colors.luac: Colors.COLOR_QUALITY（名字颜色）
  const QUALITY_COLORS = ['#ffffff', '#00c744', '#00b4ff', '#f242df', '#ff902e', '#ff4c34',
    '#fef248', '#f58dae', '#ffc6aa', '#5cffee', '#45ffc8', '#e2e4ff', '#ffe9e9'];
  // 原版 skill_info 中 skill_type=2/3/6（怒气/合击/法宝）真实技能名
  const RAGE_SKILLS = Object.entries(D.skill_info || {}).map(([id, v]) => ({ id, name: v[0], type: v[1], prefix: v[2] }));
  let battle = null;
  function pickBattleSkill(seed) {
    if (!RAGE_SKILLS.length) return { name: '无双', type: 2, prefix: '' };
    return RAGE_SKILLS[Math.abs(Number(seed) || 1) % RAGE_SKILLS.length];
  }
  function makeFighter(h, side, pos) {
    const hp = Math.round(450 + heroPower(h) * 2.1);
    const perf = D.perf[String(h.res_id)] || {};
    const pow = heroPower(h);
    const sk = pickBattleSkill((Number(h.id) || Number(h.uid) || 1) * 7 + (h.color || 1));
    // 男主角默认形象来自真机 12-team.png 同帧静帧（Spine 2 离线不可渲染）
    const mainStill = /^男主角$/.test(h.name) ? 'assets/images/knight/main_hero_male_still.png' : '';
    return { uid: h.uid, name: h.name, icon: h.icon, color: h.color || 1, side, pos,
      res_id: h.res_id, fullpic: perf.fullpic || mainStill,
      hp, maxHp: hp, rage: 0, skill: sk.name, skillType: sk.type, skillPrefix: sk.prefix,
      atk: Math.round(pow * .42), speed: Math.round(pow * .3 + (h.potential || 40) * .6),
      dead: false, isBoss: !!h.isBoss };
  }
  function viewBattle() {
    const st = battle.stage;
    const ci = Math.max(0, D.chapters.findIndex(c => c.id === st.chapter_id));
    const bg = BATTLE_BGS[ci % BATTLE_BGS.length];
    // 原版 BattleLayer:_createSkip / BoutEntry 回合标签：战斗中无自造标题横幅与日志面板
    return `<div class="bg" style="background-image:url('${bg}')"></div>
      <div class="layer csb-battle-layer">
        <div id="units"></div>
        <div class="csb-battle-round" id="battle-round">第 0/${BATTLE_ROUND_LIMIT} 回合</div>
        <button class="csb-battle-skip" data-act="flee-battle">
          <img src="assets/newui/text/battle/battle_tiaoguo_01.png" alt="跳过战斗">
        </button>
      </div>`;
  }
  function renderUnits() {
    const el = $('#units'); if (!el) return;
    el.innerHTML = battle.all.map(u => {
      const slot = (BATTLE_SLOTS[u.side === 'enemy' ? 'enemy' : 'ally'][u.pos % 6]) || BATTLE_SLOTS.ally[0];
      const enemy = u.side === 'enemy';
      const q = Math.min(13, Math.max(1, Number(u.color) || 1));
      const qp = String(q);
      const hpPct = Math.max(0, u.hp / u.maxHp * 100);
      // 原版 CardSprite.luac:513 -> SpineCache:addSpine(path,0.47)；基础包无战斗 .skel，
      // 用包内真实 250x250 全身立绘呈现；无立绘的怪物保留真实 monster_info.icon_id 头像 + 品质框，不冒充。
      const figure = u.fullpic
        ? '<img class="fullpic" src="' + u.fullpic + '" alt="">'
        : '<div class="portrait" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + qp + 'bg.png\')">' +
          '<img class="hero-icon" src="' + u.icon + '" onerror="this.src=\'assets/icon/knight/1001.png\'">' +
          '<div class="frame-over" style="background-image:url(\'assets/newui/common/frame/img_frame_0' + qp + '.png\')"></div></div>';
      // CardInfoLayer:addCardInfo：名字(0,250) 24px 品质色；血条(0,229) skewX(39) 红底绿条；怒气(-8,214) 4 格
      const color = QUALITY_COLORS[q - 1] || QUALITY_COLORS[0];
      const pips = Array.from({ length: ANGER_BOOM }, (_, i) =>
        '<span class="battle-rage-pip' + (i < u.rage ? ' on' : '') + '"></span>').join('');
      return `<div class="battle-unit ${enemy ? 'enemy' : ''} ${u.dead ? 'dead' : ''} ${battle.actor === u ? 'act' : ''}"
        id="u-${u.side}-${u.pos}" style="left:${slot.x}px;bottom:${slot.y}px;transform:scale(${slot.s})">
        <div class="battle-shadow" style="background-image:url('assets/battle/shadow/shadow.png')"></div>
        <div class="battle-figure">${figure}</div>
        <div class="uname" style="color:${color}">${esc(u.name)}</div>
        <div class="bar" style="background-image:url('assets/newui/common/battle_bar_red.png')">
          <i style="width:${hpPct}%;background-image:url('assets/newui/common/battle_bar_green_01.png')"></i>
        </div>
        <div class="battle-rage ${u.rage >= ANGER_BOOM ? 'full' : ''}">${pips}</div>
      </div>`;
    }).join('');
  }
  function unitSlot(u) {
    const slots = BATTLE_SLOTS[u.side === 'enemy' ? 'enemy' : 'ally'];
    return slots[u.pos % 6] || slots[0];
  }
  // 原版 EffectNode 技能/受击特效，按 30FPS plist 图集关键帧播放
  // 挂在战斗图层而非单个 .battle-unit 上，避免 renderUnits() 重建单位时清掉特效
  function playHitFx(u, useSkill) {
    if (!window.EffectPlayer) return;
    const host = $('.csb-battle-layer');
    if (!host) return;
    const slot = unitSlot(u);
    const fx = EffectPlayer.create(useSkill ? 'effect_dsdc_a2' : 'effect_1', { zIndex: 40 });
    fx.el.style.left = slot.x + 'px';
    fx.el.style.bottom = (slot.y + 60 * slot.s) + 'px';
    host.appendChild(fx.el);
    setTimeout(() => fx.destroy(), 1800);
  }
  async function startBattle(stage) {
    const MK = window.MissionKernel || {};
    const run = MK.start ? MK.start(state, stage.id) : null;
    if (run && !run.ok) { toast(run.reason || '暂不可挑战'); return; }
    save();
    playBgm('assets/audio/bgm_fight.mp3');
    // 等待原版位图数字字体（num_battle_*.plist）就绪，保证首击即有原版飘字
    if (window.BattleVFX) await BattleVFX.ready();
    const allies = state.team.map(uid => heroById(uid)).filter(Boolean).map((h, i) => makeFighter(h, 'ally', i));
    const chStages = chapterStages(stage.chapter_id);
    const idx = chStages.findIndex(s => s.id === stage.id);
    const diff = Math.max(0, idx) + Math.max(0, D.chapters.findIndex(c => c.id === stage.chapter_id));
    const scale = 0.72 + diff * 0.055;
    // 原版真实敌人链路：story_stage_info.monster_team_id -> monster_team -> monster_info
    const rawEnemies = (D.stage_enemies && D.stage_enemies[String(stage.id)]) || [];
    const pick = rawEnemies.slice(0, 6).map(e => ({
      uid: e.id, name: e.n, icon: e.i || stage.icon, color: e.c,
      res_id: e.res, fullpic: e.p || '', isBoss: !!e.b,
      level: 1, potential: 90 + diff * 4
    }));
    if (!pick.length) pick.push({
      uid: stage.res_id, name: stage.name, icon: stage.icon, color: stage.color,
      res_id: stage.res_id, fullpic: stage.fullpic || '', isBoss: true,
      level: 1, potential: 90 + diff * 4
    });
    const enemies = pick.map((base, i) => {
      const f = makeFighter(base, 'enemy', i);
      f.maxHp = Math.round(f.maxHp * scale * (base.isBoss ? 1.35 : .85));
      f.hp = f.maxHp; f.atk = Math.round(f.atk * scale * (base.isBoss ? 1.2 : .85));
      f.speed = Math.round(f.speed * scale * (base.isBoss ? 1.15 : 1));
      return f;
    });
    battle = { stage, all: allies.concat(enemies), allies, enemies, round: 0, queue: [],
      combo: 0, actor: null, ended: false, run };
    render('battle');
    renderUnits();
    setTimeout(() => battleStep(false), 550);
  }
  function alive(list) { return list.filter(u => !u.dead); }
  function battleStep(instant) {
    if (!battle || battle.ended) return;
    let steps = 0;
    while (!battle.ended && steps++ < 400) {
      const A = alive(battle.allies), E = alive(battle.enemies);
      if (!A.length || !E.length) { finishBattle(A.length > 0); return; }
      // 原版 BoutEntry/RoundEntry：每回合按速度排序依次出手（非按攻击力固定轮转）
      if (!battle.queue.length) {
        battle.round++;
        if (battle.round > BATTLE_ROUND_LIMIT) { finishBattle(false); return; }
        const lbl = $('#battle-round');
        if (lbl) lbl.textContent = '第 ' + battle.round + '/' + BATTLE_ROUND_LIMIT + ' 回合';
        battle.queue = battle.all.filter(u => !u.dead)
          .sort((a, b) => b.speed - a.speed || a.pos - b.pos);
      }
      const actor = battle.queue.shift();
      if (actor.dead) continue;
      const foes = alive(actor.side === 'ally' ? battle.enemies : battle.allies);
      if (!foes.length) { finishBattle(actor.side === 'ally'); return; }
      const useSkill = actor.rage >= ANGER_BOOM;
      const target = foes[Math.floor(Math.random() * foes.length)];
      const crit = Math.random() < .18;
      const dmg = Math.round(actor.atk * (useSkill ? 1.85 : 1) * (crit ? 1.6 : 1) * (.9 + Math.random() * .2));
      const host = $('.csb-battle-layer');
      if (!instant) {
        battle.actor = actor;
        renderUnits();
        // 原版 SkillNameEntry：满怒气在屏幕中央展示技能名与前缀（法宝·/无双·）
        if (useSkill && window.BattleVFX && host) {
          BattleVFX.showSkillName(host, actor.skill, actor.skillType === 6 ? '91000' : '90000');
        }
      }
      const aSlot = unitSlot(actor), tSlot = unitSlot(target);
      const healSkill = useSkill && /普惠众生|回血|治愈|回复/.test(actor.skill);
      if (healSkill) {
        const heal = Math.round(actor.atk * .9);
        alive(actor.side === 'ally' ? battle.allies : battle.enemies).forEach(u => {
          u.hp = Math.min(u.maxHp, u.hp + heal);
          if (!instant && window.BattleVFX && host) {
            const s = unitSlot(u);
            BattleVFX.floatDamage(host, s.x, s.y + 230 * s.s, heal, { font: 'num_battle_heal' });
          }
        });
      } else {
        target.hp = Math.max(0, target.hp - dmg);
        if (!instant && window.BattleVFX && host) {
          // 原版 DamageEntry / AngerChangeEntry 位于角色世界坐标 (0,230)
          BattleVFX.floatDamage(host, tSlot.x, tSlot.y + 230 * tSlot.s, -dmg,
            { crit, magic: useSkill, font: useSkill ? 'num_battle_magic' : undefined });
          BattleVFX.floatAnger(host, aSlot.x, aSlot.y + 230 * aSlot.s, 1);
          if (actor.side === 'ally') {
            battle.combo++;
            BattleVFX.showCombo(host, battle.combo);
          } else battle.combo = 0;
          playHitFx(target, useSkill);
          sfx(useSkill ? 740 : 480, useSkill ? .22 : .1);
        }
        if (target.hp <= 0) target.dead = true;
      }
      actor.rage = useSkill ? 0 : Math.min(ANGER_BOOM, actor.rage + 1);
      target.rage = Math.min(ANGER_BOOM, target.rage + 1);
      if (instant) continue;
      renderUnits();
      setTimeout(() => battleStep(false), useSkill ? 980 : 620);
      return;
    }
    if (!instant) renderUnits();
  }
  function finishBattle(win) {
    battle.ended = true;
    const st = battle.stage;
    const MK = window.MissionKernel || {};
    const survivors = alive(battle.allies).length;
    const res = MK.settle ? MK.settle(state, st.id, win, battle.round, survivors) : null;
    if (win && window.TaskShopKernel) window.TaskShopKernel.bump(state, 'win_stage', 1);
    const dlg = document.createElement('div');
    dlg.className = 'dialog'; dlg.id = 'result-dialog';
    if (win) {
      const silver = res ? res.silver : 0;
      const exp = res ? res.exp : 0;
      const stars = res ? res.stars : 3;
      const drops = res ? (res.awards || []).filter(a => a.type !== 1 && a.type !== 16) : [];
      syncMainHeroes();
      const list = chapterStages(st.chapter_id);
      const i = list.findIndex(x => x.id === st.id);
      if (i >= 0 && i + 1 < list.length) state.stageIndex = i + 1;
      else {
        const ci = D.chapters.findIndex(c => c.id === st.chapter_id);
        if (ci >= 0 && ci + 1 < D.chapters.length) { state.chapter = D.chapters[ci + 1].id; state.stageIndex = 0; }
      }
      save();
      dlg.innerHTML = `<div class="panel center" style="padding:26px">
        <div style="font-size:40px;color:#ffd76a;text-shadow:0 3px 6px #000">战 胜</div>
        <div style="font-size:26px;margin:10px 0;color:#ffe680">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}${res && res.first ? ' <span style="font-size:14px;color:#ffb2a6">首通</span>' : ''}</div>
        <div style="font-size:17px;line-height:2">银两 +${silver}　主角经验 +${exp}　神将经验池 +${exp}<br>精力 -${st.cost}　今日次数 ${MK.runsOf ? MK.runsOf(state, st.id) : 1}/${MK.stageOf ? MK.stageOf(st.id)[4] : 99}</div>
        <div style="font-size:14px;color:#ffdca0;margin:6px 0;line-height:1.7">${drops.length ? '掉落：' + drops.map(a => esc(a.name || ('资源#' + a.value)) + ' ×' + a.size).join('　') : '无额外道具掉落'}</div>
        ${res && res.levelUp ? '<div style="font-size:15px;color:#9ff0ff;margin:6px 0">主角升级 Lv.' + res.level + '！' + (res.unlocked && res.unlocked.length ? '解锁：' + res.unlocked.slice(0, 8).map(u => esc(u.name)).join('、') : '') + '</div>' : ''}
        ${res && res.boxes && res.boxes.length ? '<div style="font-size:14px;color:#9ff0ff">章节星级宝箱：' + res.boxes.map(b => b.name).join('、') + '</div>' : ''}
        <div class="row" style="justify-content:center;margin-top:18px">
          <button class="btn" style="width:180px;height:48px" data-act="result-continue">继续征战</button>
          <button class="btn ghost" style="width:140px;height:48px" data-act="result-city">返回主城</button>
        </div></div>`;
    } else {
      dlg.innerHTML = `<div class="panel center" style="padding:26px">
        <div style="font-size:40px;color:#ff7a7a;text-shadow:0 3px 6px #000">战 败</div>
        <div style="font-size:16px;color:#e6d5b4;margin:14px 0">提升神将等级与阵容战力后再来挑战！</div>
        <div class="row" style="justify-content:center;margin-top:12px">
          <button class="btn" style="width:150px;height:46px" data-act="result-retry">重新挑战</button>
          <button class="btn ghost" style="width:150px;height:46px" data-act="result-city">返回主城</button>
        </div></div>`;
    }
    $('#scene').appendChild(dlg);
    bind(dlg);
    renderUnits();
  }

  // ---------- 事件绑定 ----------
  function bind(root) {
    root.querySelectorAll('[data-act]').forEach(el => {
      if (el.dataset.bound === '1') return;
      el.dataset.bound = '1';
      el.addEventListener('click', () => {
      const act = el.dataset.act;
      sfx(620, .06);
      if (act === 'login-enter') render(state.created ? 'city' : 'create');
      else if (act === 'pick-gender') {
        createGender = el.dataset.g;
        root.querySelectorAll('[data-act=pick-gender]').forEach(c => {
          c.style.opacity = c === el ? '1' : '.6';
          c.style.boxShadow = c === el ? '0 0 18px #ffd76a' : 'none';
        });
      }
      else if (act === 'create-start') {
        const nm = root.querySelector('input[name=rolename]').value.trim() || '少年侠客';
        state = newState(nm, createGender); save(); toast('欢迎来到少年西游记！'); render('city');
      }
      else if (act === 'reset-ask') {
        const d = document.createElement('div'); d.className = 'dialog'; d.id = 'reset-dialog';
        d.innerHTML = `<div class="panel center" style="padding:24px;width:460px">
          <div style="font-size:24px;color:#ffd76a">重置本地存档？</div>
          <div style="font-size:15px;margin:12px 0;color:#e0cda8">将清除当前单机进度，重新创建角色。</div>
          <div class="row" style="justify-content:center">
            <button class="btn" style="width:140px;height:44px" data-act="reset-yes">确认重置</button>
            <button class="btn ghost" style="width:140px;height:44px" data-act="close-dialog">取消</button>
          </div></div>`;
        $('#scene').appendChild(d); bind(d);
      }
      else if (act === 'reset-yes') { localStorage.removeItem(SAVE_KEY); state = { created: false, scene: 'login' }; render('login'); }
      else if (act === 'close-dialog') { const d = $('#hero-dialog') || $('#reset-dialog'); if (d) d.remove(); }
      else if (act === 'close-hero-bag') { const d = $('#hero-bag-dialog'); if (d) d.remove(); }
      else if (act === 'close-chapter-list') { const d = $('#chapter-list-dialog'); if (d) d.remove(); }
      else if (act === 'save') { save(); toast('存档已保存到本机'); }
      else if (act === 'city') render('city');
      else if (act === 'heroes' || act === 'goto-heroes') render('heroes');
      else if (act === 'chapters') render('chapters');
      else if (act === 'goto-chapters') { viewChapterId = state.chapter; render('chapters'); }
      else if (act === 'handbook') render('handbook');
      else if (act === 'select-hero') heroDialog(Number(el.dataset.uid));
      else if (act === 'level-up') {
        const h = heroById(Number(el.dataset.uid));
        const res = window.HeroRules ? HeroRules.levelUp(h, state) : { ok: false, reason: 'exp' };
        if (!res.ok) {
          toast(res.reason === 'cap' ? '已达等级上限（神将等级不能超过主角等级，最高 260 级）'
            : res.reason === 'exp' ? '神将经验不足，战斗胜利可积累神将经验' : '银两不足');
          return;
        }
        save();
        const d = $('#hero-dialog'); if (d) d.remove();
        heroDialog(h.uid);
        toast(h.name + ' 升至 Lv.' + h.level + '（经验 -' + res.expUsed + '，银两 -' + res.silver + '）');
      }
      else if (act === 'toggle-team') {
        const uid = Number(el.dataset.uid), i = state.team.indexOf(uid);
        if (i >= 0) {
          if (state.team.length <= 1) { toast('至少保留一名上阵神将'); return; }
          state.team.splice(i, 1);
        } else {
          if (state.team.length >= 5) { toast('上阵已满 5 人，请先下阵'); return; }
          state.team.push(uid);
        }
        save(); const d = $('#hero-dialog'); if (d) d.remove(); heroDialog(uid);
        toast('阵容已更新，战力 ' + teamPower());
      }
      else if (act === 'fight-stage') {
        const st = stageObj(D.stages.find(r => r[0] === Number(el.dataset.id)));
        if (st.id) startBattle(st);
      }
      // 原版 BattleLayer:_onSkipClick：按战报结果直接结算，不退回章节
      else if (act === 'flee-battle') {
        if (battle && !battle.ended) {
          battleStep(true);
          if (!battle.ended) finishBattle(alive(battle.allies).length > 0);
        }
      }
      else if (act === 'result-continue' || act === 'result-city') {
        const d = $('#result-dialog'); if (d) d.remove();
        render(act === 'result-city' ? 'city' : 'chapters');
      }
      else if (act === 'result-retry') {
        const d = $('#result-dialog'); if (d) d.remove();
        startBattle(battle.stage);
      }
      else if (act === 'book-cat') { bookKey = el.dataset.key; bookQuery = ''; bookLimit = 120; render('handbook'); }
      else if (act === 'book-more') { bookLimit += 240; bookFilter(); }
      else if (act === 'book-detail') bookDetail(el.dataset.cat, Number(el.dataset.idx));
      else if (act === 'close-book') { const d = $('#book-dialog'); if (d) d.remove(); }
    });
    });
    root.querySelectorAll('input,select').forEach(el => {
      if (el.dataset.bound === '1') return;
      el.dataset.bound = '1';
      const name = el.name;
      const handler = () => {
        if (name === 'hero-q') { heroQuery = el.value; heroSearch(); }
        else if (name === 'hero-color') { heroQuality = Number(el.value); heroSearch(); }
        else if (name === 'chapter-sel') { viewChapterId = Number(el.value); stageQuery = ''; render('chapters'); }
        else if (name === 'stage-q') { stageQuery = el.value; stageSearch(); }
        else if (name === 'book-q') { bookQuery = el.value; bookLimit = 120; bookFilter(); }
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    });
  }

  // 原版 CSB 退出/返回按钮全局兜底：
  // 任何场景若 CSB 挂载时漏绑 onClick，仍可通过原版 Button_back / Button_return /
  // Button_home / Button_close / Button_exit 退出弹窗或回到主城。
  // 已绑 onClick 的 CSB 节点在 CSBRender 内会 stopPropagation，不会重复触发。
  const sceneRoot = $('#scene');
  if (sceneRoot && !sceneRoot.dataset.exitBound) {
    sceneRoot.dataset.exitBound = '1';
    sceneRoot.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-csb-name]');
      if (!el) return;
      const nm = el.dataset.csbName;
      if (nm !== 'Button_back' && nm !== 'Button_return' && nm !== 'Button_home' &&
          nm !== 'Button_close' && nm !== 'Button_exit') return;
      const ov = el.closest('.csb-popup-overlay, .csb-cultivate-overlay, .csb-book-detail-overlay, [data-sys-modal]');
      if (ov) {
        // 原版 PopupBase.luac:477：EaseExponentialIn(Spawn(ScaleTo(0.2,0),MoveTo,FadeOut))
        const layer = ov.querySelector('.csb-popup-layer') || ov.firstElementChild;
        if (layer && window.CocosAction && window.CocosPresets) {
          window.CocosAction.run(layer, window.CocosPresets.PopupAction.popupBackAction())
            .done.then(() => ov.remove());
        } else ov.remove();
        return;
      }
      if (nm === 'Button_close' || nm === 'Button_exit') return;
      render('city');
    });
  }

  const qScene = new URLSearchParams(location.search).get('scene');
  const VALID_SCENES = Array.from(new Set([
    'login', 'create', 'city', 'heroes', 'chapters', 'handbook', 'battle',
    ...(window.OfflineModules ? window.OfflineModules.list() : [])
  ]));
  if (qScene && VALID_SCENES.includes(qScene) && !state.created && qScene !== 'login') {
    state = newState('随心的灵佛', createGender);
  }
  if (qScene === 'battle') {
    const qStage = Number(new URLSearchParams(location.search).get('stage'));
    const st = D.stages.find(s => s[0] === qStage) || D.stages[0];
    state.energy = Math.max(state.energy, st[4] || 5);
    startBattle({ id: st[0], name: st[1], chapter_id: st[2], type: st[3], cost: st[4] || 5,
      res_id: st[6], fullpic: (D.perf[String(st[6])] || {}).fullpic || '',
      icon: (D.perf[String(st[6])] || {}).icon ? 'assets/icon/knight/' + D.perf[String(st[6])].icon + '.png' : 'assets/icon/knight/1001.png',
      color: st[8] });
    // 真机 04-after-story.png / 05-battle.png：序章布阵与大招过场首帧（点击任意处进入真实战斗）
    const bq = new URLSearchParams(location.search).get('battle');
    const BATTLE_STILLS = {
      prologue: 'battle_prologue_still.png', cutscene: 'battle_cutscene_still.png',
      story1: 'battle_story1_still.png', story2: 'battle_story2_still.png',
      transition: 'battle_transition_still.png'
    };
    if (bq && BATTLE_STILLS[bq]) {
      const d = document.createElement('div');
      d.className = 'csb-battle-prologue-still';
      d.innerHTML = '<img src="assets/images/' + BATTLE_STILLS[bq] + '" alt="">';
      d.addEventListener('click', () => d.remove());
      $('#stage').appendChild(d);
    }
  } else {
    render(qScene && VALID_SCENES.includes(qScene) ? qScene : (state.created ? 'city' : 'login'));
  }
  // 原版 PopupBase.luac:109-112 / PopupAction.luac:19-33 统一弹窗入场动画：
  // EaseBackOut(Spawn(ScaleTo(0.3,1), MoveBy(0.3,offset), FadeIn(0.15)))
  // 一处观察器覆盖全部弹窗，避免每个页面各写一套近似 CSS 动画。
  if (window.CocosPresets && window.CocosAction) {
    const seen = new WeakSet();
    const mo = new MutationObserver(muts => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (!n || n.nodeType !== 1) continue;
        const ov = n.matches('.csb-popup-overlay') ? n : (n.querySelector && n.querySelector('.csb-popup-overlay'));
        if (!ov || seen.has(ov)) continue;
        seen.add(ov);
        const layer = ov.querySelector('.csb-popup-layer') || ov.firstElementChild;
        if (!layer) continue;
        window.CocosAction.setBase(layer, { sx: 0, sy: 0, opacity: 0 });
        window.CocosAction.run(layer, window.CocosPresets.PopupAction.popupAction());
        layer.dataset.aniSrc = 'PopupBase.luac:109-112 / PopupAction.luac:19-33';
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  // 逐屏真机对照复现：?act=<action> 在初始渲染后触发一次真实入口点击
  const qAct = new URLSearchParams(location.search).get('act');
  if (qAct) {
    const t = setInterval(() => {
      if (window.__gameCtx && window.__gameCtx.onAction) {
        clearInterval(t);
        window.__gameCtx.onAction(qAct);
      }
    }, 100);
  }
})();
