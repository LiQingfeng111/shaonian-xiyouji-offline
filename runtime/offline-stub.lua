-- 离线数据桩（P13 · 逻辑级还原）
-- 只补原版依赖原生 SDK / 联网服务端返回的运行时数据，在原版 GlobalVar 初始化完成后注入；
-- 所有业务 Lua 保持原版一字不改。
--
-- 注入原则：
--   不直接改业务数据类的内部字段，一律调用原版协议处理函数写数据时所用的同一个数据入口方法
--   （VipHandler -> VipData:setVipData、CoreHandler -> UserData:setBaseData、
--     RechargeHandler -> MonthCardData:setMonthCardServerData ...），并按原版协议字段名传参；
--   需要驱动全局单例的，按原版处理函数的顺序派发事件。
--   界面上的每个数字 / 红点 / 可见性都由原版「协议入口 -> 数据类方法 -> 事件 -> 场景刷新」链路算出。

local __day = 86400
local __now = 0

-- ============================================================================
-- 0) 引擎桥接：Cocos TextureCache:addImageAsync 返回的纹理对象 -> display.newSprite
--    cc.TextureCache:addImageAsync 在本运行时返回 { path = ... }（原版返回 cc.Texture2D 对象），
--    原版 MissionIslandMapNode / ImageLoader / MainCityScene 会把该对象直接传给 display.newSprite(texture)；
--    display.newSprite 只识别 string / cc.SpriteFrame / cc.Texture2D，table 会走 invalid 分支得到无贴图空精灵
--    （仙山浮岛等异步贴图整层缺失的根因）。此处仅做引擎对象类型适配，业务 Lua 一字不改。
-- ============================================================================
if display and display.newSprite and not display.__tex_sprite_patched then
  local __orig_newSprite = display.newSprite
  function display.newSprite(filename, x, y, params)
    if type(filename) == 'table' and filename.path then filename = filename.path end
    return __orig_newSprite(filename, x, y, params)
  end
  display.__tex_sprite_patched = true
end

-- ============================================================================
-- 1) 平台代理桩：原版依赖本地 SDK 才有的能力
-- ============================================================================
if G_PlatformProxy then
  function G_PlatformProxy:getLoginServer()
    return { id = 1, name = '离线服', ip = '127.0.0.1', port = 0, area_id = 1 }
  end
  function G_PlatformProxy:showDebugInfo() end
  function G_PlatformProxy:getUserId() return 'offline_player' end
  function G_PlatformProxy:getUserName() return '离线玩家' end
  function G_PlatformProxy:getServerId() return 1 end
  function G_PlatformProxy:isGuest() return false end
  function G_PlatformProxy:getPayToken() return '' end
  -- 真机 Android 14 AVD 为高画质档，离线不识别设备型号时按高配处理，
  -- 避免原版 MainCityRequestHelper.requestQualitySet 误弹低画质提示
  function G_PlatformProxy:isLowMachine() return false end
end

-- ============================================================================
-- 2) 服务器时间：CoreHandler:_recvGetServerTime -> G_ServerTime:setTime(t, zone)
--    真机 18-maincity-full.png 采集于 2026-12-29 夜间（夜间背景 maincity_bg_f02、
--    「大圣有礼」倒计时 22:34:33）。离线引擎 ufhelper:getCurrentTime() 恒返回 0，
--    不注入时原版 ServerTime 停在 1970-01-01：昼夜判定 isTodayNight()=false、
--    所有服务端时间窗活动关闭。
-- ============================================================================
if G_ServerTime and G_ServerTime.setTime then
  G_ServerTime:setTime(1798552800, 8) -- 2026-12-29 22:00:00 UTC+8
end
__now = G_ServerTime and G_ServerTime:getTime() or 0

-- ============================================================================
-- 3) 超级服标记：CoreHandler:_recvGetServerSuperStatus -> UserData:setServerSuperStatus
--    真机为 1 级 QA/超级服账号（isInSuperServer()==true），原版 FunctionCheck
--    据此走 function_level_info.super_level 判定功能开放与封锁。
-- ============================================================================
if G_Me and G_Me.userData then
  G_Me.userData:setServerSuperStatus(1)
end

-- ============================================================================
-- 4) VIP：VipHandler:_recvVipDataHandler -> G_Me.vipData:setVipData(data)
--    顶栏徽标由 TopRoleInfo 读 vipData:getVipLevel()：>20 显示
--    lang_vip_value_short1(vipLevel-20)（真机基准为 SVIP5 -> level=25）；
--    setVipData 内部还会按 vip_function_info 初始化 VIP 特权数据。
-- ============================================================================
if G_Me and G_Me.vipData then
  G_Me.vipData:setVipData({ level = 25, exp = 0 })
end

-- ============================================================================
-- 5) 角色基础信息：CoreHandler:_recvRoleInfo (S2C_GetUser)
--    setBaseData 写 id/name/level/vit/spirit/gold/money/power/exp/viagra/...
--    并维护 lastData（顶栏 NumberChanger 差值动画依据）；
--    EVENT_RECV_ROLE_INFO 由 RecoverManager 监听并 reset 体力/精力/降妖令/巡游/高级巡游回复单元。
--    真机 18-maincity-full.png：
--      名字「随心的灵佛」、战力 3143、体力 100、精力 30、
--      元宝 888万（TextHelper.getAmountText(8880000)）、银两 8888万（88880000）。
-- ============================================================================
if G_Me and G_Me.userData then
  local __roleInfo = {
    id = 1,
    name = '随心的灵佛',
    level = 1,
    glory_level = 0,
    vit = 100,
    spirit = 30,
    refresh_vit_time = __now + 300,
    refresh_spirit_time = __now + 300,
    exp = 0,
    money = 88880000,
    gold = 8880000,
    power = 3143,
    battle_suppress = 0,
    mana = 0,
    prestige = 0,
    tower_resource = 0,
    viagra = 0,
    refresh_viagra_time = 0,
    soul = 0,
    medal = 0,
    recruiting_zy_point = 0,
    forbid_battle_time = 0,
    world_boss_fight_time = 0,
    last_drink_time = 0,
    jade = 0,
    guide_id = 0,
    first_boss = 0,
    guild_id = 0,
    guild_contribution = 0,
    guild_leave_time = 0,
    guild_name = '',
    guild_position = 0,
    create_time = __now,
    wx_share = 0,
    soul_jade = 0,
    avatar = 0,
    last_star_redpacket_time = 0,
    fierce_medal = 0,
    show_vip = 0,
    show_chat_frame = 0,
    title = 0,
    cool_name = { id = 0, end_time = 0 },
    dress_id = 0,
    battle_pet = 0,
    wing_id = 0,
    zodiac_id = 0,
    rename_time = 0,
    rename_count = 0,
    parade_count = 0,
    senior_parade_count = 0,
    refresh_parade_count_time = 0,
    refresh_senior_parade_count_time = 0,
    plant_exp = 0,
    plant_level = 1,
    identity_award = 0,
    wechat_frame = false,
    frame_active_time = {},
    chat_frame_active_time = {},
    emotion_group_active_time = {},
    transfer_peach_left_exp = 0,
    refund_forbid_type = 0,
    actived_background = {},
    ling_wus = {},
    ling_wu_value = {},
    zodiacs = {},
    tiny_charge_count = 0,
  }
  G_Me.userData:setBaseData(__roleInfo)
  G_Me.rechargeData:setTinyRechargeCount(__roleInfo.tiny_charge_count)
  -- 首次进入主城不触发 0 -> 3143 的跳字动画，直接呈现真机基准战力
  -- （TopRoleInfo 用 getLastMainCityPower() 作为动画起点）
  G_Me.userData:setLastMainCityPower(__roleInfo.power)
  uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_RECV_ROLE_INFO, nil, false, nil)
end

-- ============================================================================
-- 6) 上阵阵容：TeamHandler -> TeamData:setAll / setFightKnight / updateFightResource
--    真机基准（12-team.png / 18-maincity-full.png）：1 号位男主角「随心的灵佛」、
--    2 号位「少年小紫」，3 号位起未开放。
-- ============================================================================
if G_Me and G_Me.teamData then
  local __common = {
    level = 1, rank_lv = 0, exp = 0, association = {},
    destiny_lv = 0, destiny_exp = 0, destiny_time = 0, history_materials_num = 0,
    instrument_lv = 0, instrument_rank = 0, instrument_exp = 0, instrument_star = 0,
    awaken_lv = 0, items = {}, refine_attr = {}, instrument_refine = 0,
    instrument_refine_materials = {}, change_level = 0, star_level = 0,
    swallow_exp = 0, swallow_items = {}, wudao_node_update = {}, forge_lv = 0,
    update_sliver = 0, seal_sprite_id = 0,
  }
  local __k1, __k2 = {}, {}
  for k, v in pairs(__common) do __k1[k] = v; __k2[k] = v end
  __k1.id, __k1.base_id = 1, 1
  __k2.id, __k2.base_id = 2, 3432
  G_Me.teamData:setAll({ __k1, __k2 })
  G_Me.teamData:setFightKnight({ first_team = { 1, 2 }, first_formation = { 1, 2, 3, 4, 5, 6 } })
  -- 原版 S2C_FightResource 会为每个阵位建立 flag_1.slot_1..4 空装备位；
  -- 离线无服务端装备下发时通过原版 updateFightResource 初始化，避免 TeamMainLayer 读 nil
  for __pos = 1, 6 do
    for __slot = 1, 4 do
      G_Me.teamData:updateFightResource(__pos, 1, __slot, 0)
    end
  end
end

-- 离线无服务端活动列表时 WListView 尚未 reloadData，等价于服务端下发空列表
local WListView = require("app.ui.WListView")
if WListView then
  local __orig_getCreatedCells = WListView.getCreatedCells
  function WListView:getCreatedCells()
    return __orig_getCreatedCells(self) or {}
  end
end

-- ============================================================================
-- 7) 三圣试炼：ThreeSaintsHandler:on_msg_S2C_ThreeSaintsPlayInfo -> ThreeSaintsData:initData
--    协议字段：play_info[i] = {play_type, is_open, now_stage}、num（剩余次数）、
--    box_info[i] = {box_type, box_stage, box_is_award}
-- ============================================================================
if G_Me and G_Me.threeSaintsData then
  local C = require("app.const.ThreeSaintsConst")
  G_Me.threeSaintsData:initData({
    play_info = {
      { play_type = C.NORMAL, is_open = 0, now_stage = 1 },
      { play_type = C.ELITE, is_open = 0, now_stage = 1 },
      { play_type = C.INCUBI, is_open = 0, now_stage = 1 },
    },
    num = 0,
    box_info = {},
  })
end

-- ============================================================================
-- 8) 主城 TOPMENU 16 格入口（7+7+2）对齐 18-maincity-full.png
--    可见性由 MainCityLayer:_checkTopBtnsStatus 决定：
--      G_Responder.funcIsVisible(functionId)（function_level_info：1 级超级服全部通过）
--      AND menuData.isFuncVisible()（MainCityConfig TOPMENU，下面逐个还原其数据来源）
--    红点由 MainCityLayer:_checkBtnsRedPoint -> RedPointHelper.isValueReach(functionId) 决定。
-- ============================================================================

-- 8.1) 首充豪礼 fid=5003：RechargeHandler:_recvNewFirstChargeGetInfo ->
--      NewFirstRechargeData:setFirstRechargeInfo(ret=1, login_day, award_days)
--      hasFirstRechargeAwards() = (#award_days < 3) 决定可见；
--      hasRedPoint() = login_day > #award_days；真机按钮可见且无红点 -> login_day=1 已领第 1 天
if G_Me and G_Me.newFirstRechargeData then
  G_Me.newFirstRechargeData:setFirstRechargeInfo({ ret = 1, login_day = 1, award_days = { 1 } })
end

-- 8.2) 福利月 fid=11022：AnniversaryActivityHandler:_recvGetAnniversaryInfo ->
--      AnniversaryActivityData:initData(start_time, end_time, view_end_time, version, ...)
--      可见性 = anniversaryActivityData:isAtViewTime() = _isAtTime(_startTime, _viewEndTime)
if G_Me and G_Me.anniversaryActivityData then
  G_Me.anniversaryActivityData:initData({
    start_time = __now - 30 * __day,
    end_time = __now + 30 * __day,
    view_end_time = __now + 30 * __day,
    -- version=101：原版 getActivityVersionId() 取 anniversary_version_info[101]
    -- （anniversary_name="福利月"、enter_icon="icon_activity_enter16"），
    -- 真机基准按钮名即为「福利月」；version=0 时原版回退 101，但显式下发才是协议真实形态
    version = 101,
    last_version = 0,
    is_thank = false,
    sign_days = 0,
    sign_last_time = 0,
    discount_shop_counts = {},
    word_shop_counts = {},
    tasks = {},
    total_avsy_active = 0,
    daily_avsy_active = 0,
    avsy_active = 0,
    avsy_cur_step = 0,
    last_word_shop_counts = {},
  })
end

-- 8.3) 七日活动 fid=5230 + 开服七日礼 fid=10291：
--      Days7ActivityHandler:_recvGetActivityInfo -> Days7ActivityData:setActivityData(bufferData)
--      可见性 = days7ActivityData:isShow(1) / isShowByVersion(1, 5)（依赖 _versionId=days7_id > 5）
--      红点：5230 -> hasAwardActivity(1)（第 1 天任务达标）；10291 -> canGetAwardByType(1)（签到可领）
--      真机基准两者均有红点 -> 下发第 1 天可领进度：签到任务 type=1001、积分任务 type=29 达标
if G_Me and G_Me.days7ActivityData then
  G_Me.days7ActivityData:setActivityData({
    start_time_1 = __now - __day,
    end_time_1 = __now + 6 * __day,
    reward_time_1 = __now + 13 * __day,
    current_day = 1,
    days7_id = 6, -- >5 才会显示「开服七日礼」并启用签到奖励列表
    tasks = {
      { type = 1001, value = 1, value2 = 1, reward_ids = {} },
      { type = 29, value = 999999, value2 = 999999, reward_ids = {} },
    },
    shops = {},
    sales = {},
  })
end

-- 8.4) PlayInfoBaseData：CommonHandler:_recvGetPlayInfo -> playInfoBaseData:setServerData(data)
--      （S2C_GetPlayInfoBase，父类按 begin_time/end_time/has_redpoint 初始化各子活动数据）
--      - 开局一颗蛋 fid=10451：openOneEggData:isActiveTime()（窗口内且未通关阶段）
--      - 骨折商店 fid=20006：fractureShopData:isShowInMainCity()（窗口内且未购买）
--      - 无限抽 fid=10450：unlimitedAwardsData:isOpen()（窗口内）
if G_Me and G_Me.playInfoBaseData then
  G_Me.playInfoBaseData:setServerData({
    open_one_egg = {
      begin_time = __now - __day, end_time = __now + 30 * __day,
      award_time = __now + 31 * __day, has_redpoint = true,
    },
    fracture_shop = {
      begin_time = __now - __day, end_time = __now + 30 * __day,
      award_time = __now + 31 * __day, has_redpoint = true,
    },
    infinite_pumping = {
      begin_time = __now - __day, end_time = __now + 30 * __day,
      award_time = __now + 31 * __day, has_redpoint = true,
    },
  })
end

-- 8.5) 无限抽 fid=10450：UnlimitedRewardsHandler:on_msg_S2C_InfinitePumpingInfo /
--      on_msg_S2C_InfinitePumpingAward -> UnlimitedAwardsData:setData(data)
--      入口可见性（MainCityConfig TOPMENU isFuncVisible）与红点（RedPointHelper）
--      都取 unlimitedAwardsData:isRedPoint() = isOpen() and isTodayCanSign(当日)
--      isTodayCanSign 读 _dateInfo[localdate.day].Value == UnlimitedAwardsStatus[3](=2 可领取)。
--      真机 18-maincity-full.png：无限抽入口可见但无红点（账号当日已签到）。
--      原版链路里能产生「可见 + 无红点」的只有一种窗口：入口按「当日可领取(2)」建出后，
--      当天签到回包把当日状态改成「已领取(3)」，而原版刷新路径只重算红点
--      （MainCityLayer:_checkBtnsRedPoint({FUNC_ACTIVITY_UNLIMITED_REWARD}) 只改 Image_red_dot，
--      不重算按钮显隐）。这里按同样的协议入口与时序复现，不改任何内部字段。
if G_Me and G_Me.unlimitedAwardsData then
  local UC = require("app.const.UnlimitedAwardsConst")
  local today = tonumber(os.date("%d", __now)) or 1
  local function __makeDateInfo(todayStatus)
    local list = {}
    for i = 1, today do
      list[i] = { Key = i, Value = (i == today) and todayStatus or UC.UNLIMITED_AWARDS_STATUS[4] }
    end
    return list
  end
  -- S2C_InfinitePumpingInfo：当日可领取
  G_Me.unlimitedAwardsData:setData({
    ret = G_NetMsgError.RET_OK,
    day_is_award = __makeDateInfo(UC.UNLIMITED_AWARDS_STATUS[3]),
    days = today,
    miss_days = 0,
  })
  local handle
  handle = cc.Director:getInstance():scheduleScriptFunc(function()
    if handle then cc.Director:getInstance():unscheduleScriptEntry(handle) end
    -- S2C_InfinitePumpingAward 回包：当日已领取，再由原版只刷新该按钮红点
    G_Me.unlimitedAwardsData:setData({
      ret = G_NetMsgError.RET_OK,
      day_is_award = __makeDateInfo(UC.UNLIMITED_AWARDS_STATUS[4]),
      days = today,
      miss_days = 0,
    })
    local scene = cc.Director:getInstance():getRunningScene()
    local kids = (scene and scene.getChildren and scene:getChildren()) or {}
    for i = 1, #kids do
      local layer = kids[i]
      if layer and layer._btnMap and layer._checkBtnsRedPoint then
        layer:_checkBtnsRedPoint({ G_FunctionConst.FUNC_ACTIVITY_UNLIMITED_REWARD })
      end
    end
  end, 0.05, false)
end

-- 8.6) 膨胀红包 fid=20005：ExpandRedPacketHandler:_onRedBagInfo (S2C_InflatableRedBag)
--      is_buy: 0 未购买（入口可见、无红点）/ 1 已购买（红点）/ 2 已领取（入口关闭）
--      ExpandRedPacketData:isOpen() = not (_buyState == 2)，hasRedPointer() = _buyState == 1
if G_Me and G_Me.expandRedPacketData then
  local __redBag = { ret = G_NetMsgError.RET_OK, is_buy = 0, award_type = 0 }
  if __redBag.ret == G_NetMsgError.RET_OK then
    G_Me.expandRedPacketData:setBuyState(rawget(__redBag, 'is_buy'))
    G_Me.expandRedPacketData:setAwardType(rawget(__redBag, 'award_type'))
    uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_EXPAND_RED_PACKET_GET_INFO, nil, false, __redBag)
  end
end

-- 8.7) 返利商城 fid=10452：可见性 = ActivityData:isShowGMShop()，原版读本地开关
--      storage.rolePath("specialGMChat")==1（GM 下发）；真机基准无此入口 -> 0
do
  local storage = require("app.storage.storage")
  storage.save(storage.rolePath("specialGMChat"), 0)
end

-- 8.8) 「大圣有礼」横幅 + 22:34:33 倒计时：
--      MainCityScene:onEnter -> TimeLimitPushEntry -> ActivityDataCustom:getSimplePayQuestListByTag
--      ActivityCustomHandler:_recvCustomActivityInfo -> activityData.custom:setActivityList(data)
--        + exclusivePackageData:refreshData() + EVENT_CUSTOM_ACTIVITY_INFO
local AC = require("app.const.ActivityConst")
local __left = 22 * 3600 + 34 * 60 + 33
local __awardTime = __now + __left
if G_Me and G_Me.activityData and G_Me.activityData.custom then
  local actId = 90001
  local questId = 9000101
  local __custom = {
    ret = G_NetMsgError.RET_OK,
    activity = {{
      act_id = actId,
      title = G_lang.get("lang_activity_simple_pay_title_1"),
      quest_type = AC.QUEST_TYPE_PAY_SIMPLE_RECHARGE,
      start_time = __now - __day,
      end_time = __awardTime + __day,
      award_time = __awardTime,
    }},
    quest = {{
      act_id = actId,
      quest_id = questId,
      quest_type = AC.QUEST_TYPE_PAY_SIMPLE_RECHARGE,
      param1 = "0",
      param2 = "1",
      opt_awards = {},
    }},
    user_quest = {{
      act_id = actId,
      quest_id = questId,
      progress = 0,
      progress_second = 0,
      award_times = 0,
    }},
  }
  if __custom.ret == G_NetMsgError.RET_OK then
    G_Me.activityData.custom:setActivityList(__custom)
    G_Me.activityData.exclusivePackageData:refreshData()
    uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_CUSTOM_ACTIVITY_INFO, nil, false, __custom)
  end
end

-- 8.9) 真机基准为主城干净态（无自动弹窗）：
--      MainCityRequestHelper.requestAll 的弹窗判据依赖本地提示记录
--      UserBehaviorData:getCommonCheck / getDayTipSetting（今日已提示则不再弹）
if G_Me and G_Me.userBehaviorData then
  -- 新服竞赛弹窗：ActivityDay7MatchPop（key: activity_day7_match_com_pop）
  G_Me.userBehaviorData:setCommonCheck("activity_day7_match_com_pop", true)
  -- 开服七日签到弹窗：Days7SignInPop（key: Days7SignInPop_Key）
  G_Me.userBehaviorData:setCommonCheck("Days7SignInPop_Key", true)
  -- 直购弹窗：ActivitySimplePayPop（day_tip_setting: sim_pay_pop2）
  G_Me.userBehaviorData:setDayTipSetting("sim_pay_pop2", __now)
end

-- ============================================================================
-- 9) 充值 / 月卡：RechargeHandler:_recvRecharge (S2C_GetRecharge)
--    rechargeData:setServerData(recharge_money) / setHasRecharged(has_charge) /
--    setHasGotRechargeAwards(receive_first_charge) / monthCardData:setMonthCardServerData(mc)
--    真机「充值」按钮(1002)红点来源：MonthCardData:hasRedPoint()（持有月卡 id=10021 且有未领元宝
--    using_state=true），不是额外补的红点。
-- ============================================================================
if G_Me and G_Me.monthCardData then
  local __recharge = {
    recharge_money = {},
    has_charge = false,
    receive_first_charge = false,
    mc = {
      { id = 10021, expire_days = 30, using_state = true },
    },
  }
  G_Me.rechargeData:setServerData(__recharge.recharge_money)
  G_Me.rechargeData:setHasRecharged(__recharge.has_charge)
  G_Me.rechargeData:setHasGotRechargeAwards(__recharge.receive_first_charge)
  G_Me.monthCardData:setMonthCardServerData(__recharge.mc)
  uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_RECHARGE_GET_INFO, nil, false, nil)
end

-- ============================================================================
-- 10) 章节列表：ChapterHandler:_recvChapterList -> allChapterData:setAllChapterData(data)
--     空进度由 ChapterBaseData:_initClientData 按 story_chapter 配置建全部章节，
--     NormalChapterData:_afterSetServerData 自动开放第一章。
-- ============================================================================
if G_Me and G_Me.allChapterData then
  G_Me.allChapterData:setAllChapterData({ chapters = {}, e_chapters = {} })
end

-- ============================================================================
-- 11) 主城右侧「专属福利」滚动按钮红点（对齐 18-maincity-full.png）：
--     毕业阵容(9020)/幻金全免(9017)/共享充值(9019) 有红点，无限真充(9016) 无。
--     CommonHandler:_recvRedPointNotify -> redPointData:setAll(data)
--     RedPointHelper 读 RedPointData 位表（indices 33/34/36/38）
-- ============================================================================
if G_Me and G_Me.redPointData then
  -- 本 VM 的 Lua 5.3 位运算按 32 位截断（1<<33 == 0），原版引擎为 LuaJIT/double；
  -- 用浮点幂表达高位掩码，t[n] 对应 bit(n-1)
  -- 专享福利(34=2^33)/共享充值(36=2^35)/毕业阵容(38=2^37)；无限真充(33) 按真机基准不亮
  G_Me.redPointData:setAll({ mask = 2 ^ 33 + 2 ^ 35 + 2 ^ 37 })
end

-- ============================================================================
-- 12) 百万真充 fid=20007：MillionRechargeHandler:_recvGetInfo -> updateUserAwards(user_awards)
--     hasAvailableRewards() 遍历 quests[*].Value == 1（act_type=3 免费奖励）
-- ============================================================================
if G_Me and G_Me.millionRechargeData then
  G_Me.millionRechargeData:updateUserAwards({
    { act_type = 3, is_recharge = false, quests = { { Key = 1, Value = 1 } } },
  })
end

-- ============================================================================
-- 13) GM 刷充 fid=gm_brush_punching：
--     GMBrushPunchingHandler:_recvGmInfinitePrivilegeInfo -> setGmInfinitePrivilegeInfoData
--     协议字段 requirement（无限特权条目 Value==1 表红点），
--     getAllRedPoint() 组合永久卡/真充/基金/特权购买/无限特权五个红点
-- ============================================================================
if G_Me and G_Me.gMBrushPunchingData then
  G_Me.gMBrushPunchingData:setGmInfinitePrivilegeInfoData({
    requirement = { { Key = 1, Value = 1 } },
  })
end

-- ============================================================================
-- 14) 百元/千元免单 fid=10460：ActivityHandler:_recvThousandFreeShippingInfo
--     (S2C_ThousandFreeShippingInfo, 需 ret==RET_OK) 直接写 G_Me.ThousandFreeShippingData
--     并派发 EVENT_THOUSANDS_FREE_INFO / EVENT_RED_POINT_UPDATE / EVENT_MAIN_CITY_CHECK_ENTRYS。
--     入口可见：is_awards 非全部 Value==2（已领完）；红点：某项 Value==1（可领）
-- ============================================================================
do
  local __thousand = {
    ret = G_NetMsgError.RET_OK,
    accumulate_time = 0,
    is_awards = { { Key = 1, Value = 1 } },
  }
  if __thousand.ret == G_NetMsgError.RET_OK then
    G_Me.ThousandFreeShippingData = G_Me.ThousandFreeShippingData or {}
    G_Me.ThousandFreeShippingData.accumulate_time = rawget(__thousand, "accumulate_time") or 0
    G_Me.ThousandFreeShippingData.is_awards = rawget(__thousand, "is_awards") or { 0, 0, 0 }
    uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_THOUSANDS_FREE_INFO, nil, false, __thousand)
    uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_RED_POINT_UPDATE, nil, false)
    uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_MAIN_CITY_CHECK_ENTRYS, nil, false)
  end
end

-- ============================================================================
-- 15) 仙界副本 fid=1300（底部「副本」红点之一）：
--     FairyLandHandler:_onGetFairylandData -> FairyLandData:setServerData(data)
--     hasRedPoint() 含 _getChallengeLeftTime()>0
--       = VIP 每日次数(getVipTimesByFuncId(13001)) - use_count + extra_count
--     真机基准「副本」按钮无红点 -> 今日次数已用完：use_count = VIP 上限
-- ============================================================================
if G_Me and G_Me.fairyLandData then
  local total = 0
  if G_Me.vipData and G_Me.vipData.getVipTimesByFuncId then
    total = G_Me.vipData:getVipTimesByFuncId(13001) or 0
  end
  G_Me.fairyLandData:setServerData({ use_count = total, extra_count = 0, fairylands = {} })
end

-- ============================================================================
-- 16) 招募（商城默认页签）：RecruitingHandler:_onRecruitInfo (S2C_RecruitInfo)
--     -> RecruitingData:setServerData(data) + EVENT_RECRUITING_GOT_INFO
--     真机 23-shop.png：
--       - 红将卡「剩余免费次数 3/3」= lp_free_count 3 / NORMAL_FREE_TIMES_PER_DAY 3
--       - 金将卡「凌晨0点重置免费次数」= JP_RESET_TIME 0
--       - 底部「拥有：招募令 0 / 高级招募令 0」= propsData 为空时 getPropItemNum 返回 0
--       - 两张卡右上角均有红点：hasNormalRedPoint() 需 lp_free_count>0 且 lpleftCount>=1；
--         hasJpRedPoint() 需 jp_free_count>0 且 jpleftCount>=1
--       - 商城页签「招募」红点 = recruitingData:hasRedPoint()
-- ============================================================================
if G_Me and G_Me.recruitingData then
  local __recruit = {
    jp_free_count = 1,
    lp_free_count = 3,
    jp_recruited_times = 0,
    lp_common_count = { left_count = 100 },
    jp_common_count = { left_count = 100 },
  }
  G_Me.recruitingData:setServerData(__recruit)
  uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_RECRUITING_GOT_INFO, nil, false, __recruit)
end

-- ============================================================================
-- 17) 商城固定商店：ShopScene:onEnter -> ShopCommonData:requestShopData(FIXED_SHOP_ID)
--     -> ShopCommonHandler:sendGetShopInfo -> (服务端 S2C_ShopInfoNtf)
--     -> ShopCommonData:setShopData + EVENT_SHOP_INFO_NTF -> ShopScene:_onGetShopInfo
--     离线无服务端回包：对请求生成 ret=RET_OK、goods 未购买的商店回包；
--     _hasShopInfo 置真后 ShopScene:_updateRedPoint 才会刷新页签红点
--     （招募=hasRedPoint()、道具=isShopShowRed()、充值=月卡/VIP红点）。
-- ============================================================================
if G_HandlersManager and G_HandlersManager.shopCommonHandler then
  function G_HandlersManager.shopCommonHandler:sendGetShopInfo(shop_id)
    local __reply = {
      shop_id = shop_id,
      ret = G_NetMsgError.RET_OK,
      fixed_shop = { goods = {} },
    }
    if __reply.ret == G_NetMsgError.RET_OK then
      G_Me.shopCommonData:setShopData(__reply)
      uf_eventManager:dispatchEvent(G_EVENTMSGID.EVENT_SHOP_INFO_NTF, nil, false, __reply)
    end
  end
end
