/* 原版入口唯一权威映射表
 * 取证依据：
 *   app/scenes/mainCity/MainCityLayer.luac  (_initBottomButtons / _initBottomButtonsLast / _initBottomButtonsNew)
 *   app/scenes/mainCity/MainCityConfig.luac (BOTMENU / BOTMENU_SUB / MOREMENU)
 *   app/common/ModuleEntranceHelper.luac    (funcId -> require("app.scenes.xxx"))
 *   app/ui/components/MainMenuWidget.luac   (NavigationBotMenu 六格底栏)
 *   app/lang/LangTemplate.luac              (maincity_button_text_*)
 * 规则：每个原版按钮只对应一个 functionId、一个原版场景类、一个离线模块。
 * 禁止把不同的功能按钮粗暴映射到同一个页面（例如神兽/法术 -> 图鉴）。
 */
(function () {
  'use strict';
  const E = {};
  function def(id, o) {
    E[id] = Object.assign({ id, group: 'system' }, o);
  }

  // ---------- MainCityConfig.BOTMENU -> BottomButtonLast.csb 下排 ----------
  def('lianhua', {
    label: '炼化台', button: 'Button_lianhua', group: 'bottom',
    functionId: 'FUNC_RECYCLE', luaScene: 'app.scenes.recycle.RecycleScene',
    csb: 'recycle/RecycleLayer', handbookKey: 'item',
    source: 'MainCityConfig.BOTMENU["recycle"] -> ModuleEntranceHelper.luac:262'
  });
  def('heroes', {
    label: '神将养成', group: 'bottom',
    functionId: 'FUNC_KNIGHT_LIST', luaScene: 'app.scenes.knights.KnightsMainScene',
    csb: 'knights/KnightsMainLayer',
    source: 'MainCityConfig.BOTMENU["knights"] -> ModuleEntranceHelper.luac (FUNC_KNIGHT_LIST)'
  });
  def('knightlist', {
    label: '神将', button: 'Button_knight', group: 'bottom',
    functionId: 'FUNC_KNIGHT_LIST', luaScene: 'app.scenes.knights.KnightsMainScene',
    csb: 'team/TeamKnightListLayer',
    source: '真机 19-knight.png / team/TeamKnightListLayer.csb + TeamKnightListCell.csb'
  });
  def('treasure', {
    label: '宝物', button: 'Button_treasure', group: 'bottom',
    functionId: 'FUNC_TREASURE_LIST', luaScene: 'app.scenes.treasure.TreasureListScene',
    csb: 'treasure/TreasureListLayer', handbookKey: 'instrument',
    source: 'MainCityConfig.BOTMENU["treasure"] -> ModuleEntranceHelper.luac (FUNC_TREASURE_LIST)'
  });
  def('moon', {
    label: '西游真经', button: 'Button_moon', group: 'bottom',
    functionId: 'FUNC_USER_BIBLE', luaScene: 'app.scenes.userBible.UserBibleScene',
    csb: 'userBible/UserBibleScene',
    source: 'MainCityConfig.BOTMENU["moon"] -> ModuleEntranceHelper.luac:321'
  });
  def('pack', {
    label: '包裹', button: 'Button_pack', group: 'bottom',
    functionId: 'FUNC_PACK', luaScene: 'app.scenes.pack.PackScene',
    csb: 'pack/PackViewLayer', handbookKey: 'item',
    source: 'MainCityConfig.BOTMENU["pack"] -> ModuleEntranceHelper.luac (FUNC_PACK)'
  });
  def('rune', {
    label: '神符', button: 'Button_rune', group: 'bottom',
    functionId: 'FUNC_RUNE', luaScene: 'app.scenes.rune.RunePackScene',
    csb: 'rune/RunePackMainLayer', handbookKey: 'rune',
    source: 'MainCityConfig.BOTMENU_SUB["rune"] -> ModuleEntranceHelper.luac:1485'
  });

  // ---------- MainCityConfig.BOTMENU_SUB -> BottomButtonLast.csb 上排 + 独立三界逐鹿 ----------
  def('guild', {
    label: '帮派', button: 'Button_guild', group: 'bottomSub',
    functionId: 'FUNC_GUILD', luaScene: 'app.scenes.guild.GuildMainScene',
    csb: 'guild/GuildMainLayer',
    source: 'MainCityConfig.BOTMENU_SUB["guild"] -> ModuleEntranceHelper.luac:614'
  });
  def('title', {
    label: '头衔', button: 'Button_title', group: 'bottomSub',
    functionId: 'FUNC_TITLE', luaScene: 'app.scenes.title.TitleScene',
    csb: 'title/TitleMainLayer',
    source: 'MainCityConfig.BOTMENU_SUB["title"] -> ModuleEntranceHelper.luac:740'
  });
  def('soul', {
    label: '仙灵', button: 'Button_soul', group: 'bottomSub',
    functionId: 'FUNC_SOUL', luaScene: 'app.scenes.soul.SoulMainScene',
    csb: 'soul/SoulMainLayer', handbookKey: 'soul',
    source: 'MainCityConfig.BOTMENU_SUB["soul"] -> ModuleEntranceHelper.luac:695'
  });
  def('homeland', {
    label: '家园', button: 'Button_homeland', group: 'bottomSub',
    functionId: 'FUNC_HOMELAND', luaScene: 'app.scenes.homeland.HomelandScene',
    csb: 'homeland/HomelandMainLayer',
    source: 'MainCityConfig.BOTMENU_SUB["homeland"] -> ModuleEntranceHelper.luac:783'
  });
  def('pet', {
    label: '神兽', button: 'Button_pet', group: 'bottomSub',
    functionId: 'FUNC_PET', luaScene: 'app.scenes.pet.PetPackScene',
    csb: 'pet/PetPackMainLayer', handbookKey: 'pet',
    source: 'MainCityConfig.BOTMENU_SUB["pet"] -> ModuleEntranceHelper.luac:974'
  });
  def('magic', {
    label: '法术', button: 'Button_magic', group: 'bottomSub',
    functionId: 'FUNC_MAGIC', luaScene: 'app.scenes.magic.MagicPackScene / MagicMainScene',
    csb: 'magic/MagicPackMainLayer', handbookKey: 'magic',
    source: 'MainCityConfig.BOTMENU_SUB["magic"] -> ModuleEntranceHelper.luac:1147'
  });
  def('threegroup', {
    label: '三界逐鹿', button: 'Button_threegroup', group: 'bottomSub',
    functionId: 'FUNC_THREE_GROUP', luaScene: 'app.scenes.threeGroup.ThreeGroupLoadingHelper.getScene()',
    csb: 'threeGroup/ThreeGroupMainLayer',
    source: 'MainCityConfig.BOTMENU_SUB["three_group"] -> ModuleEntranceHelper.luac:1957'
  });

  // ---------- BottomButtonNew.csb 收纳版额外入口 ----------
  def('recharge', {
    label: '充值', button: 'Button_rechrge', group: 'bottomNew',
    functionId: 'FUNC_RECHARGE', luaScene: 'app.scenes.shop.ShopScene (VIP_TAG)',
    csb: 'shop/ShopScene',
    source: 'MainCityConfig.BOTMENU_SUB["rechrge"] -> ModuleEntranceHelper.luac:456'
  });
  def('more', {
    label: '更多', button: 'Button_more', group: 'bottom',
    functionId: 'FUNC_MAINCITY_MORE', luaScene: 'MainCityLayer:_openMore / MainCityConfig.MOREMENU',
    csb: 'mainCity/MainCityLayer',
    source: 'MainCityLayer.luac:274 / MainCityConfig.MOREMENU:1420'
  });

  // ---------- NavigationBotMenu 子场景底部六格导航 (MainMenuWidget.luac) ----------
  def('team', {
    label: '阵容', button: 'Button_team', group: 'nav',
    functionId: 'FUNC_TEAM', luaScene: 'app.scenes.team.TeamMainScene',
    csb: 'team/TeamMainLayer',
    source: 'MainMenuWidget.luac:_funcList[1] -> ModuleEntranceHelper.luac:151 (FUNC_TEAM)'
  });
  def('adventure', {
    label: '冒险', button: 'Button_adventure', group: 'nav',
    functionId: 'FUNC_ADVENTURE', luaScene: 'app.scenes.adventure.AdventureNewScene',
    csb: 'adventure/AdventureNewLayer', handbookKey: 'artifact',
    source: 'MainMenuWidget.luac:_funcList[4]'
  });
  def('task', {
    label: '任务', button: 'Button_task', group: 'nav',
    functionId: 'FUNC_DAILY_TASK', luaScene: 'app.scenes.task.DailyTaskScene',
    csb: 'dailyTask/DailyTaskMainLayer',
    source: 'MainMenuWidget.luac:_funcList[5]'
  });

  // ---------- 离线专用 / 系统页面 ----------
  def('chapters', {
    label: '主线副本', group: 'offline',
    functionId: 'FUNC_MAIN_MISSION',
    luaScene: 'app.scenes.mission.MissionChoseStageScene',
    csb: 'mission/MissionChoseStageLayer'
  });
  def('handbook', {
    label: '三界图鉴', group: 'offline',
    functionId: 'FUNC_HANDBOOK_AGGREGATE',
    luaScene: 'app.scenes.knightCard.KnightCardHandBookMainScene 等原版分散图鉴汇总',
    csb: 'knightCard/KnightCardHandBookMainLayer'
  });
  def('battle', { label: '战斗', group: 'offline', functionId: 'FUNC_BATTLE', csb: null });
  def('create', { label: '创角', group: 'offline', functionId: 'FUNC_CREATE_ROLE', csb: 'createRole/CreateRoleLayer' });
  def('login', { label: '登录', group: 'offline', functionId: 'FUNC_LOGIN', csb: 'login/LoginLayer' });
  def('city', { label: '主城', group: 'offline', functionId: 'FUNC_MAINCITY', csb: 'mainCity/MainCityLayer' });

  // 底部按钮 -> 模块 ID（唯一来源，替换旧 game.js 中错误的 bottomMap）
  const BOTTOM_MAP = {};
  Object.keys(E).forEach(id => {
    if (E[id].button && E[id].group !== 'nav') BOTTOM_MAP[E[id].button] = id;
  });
  // NavigationBotMenu 六格 -> 模块 ID
  const NAV_MAP = {
    Button_home: 'city',
    Button_team: 'team',
    Button_fuben: 'chapters',
    Button_adventure: 'adventure',
    Button_task: 'task',
    Button_shop: 'recharge'
  };
  const NAV_LABELS = {
    Button_home: '主城', Button_team: '阵容', Button_fuben: '副本',
    Button_adventure: '冒险', Button_task: '任务', Button_shop: '商城'
  };

  window.ENTRANCES = E;
  window.BOTTOM_MAP = BOTTOM_MAP;
  window.NAV_MAP = NAV_MAP;
  window.NAV_LABELS = NAV_LABELS;
})();
