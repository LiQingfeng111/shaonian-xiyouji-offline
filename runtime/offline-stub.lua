-- 离线数据桩：只补原版依赖原生 SDK / 联网服务端返回的运行时数据，
-- 在原版 GlobalVar 初始化完成后注入；所有业务 Lua 保持原版一字不改。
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

-- 离线存档：对齐 Android 14 API34 真机基准 18-maincity-full.png / 12-team.png
-- 真机为 1 级 QA/超级服账号（_superStatus=1），由原版 FunctionCheck.funcIsOpened /
-- funcIsVisible 按 function_level_info.super_level 自然判定功能开放与封锁，不绕过原版逻辑
if G_Me and G_Me.userData then
  local u = G_Me.userData
  u.id = 1
  u.name = '随心的灵佛'
  u.level = 1
  u._superStatus = 1
  u.vit = 100
  u.spirit = 30
  u.money = 88880000
  -- 真机 18-maincity-full.png 顶栏元宝为「888万」；原版 TopRoleInfo:_onUserDataUpdate
  -- 经 TextHelper.getAmountText(u.gold)（>=1000000 才折算「万」），故服务端 gold=8880000
  u.gold = 8880000
  u.power = 3143
  -- 首次进入主城不触发 0 -> 3143 的跳字动画，直接呈现真机基准战力
  u:setLastMainCityPower(3143)
  -- 服务端 ling_wus 下发的兵器灵魂列表；UserData:ctor 默认 0，会影响 WeaponSoulData 遍历
  u.weaponSoulId = rawget(u, 'ling_wus') or {}
end

-- 真机服务器时间：18-maincity-full.png 采集于 2026-12-29 夜间（夜间背景 maincity_bg_f02、
-- 「大圣有礼」倒计时 22:34:33）。离线引擎 ufhelper:getCurrentTime() 恒返回 0，
-- 原版 ServerTime:ctor 的 _t=0（1970-01-01 08:00:00）导致 getIsTodayNight()=false、
-- 全部服务端时间窗活动关闭；按原版 ServerTime:setTime 协议注入真机服务器时间
if G_ServerTime and G_ServerTime.setTime then
  G_ServerTime:setTime(1798552800, 8) -- 2026-12-29 22:00:00 UTC+8
end
if G_Me and G_Me.vipData then
  -- 真机 18-maincity-full.png 顶栏徽标为「SVIP5」：原版 TopRoleInfo 对 vipLevel>20 显示 SVIP(vipLevel-20)
  G_Me.vipData._level = 25
end

-- Android 14 真机基准上阵阵容（12-team.png / 18-maincity-full.png）：
-- 1 号位男主角「随心的灵佛」、2 号位「少年小紫」，3 号位起仍未开放。
-- 直接调用原版 TeamData 的服务端协议入口 setAll / setFightKnight，
-- 由原版 _createKnightDataUnit 生成 cfgData / cfgRankData / serverData，业务 Lua 不改。
if G_Me and G_Me.teamData then
  -- 服务端 S2C_AllKnight 字段（TeamData:_createKnightDataUnit 直接读取，不补会让阵容页读 nil）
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

-- 三圣试炼：play_info 由服务端下发，离线给出三种模式的默认开启数据
if G_Me and G_Me.threeSaintsData then
  local C = require("app.const.ThreeSaintsConst")
  local d = G_Me.threeSaintsData
  for _, mode in ipairs({C.NORMAL, C.ELITE, C.INCUBI}) do
    if not d._PlayInfo[mode] then
      d._PlayInfo[mode] = { isOpen = 0, nowStage = 1 }
    end
  end
end

-- ============================================================================
-- 主城 TOPMENU 16 格入口对齐 18-maincity-full.png（7+7+2）
-- 可见性由 MainCityLayer:_checkTopBtnsStatus (MainCityLayer.luac:1328-1348) 决定：
--   G_Responder.funcIsVisible(functionId) [FunctionCheck.luac:83-98 -> function_level_info]
--   AND menuData.isFuncVisible() [MainCityConfig.luac TOPMENU]
-- 1 级 QA/超级服（_superStatus=1）下 function_level_info 已全部通过，剩余全部由
-- 服务端下发的活动开启时间 / 领奖状态 / 开关字段决定；以下只补离线服务端数据，
-- 不改配置表与业务 Lua。
-- ============================================================================
local __now = G_ServerTime and G_ServerTime:getTime() or 0
local __day = 86400

-- 1) 首充豪礼 fid=5003：MainCityConfig.luac:212-214
--    G_Me.newFirstRechargeData:hasFirstRechargeAwards() <- NewFirstRechargeData:setFirstRechargeInfo
if G_Me and G_Me.newFirstRechargeData then
  G_Me.newFirstRechargeData:setFirstRechargeInfo({ ret = 1, login_day = 1, award_days = {} })
end

-- 2) 福利月 fid=11022：MainCityConfig.luac:242-244
--    G_Me.anniversaryActivityData:isAtViewTime() <- _isAtTime(_startTime,_viewEndTime)
if G_Me and G_Me.anniversaryActivityData then
  local d = G_Me.anniversaryActivityData
  d._startTime = __now - 30 * __day
  d._endTime = __now + 30 * __day
  d._viewEndTime = __now + 30 * __day
end

-- 3) 七日活动 fid=5230 + 开服七日礼 fid=10291：MainCityConfig.luac:284-286 / 307-309
--    G_Me.days7ActivityData:isShow(1) / isShowByVersion(1,5)
--    <- Days7ActivityData:setBaseInfo + rawget(bufferData,"days7_id")
if G_Me and G_Me.days7ActivityData then
  local d = G_Me.days7ActivityData
  d:setBaseInfo({
    start_time = __now - __day,
    end_time = __now + 6 * __day,
    reward_time = __now + 13 * __day,
  })
  d._versionId = 6 -- >5 才会显示「开服七日礼」
end

-- 4) PlayInfoBaseData 服务端 S2C_PlayInfo 协议：一次性下发活动窗口与红点
--    PlayInfoBaseData.luac:37-95 / 797-819
--    - 无限抽 fid=10450：UnlimitedAwardsData:isRedPoint() (MainCityConfig.luac:787-789)
--    - 开局一颗蛋 fid=10451：OpenOneEggData:isActiveTime() (MainCityConfig.luac:799-801)
--    - 骨折商店 fid=20006：FractureShopData:isShowInMainCity() (MainCityConfig.luac:1390-1392)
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
-- 无限抽红点：UnlimitedAwardsData:isTodayCanSign(localdate.day) 比对
-- UnlimitedAwardsConst.UNLIMITED_AWARDS_STATUS[3] (=2，可领取)，当日状态置 2
if G_Me and G_Me.unlimitedAwardsData then
  local dateInfo = {}
  local today = tonumber(os.date("%d", __now)) or 1
  for i = 1, today do
    dateInfo[i] = { Key = i, Value = 2 }
  end
  G_Me.unlimitedAwardsData:setData({ day_is_award = dateInfo, days = today, miss_days = 0 })
end
-- 膨胀红包 fid=20005：MainCityConfig.luac:1399-1401 -> ExpandRedPacketData:isOpen()
-- _buyState=0 即开放且无待领取红点（真机无红点）
if G_Me and G_Me.expandRedPacketData then
  G_Me.expandRedPacketData:setBuyState(0)
end
-- 返利商城 fid=10452：MainCityConfig.luac:811-813 -> ActivityData:isShowGMShop()
-- 真机基准无此入口，确保本地开关为 0
do
  local storage = require("app.storage.storage")
  storage.save(storage.rolePath("specialGMChat"), 0)
end

-- 5) 「大圣有礼」横幅 + 22:34:33 倒计时（MainCityScene:onEnter ->
--    regeditWidgets("timeLimitPushEntry") -> TimeLimitPushEntry:_initData ->
--    ActivityDataCustom:getSimplePayQuestListByTag(SIMPLE_PAY_GIFT_1) ->
--    TimeLimitPushNode:_initUI / updateTime）
--    通过原版 ActivityDataCustom:setActivityList 服务端协议入口下发直购活动
local AC = require("app.const.ActivityConst")
local __left = 22 * 3600 + 34 * 60 + 33
local __awardTime = __now + __left
if G_Me and G_Me.activityData and G_Me.activityData.custom then
  local actId = 90001
  local questId = 9000101
  G_Me.activityData.custom:setActivityList({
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
  })
end
-- 真机基准为主城干净态：新服竞赛/直购弹窗在真机已关闭，注入本地「今日已提示」标记，
-- 避免 MainCityRequestHelper.requestAll 自动弹出 ActivityDay7MatchPop / ActivitySimplePayPop
if G_Me and G_Me.userBehaviorData then
  G_Me.userBehaviorData:setCommonCheck("activity_day7_match_com_pop", true)
  G_Me.userBehaviorData:setDayTipSetting("sim_pay_pop2", __now)
end

-- 离线无服务端月卡协议：按原版 MonthCardData:setMonthCardServerData 入口初始化，
-- 避免 getMonthCardUnitById / resetData 读取尚未创建的 _monthCardList
if G_Me and G_Me.monthCardData then
  G_Me.monthCardData:setMonthCardServerData({})
end

-- 离线无服务端章节协议：按原版 AllChapterData:setAllChapterData 入口初始化空进度，
-- ChapterBaseData:_initClientData 会按 story_chapter 配置构建全部章节，
-- NormalChapterData:_afterSetServerData 自动开放第一章，避免 MissionScollerLayout 读取空的 _listData
if G_Me and G_Me.allChapterData then
  G_Me.allChapterData:setAllChapterData({chapters = {}, e_chapters = {}})
end

-- 离线无服务端角色信息推送：按原版 EVENT_RECV_ROLE_INFO -> RecoverManager:reset()
-- 初始化体力/精力/降妖令/巡游回复单元，避免 UserDetailLayer / ParadeLeftCountNode
-- 调用 getRecoverUnit 得到 nil
if G_RecoverManager then
  G_RecoverManager:reset()
end


-- 主城右侧「专属福利」滚动按钮红点（对齐 18-maincity-full.png）：
-- 毕业阵容(9020)/幻金全免(9017)/共享充值(9019) 在真机账号上有红点，无限真充(9016) 无
-- RedPointHelper.isValueReach -> RedPointData:isTeamGraduate/isGodFreeGeneral/isShareRechage/isUnlimitedRecharge
-- 均读取服务端 S2C_RedPoint 下发的位表 _redPointTable（RedPointData.luac:13-47，indices 33/34/36/38）
if G_Me and G_Me.redPointData then
  -- 注意：本 VM 的 Lua 5.3 位运算符按 32 位截断（1<<33 == 0），而原版引擎为 LuaJIT/double，
  -- bit.tobits(0)=空表；这里用浮点幂表达高位掩码，t[n] 对应 bit(n-1)
  -- 专享福利(34=2^33)/共享充值(36=2^35)/毕业阵容(38=2^37)；无限真充(33) 按真机基准不亮
  G_Me.redPointData:setAll({ mask = 2 ^ 33 + 2 ^ 35 + 2 ^ 37 })
end
-- 百万真充(20007) 红点：MillionRechargeHandler:hasAnyAvailableRewards ->
-- MillionRechargeData:updateUserAwards 服务端协议（quest.Value==1 表示有未领取奖励）
if G_Me and G_Me.millionRechargeData then
  G_Me.millionRechargeData:updateUserAwards({
    { act_type = 3, is_recharge = false, quests = { { Key = 1, Value = 1 } } },
  })
end
