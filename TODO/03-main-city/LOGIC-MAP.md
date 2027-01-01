# 主城逻辑映射：界面元素 ← 原版代码链路

> 目标：主城每个**数字 / 文字 / 红点 / 显隐**都能说清「由哪段原版代码算出、由哪个协议入口写入、由哪个事件刷新」，
> 而不只是某一帧画面一致。改一项服务端数据，界面必然按原版逻辑跟着变。
>
> 验证入口：
> - `tools/lua_logic_e2e.html`（27/27 PASS）：把原版数据类方法算出的期望值逐项与真实 DOM 比对，
>   并用「改原版数据入口 + 派发原版事件」验证界面跟随（VIP / 体力 / 首充红点 / 充值红点 / 膨胀红包显隐）。
> - `.local/probe_logic.js`：一次运行导出全部数据类状态 + 16 格 TOPMENU 的可见性/红点 + DOM 对照。
>
> 离线桩铁律（`runtime/offline-stub.lua`）：**不直接改业务数据类内部字段**，只调用原版协议处理函数
> 写数据时用的那个入口方法（并按原版协议字段名传参）；需要驱动全局单例时按原版处理函数顺序派发事件。
> 全文件唯一「非方法」写入是 `G_Me.ThousandFreeShippingData.accumulate_time / is_awards`——因为原版
> `ActivityHandler:_recvThousandFreeShippingInfo` 本身就是直接写这张全局表，没有数据类。

## 1. 顶栏 `TopRoleInfo`（`src_lua/app/scenes/mainCity/TopRoleInfo.luac`）

| 界面元素 | 显示值由谁算（唯一真源） | 数据写入（协议入口） | 场景刷新（事件 / 调用） | 离线桩（协议回包） |
|---|---|---|---|---|
| 角色名 `Text_name` | `G_Me.userData.name`；字色 = `teamData:getKnightDataByPos(1).cfgData.color` | `UserData:setBaseData` ← `CoreHandler:_recvRoleInfo`（S2C_GetUser） | `EVENT_RECV_ROLE_INFO` → `TopRoleInfo:_onChangeEvent` → `_onUserDataUpdate` | `setBaseData{ name='随心的灵佛' }` |
| 头衔图 `_imgTitle` | `userData.titleLevel`（= `user.title`）→ `TitleImageHelper.getTitleImagePathByID` | 同上 | 同上 | `title = 0`（无头衔） |
| 等级 `Text_level` | `G_lang.get("common_title_x_level",{level=userData.level})`；满级 `isMaxLevel()` 才显示 `Text_glory_level` | 同上 | 同上 | `level = 1` → 「1级」 |
| **VIP 徽标 `BitmapFontLabel_vip`**（贵宾几） | `G_Me.vipData:getVipLevel()`：`≤20` → `lang_vip_value_short`「贵N」+ `setScale(0.7)`；`>20` → `lang_vip_value_short1`「SVIP(N-20)」+ `setScale(0.5)` | `VipData:setVipData({level, exp})` ← `VipHandler:_recvVipDataHandler`（S2C_GetVip） | `EVENT_VIP_STATE_CHANGE` → `_onChangeEvent`；`onEnter` 也会首刷 | `setVipData{ level=25, exp=0 }` → 「SVIP5」 |
| 体力 `_tiliRes/Label_res_amount` | `G_lang.get("lang_common_top_amount",{cur=userData.vit,total=BasicFigureInfo.get(1).time_limit})`（上限 100）；变化用 `NumberChanger` 从 `userData:getLastData("vit")` 差值动画；自动回复 = `RecoverManager` 的 `RecoverVitUnit`（`refresh_vit_time`、`unit_time=360s`、`unit_recover=1`，到点 `setVitData` + `EVENT_RECV_ROLE_INFO`） | `UserData:setBaseData`（登录/全量）；`RecoverManager:reset()` 回复回调 `setVitData`；`setCurrCostValue`（消耗） | `EVENT_RECV_ROLE_INFO`（`RecoverManager:_onUserDataUpdate` 也监听它 → `reset()` 重建 5 个回复单元） | `setBaseData{ vit=100, refresh_vit_time=now+300 }` + 派发 `EVENT_RECV_ROLE_INFO` → 「100/100」 |
| 精力 `_jingliRes/Label_res_amount` | 同上，`userData.spirit` + `BasicFigureInfo.get(2).time_limit`（30，`unit_time=1800s`） | 同上（`setSpiritData`） | 同上 | `spirit = 30` → 「30/30」 |
| 元宝 `_goldRes/Label_res_amount` | `TextHelper.getAmountText(userData.gold)`（≥1,000,000 折算「万」） | `setBaseData`；资源增量 `CoreHandler:_recvGetResource` → `setUserRes` | `EVENT_RECV_ROLE_INFO` | `gold = 8880000` → 「888万」 |
| 银两 `_silverRes/Label_res_amount` | `TextHelper.getAmountText(userData.money)` | 同上 | 同上 | `money = 88880000` → 「8888万」 |
| 战力 `BitmapFontLabel_power` | `TextHelper.getAmountText(userData.power)`；与 `userData:getLastMainCityPower()` 不等时播 `ScaleTo(0.35)→DelayTime(0.15)→ScaleTo(0.35)` + `NumberChanger`，结束写 `setLastMainCityPower(numNowPower)` | `setBaseData{power}` | `EVENT_RECV_ROLE_INFO` | `power = 3143` + `setLastMainCityPower(3143)`（首帧即基准值，不播 0→3143 跳字） |
| 压制战力 `BitmapFontLabel_battleSupress` | `TextHelper.getAmountText(userData.battleSuppressPower)`（`battle_suppress`）+ `getLastMainCityBattleSuppressPower()` | `setBaseData` | 同上 | `battle_suppress = 0` |
| 经验条 `LoadingBar_progress` | `role_info.get(userData.level).experience`（满级走 `glory_level_info`） | `setBaseData{exp,level}` | 同上 | `exp = 0, level = 1` |
| 变性/新功能特效 `_refreshNewFuncEffect` | `userBehaviorData:getChangeSexSetting().show_effect + changeSexTimes==0 + funcIsOpened(FUNC_CHANGE_SEX)` | `UserBehaviorData` 本地行为数据 | `EVENT_REFRESH_TOP_ROLE_EFF` | 默认（不触发） |
| 圆头像（ClippingNode） | `_updateHeroImage`：`icon_character_id` 配置 + `Image_img_mask` 圆形裁剪 + `setScale` | — | `onEnter` / `_onUserDataUpdate` | 静态基准 |

## 2. 顶栏（久）按钮显隐：`MainCityLayer:_checkTopBtnsStatus` / `_createTopMenus`

```
visible = G_Responder.funcIsVisible(fid)                       -- function_level_info[funcId]（超级服看 super_level）
          AND (data.isFuncVisible and data.isFuncVisible() or true)   -- MainCityConfig.TOPMENU 各入口自己的数据条件
btn:setVisible(visible) -> _checkBtnsEffectStatus -> _resetTopBtnsPosition（可见项按 7 列重排）
```
`_createTopMenus` 只在 `funcIsVisible()` 为真时建按钮（进入主城后再变可见的入口不会补建）。

| 位置 | 按钮 / fid | `MainCityConfig.TOPMENU` 条件 | 条件背后的数据方法 | 协议入口 | 桩回包 |
|---|---|---|---|---|---|
| 1-1 | 神将商店 `1015` | `not funcIsOpened(FUNC_ALL_SHOP)` | `FunctionCheck` | — | 1 级未开 `FUNC_ALL_SHOP` → 可见 |
| 1-2 | 每日特惠 `10001` | 未配置 → 默认 true | — | — | — |
| 1-3 | 充值 `1002` | `not funcIsOpened(FUNC_MAINCITY_BOX_BOTTOM)` | `FunctionCheck` | — | 1 级未开底部收纳 → 可见 |
| 1-4 | 首充豪礼 `5003` | `newFirstRechargeData:hasFirstRechargeAwards()`（`#award_days < 3`） | `NewFirstRechargeData` | `RechargeHandler:_recvNewFirstChargeGetInfo`（S2C_NewFirstChargeGetInfo, 需 `ret`） | `{ ret=1, login_day=1, award_days={1} }` |
| 1-5 | 少年西游 `20009` | `youngWestwardData:hasRedPoint()` | `YoungWestwardData` | `S2C_YoungWestward...`（默认态即 true） | 默认 |
| 1-6 | **福利月 `11022`** | `anniversaryActivityData:isAtViewTime()`；按钮图标 `getActivityEnterIcon()`、名字 `getActivityName()` | `AnniversaryActivityData`（`anniversary_version_info[version]`：`version=101` → 「福利月」/`icon_activity_enter16`） | `AnniversaryActivityHandler:_recvGetAnniversaryInfo` → `initData(start_time,end_time,view_end_time,version,...)` | `initData{ start/end/view_end, version=101, is_thank=false, ... }` |
| 1-7 | 七日活动 `5230` | `days7ActivityData:isShow(1)`；`isEffectShow = hasAwardActivity(1)` | `Days7ActivityData` | `Days7ActivityHandler:_recvGetActivityInfo` → `setActivityData(bufferData)` | `setActivityData{ start_time_1..., current_day=1, days7_id=6, tasks={{type=1001,value=1},{type=29,value=999999}} }` |
| 2-1 | 开服七日礼 `10291` | `days7ActivityData:isShowByVersion(1,5)`；`isEffectShow = canGetAwardByType(1)` | 同上（`_versionId = days7_id > 5`） | 同上 | 同上 |
| 2-2 | 豪华首充 `5004` | `redPointData:isNewFirstRecharge()` | `RedPointData` 位表 | `CommonHandler:_recvRedPointNotify` → `setAll({mask})` | 掩码 `2^33 + 2^35 + 2^37`（不含新首充位）→ 不可见 |
| 2-3 | 无限抽 `10450` | `unlimitedAwardsData:isRedPoint()` = `isOpen()`（窗口内）`and isTodayCanSign(当日)`；`isTodayCanSign = _dateInfo[日期].Value == UNLIMITED_AWARDS_STATUS[3](=2 可领取)` | `UnlimitedAwardsData`（窗口来自 `PlayInfoBaseData:setServerData` 的 `infinite_pumping.begin_time/end_time`） | `CommonHandler:_recvGetPlayInfo`（S2C_GetPlayInfoBase）+ `UnlimitedRewardsHandler:on_msg_S2C_InfinitePumpingInfo / ...Award` → `setData(day_is_award,days,miss_days)` | 先 `setData{当日 Value=2}` 建出入口；0.05s 后按签到回包 `setData{当日 Value=3}`，并只调 `_checkBtnsRedPoint({FUNC_ACTIVITY_UNLIMITED_REWARD})` → 可见但无红点（与真机基准一致，说明见 §6） |
| 2-4 | 开局一颗蛋 `10451` | `openOneEggData:isActiveTime()`（窗口内且未到阶段 2） | `OpenOneEggData`（`setPlayInfoBaseData`） | `S2C_GetPlayInfoBase.open_one_egg` | `begin_time/end_time/award_time/has_redpoint=true` |
| 2-5 | 抽免单 `10410` | 恒 `true`（入口常驻，红点由次数控制） | `ExemptionFormData:getDrawTurntableRedPoint()` | 默认态 | 默认（红点亮） |
| 2-6 | GM 刷充 `10412` | 未配置 → 默认 true（按钮名固定 `Button_gm_brush_punching`，`MainCityLayer.luac:718`） | 红点 `gMBrushPunchingData:getAllRedPoint()` | `GMBrushPunchingHandler:_recvGmInfinitePrivilegeInfo` → `setGmInfinitePrivilegeInfoData{ requirement = {...} }` | `requirement = {{Key=1,Value=1}}` |
| 2-7 | 百元免单 `10460` | `is_awards` 非全部 `Value==2` | `G_Me.ThousandFreeShippingData`（无数据类） | `ActivityHandler:_recvThousandFreeShippingInfo`（S2C_ThousandFreeShippingInfo, 需 `ret==RET_OK`） | `{ret=1, accumulate_time=0, is_awards={{Key=1,Value=1}}}` |
| 3-1 | 骨折商店 `20006` | `fractureShopData:isShowInMainCity()` = `isOpen() and not getIsBuy()` | `FractureShopData`（`setPlayInfoBaseData` / `setData`） | `S2C_GetPlayInfoBase.fracture_shop` | `begin/end/award_time/has_redpoint` |
| 3-2 | 膨胀红包 `20005` | `expandRedPacketData:isOpen()` = `not (_buyState == 2)` | `ExpandRedPacketData:setBuyState(is_buy)` | `ExpandRedPacketHandler:_onRedBagInfo`（S2C_InflatableRedBag, `is_buy` 0 未购/1 已购/2 已领） | `setBuyState(0)`、`setAwardType(0)` + `EVENT_EXPAND_RED_PACKET_GET_INFO` |

未出现的活动入口（返利商城 `10452` 等）对应 `isFuncVisible()==false`：返利商城由原版 `ActivityData:isShowGMShop()` 读本地开关 `storage.rolePath("specialGMChat")==1`（GM 下发），桩写 0。

## 3. 红点：`MainCityLayer:_checkBtnsRedPoint(funcIds)`（`MainCityLayer.luac:1639`）

```
for btn, menuData in pairs(self._btnMap) do
  redImage = btn:getChildByName("Image_red_dot")
  if isBtnVisible and (funcIds==nil or 列表包含 fid) then bool = RedPointHelper.isValueReach(fid) end
  if isVisible ~= bool then redImage:setVisible(bool) end
```
`RedPointHelper.isValueReach(fid)`（`src_lua/app/common/RedPointHelper.luac:79`）先 `funcIsOpened(fid)`，再按 fid 分支读数据类：

| 按钮 | `isValueReach` 分支 | 基准（亮/灭） |
|---|---|---|
| 神将商店 1015 | `shopCommonData:getRandomShopData():isShopShowRedPoint(8)` | 亮 |
| 每日特惠 10001 | `shopDailySaleData:getOpen() and hasRewardPoint()` | 灭 |
| 充值 1002 | `monthCardData:hasRedPoint() or vipData:showRedInMainCity() or vipRewardData:hasRedPoint()` | 亮（月卡 10021 `using_state=true`） |
| 首充豪礼 5003 | `newFirstRechargeData:hasRedPoint()`（`login_day > #award_days`） | 灭（1 > 1 为假） |
| 少年西游 20009 | `youngWestwardData:hasRedPoint()` | 亮 |
| 福利月 11022 | `anniversaryActivityData:hasRedPointer()`（含 `hasRedPointerInThanksAward`：`_isGetThanksAward == false`） | 亮 |
| 七日活动 5230 | `days7ActivityData:hasAwardActivity(1)` | 亮 |
| 开服七日礼 10291 | `days7ActivityData:canGetAwardByType(1)` | 亮 |
| 豪华首充 5004 | `redPointData:isFirstRecharge1()`（位表） | 灭 |
| 无限抽 10450 | `unlimitedAwardsData:isRedPoint()` | 灭（见 §6） |
| 开局一颗蛋 10451 | 默认（`openOneEggData` 相关） | 灭 |
| 抽免单 10410 | `exemptionFormData:getDrawTurntableRedPoint()` | 亮 |
| GM 刷充 10412 | `gMBrushPunchingData:getAllRedPoint()` | 亮 |
| 百元免单 10460 | `ThousandFreeShippingData.is_awards[i].Value == 1` | 亮 |
| 骨折商店 20006 | `fractureShopData:hasRedPoint()` | 亮 |
| 膨胀红包 20005 | `expandRedPacketData:hasRedPointer()`（`_buyState == 1`） | 灭 |

刷新触发（`MainCityLayer.luac`）：
- `EVENT_RED_POINT_UPDATE` → `_onRedPointDataUpdate` → `_checkBtnsStatus()` + `_checkMainRedPoint()`（全量重算可见性 + 全部红点 + 更多菜单 + 专属活动）
- `EVENT_MAIN_CITY_CHECK_BTNS` / `EVENT_COMMON_PLAY_INFO` / `EVENT_EXPAND_RED_PACKET_GET_INFO` / 各数据事件 → 见 `MainCityLayer.luac:61-93` 的 `addEventListener` 列表
- `onEnter` 顺序：`_updateTopMenus()` → `_checkBtnsStatus()` → `_checkMainRedPoint()`

## 4. 主城右侧与底部

| 元素 | 逻辑链 | 桩数据 |
|---|---|---|
| 右侧「专属福利」5 入口红点（毕业阵容 9020 / 百万真充 20007 / 无限真充 9016 / 幻金全免 9017 / 共享充值 9019） | `S2C_RedPointNotify` → `RedPointData:setAll(mask)` → 位表 `_redPointTable[n] = bit(n-1)`；`isTeamGraduate / isShareRechage / isGodFreeGeneral / isUnlimitedRecharge` 读位表；百万真充 `millionRechargeData:hasAvailableRewards()` ← `MillionRechargeHandler:_recvGetInfo` → `updateUserAwards(user_awards)` | mask `2^33 + 2^35 + 2^37`（34/36/38 位）；`updateUserAwards{{act_type=3, quests={{Key=1,Value=1}}}}` |
| 底部「副本」红点 | `RedPointHelper.KEYLIST.mission` 任一为真；其中仙界副本 1300 → `fairyLandData:hasRedPoint()` → `_getChallengeLeftTime()>0` = `getVipTimesByFuncId(13001) - use_count + extra_count` | `fairyLandData:setServerData{ use_count=VIP 上限, extra_count=0, fairylands={} }` → 次数用完 → 不亮 |
| 底部「帮派」/「任务」/「累计」/「商城」 | `RedPointData` 位表 / `allChapterData` / `rechargeData`（或月卡红点） | 章节空进度 `setAllChapterData{chapters={},e_chapters={}}` |
| 左侧「大圣有礼」横幅 + 倒计时 | `MainCityScene:onEnter` → `regeditWidgets("timeLimitPushEntry")` → `ActivityDataCustom:getSimplePayQuestListByTag(SIMPLE_PAY_GIFT_1)` → `TimeLimitPushNode:_initUI/updateTime`（倒计时 = `award_time - G_ServerTime:getTime()`） | `ActivityCustomHandler:_recvCustomActivityInfo` 等价：`activityData.custom:setActivityList{activity,quest,user_quest}` + `exclusivePackageData:refreshData()` + `EVENT_CUSTOM_ACTIVITY_INFO`，`award_time = now + 22:34:33` |
| 进主城自动弹窗（新服竞赛/七日签到/直购） | `MainCityRequestHelper.requestAll` 的判据：`UserBehaviorData:getCommonCheck(key)` / `getDayTipSetting(key)`（今日已提示则不再弹） | `setCommonCheck("activity_day7_match_com_pop", true)`、`setCommonCheck("Days7SignInPop_Key", true)`、`setDayTipSetting("sim_pay_pop2", now)` |
| 功能开放/封锁（全部 727 项） | `G_Responder.funcIsOpened/funcIsVisible` → `FunctionCheck`：`function_level_info[funcId]` 的 `level / super_level / vip / pri_grade / show_level` + `ConditionCheck.match` | `userData:setServerSuperStatus(1)`（超级服走 `super_level`） |
| 昼夜背景 / 时间窗活动 | `G_ServerTime:getTime()`（`ServerTime:setTime(t, zone)`）驱动的 `isTodayNight()`、`isShow/isActiveTime` 等 | `G_ServerTime:setTime(1798552800, 8)`（2026-12-29 22:00 UTC+8） |
| 阵上神将 / 主角 / 名牌 / 战力色 | `teamData:setAll(S2C_AllKnight)` → `_createKnightDataUnit` 生成 `cfgData/cfgRankData/serverData`；`setFightKnight(first_team,first_formation)`；`updateFightResource(pos,flag,slot,id)` | 1 号 `id=1 base_id=1`、2 号 `id=2 base_id=3432`，`first_team={1,2}` |
| 三圣试炼（冒险内） | `ThreeSaintsHandler:on_msg_S2C_ThreeSaintsPlayInfo` → `threeSaintsData:initData{play_info,num,box_info}`；`hasRedPoint() = hasServerRedpoint or _challengeNum>0 or hasHideAwardRedPoint` | `initData{ play_info={{1,0,1},{2,0,1},{3,0,1}}, num=0, box_info={} }` |

## 5. 离线桩 ↔ 协议处理函数对照（`runtime/offline-stub.lua`）

| 桩内调用 | 原版协议处理函数（同名数据入口） | 协议 |
|---|---|---|
| `G_ServerTime:setTime(t, zone)` | `CoreHandler:_recvGetServerTime` | S2C_GetServerTime |
| `userData:setServerSuperStatus(1)` | `CoreHandler:_recvGetServerSuperStatus` | S2C_GetServerSuperStatus |
| `vipData:setVipData{level,exp}` | `VipHandler:_recvVipDataHandler` | S2C_GetVip |
| `userData:setBaseData(user)` + `rechargeData:setTinyRechargeCount` + `EVENT_RECV_ROLE_INFO` | `CoreHandler:_recvRoleInfo` | S2C_GetUser |
| `teamData:setAll / setFightKnight / updateFightResource` | `TeamHandler:276/297`、`S2C_FightResource` 等 | S2C_AllKnight / S2C_FightKnight / S2C_FightResource |
| `threeSaintsData:initData{...}` | `ThreeSaintsHandler:on_msg_S2C_ThreeSaintsPlayInfo` | S2C_ThreeSaintsPlayInfo |
| `newFirstRechargeData:setFirstRechargeInfo{...}` | `RechargeHandler:_recvNewFirstChargeGetInfo` | S2C_NewFirstChargeGetInfo |
| `anniversaryActivityData:initData{...}` | `AnniversaryActivityHandler:_recvGetAnniversaryInfo` | S2C_GetAnniversaryInfo |
| `days7ActivityData:setActivityData{...}` | `Days7ActivityHandler:_recvGetActivityInfo` | S2C_GetSevenDaysInfo |
| `playInfoBaseData:setServerData{...}` | `CommonHandler:_recvGetPlayInfo` | S2C_GetPlayInfoBase |
| `unlimitedAwardsData:setData{...}` | `UnlimitedRewardsHandler:on_msg_S2C_InfinitePumpingInfo / ...Award` | S2C_InfinitePumpingInfo / S2C_InfinitePumpingAward |
| `expandRedPacketData:setBuyState/setAwardType` + 事件 | `ExpandRedPacketHandler:_onRedBagInfo` | S2C_InflatableRedBag |
| `activityData.custom:setActivityList` + `exclusivePackageData:refreshData()` + 事件 | `ActivityCustomHandler:_recvCustomActivityInfo` | S2C_GetCustomActivityInfo |
| `userBehaviorData:setCommonCheck / setDayTipSetting` | `UserBehaviorData` 本地提示记录（`MainCityRequestHelper` 读取） | 客户端本地 |
| `rechargeData:setServerData/setHasRecharged/setHasGotRechargeAwards` + `monthCardData:setMonthCardServerData` + `EVENT_RECHARGE_GET_INFO` | `RechargeHandler:_recvRecharge` | S2C_GetRecharge |
| `allChapterData:setAllChapterData{...}` | `ChapterHandler:_recvChapterList` | S2C_GetChapterList |
| `redPointData:setAll{mask}` | `CommonHandler:_recvRedPointNotify` | S2C_RedPointNotify |
| `millionRechargeData:updateUserAwards{...}` | `MillionRechargeHandler:_recvGetInfo` | S2C_MillionRechargeGetInfo |
| `gMBrushPunchingData:setGmInfinitePrivilegeInfoData{requirement=...}` | `GMBrushPunchingHandler:_recvGmInfinitePrivilegeInfo` | S2C_GmInfinitePrivilegeInfo |
| `G_Me.ThousandFreeShippingData` 赋值 + 3 个事件 | `ActivityHandler:_recvThousandFreeShippingInfo` | S2C_ThousandFreeShippingInfo |
| `fairyLandData:setServerData{...}` | `FairyLandHandler:_onGetFairylandData` | S2C_GetFairyland |

## 6. 已知的原版逻辑特殊态（如实记录，不粉饰）

1. **无限抽「可见但无红点」**：`MainCityConfig` 的入口条件与 `RedPointHelper` 的红点条件都取 `unlimitedAwardsData:isRedPoint()`；
   但原版 `isTodayCanSign` 用 `self._dateInfo[localdate.day]`（按下标 = 日期号）直接索引，若 `_dateInfo` 条数 < 当日日期号会
   `attempt to index a nil value`，若当日 `Value==2` 则 `isRedPoint()` 为真。真机基准是这个状态之外的第三个态：
   入口已建、红点灭（当天已签到后只走 `_checkBtnsRedPoint` 红点刷新，不重算入口显隐）。离线桩按同一协议入口 + 同一时序复现，
   未改任何内部字段（见 §2 无限抽行）。`tools/lua_logic_e2e.html` 对此有专门断言。
2. **福利月名称随 `version` 变**：`getActivityVersionId()` 在 `_versionId==0` 时回退 101，但 `version` 若误给 1，`getActivityName()`
   会返回 `anniversary_version_info[1]` 的「五月狂欢」而非真机基准的「福利月」。桩改为显式下发 `version=101`。
3. **月卡红点与充值按钮**：真机「充值」红点不是 `rechargeData` 的（`_hasRecharged=false`），而是 `monthCardData:hasRedPoint()`
   （月卡 10021 `expire_days=30, using_state=true` 未领元宝）。`lua_logic_e2e` 用 `setMonthCardServerData({})` → 红点灭 → 恢复 → 红点亮验证了这条链路。

## 7. 其他场景的逻辑归位进度（如实登记）

- 本轮（P13）完成：**主城**全部数值/文字/红点/显隐的协议入口归位，并由 `tools/lua_logic_e2e.html` 27/27 断言。
- 已通过原版场景渲染：`lua_all_scenes_e2e` 13/13（主城/阵容/背包/商城/神将/帮派/副本/冒险/任务/活动/图鉴/七日）；
  其中阵容依赖的 `S2C_AllKnight/S2C_FightKnight/S2C_FightResource` 已按协议注入。
- 其余场景（任务/商城/副本/帮派/活动详情等）当前仍以原版默认数据类状态渲染；按同一原则逐屏补「S2C_* → 数据入口」
  的服务端回包即可，不得再出现直写数据类字段。新增场景时同步在本文件追加映射表与该屏的逻辑 E2E 断言。

- 本轮（P14）完成：**商城（招募页签）**。`tools/lua_shop_logic_e2e.html` 23/23 断言（见 §8）。
- 进行中：商城其余 4 个页签（道具 `ShopPropLayer` / 充值 `ShopVipLayer` / 无限资源 `ShopItemLayer` / 礼包 `ShopGiftLayer`）；
  其余场景（任务/副本/帮派/神将/包裹/冒险/活动详情等）仍以原版默认数据类状态渲染，按同一原则逐屏补「S2C_* → 数据入口」的服务端回包即可。

## 8. 商城 `ShopScene`（`src_lua/app/scenes/shop/ShopScene.luac`，招募页签）

| 界面元素 | 逻辑链 | 桩数据（`offline-stub.lua` §16/§17） |
|---|---|---|
| 5 个页签文字（招募/道具/充值/无限资源/礼包） | `ShopScene:_initTabBtns` → `TabButtonsHelper.updateTabButtons{tabParams}` → `G_lang.get("shop_tab_recruiting")` 等 4 个 + `maincity_button_text_recharge` | 无（语言表） |
| 页签选中态 | `t.setSelected(1)` → 选中 `Text_Button_text:setColor(G_Colors.COLOR_TAB_BIG_SELECTED)` + `setFontSize(30)`，`btn:setEnabled(false)`→`setBright(true)`→`setBrightStyle(highlight)` 显示 pressed 贴图 `img_com_tab_big01`；未选中 28 号 + normal `img_com_tab_big02` | 无（引擎桥接 Button 三态贴图） |
| 页签红点（招募 1 / 道具 2 / 充值 3 / 无限资源 4 / 礼包 5） | `ShopScene:_updateRedPoint`（需 `_hasShopInfo=true` ← `EVENT_SHOP_INFO_NTF`）：1=`recruitingData:hasRedPoint()`；`_onShopStateChange`(EVENT_SHOP_RED_POINT_UPDATE) 写 5=`redPointData:isShopShowRed()`；`_onRecveMonthCardAward`(EVENT_GET_MONTH_CARD_REWARD) 写 3=`monthCardData:hasRedPoint() or vipData:showRedInMainCity() or vipRewardData:hasRedPoint()`；2/4 原版无更新源 | §17 `sendGetShopInfo` 应答 `setShopData{shop_id, ret=RET_OK, fixed_shop={goods={}}}` + `EVENT_SHOP_INFO_NTF`（`ShopCommonHandler:_recvShopInfoNtf`，S2C_ShopInfoNtf）；月卡见 §9 |
| 红将卡标题 / 金将卡标题 | `RecruitingNormalLayer:_getTipsString` → `G_lang.get("recruiting_normal_title_text",{num=G_ConfigHelper.getParameterValue("recruiting_normal_earn_sliver_num"/"recruiting_high_earn_sliver_num")})` | 无（配置参数 1000/2000） |
| 红将卡说明「剩余免费次数 3/3」 | `RecruitingNormalLayer:updateShow` ← `EVENT_RECRUITING_GOT_INFO`：`getNormalFreeCount()>0` → `G_lang.get("recruiting_free_times_remain",{num, total=RecruitingConfigConst.NORMAL_FREE_TIMES_PER_DAY=3})`；否则 `recruiting_free_time_out`；初始化先 `_hideInitUI` 清空 `Text_disc` | §16 `recruitingData:setServerData{jp_free_count=1, lp_free_count=3, jp_recruited_times=0, lp_common_count={left_count=100}, jp_common_count={left_count=100}}` + `EVENT_RECRUITING_GOT_INFO`（`RecruitingHandler:_onRecruitInfo`，S2C_RecruitInfo） |
| 金将卡说明「凌晨0点重置免费次数」 | `RecruitingJPLayer:updateShow` → `G_lang.get("recruiting_jp_reset_time",{time=RecruitingConfigConst.JP_RESET_TIME=0})` | 同上 |
| 两张卡右上角红点 | `hasNormalRedPoint()=(normalPropNum>0 or lpFreeCount>0) and isNormalRecruitNumEnough(1)`；`hasJpRedPoint()=(jpPropNum>0 or isJpFree()) and isJPRecruitNumEnough(1)`（`_lpleftCount/_jpleftCount = *_common_count.left_count`） | 同上（3/1 次免费 + 剩余次数 100） |
| 底部「拥有：招募令 0 / 高级招募令 0」 | `RecruitingLayer:_updatePropNums` → `recruitingData:getNormalPropNum()/getJPPropNum()` → `propsData:getPropItemNum(NORMAL_PROP_ID=1 / JP_PROP_ID=2)`（无道具返回 0） | props 为空即 0（`RecruitingProps` CSB） |
| 页签条位置与可滑动 | `TabButtonsHelper.updateTabButtons`：`ccui.ScrollView` 525×80、`setInnerContainerSize(5*180, 80)`、`btn:setPosition(90+(180-5)*(i-1),3)`、选中后 `scrollToPercentHorizontal((index-1)/(n-1)*100, 0.2, true)` | 无（引擎 ScrollView 默认 offset=0 语义修复） |
| 返回按钮 / 充值按钮 | `ProjectNode_back` 内嵌 `CommonBackNode` → `updateButton("Button_back", G_ModuleDirector:popModule)`；`Button_recharge` 在 CSB 中 `visible=false`（3.2.6 遗留） | CSB 字段保真 |
| 顶栏（名字/SVIP5/银两/元宝）与资源位提示 | 同 §1：`TopBarWidget STYLE_NAME`；`ProjectNode_desc` 内嵌 `NavigationTipNode`（未点资源位时不显示，`visible=false`） | 同 §1/§4 |

**引擎桥接修复（P14）**：
1. `tools/export_csb.py`：裁剪保留 `False` 与数值零，重导出全部 CSB JSON，并让官方热更 43 个 CSB 覆盖基础包同名文件；
2. `lua-dom-bridge.js:isInCurrentScene`：非当前场景树节点不再被旧场景 `onExit` 的 setter 重新挂到舞台；
3. `lua-runtime.js:__orig_dispatch_node_lifecycle`：单节点 `onEnter/onExit` 去重（修复 `ShopScene.onEnter` 被 3 次调用产生 3 份场景树）；`cc.Node:clone` 跳过桥接键（修复 5 个页签共享 uid）；
4. `cocos-action.js:flattenActs`：展开 Lua 数组表（`cca.seq({...})`）；
5. `lua-touch-router.js`：ScrollView 默认滚动量改为 0（Cocos 语义）；
6. `lua-runtime.js`：Button 三态贴图（`texNormal/texPressed/texDisabled` + `setEnabled/setBright/setBrightStyle`）与 `ccui.Widget:setString` 数字转字符串。
