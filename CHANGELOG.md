# 更新记录

## 2027-01-01 · P15（进行中）：副本页 MissionScene 主线副本页签渲染归位（引擎桥接修复）
- **根因与修复（业务 Lua 零改动，仅补引擎桥接）**：
  1. `runtime/lua-runtime.js` `nodeToLua` 未导出 CSB `widgetOptions.color`（与 `percent`）→ 静态文字颜色丢失（顶栏等级/章节文字）；补齐输出并同步 `alpha/percent`。
  2. `ccui.LoadingBar:setPercent` 被 `cc.Node` 空方法兜底表覆盖成返回 self 的空函数 → 移除兜底项并实现 `cc.Node:setPercent/getPercent`；`runtime/lua-dom-bridge.js` 对 `LoadingBar` 输出 `clip-path: inset(0 X% 0 0)`（TopBarWidget `_updateLevelView` 的经验条）。
  3. `getSubNodeByName` 静态缓存过期：`TopBarWidget:_addLevelNode` 先 `removeAllChildren()` 再挂新 `NavigationLevelNode`，旧 `__byName` 指向被摘除的旧节点，`_updateLevelView` 的「1级」与描边写在孤儿节点上 → 加父链有效性校验，失配时回退 `seekNodeByName`。
  4. `cc.Node:reorderChild` 缺失：`MissionIslandBaseScroller:_setSelectedIndex` 抛错中断后续 `setMoveData/setRate`，浮岛停在 (320,650)/scale 0 → 补齐 `reorderChild`。
  5. `cc.TextureCache:addImageAsync` 返回 `{path=...}`，原版 `display.newSprite(texture)` 不识别 table → 浮岛贴图整层缺失；`runtime/offline-stub.lua` §0 做对象类型适配，`TextureCache:getContentSize` 改用真实图片尺寸，并补 `unbindImageAsync/removeTextureForKey`。
  6. `math.random(m,n)` 在 Lua 5.4 对小数边界（弹幕 `display.top/3`）报错 → SHIM 中 floor 后转调原函数。
  7. `ccui.RichText / RichElementText` 未桥接（`cc.Node` 空方法兜底覆盖 `RichText:create`）→ 实现 `create/clearRichElement/pushBackElement/formatText/getVirtualRendererSize`，按段输出 `rtJson`（文本/颜色/字号/描边），DOM 桥接逐段 span 渲染；`CommonMovingHint` 弹幕富文本链路可创建渲染。
  8. 原版不透明度语义：Cocos 默认 `cascadeOpacity=false`（父节点 opacity 不压暗未开启级联的子节点，如浮岛 `_holder:setOpacity(138)` 只压暗锁与提示文字）→ 新增 `buildOpacityPass` 按原版 disp/need 计算；节点自身视觉（`::before` 纹理 `--node-bg-op` / 文字 / 画布）单独补偿，普通节点仍写内联 `background-*`（保留既有验收读 `style.backgroundImage` 的约定），仅负 zOrder 或需自身补偿的节点启用 `--node-bg*` + `::before`。
  9. 补齐 `cc.Node:setRotation/setRotationSkewX/Y/getRotation`、`setFlippedX/Y`（EffectNode 刀剑特效旋转/镜像）、`setCascadeOpacityEnabled/setCascadeColorEnabled`、Label/Text 默认锚点 (0.5,0.5) 与按文本内容度量（`__orig_label_metrics`）并在 `setString/setFontSize` 后重算尺寸。
- **结果**：副本主线副本页由原版 `MissionScene → MissionSelectDifficulty CSB → MissionTopNode → MissionNormalLayer → MissionScollerLayout/MissionIslandBaseScroller → MissionIslandLayout/MissionIslandMapNode + MissionBackgroundNode` 链路渲染：顶栏「1级」+空经验槽、四页签（主线副本选中橙底 pressed 贴图）、两层浮岛（上锁岛锁图标+「通关南天门试炼后开启」、当前岛火刀特效+「第1回 / 南天门试炼 / 0/15 ★」）与底部导航。
- **验收**：`run_key.py` 全绿（`e2e_csb` 232/232、`lua_runtime_e2e`、`lua_app_e2e`、`spine21_e2e`、`dynamic_anim_e2e` 全部 fails=0）；并排图 `TODO/1to1-parity/screenshots/p15_mission_wip_api34_sidebyside.png`（左：当前实现，右：真机 `13-mission.png`）。
- **未完（顺延）**：副本数据桩（章节/解锁态/6 个红点源经原版协议入口与事件）与 `tools/lua_mission_logic_e2e.html` 逻辑断言；浮岛与章节文字纵向微调、弹幕当前帧可见性核对；副本其余 5 页签（仙界/日常/精英/噩梦/阴阳）逻辑归位。

## 2027-01-01 · P14：CSB 导出字段保真 + 商城/招募逻辑归位（协议入口 → 数据类 → 事件 → 界面）
- **CSB 导出丢字段（全站隐藏节点被显示）根因**：`tools/export_csb.py` 的 `prune()` 把 `False / 0 / 0.0` 当空值裁掉，而 CSB flatbuffer 里 `visible=false`、`alpha=0`、`scale=0` 都是**相对默认值的非默认值**（缺失时运行时按 true/255/1 处理）。重新导出全部 3387 个 CSB JSON 并保留布尔与数值零，同时让官方热更解包的 43 个 CSB（`rea_work/patch_extracted/csb`，如 `TeamMainLayer` 新增 `ProjectNode_uibutton_flamegod/moongod`）覆盖基础包同名文件。`NavigationTopBarItemNode` 内嵌的 `ProjectNode_desc`（desc 占位浮层）、`ShopScene` 的 `Button_recharge`、`MainCityLayer` 的 `Panel_more` 等恢复原版 `visible=false` 隐藏。
- **切场景/页签/横幅的 5 处引擎桥接根因修复**：
  1. `runtime/lua-dom-bridge.js` 增 `isInCurrentScene` 守卫：旧场景 `onExit` 触发的 `SpeedHelperFloatNode:setVisible` 经 `attachToParent` 把整棵旧主城树重新挂回舞台覆盖新场景；
  2. `runtime/lua-runtime.js` `__orig_enter_tree/exit_tree` 经 `__orig_dispatch_node_lifecycle` 对单节点 onEnter/onExit 去重：原版 `setNodeEventEnabled` 在没有 `__node_event_handle__` 时重复注册监听导致 `ShopScene.onEnter` 被调 3 次（3 份完整场景树、横幅被空副本盖住）；`cc.Node:clone()` 跳过桥接键（`uid/parent/children/__byName/__entered/...`），修复 5 个页签克隆共享 uid 坍缩成 1 个；
  3. `cocos-action.js` `flattenActs` 展开 Lua 数组表：`cca.seq({...})` 传单参数表时旧 `acts.filter(Boolean)` 得 `[undefined]`、duration=NaN，招募横幅 `EaseBackInOut(MoveBy)` 永不播放；
  4. `runtime/lua-touch-router.js` ScrollView 默认滚动量改为 Cocos 语义 `0`（显示最左），修正商城页签条起始滚到最右只剩「充值/无限资源/礼包」；
  5. `runtime/lua-runtime.js` 补齐 `ccui.Button` 三态贴图：`nodeToLua` 输出 `texNormal/texPressed/texDisabled`，`setEnabled/setBright/setBrightStyle` 按 cocos2d-x Button 语义切换（`TabButtonsHelper.setSelected` 选中页签 `setEnabled(false)→setBright(true)→setBrightStyle(highlight)` 显示 pressed `img_com_tab_big01`，未选中显示 normal big02）；`ccui.Widget:setString` 对数字 `0` 做 `tostring`（招募道具数「拥有：0 / 0」）。
- **商城/招募离线桩（§16/§17）**：
  - 招募：`RecruitingData:setServerData{jp_free_count=1, lp_free_count=3, jp_recruited_times=0, lp_common_count={left_count=100}, jp_common_count={left_count=100}}` + `EVENT_RECRUITING_GOT_INFO`（`RecruitingHandler:_onRecruitInfo`，S2C_RecruitInfo）→ 红将卡「剩余免费次数 3/3」= `recruiting_free_times_remain{num=getNormalFreeCount(),total=NORMAL_FREE_TIMES_PER_DAY=3}`、金将卡「凌晨0点重置免费次数」= `recruiting_jp_reset_time{time=JP_RESET_TIME=0}`、两张卡红点 = `hasNormalRedPoint()/hasJpRedPoint()`、底部「拥有：0 / 0」= `getNormalPropNum()/getJPPropNum()` → `propsData:getPropItemNum(1/2)`；
  - 商店：`ShopCommonHandler:sendGetShopInfo` 离线应答 `setShopData{shop_id, ret=RET_OK, fixed_shop={goods={}}}` + `EVENT_SHOP_INFO_NTF`（S2C_ShopInfoNtf）→ `ShopScene._hasShopInfo=true` 后 `_updateRedPoint` 刷新页签红点：招募 = `recruitingData:hasRedPoint()`（亮）、充值 = `monthCardData:hasRedPoint() or vipData:showRedInMainCity() or vipRewardData:hasRedPoint()`（亮）、礼包(GIFT_TAG=5) = `redPointData:isShopShowRed()`（灭）；道具/无限资源页签原版无红点更新源（灭）。
- **验收**：新增 `tools/lua_shop_logic_e2e.html` **23/23 PASS**（页签文字/选中态贴图与字号/红点、两张卡标题·说明·道具数·卡面红点、Button_recharge 与 ProjectNode_desc 隐藏、顶栏名字与银两元宝、改原版数据入口+派发原版事件后说明/红点/页签红点全部跟随）；`lua_logic_e2e` 27/27、`lua_all_scenes_e2e` 13/13、`lua_p2_e2e` 12/12、`lua_spine_e2e` 13/13、`lua_touch_e2e` 7/7（主城 DOM 去重后真实节点 1076，阈值由 1250 调整为 900）、`run_key.py` 全绿（`e2e_csb` 232/232、`lua_runtime_e2e`、`lua_app_e2e`、`spine21_e2e`、`dynamic_anim_e2e` 全 `fails=0`）。并排图 `TODO/1to1-parity/screenshots/p14_shop_api34_sidebyside.png`（左：当前实现，右：真机 23-shop.png）。
- **未完成（顺延）**：商城其余 4 个页签（道具/充值/无限资源/礼包：`ShopPropLayer / ShopVipLayer / ShopItemLayer / ShopGiftLayer` 及充值档位 `S2C_GetRecharge` 明细；`Button_recharge` 条件显示）尚未做数据回包与逻辑断言；其余场景（任务/副本/帮派/阵容/神将/包裹/冒险/活动详情等）仍待逐屏按 `LOGIC-MAP.md` §7 归位。

## 2027-01-01 · P13：主城逻辑级 1:1（协议入口 → 数据类 → 事件 → 界面）
- **离线桩由「贴图式直写字段」改为「原版协议入口」**：`runtime/offline-stub.lua` 不再改数据类内部字段（原先直写 `userData.vit/gold/power`、`vipData._level`、`anniversaryActivityData._startTime`、`ThreeSaintsData._PlayInfo`、`gMBrushPunchingData._infinitePrivilegeInfo` 等），改为逐个调用原版协议处理函数写数据时用的同一个入口方法并按原版协议字段传参：
  - `VipData:setVipData{level=25,exp=0}`（`VipHandler:_recvVipDataHandler`，S2C_GetVip）→ 顶栏 `BitmapFontLabel_vip` 走 `TopRoleInfo._onUserDataUpdate` 的 `lang_vip_value_short1(level-20)` 得「SVIP5」，>20 时 scale 0.5；
  - `UserData:setBaseData(user)` + `rechargeData:setTinyRechargeCount` + 派发 `EVENT_RECV_ROLE_INFO`（`CoreHandler:_recvRoleInfo`，S2C_GetUser）→ 顶栏名字/等级/体力/精力/元宝/银两/战力/压制战力/经验条全部由 `TopRoleInfo` 从 `UserData` 字段 + `BasicFigureInfo.time_limit` + `TextHelper.getAmountText` 计算；`EVENT_RECV_ROLE_INFO` 同时驱动 `RecoverManager:reset()` 重建 5 个回复单元（移除原先手调 `G_RecoverManager:reset()`）；
  - `UserData:setServerSuperStatus(1)`（`CoreHandler:_recvGetServerSuperStatus`）→ 原版 `FunctionCheck` 按 `function_level_info.super_level` 判定功能开放；
  - `AnniversaryActivityData:initData{...}`（S2C_GetAnniversaryInfo）、`ThreeSaintsData:initData{play_info,num,box_info}`（S2C_ThreeSaintsPlayInfo）、`ExpandRedPacketData:setBuyState/setAwardType` + `EVENT_EXPAND_RED_PACKET_GET_INFO`（S2C_InflatableRedBag）、`ActivityCustomHandler` 等价流程（`setActivityList` + `exclusivePackageData:refreshData()` + `EVENT_CUSTOM_ACTIVITY_INFO`）、`RechargeHandler:_recvRecharge` 等价流程（`rechargeData:setServerData/setHasRecharged/setHasGotRechargeAwards` + `monthCardData:setMonthCardServerData` + `EVENT_RECHARGE_GET_INFO`）、`ActivityHandler:_recvThousandFreeShippingInfo` 等价结构（`accumulate_time/is_awards/ret` + 3 个事件）、`UnlimitedAwardsData:setData` 走 S2C_InfinitePumpingInfo/Award 两次回包（不再直接改 `_dateInfo[i].Value`）。
- **逻辑链跑出来的真实修复**：福利月入口名由 `AnniversaryActivityData:getActivityName()` 取 `anniversary_version_info[version].anniversary_name`，此前直写 `_startTime` 时名称为「五月狂欢」；改为原版协议下发 `version=101` 后与真机基准「福利月」一致（`lua_logic_e2e` 断言 DOM 文案 == `getActivityName()`）。
- **逻辑级验收**：新增 `tools/lua_logic_e2e.html` **27/27 PASS**：
  - 顶栏每个值 == 原版方法算出的期望值（名字/等级/SVIP5/战力 3143/体力 100/100/精力 30/30/元宝 888万/银两 8888万/福利月）；
  - TOPMENU 16 格可见（7+7+2）且红点逐项 == `RedPointHelper.isValueReach(fid)`（10 亮 6 灭，含无限抽「可见无红点」）；
  - 改原版数据入口 + 派发原版事件后界面跟随：`setMonthCardServerData({})`→充值红点灭→恢复亮；`setFirstRechargeInfo(login_day=2)`+`EVENT_RED_POINT_UPDATE`→首充红点亮；`setVipData(level=3)`+`EVENT_VIP_STATE_CHANGE`→徽标「贵3」→恢复「SVIP5」；`setCurrCostValue(80,..)`+`EVENT_RECV_ROLE_INFO`→体力标签经 `NumberChanger` 落定「80/100」；`setBuyState(2/1/0)`+`EVENT_EXPAND_RED_PACKET_GET_INFO`→膨胀红包入口隐藏/有红点/无红点。
- **文档**：新增 `TODO/03-main-city/LOGIC-MAP.md`——主城每个界面元素对应的原版数据类方法、协议入口、刷新事件、离线桩回包与已查实的特殊态（无限抽可见无红点、福利月 version、月卡与充值红点），并附其他场景逻辑归位进度。
- **验收**：`lua_p2_e2e` fails=0、`lua_all_scenes_e2e` 13/13、`lua_spine_e2e` fails=0、`lua_logic_e2e` 27/27、核心回归 `e2e_csb 232/232` / `lua_runtime_e2e` / `lua_app_e2e` / `spine21_e2e` / `dynamic_anim_e2e` 全部 `fails=0`；主城并排图 `TODO/1to1-parity/screenshots/p13_maincity_api34_sidebyside.png`。

## 2026-12-31 · P12：主城 1:1 精修（动作/Spine 锚点/斜切字体/专属福利红点/头像裁剪）
- **卡牌上浮动作丢失根因**：`KnightImg:playUpDownMoving` 在节点尚未入树时 `runAction(RepeatForever(...))`，`cocos-action.js` 旧逻辑因 `!el.isConnected` 直接丢弃动作；且 `syncScene`/`clear()` 后 `ensureEl` 重建新 div，`CocosAction` 句柄绑在旧元素上。`cocos-action.js` 改为仅当元素「曾经连接过且已脱离」才回收，`lua-dom-bridge.js` 增加退役元素复用表 `retired` 并收口孤儿节点重挂（`detached`），卡牌 `translate` 逐帧常驻运行。
- **Spine 定位语义**：`sp.Spine` 骨架根 `(0,0)` 绘于节点锚点而非骨骼包围盒中心；`Spine21Player.attach` 支持 `origin:'anchor'` 按 `ax/ay` 定位（`ox=canvas.width*ax`、`oy=canvas.height*(1-ay)`），`syncSpine` 签名并入锚点（修正先以 `(0,0)` 挂载后 `setAnchorPoint(0.5,0)` 不重挂导致首帧画死）。主角/女将/左右名牌与真机基准收敛到 1–4px 内。
- **rotationSkewX/Y 斜切**：`nodeToLua` 输出 `rotY`，DOM 桥接在 X≠Y 时输出 `matrix(a11,a21,a12,a22,0,0)`（首行前倾、次行斜切），修正 `TextBMFont:BitmapFontLabel_power`（`rotationSkewX=12,skewY=0`）此前整行旋转变倾斜的问题，战力数字基线水平对齐真机。
- **专属福利红点**：`RedPointData:setAll{mask}` 经 `bit.tobits` 生成位表（`t[n]` 对应 bit(n-1)），但本 VM 的 Lua 位运算按 32 位截断导致 `1<<33 == 0`；改用 `2^n` 浮点幂掩码点亮 `毕业阵容(9020)/幻金全免(9017)/共享充值(9019)`（`无限真充(9016)` 按真机基准不亮），并按原版协议入口 `MillionRechargeData:updateUserAwards` 点亮 `百万真充(20007)`；右栏 6 个红点质心与基准误差 ≤1px。
- **ClippingNode 头像裁剪变换原点**：`ClippingNode:setScale(0.92)` 的变换原点应为节点局部原点而非 stencil 包围盒左下角，修正圆头像内立绘整体偏移约 6px；`Image_text_power/Image_bg_power` 等顶栏元素与真机对位。
- **验收**：原版 Lua 三套 E2E 修复回归（`lua_p2_e2e` 12/12、`lua_all_scenes_e2e` 13/13、`lua_spine_e2e` 13/13），核心回归 `e2e_csb 232/232`、`lua_runtime_e2e`、`lua_app_e2e`、`spine21_e2e`、`dynamic_anim_e2e` 全部 `fails=0`。主城并排图 `TODO/1to1-parity/screenshots/p12_maincity_api34_sidebyside.png`，局部对比 `p12_detail_rightbar.png` / `p12_detail_topbar.png`。真机基准右侧边缘的深色幽灵悬浮球经全量 PNG 检索与 Lua 交叉核对无对应资源/逻辑，判定为模拟器/系统悬浮窗 overlay，不作为游戏内容复刻并登记 `GAPS.md` #16。

## 2026-12-30 · P11：全站按钮真实点击取证与引擎生命周期/输入桥接补齐
- **逐按钮真实点击取证**：对主城 49 个真实可见入口（含顶栏 3 行、右侧专属福利竖栏、左侧帮派、底部六格导航）逐一做 DOM pointer 真实点击与防抖等待，全部触发原版功能链；此前 8 个「点击无响应」入口（底部导航）的根因是场景切换链路而非按钮本身。
- **场景生命周期与防抖根因修复**：
  1. `ufhelper:getTickCount()` 注入真实毫秒时钟：原版 `WidgetExtend:addClickEventListenerEx`（全站 949 处按钮）用它做 500ms 防抖，恒返回 0 时 `math.abs(curr-stamp) >= 500` 永假，所有按钮被静默吞掉。
  2. 场景退出清理 `__orig_exit_tree`：`replaceScene` 清理整个旧场景栈并派发 `onExit/NODE_EVENT('exit')`、停帧监听/动作/触摸监听/孤儿调度项；此前每进主城泄漏约 113 个定时器与 1 个触摸监听，DOM 翻倍直至栈溢出。
  3. `addChild` 子树 `onEnter` 与 `removeChild` 子树 `onExit`：`Scene:addToNavigationLayer` 延迟挂载已含子树的 `naviRootNode` 时，池化复用的 `mainmenu` 组件此前漏掉 `onEnter` 导致 `_enableClick` 永为 false；移除后清 `__entered` 保证重新挂载可再次进入。
  4. `replaceScene` 先重建 DOM 再触发 `onEnter`：避免 `onEnter` 中 `performWithDelay` 的 `CallFunc` 绑定到被 `clear()` 清空的 DOM 节点而被动作解释器丢弃。
  5. `CCLoader` `__byName` 改先序保留（匹配原版 `ccui.Helper:seekNodeByName` 先序语义），修复 `CommonBuySinglePanel` 拿到内层同名 `Node_icon` 丢失 `Panel_item_content`；补 `cc.Node:getChildByTag`。
- **桥接与离线桩补齐**：`ccui.PageView`/`ListView` 页与 item 容器、`ccui.EditBox` 输入控件、`getTouchBeganPosition/getTouchEndPosition/getTouchLocation`、`getAutoRenderSize`、`cc.SimpleAudioEngine` 方法集、`NODE_EVENT` 监听分发；`offline-stub.lua` 按原版入口初始化月卡、章节与 `G_RecoverManager:reset()`，消除顶栏/副本/用户详情的运行时报错。
- **Spine 资源与尺寸收敛**：`Spine21Player.load` 缓存进行中的 Promise（同一骨骼并发挂载只拉取一次 `.skel/.atlas/.png`，消除虚拟时间下重复网络请求持续挂起）；`fitContent` 只等比收敛、不放大超过原版 `SpineCacheManager` 缓存缩放（主角恢复 `0.47`，与真机尺寸一致）。
- **验收**：24 项全量回归 `TOTAL FAILS 0`（含 `lua_app_e2e` 8/8、`dynamic_anim_e2e` 20/20）；主城并排图 `TODO/1to1-parity/screenshots/p11_maincity_api34_sidebyside.png`。持续 rAF 循环的验收改用真实时钟 CDP 运行器 `.local/run_dynamic_e2e.js`，避免 Chrome `--virtual-time-budget` 与游戏帧循环冲突。剩余顶部入口约 10–15px 垂直偏差与「大圣有礼」服务端限时排期如实登记于 `GAPS.md` #2/#15。

## 2026-12-29 · P10：主角蒙皮附件 / 竖排名字牌 / 法宝底座引擎桥接修复
- **根因（「主角缺了好多东西」）**：`2.skel` 的 20 个插槽中 12 个为 `SkinnedMeshAttachment`（身体、双腿、下摆、手臂、腰带、头发等），而 `runtime/spine21-player.js:drawSkeleton` 只判断 `instanceof spine.MeshAttachment`；官方 `spine-js 2.1.25` 中 `SkinnedMeshAttachment` **不继承** `MeshAttachment`，导致 12 块蒙皮附件被全部跳过，只剩头、肩甲、刀、发带等 8 个 Region 附件。同时 `drawMesh` 对 spine-js 左上角原点 UV 又翻了一次 V，并把蒙皮输出数组长度按 `bones.length/3*2` 误算（正确为 `weights.length`），且未叠加原版 FFD 顶点偏移。
- **修复**：`drawSkeleton` 显式分发 `SkinnedMeshAttachment`；`computeSkinnedVertices` 按官方 `SkinnedMeshAttachment.computeWorldVertices` 直译（`weights.length` 输出 + `slot.attachmentVertices` FFD 偏移）；`drawMesh` 去掉多余 V 翻转。主角姿态与真机「竖剑站立」完全一致，身体/腿/蓝袍/手臂全部恢复。
- **主角关联组件一并补齐**：① `FabaoImageBase` 经 `G_Path.getBattleConfigImage('base', '99.png')` 取主角脚下宝箱，原图以 `icon/instrument/99.png` 入包，`__orig_resolve_texture` 按 `FileUtils` 搜索路径把 `battle/base/<id>.png` 映射到 `icon/instrument/<id>.png`；② `KnightItem` 竖排名字牌（`GlobalFunc.covertHStr2VStr` + `updateLabel{color,outlineColor,outlineSize}` + `setLineHeight`）此前因 `cc.Node:setColor/enableOutline` 为 no-op、`field()` 不读 Lua 颜色表、`.lua-csb-text` 强制 `nowrap` 而显示为白色横排：补齐 `setColor/setTextColor/enableOutline/enableShadow/setLineHeight` 桥接、`colorField()` 与 `white-space:pre` + 半宽描边，少年小紫橙色 / 随心的灵佛绿色竖排文字落在名字牌内；③ 九宫格 `paintScale9` 在父节点直接设 `border-width` 压缩了子节点绝对定位 containing block，改为与负 zOrder 父纹理统一由 `::before` 承载，消除名字牌文字上浮约 80px 与全站九宫格子节点偏移。
- **验收**：`spine21_e2e` 27/27、`lua_spine_e2e` 13/13 等全绿；主城并排图 `TODO/1to1-parity/screenshots/p10_maincity_api34_sidebyside.png`。剩余约 20px 主城轮盘垂直位置与主角尺寸微差如实登记于 `GAPS.md` #15。

## 2026-12-29 · P9：Spine 内容尺寸适配与锚点居中
- **定位**：逐项核对主角骨骼 `2.skel`（原包与官方热更包逐字节一致）、`character_performance` 与 `MainCityConfig`（热更包一致）、`2.skel` 仅含 1 条 `idle` 动画、20 个 slot 附件全部齐全；用 DOM 祖先链与像素包围盒定位到 `Spine21Player.attach` 仍按固定 `canvasScale=0.47` 且以 `canvas.width/2` 为绘制原点，忽略原版 `sp.Spine:setContentSize` 的等比适配与骨骼包围盒水平中心。
- **修复**：`runtime/spine21-player.js` 新增 `fitContent`（按 SkeletonData 设计尺寸等比适配节点内容区，并对 `data.width/height=0` 的占位骨骼如 `ui.skel` 回退 `canvasScale`），`origin:'anchor'` 改为按骨骼包围盒水平中心 + 底边对齐（`canvas.width/2 - cx*scale`、`canvas.height - maxy*scale`）；`runtime/lua-dom-bridge.js` 的 `syncSpine` 开启 `fitContent`。主角水平偏右约 26px 收敛、人物尺寸增大约 12%，不再显得偏小/半块。
- **验收**：`spine21_e2e` / `lua_spine_e2e` / `lua_touch_e2e` / `lua_app_e2e` / `dynamic_anim_e2e` / `lua_all_scenes_e2e` 全绿；主城 1272 节点、0 异常。并排图 `TODO/1to1-parity/screenshots/p9_maincity_api34_sidebyside.png`。

## 2026-12-29 · P8 完成：FileUtils 路径解析 / 透明度 / 负 zOrder 层级 / Spine 锚点
- **FileUtils 裸资源名解析**：原版 `MainCityConfig` 的「福利月」入口返回裸资源名 `icon_activity_enter16`（Cocos `FileUtils` 默认搜索路径语义），桥接层之前直接拼成 `assets/icon_activity_enter16` 且尺寸 0，导致 `Button_11022` 图标空白、文字与「七日活动」重叠。新增 `__orig_resolve_texture`，在 `cc.Node:setTexture`、`cc.Sprite:create`、`ccui.ImageView:create`、`ccui.Button:create`、`ccui.Widget:loadTexture/loadTextureNormal` 统一按 `newui/uiicon/icon/<name>.png` 解析并取真实尺寸，福利月入口按原版配置 `anniversary_version_info` 显示金色钱袋图标与「福利月」文字。
- **setOpacity 与 DOM 字段对齐**：`cc.Node:setOpacity` 写 `opacity` 而 DOM 桥接只读 `alpha`，导致 `bgImage:setOpacity(178)` 等全站透明度设置失效；统一以 `opacity` 为准（兼容 `alpha` 回退），圆形底框恢复 0.698 半透明。
- **负 zOrder 子节点层级**：CSS 父元素背景总绘制在所有子元素之上，导致 `bgImage`（`setLocalZOrder(-2)`）盖住父按钮图标、全站图标整体变暗约 30%。桥接层在检测到负 zOrder 子节点时把父纹理移到 `::before` 承载（CSS 变量 `--node-bg*`），使负 zOrder 子节点正确绘制在父纹理之下，图标亮度与真机一致。
- **Spine 锚点语义**：原版 `KnightImg` 设 `spineAni:setAnchorPoint(0.5,0)` + `setContentSize(600*0.47,680*0.47)`，`Spine21Player.attach` 增加 `origin:'anchor'` 把骨骼设计画面底边中心对齐节点底边中心（独立 E2E 仍保留自动居中）；主城角色按原版锚点完整渲染，不再裁切。
- **验收**：并排截图 `TODO/1to1-parity/screenshots/p8_maincity_api34_sidebyside.png`；剩余差异（顶部图标金色光晕、顶栏头像圆框偏移、主角 Spine 姿态帧与位置）如实登记于 `GAPS.md` #15。

## 2026-12-29 · P7 完成：Cocos 引擎语义纠偏（锚点 / SpriteFrame / Label / ScrollView）
- **问题定位**：不再在业务 Lua 层打补丁，改为按原版 Cocos 语义逐项核对引擎桥接与真机基准 `18-maincity-full.png`，定位到 4 处桥接根因并一次修复。
- **默认锚点**：`cc.Sprite:create/createWithSpriteFrame(Name)`、`cc.SpriteLighten:createWithSpriteFrameName`、`ccui.ImageView:create`、`ccui.Button:create` 补 Cocos 默认 `(0.5,0.5)`（此前沿用 `cc.Node` 的 `(0,0)`，导致动态精灵整体偏移半个宽高）。
- **SpriteFrame 渲染语义**：plist 解析补 `sourceColorRect`，DOM 桥接按 `sourceSize` 建节点、把图集子矩形按 1:1 落在 `sourceColorRect` 处（含 rotated 画布还原），不再将 `frame` 拉伸到 `sourceSize`；消除右上角建筑帧重复叠块，中央宫殿与石台花纹与真机对齐。
- **Label 内容尺寸**：`cc.Label:createWithTTF/createWithSystemFont/createWithBMFont` 补估算 `width/height`，修复锚点 0.5 在 `x - ax*w` 定位下失效、右侧「专属福利」文字整体右裁的问题。
- **ScrollView 初始偏移与方向**：`setInnerContainerSize` 默认顶部/左端对齐（`__offsetY = h - innerH`），`scrollToPercentVertical` 与 DOM 内容层 `translate(ox,-oy)` 取反，使右侧「专属福利」5 个入口（毕业阵容/百万真充/无限真充/幻金全免/共享充值）按真机顺序与位置呈现，拖拽仍走原版 `EventListenerTouchOneByOne`。
- **验收**：`tools/lua_touch_e2e.html` 7/7 PASS（初始 `offsetY=-224` / DOM `translate(0px,224px)`，上滑后 `offsetY=0`）；`lua_app_e2e` / `dynamic_anim_e2e` / `lua_all_scenes_e2e` / `lua_spine_e2e` 全绿；并排截图 `TODO/1to1-parity/screenshots/p7_maincity_api34_sidebyside.png`。剩余差异如实登记于 `GAPS.md` #15。

## 2026-12-29 · P6 完成：引擎级帧图 / 九宫格 / 触摸滑动 / 组件化装配
- **真实 SpriteFrameCache 与 plist 帧图**：`runtime/lua-runtime.js` 解析 TexturePacker plist（`frame/rotated/offset/sourceSize/textureFileName`），原版 `EffectNode` 通过 `cc.SpriteFrameCache` / `cc.Sprite:createWithSpriteFrameName` / `setSpriteFrame` 读取真实帧；缺失帧回退普通精灵节点以兼容原版空名特效；`runtime/lua-dom-bridge.js` 按图集子矩形绘制帧图（含 rotated 画布还原）。
- **九宫格 scale9**：`cc.CSLoader` 透传 CSB `scale9Enabled` / `capInsets`，DOM 桥接以 `border-image` 渲染 54 处九宫格面板，修复整图拉伸导致的边框糊块。
- **触摸与滑动路由**：新增 `runtime/lua-touch-router.js`，在场景构造前由 `ComponentRegistry.applyTouchSetup` 安装 `cc.Handler` / `EventDispatcher` / `ScrollView` setter，DOM pointer 事件翻译成原版 `EventListenerTouchOneByOne`（按原版常量 40/41/42/43 派发，`getLocation` 返回 `cc.p` 表）、`ccui.Widget` 触摸与 `ccui.ScrollView` 内容偏移；`convertToWorldSpace` 累加祖先坐标；Lua 侧一次 `doString` 完成监听器派发并做事件级栈水位保护，消除 Fengari 嵌套 `lua_pcall` 栈溢出。
- **主体 / 组件分层**：新增 `runtime/component-registry.js`，原版 Lua/CSB/CFG/资源与引擎桥接为主体，帧图、九宫格、触摸路由、离线数据桩为可插拔组件，支持 `?components=` 开关做 A/B 验证。
- **验收**：`tools/lua_touch_e2e.html` 6/6（帧图 13 plist / 85 帧、3 个触摸监听器、右侧专属福利滚动 `offsetY=-224` 且 DOM `translate(0px,-224px)`、武将轮盘命中、零异常）；24 项全量回归 `TOTAL FAILS 0`。剩余视觉差异如实登记于 `GAPS.md` #15。

## 2026-12-29 · P1 完成：原版 Lua 驱动主城构造与 369 入口场景加载
- **原版启动链全绿**：`src.config` → `app.MyApp` → `uf.init` → `app.global.GlobalFunc` → `app.global.GlobalVar`，749 个原版模块 0 报错；`runtime/offline-stub.lua` 仅补 `G_PlatformProxy:getLoginServer()` 等服务端/原生返回值。
- **原版主城真实构造**：`MainCityLayer.new()` 由原版 `_initUI()` 执行成功，创建原版 CSB 节点树（`Panel_con` / `Panel_more`）并递归展开 `ProjectNode` 外链 CSB；原版 `EffectNode` 读到 `assets/effect/` 真实 plist/json 帧数据。
- **引擎桥接按真实报错逐项落位**：`cc.CSLoader`、`cc.FileUtils:getStringFromFile/getValueMapFromFile`、`cjson`（JS JSON 双向转换）、`cc.Node`/`ccui.*` 节点树与样式方法、`cc.Label`/`cc.SpriteLighten`/`sp.SpineCache`、`zlib`/`protobuf`/`lpeg` C 模块桩、`io.open` 内存 VFS、`tolua.*`、`LuaJavaBridge` 设备桩；业务 Lua 一字未改。
- **按需入仓**：`tools/sync_original_lua.py` 从真实 require 闭包同步 1469 份原版明文 Lua 到 `src_lua/`（33MB）。
- **验收**：`tools/lua_runtime_e2e.html` **8/8**；`node tools/lua_probe.js --scan` **369/369 入口场景 0 失败**（1471 原版模块）；全量 19 项回归 0 失败。

## 2026-12-29 · P0 路线升级：让原版明文 Lua 在浏览器直接执行
- **路线纠偏**：此前逐屏手写 JS 近似，等于把 7084 份原版明文 Lua 晾着重写一遍；改为「只做一次 cocos2d-x C++ 引擎桥接，业务 Lua 一字不改」。计划见 `TODO/1to1-parity/LUA-RUNTIME-PLAN.md`（P0–P4）。
- **P0 已落地**：`vendor/fengari.js`（浏览器 Lua 5.3 VM，506KB）+ `runtime/lua-runtime.js`（Lua 5.1 兼容垫片、按模块名从 `/luac/` 加载原版明文 Lua 的 `package.loaders`、按原版真实报错逐项补齐的 `cc.*` / `LuaJavaBridge` 桥接桩）。
- **实测验收**：`tools/lua_runtime_e2e.html` 4/4 —— `framework.functions.class()`、`framework.init`（65 个原版模块 0 报错）、`app.const.FunctionConst` 全部由原版 Lua 代码产出；`app.global.GlobalVar` 与 `MainCityLayer` 的下一断点如实打印为 P1 TODO，不伪装通过。
- 全量 19 项回归 0 失败。

## 2026-12-29 · 让原版动态代码真正接管交互，不再只靠贴图
- **全站提示飘字**：`game.js:toast()` 接入 `CommonPopup.luac:102` 的 `Sequence(PopupAction.tipAction(), RemoveSelf, CallFunc)`（1.35s 原版上飘 + 淡出）；`#toast` 居中改为不占用 transform 的布局，避免与 CocosAction 冲突。
- **全站弹窗退回**：`game.js` 退出按钮接入 `PopupBase.luac:477` 的 `popupBackAction()`（0.2s `EaseExponentialIn(Spawn(ScaleTo(0.2,0),MoveTo,FadeOut))`），与已有的入场 `popupAction()` 成对。
- **原版 Lua→CSB 特效自动映射**：新增 `tools/gen_csb_lua_effects.py` → `data/csb-lua-effects.js`，从 7084 份原版明文 Lua 逐行提取 **59 个 CSB / 116 处 `EffectNode` 引用**（每条带 `src:line`），并按 `data/effect-manifest.js` 过滤资源完整性；`modules/pages/activity-csb.js` 只补 12 行挂载钩子，使 10 个 TOPMENU 活动主场景按原版 Lua 播放对应场景特效（如 `NewSlotMachineLayer` 的 `effect_guanmen01_changjing_pxbk` / `effect_kaimen01_changjing_pxbk`）。
- **E2E**：`tools/lua_dynamics_e2e.html` 扩至 **24/24**（新增 toast 跨帧位移、CSB 映射表溯源、真实 TOPMENU 场景特效挂载）；`tools/activity_runtime_e2e.html` 补图片解码等待与倒计时跨秒对齐，消除 headless 竞态。全量 18 项回归 0 失败。

## 2026-12-29 · 找对原版资源目录、只改该改的位置：全量原版特效入仓
- **纠错**：上一轮在 `GAPS.md` #12 误报「Lua 引用的 460 种特效仅下发 59 种、交集 16 种」，根因是只看了 `assets/effect/`，没找对原版解包目录 `rea_work/extracted/effect/`。该目录实际有 3192 个特效目录、11458 个文件，Lua 引用的 460 种中 453 种完整存在（仅 7 种原包无对应名）。
- **最小改动**：不新增运行时，复用按 `app/effect/EffectNode.luac` 直译的 `effect-engine.js` / `effect-player.js`，把 `rea_work/extracted/effect/` 全量同步到 `assets/effect/`，并补齐 `particle/`、`shaders/`、`track/`、`battle/` 小目录；重跑 `node tools/gen_effect_manifest.js` 后 `data/effect-manifest.js` 由 59 → **3192/3192 可用**，Lua 引用可播数由 17 → **453/460**。此前被 `isAvailable()` 挡住的主城顶栏 56 处 `iconEffect`、养成页签特效、红点/宝箱特效自动生效。
- **主城场景动态接入**：按 `MainCityLayer.luac:528-554` 与 `CommonMutiBgNode.luac:55-70 _initEffect`，在 `modules/pages/main-city.js` 仅补 12 行挂载 `Effect_main_city`（白天 `effect_changjing_cjzcbt`，anchor (0.5,0.5)、pos (320,571)），由 30FPS `EffectPlayer` 播放原版 65 图层帧动画，不再以真机静帧顶替全部动态。
- **验收**：`tools/e2e_csb.html` 探针改为读真实 manifest 与原版 Lua 引用数；`tools/lua_dynamics_e2e.html` 新增 `Effect_main_city` 挂载与连续帧变化断言，21/21；全量 18 项回归 0 失败。`GAPS.md` #1/#12 已按事实更正。

## 2026-12-29 · 方向纠偏：从原版明文 Lua 直译动态效果，停止手写近似动画
- **问题定位**：确认 `rea_work/extracted` / `patch_extracted` 下 7101 个 `.luac` 实为 **7084 份明文 Lua 源码**（非字节码）；3369 个 CSB 中仅 4 个自带时间轴，全游戏动态效果由 Lua `runAction`（1366 处）、`EffectNode`（1047 处）、`PopupAction`、`UpdateAniHelper`、`ActionEx(cca)` 驱动。此前以真机静帧 + 手写 CSS 动画 + 自造 Kernel 近似，违反「不从非零起点自造替代物」，且维护成本不可控。
- **原版动态清单**：新增 `tools/extract_lua_dynamics.py` → `data/lua-dynamics.js`（约 911 KB，1280 个含动态的文件、50 种 `cc.*` Action、460 种 `EffectNode`，每条带 `src:line` 溯源）与清单 `TODO/1to1-parity/LUA-DYNAMICS-TODO.md`。
- **Cocos Action 直译运行时**：新增 `cocos-action.js`（按 `CCActionEase.cpp` 精确实现 EaseBackOut/EaseExponentialOut/EaseSineOut/EaseBounceOut 等 22 种缓动，Sequence/Spawn/RepeatForever/Repeat/Move/Scale/Rotate/Fade/Bezier/Jump/CallFunc 等，Cocos 左下原点坐标），`cocos-action-presets.js` 逐行直译 `PopupAction.luac`（6 函数）、`UpdateAniHelper.luac`（8 函数）、`ActionEx.luac(cca)` 与 `MainCityLayer.luac` 的 `_flipArrow` / `_openMore` / `_openExclusiveEvent` / `_checkPopModAction` / `_checkPopModsAction` 参数。
- **接入**：`modules/pages/main-city.js` 的 `Panel_more` 改为 `EaseBackOut(ScaleTo(0.3,1))` 展开、`EaseExponentialOut(ScaleTo(0.2,0))+CallFunc` 收起，并按 `MainCityLayer.luac:1431-1442` 给 `Button_more` 挂 `effect_ui01_button_rotate`（30FPS `EffectPlayer`）；`game.js` 一处观察器把 `PopupBase.luac:109-112` / `PopupAction.popupAction` 统一接入所有弹窗入场，避免逐页手写动画。
- **验收**：新增 `tools/lua_dynamics_e2e.html` **19/19**（源码清单、精确缓动公式、逐条 PopupAction 参数、连续帧 transform 差异与终态）；连续帧截图 `TODO/1to1-parity/screenshots/dyn_more_{60,160,400}ms.png`（y=693..939 区域逐帧不同，0.4s 展开到位）。全量 17 项回归 0 失败；特效资源缺口如实登记于 `GAPS.md` #12。

## 2026-12-29 · 逐点实测原版按钮行为 + 1:1 复刻功能封锁/解锁链
- **逐点实测定位**：新增 `.local/click_audit.js` 对 108 格全部按 Lv.130 完全体进入并点击 2230 个可见元素，实测仅 305 个产生真实变化、1925 个无反应；缺口是原版 CSB 上已画出的单抽/十连、兑换、任务、日志、刷新、帮助等按钮没有接原版 Lua 回调。
- **原版按钮绑定取证**：新增 `tools/audit_activity_click_points.py` → `data/activity-click-points.js`（93 功能 / 3036 条点击点线索）与 `tools/gen_activity_button_bindings.py` → `data/activity-button-bindings.js`（95 功能 / 530 个行级精确「节点→回调→行为」绑定，含膨胀红包、限时砍价、秘宝唤灵的 Lua 直引补充）。
- **行为内核**：新增 `modules/pages/activity-behaviors.js`，按绑定表把单抽/十连（扣费、按权重抽取、入包、积分与日志）、兑换商店、活动任务进度领取、日志、奖励预览、刷新、自动购买、领取、挑战与导航接到原版 CSB 按钮；修复 `ActivityInject` 注入层与主 CSB 并列挂载导致的绑定漏检，统一走 `PackKernel` / `SocialKernel` / `activityRuntime` 账本并持久化。
- **封锁/解锁链 1:1 复刻**：新增 `tools/gen_function_level_info.py` → `data/function-level-info.js`（727 条原版 `function_level_info`）与 `data/role-level-info.js`（130 级 `role_info` 经验曲线）；新增 `modules/common/function-gate.js` 完整对应 `FunctionCheck.funcIsOpened` / `funcIsVisible` / `getFunctionDesc` 与 `ConditionCheck.match` 飘字；`game.js` 与 `data/mission-kernel.js` 改为按原版经验曲线升级并输出解锁清单，主城点等级文本打开 `modules/common/unlock-panel.js` 功能解锁总览。108 格 fid 与开启等级全部命中，真机 1 级四条门槛文案逐字吻合。
- **验收**：新增 `tools/activity_behavior_audit.html`（108/108 场景有内容、226/226 原版绑定按钮点击产生真实效果）、`tools/function_gate_e2e.html`（16/16），`tools/activity_content_audit.html` 118/118；分类截图 6 张归档 `TODO/1to1-parity/screenshots/gate-*.png`、`act-behavior-*.png`，清单见 `TODO/1to1-parity/ACTIVITY-BEHAVIOR-TODO.md`，弹窗等价口径登记于 `GAPS.md` #11。

## 2026-12-29 · 108 格 TOPMENU 内容填充与真实功能补齐（消灭活动页空白壳）
- **缺口定位**：真机内容巡检发现 37/93 活动场景只有原版 CSB 外壳，商品格、签到格、奖励列表为空；此前审计只验 CSB 挂载与视觉重叠，未验内容填充。
- **原版配置取证**：新增 `tools/gen_activity_cfg_all.py` → `data/activity-cfg-all.js`（280 表 / 31,701 行 / 4.0 MB），按 93 场景同包 Lua 的 `require("app.cfg.X")` 与 `G_ConfigHelper.get("X")` 抽取原版配置，附 `ACTIVITY_MINIICON_SET` 图标校验防断图；新增 `tools/gen_activity_content_recipes.py` → `data/activity-content-recipes.js`（95 份配方，16 个逐条核对原版 Lua 的精确配方）。
- **内容填充引擎**：新增 `modules/pages/activity-content.js`，按配方把原版 Cell 注入原版容器并只写命名槽位——30 天 `MonthLoginCell`、6 槽 `ShopRandomItem`、活动中心 `ActivityTopButtonCell` + 翻页 + 领奖行、其余场景专属配置行；签到/购买/领奖/刷新经 `PackKernel` / `SocialKernel` 统一账本结算并持久化，模板角标与「上仙，您还没有任何XXX哦！」裸字同步隐藏。
- **无 CSB 入口闭环**：`modules/pages/activity-csb.js` 补 `EXTRA_CSB` 2 个 Lua 直引原版场景；新增 `modules/pages/topmenu-offline.js` 为 12 个纯服务端/H5 入口提供原版活动中心离线等价玩法（真实导航、配置奖励、问卷提交），108/108 不再出现「服务端限时活动」空提示。
- **验收**：新增 `tools/activity_content_audit.html` **118/118**（108/108 挂载与内容非空、0 断图、0 模板裸字、95/95 配方、4 项交互写入存档）；全量回归 `e2e_csb 232/232`、`topmenu_audit 107/107`、`activity_csb_audit 93/93 visual=0`、`activity_runtime_e2e 16/16`、`team 25/25`、`knight_pavilion 38/38`、`pack 32/32`、`mission 32/32`、`task_shop 50/50`、`collect 48/48`、`social 62/62`。分类截图归档 `TODO/1to1-parity/screenshots/act-content-*.png`，清单见 `TODO/1to1-parity/ACTIVITY-CONTENT-TODO.md`，等价口径见 `GAPS.md` #8–#10。

## 2026-12-28 · 用户视角 1:1 缺陷修复（页签高亮同步、阵容空阵位、图鉴入口、关卡弹窗偏移与模板假文）
- **全栏目页签一致性审计**：新增 `tools/tabs_audit.html`，遍历 13 个带页签模块（原版 `Button_template` 页签 8 个 + 内容栏页签 5 个），逐个点击校验选中态唯一且内容签名变化，13/13 通过。`modules/registry.js:applyTabs` 改为先触发 `onSelect` 刷新内容再更新高亮；`style.css` 给 `.csb-tab-btn` 增加未选中压暗 / 选中金光高亮，切换一眼可辨；`modules/pages/task-shop.js` 在 `draw()` 中把页签高亮与当前 `tab` 强制同源，并绑定原版 `ShopScene:Button_recharge` 直达充值页签，`tools/task_shop_e2e.html` 48/48（新增 5 页签同步与原版充值按钮断言）。
- **阵容空阵位可玩化**：`modules/pages/team.js` 为 6 个头像槽补「+」空位占位，空位时隐藏「下将」、保留「更换」可点并给原版按钮加 `csb-clickable`；空阵位提示文案改为「空阵位 · 点击「更换」上阵」，`style.css` 将 `.csb-team-figure-info` 上移并限宽至天书与更换按钮之间，消除提示压按钮与文字错位；`team_e2e.html` 22/22。
- **图鉴入口统一到魂卡图鉴**：`game.js` 把 `FUNC_KNIGHT_HANDBOOK` / `FUNC_KNIGHT_CARD_HANDBOOK` / `FUNC_KNIGHT_CARD_STAR` 与 `open-heroes-handbook` 统一路由至 `render('handbook')`（`KnightCardHandBookMainLayer`），避免「神将图鉴」与「魂卡图鉴」两套界面错配。
- **关卡挑战弹窗归位**：`csb-scene.js:openChallengePopup` 修正原版 `MissionChallengePopup` 的 `Panel_holder`（`layoutComponent.leftMargin=-320` 在 CSS 绝对定位下整屏左移 275px）为 `left:0px`，弹窗回到 640 宽舞台居中；把 `MissionChallengeBubbleNode` 的模板假文「从前有座森林…」替换为真实关卡名；按 Cocos Label 原始尺寸给 `Label_cost_vit` / `Label_need_power` / `Label_challenge_num` / `Label_award_*` 补宽度与单行样式；移除「首通 / 常规掉落（story_stage_info）」调试黑框，掉落清单改置于原版掉落面板内；补 BOSS 头像占位并修正扫荡/挑战按钮文字居中。
- **验收**：全量回归 `e2e_csb` 228/228、`visual_audit` total=0、`tabs_audit` 13/13、`activity_csb_audit` 93/93 visual=0、`topmenu_audit` 93/93、`team_e2e` 22/22、`knight_pavilion_e2e` 38/38、`pack_e2e` 32/32、`mission_e2e` 30/30、`task_shop_e2e` 48/48、`collect_e2e` 46/46、`social_e2e` 61/61、`activity_runtime_e2e` 16/16。

## 2026-12-28 · 93 活动场景运行时数值按原版配置做实（110 张 app/cfg 表、原版槽位回填与领奖/购买/抽奖）
- **原版配置取证**：新增 `tools/gen_activity_runtime_configs.py` → `data/activity-runtime-configs.js`（3.6 MB），沿 `data/activity-csb-graph.js` 的 93 个 functionId → `luaScene` + 子层/Cell/弹窗 Lua → `app/data/<XxxData>.luac` → `app/cfg/*.luac` 权威链抽取 **110 张原版配置表**（单表最多 400 行），93/93 场景均有专属配置；6 个仅引用通用表的活动按 `BeansActivityData` / `DressDrawActivityData` / `ForTreasureData` 等实际 cfg 引用补齐。
- **统一运行时内核**：新增 `data/activity-runtime.js`，按场景专属表优先级解析 1..5 组奖励/费用三元组、限购（`limit_times` / `toplimit` / `reward_num`）与权重抽奖表；离线单机按每日 05:00 重置窗口给出实时倒计时；`claim` / `purchase` / `draw` 经 `SocialKernel.payTriplets` 校验扣费、`PackKernel.applyAwards` 入包、`TaskShopKernel.bump` 驱动任务，`st.activityRuntime` 持久化领/购/抽次数与账本。
- **原版槽位回填与交互**：新增 `modules/pages/activity-runtime.js`，在 `activity-csb.js` 的 `hideTemplateText` 与 `ActivityInject.apply` 之后回填原版命名槽位（`Text_time` / `Text_value_time_leave` / `Text_item_num` / `Text_price` / `Text_btn_desc` 等）与不越界/不重叠的运行时占位裸字，并绑定原版 `Button_get/award/exchange/buy/draw/...` 触发真实领奖、购买或抽奖与场景内提示；`activity-csb.js` 补 `标题四字 / 活动开始时间 / 活动结束时间 / 剩余时间 / 111111111` 等服务端模板裸字隐藏规则，不叠加自造面板。
- **验收**：新增 `tools/activity_runtime_e2e.html` **16/16**（93 屏配置与倒计时、场景专属表数值、签到 9400 元宝真实入包与防重复、限时特惠扣 138 材料/得 3904×1/限购 5 次、抽免单按权重 650 档入包 7500×6、DayLoginSignPop 原版 CSB 槽位回填与 0 断图、抽样 12 屏 11 屏回填且 0 断图、存档持久化）；全量回归 `e2e_csb.html` 228/228、`visual_audit.html` 0、`activity_csb_audit.html` 93/93 visual=0、`topmenu_audit.html` 93/93、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`collect_e2e.html` 46/46、`social_e2e.html` 61/61。对照截图：`TODO/1to1-parity/screenshots/top-func-{day-login,slot-machine}-runtime.png`。

## 2026-12-28 · 帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿按原版 Lua 做实（六大系统统一数值内核与全队属性联动）
- **原版配置取证**：新增 `tools/gen_social_configs.py` → `data/social-configs.js`（504 KB），从 `app/cfg` 抽取 `guild_info` 15 级（4 档祭祀门槛/奖励）、`guild_fete_info` 3 档（`critChance=200` / `critMultiplier=500`）、`guild_activity_info` 4 活动、`guild_skill` 308 行、`parameter_info.found_guild_gold=50000`；`home_building` 425 行、`home_building_cost` 68 行、`home_task` 76 行、`ResTypeConst`（木材 12 / 石料 11 / 甘露 36）；`soul_info` 138 条、`soul_lvup_info` 1540 条、`soul_rank_info`；`title_info` 40 级、`title_task_info` 44 项；`story_chapter` 730 章星级宝箱；`threegroup_group_info` 3 阵营 / `threegroup_task_info` 59 任务 / `threegroup_rank_info` 23 排名 / `threegroup_main_build` 12 级 / `threegroup_parameter.challenge_cost_mobility=10`。
- **统一数值内核**：新增 `data/social-kernel.js`，以 `st.social` 为唯一账本；`awardTriplets` 经 `PackKernel.applyAwards` 统一入包，`payTriplets` 先全量校验银两/元宝/体力/精力/`st.bag` 道具/新资源代币后再扣费，避免部分扣费；`guildLevelOf` 跳过 `guild_info` 末级 `exp=0` 满级哨兵；帮派技能按 `id_lv` 唯一键；`teamBonus(st)` 聚合头衔、家园建筑、上阵仙灵与帮派技能属性并接入 `data/knight-cultivate.js:collectAttrs`，对全体上阵神将生效；`TaskShopKernel.bump` 驱动日常任务。
- **真实交互**：新增 `modules/pages/social.js` 覆盖 `entrance.js` 占位实现，挂 6 个原版主 CSB（`GuildMainLayer` / `HomelandMainLayer` / `SoulMainLayer` / `TitleMainLayer` / `UserBibleScene` / `ThreeGroupMainLayer`）与 6 个原版 Cell；因六大主 CSB 无 `TabButtonsHelper` 模板，内容栏增加独立页签；按 `*MainLayer.luac` 隐藏互斥态按钮，家园顶栏注入真实繁荣度与木/石/甘露。建帮/祭祀暴击/活动与祭祀领奖/帮派技能、家园收获/升级/一键收获/任务、仙灵升级/突破/5 槽上阵/搜索、头衔战力+目标点进阶、西游真经铜银金宝箱、三界逐鹿阵营挑战/任务/排名全部可点且持久化。
- **断图补齐**：新增 25 张热更兜底贴图（帮派 7、仙灵 7、西游真经 1、三界逐鹿 10），`data/hotfix-targets.json` 215 → **240**，六屏 0 断图。
- **验收**：新增 `tools/social_e2e.html` **61/61**（原版配置规模、六大主 CSB 与 Cell、0 断图、祭祀常规与暴击精确结算、帮派技能/家园/仙灵/头衔全队属性联动、西游真经宝箱星数门槛与 3 倍档位、三界逐鹿行动力/任务/排名、存档持久化）；更新 `tools/e2e_csb.html` **228/228**、`tools/team_e2e.html` **22/22**（按 `KnightCultivate.attrsOf` 统一内核口径校验三围）；回归 `knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`collect_e2e.html` 46/46、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0、`visual_audit.html` 21 屏 0 项。

## 2026-12-28 · 神兽 / 法术 / 神符 / 宝物按原版 Lua 做实（原版属性公式、装备槽与全队战力联动）
- **原版配置取证**：新增 `tools/gen_collect_configs.py` → `data/collect-configs.js`（530 KB），从 `app/cfg` 抽取 `pet_info` 288（48 只 × 6 阶）、`pet_exp_info` 3300、`pet_addition` 1373、`pet_swallow_info` 200、`magic_info` 71、`magic_lvup_info` 3300、`magic_star_info` 66、`rune_info` 54、`rune_lvup_info` 2600、`rune_advance_info` 228、`treasure_info` 74、`treasure_lvup_info` 3300、`treasure_purify_info` 451；按 `Url:getImage_pet` 等原版规则修正 48 只神兽图标为 `assets/images/pet/<pet_info.id>.png`，15 处错误 `res_id` 断图清零。
- **统一收集内核**：新增 `data/collect-kernel.js`，按 `PetData._baseAttrFormula` / `MagicData.baseAttrFormula` / `RuneData.baseAttrFormula` 与 `AttributeConst.luac` 计算攻防血与百分比属性，实现神兽附灵光环与 `pet_addition` 属性、法术升星、神符进阶、宝物强化/精炼、3/3/3/6 装备槽与等价银两兜底；`data/knight-cultivate.js:collectAttrs` 接入 `CollectKernel.teamBonus(st)`，装备属性对全体上阵神将生效，并 `TaskShopKernel.bump(st,'cultivate',1)` 驱动日常任务进度。
- **真实交互**：新增 `modules/pages/collect.js` 覆盖 `entrance.js` 占位实现，挂原版 `PetPackMainLayer` / `MagicPackMainLayer` / `RunePackMainLayer` / `TreasureListLayer` 与 4 个原版 Cell 行；恢复 `TabButtonsHelper` 原版页签文案，升级/进阶/附灵/升星/精炼、装备/卸下、筛选/搜索/图鉴均真实可点；`modules/registry.js` 增加 `tabCfg` 收窄页签避免覆盖原版按钮，`csb-scene.js` 章节诗句 `offsetY=740` 消除星数重叠。
- **验收**：新增 `tools/collect_e2e.html` **46/46**（原版配置规模、属性公式、四大主 CSB 与 Cell、0 断图、升级/进阶/附灵/升星/精炼真实消耗、装备槽与阵容战力联动、任务进度联动、资源不足边界、存档持久化）；更新 `tools/e2e_csb.html` **228/228**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{pet,magic,rune,treasure}-collect.png`、`current-web-treasure-playable.png`。

## 2026-12-28 · 任务 / 商城 / 首充按原版 Lua 做实（领奖状态机、购买扣费、首充三日、VIP 经验）
- **原版配置取证**：新增 `tools/gen_task_shop_configs.py` → `data/task-shop-configs.js`（596 KB），从 `app/cfg` 抽取 `daily_reward_info` 127 条等级段日常任务 + 18 积分宝箱、`achievement_info` 4654 条成就、`recharge_info` 33 档充值、`first_recharge_info` 3 日首充、`shop_fixed_info` 1462 商品、`shop_info` 94 商店、`vip_level_info` 31 级与 `function_level_info` 功能开放等级。
- **统一任务/商城内核**：新增 `data/task-shop-kernel.js`，以 `st.taskStats` 为唯一账本并经 `PackKernel.applyAwards` 统一入包；`EVENT_MAP` 将战斗胜利、培养、道具使用、充值等真实事件接入 `game.js`、`mission-kernel.js`、`knight-cultivate.js`、`pack-kernel.js`；按 `TypeConverter.luac` 先校验全部费用再扣费（银两/元宝/体力/精力/仙玉/货币道具），避免部分扣费；按本地日期重置日常任务与 `HH:MM:SS` 倒计时；`vipLevelOf` 依据原版 `vip_level_info.low_value`（VIP26-30）补齐离线 VIP1-25 经验阶梯，消除初始误判 VIP25。
- **任务页做实**：`modules/pages/task-shop.js` 覆盖 `entrance.js` 占位包，挂原版 `DailyTaskMainLayer` + `DailyTaskCell`，按 `DailyTaskData.luac` 筛选当前等级段 LV1 17 条任务，注入任务名、进度、积分、奖励与「前往/领取/已领取/未开放」状态，绑定一键领取、搜索、仅看可领与顶栏积分宝箱；修正 `Text_progress` 与按钮排版重叠。
- **商城/充值/首充做实**：挂原版 `ShopScene` + `ShopGiftCell`，按 `ShopGiftCell.json` 原版节点坐标修正 `Label_title_xj` / `Label_discount_price` / `Label_disc` 排版与元宝/道具图标，消除模板「原价:/现价:」裸字重叠与数值裁切；5 页签、33 档充值兑换（含首充赠送与 VIP 经验）、1462 商品扣费入包、原版 `NewFirstRechargePopup` 三日首充弹窗全部可点。
- **验收**：新增 `tools/task_shop_e2e.html` **46/46**（配置规模、战斗驱动任务进度、领奖与一键领取入包、积分宝箱、充值与 VIP 升级、首充三日弹窗、道具购买扣费与限购计数、资源不足边界、存档持久化、0 断图）；更新 `tools/e2e_csb.html` **228/228**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{task,recharge}-playable.png`。

## 2026-12-28 · 副本 / 冒险按原版 Lua 做实（挑战弹窗、结算评星、扫荡、43 建筑权威路由）
- **原版配置取证**：新增 `tools/gen_mission_configs.py` → `data/mission-configs.js`，从 `app/cfg/` 抽取 `story_stage_info` 5245 关（10 槽掉落、精力 `cost`、`challenge_num`、`box_id`、`next_id`、`monster_team_id`）、`story_chapter` 730 章（星级宝箱门槛与 `*_drop_id`）、`role_info` 130 级（`pve_exp` / `pve_money` / `power_recover`），并从 `AdventureNewConfig.luac` 抽取冒险 4 页签 × 43 建筑 → `funcId`。
- **统一副本内核**：新增 `data/mission-kernel.js`，与 `KnightCultivate`、`PackKernel` 共用 `state` 与资源账本；按 `MissionChallengePopupLayout:_setupHeroData` 的 `role_info.pve_money/pve_exp * cost/5` 计算银两与主角经验，按 `AllChapterData:getDropsOfStage` 展开 10 槽掉落并经 `PackKernel.applyAwards` 入包；实现前置关卡/等级/精力/`challenge_num` 校验、1~3 星评定、首通标记、章节星级宝箱自动领取、扫荡 1/5 次与 `st.missionStats.ledger` 持久化。
- **副本做实**：`csb-scene.js:chapters` 点击关卡挂原版 `MissionChallengePopup` + `MissionChallengeButton` + `CommonButtonBigNode`，注入真实推荐/我方战力、精力、银两经验、次数与动态掉落清单；`game.js:startBattle` 改为 `MissionKernel.start` 扣精力与计次，`finishBattle` 改为 `MissionKernel.settle` 展示真实星级/首通/掉落/宝箱；章节诗句移到顶部避免压挑战按钮与底栏。
- **冒险做实**：新增 `modules/pages/adventure.js` 覆盖原「法宝收集」占位，挂原版 `adventure/AdventureNewLayer` + 4 页签原版标题艺术字与 43 建筑；建筑按 `AdventureNewConfig.layerbuilding` → `ENTRANCE_MAP` 权威路由到各自原版 CSB（TOPMENU 活动走 `activity-csb.js` 完整注入，其余非 TOPMENU 建筑直接挂权威原版场景并带回冒险按钮）。
- **验收**：新增 `tools/mission_e2e.html` **30/30**（5245 关/730 章/130 级/43 建筑配置、挑战弹窗真实数值、实战扣精力和结算入账、扫荡 5 次、前置/次数/精力边界、冒险 4 页签与竞技场权威路由、0 断图）；更新 `tools/e2e_csb.html` **228/228**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`visual_audit.html` 21 屏 0 项。截图：`TODO/05-chapters/screenshots/current-web-chapters-playable.png`、`TODO/09-entrance-mapping/screenshots/current-web-adventure-buildings.png`。

## 2026-12-28 · 包裹 / 炼化台按原版 Lua 做实（道具使用、掉落/宝箱、批量分解与入账）
- **原版配置取证**：新增 `tools/gen_pack_recycle_configs.py` → `data/pack-recycle-configs.js`（1.27 MB），从 `app/cfg/` 抽取 `item_info` 5230 条、`drop_info` 1340 个掉落库（12 槽、1000 嵌套递归展开）、`box_info` 1817 个选择库、`item_sort_info`、`item_compose_info` 39 条配方与 `resource_manage` / `new_resource_info`；按 `ItemConst.luac`、`GlobalFunc.luac:getDropItems` 与 `PropsData.luac` 确定 `item_type/item_value → 掉落/宝箱/资源` 链路。
- **统一道具内核**：新增 `data/pack-kernel.js`，`st.bag` 为唯一道具账本并与 `KnightCultivate` 的 `st.materials` / `st.fragments` / `st.silver` / `st.gold` / `st.energy` 互通；礼包按 `drop_info.min_num` 保底结算、`3选1` 宝箱按 `box_info.choice_*` 由玩家指定、整将(type=3)折算 10 倍碎片入 `st.fragments`；`resource_price`（元宝定价）按 1 元宝 = 100 银两折算炼化入账。
- **包裹做实**：新增 `modules/pages/pack-recycle.js` 覆盖 `entrance.js` 占位包；`pack/PackViewLayer` + `pack/PackItemCell` 原版壳层与 Cell 行，3 页签按 `PackConfigConst.TABS` 过滤，原版「选择道具类型 / 选择道具品质 / 合成 / 搜索」按钮均可点；道具详情弹窗预览真实掉落与 3 选 1 分支、使用 1/全部、一键开启礼包、`item_compose_info` 真实配方合成。
- **炼化台做实**：按 `RecycleLayer:_updateTabView` 挂 `RecycleTabBgDecompose` + 4 个原版分解子层（`RecycleTabKnightLayer` 10 槽 / `RecycleTabEquipMaterialLayer` 等 5 槽），回填原版 LangTemplate「分 解 / 一键分解」文案；单槽选卡、一键选入、分解确认弹窗与 `recycleBatch`（`RecycleConst.MAX_RECYCLE_NUM_TEN=10`）真实扣道具并返还银两，写入 `st.packStats.ledger`。
- **断图补齐**：`RecycleTabBgDecompose.csb` 引用的 5 张 `newui/recycle/bg_recycle_*.png` 热更贴图加入 `data/hotfix-targets.json`（215 处），按基础包原版同系列适配补齐，`0 断图`。
- **验收**：新增 `tools/pack_e2e.html` **32/32**（原版配置/掉落解析、礼包使用入账、体力丹、3 选 1、筛选、合成、一键开启、4 页签与 5/10 槽、批量炼化精确入账、存档持久化、0 断图）；更新 `tools/e2e_csb.html` **227/227**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{pack,lianhua}-real.png`。

## 2026-12-28 · 神将阁 14 页签培养做实并与阵容数值联动
- **原版配置取证**：新增 `tools/gen_knight_cultivate_configs.py` → `data/knight-cultivate-configs.js`，从 `app/cfg/` 抽取 `knight_halo_info`（天命）、`knight_awaken`（觉醒）、`knight_change_info`（飞升）、`gold_knight_star`（元魂）、`gold_swallow_info`（吞噬）、`wudao_info/wudao_node_info`（悟道）、`practice_buddhism_info`（修行）、`knight_zhuling_info`（炼魂）、`pulse_info/pulse_node_info`（经脉）、`nirvana_task_info`（涅槃）、`sublimity_task_info`（化境）、`refining_god_task_info`（炼神）与 `attribute_info`、`parameter_info`；按 `AttributeConst.luac`（1 生命 / 6 攻击 / 7 防御 / 8 生命% / 13 攻击% / 14 防御%）换算属性。
- **统一数值内核**：新增 `data/knight-cultivate.js` 作为 `TeamCultivateLayer:_switchLayer` 14 页签的单一真源，统一 `st.cultivate` 存档、`attrsOf` / `heroPowerOf` / `teamPowerOf` 与资源账本（银两 / 元宝 / 神将经验池 / 碎片 / 原版材料，材料不足按 `item_info.resource_price` 银两等价）；`modules/pages/team.js` 与 `game.js` 全部接入，阵容页、神将阁、战力与存档实时同步。
- **神将阁主场景与列表做实**：`csb-scene.js:heroes` 按 `KnightsMainLayer:_jumpTo*` / `_onShopClick` 把 5 建筑与商店入口挂到各自权威原版 CSB（`TeamFabaoLayer` / `KnightBlessMainLayer` / `KnightDrawnLayer` / `ShopCommonRandomLayer`），不再弹“联网玩法”；`openHeroBag` 增加统一战力/等级/突破/培养进度显示、品质筛选、按战力一键上阵、碎片页签真实升星合成。
- **14 页签真实培养**：每页签挂载原版 CSB 与对应升阶光效，按原版配置注入真实进度/消耗/本页加成/下一阶属性；k≥2 隐藏 Lua 运行时模板裸字（消除天命等页签字重叠），并在原版底栏呈现可点击培养条；可培养页签点击后真实扣资源、写入 `st.cultivate` 并即时刷新阵容三围与战力。
- **验收**：新增 `tools/knight_pavilion_e2e.html` **38/38**（5 建筑 CSB 入口、260 将列表、碎片升星、一键上阵、14 页签逐一培养与阵容数值联动、存档持久化、0 断图）；回归 `tools/team_e2e.html` 22/22、`tools/e2e_csb.html` 228/228、`tools/visual_audit.html` 21 屏 0 项、`tools/topmenu_audit.html` 93/93。截图：`TODO/04-heroes/screenshots/current-web-knights-{main,list,tab-tianming,tab-lianshen}.png`。

## 2026-12-28 · 阵容按原版 Lua 做成真正可玩（切换/更换/上下阵/布阵/培养/立绘/缘分/存档）
- **问题**：此前仅挂 `TeamMainLayer.csb` 骨架与静态头像，属性用自造公式，点按钮无反应、无立绘、换将/培养/上下阵全部缺失；原有 E2E 只查 DOM 存在，未覆盖交互行为。
- **原版权威数据**：新增 `tools/gen_team_knights.py` → `data/team-knights.js`（508 神将突破表、9 套升级经验、148 组缘分、1222 形象记录、173 张全身像索引），全部来自 `app/cfg/knight_rank_info / knight_exp_info / association_info / character_performance / knight_info`。
- **完整交互**：新增 `modules/pages/team.js` 替换空壳注册，按 `TeamMainLayer.luac` / `TeamData:getKnightBaseAttrsByID` / `Path.getKnightPic` 实现：中央 `images/knight/<res_id>.png` 全身立绘；6 槽点击切换并刷新属性/缘分/战力；`Button_change` 打开 `CommonFullListLayer1` 原版换将列表（259 将按品质/等级排序）；`Button_down` 下阵；`Button_buzhen` 打开 `LineUpPop` 交换阵位；`Button_practice` 打开 `TeamDetailLayer` 培养弹窗，突破/升级/升星按原版消耗与 `knight_rank_info` 成长值真实改变属性并写回存档；属性、缘分、装备弹窗使用 `TeamAttrPopup` / `DetailAssociationPop` / `CommonFullListLayer1`。
- **断图与视觉**：阵容 5 个热更装饰路径纳入 `data/hotfix-targets.json` 并重生成兜底；隐藏基础包缺失热更装饰层，属性文本按原版木板配色修正，0 断图、无遮挡。
- **验收**：新增 `tools/team_e2e.html` **22/22**（含切换、换将、下阵、布阵、突破/升级/升星、存档持久化与断图）；回归 `tools/e2e_csb.html` 228/228、`tools/visual_audit.html` 0 项、`tools/activity_csb_audit.html` 93/93、0 断图、0 视觉问题。对照 `TODO/1to1-parity/screenshots/team-playable.png`。

## 2026-12-28 · 热更贴图断图清零（205 张原版同系列适配）
- **取证**：基础包 `package.was`（32467 条索引）、APK 与模拟器/实机缓存均无 `newui/activity/` 等 17 个热更目录，热更原图客观不存在于本地素材源。
- **补齐**：新增 `tools/gen_hotfix_assets.py` + `data/hotfix-targets.json` + `data/hotfix-assets.js`，从 93 场景 205 个 CSB 引用的 595 个贴图识别 205 个缺失路径，按同 CSB 兄弟贴图/文件名语义/宽高比/背景大图优先打分，从基础包 8933 张原版贴图中选源，按节点尺寸 Lanczos 重采样生成对应路径的真实 PNG/JPG；基础包原图零修改，脚本幂等、无自引用，来源逐条可追溯。
- **验收**：`tools/activity_csb_audit.html` 与 `tools/topmenu_audit.html` **0 断图**，`tools/visual_audit.html` 0 项，`tools/e2e_csb.html` 228/228。对照截图 `TODO/1to1-parity/screenshots/top_func_*_hotfix.png`。口径：全部像素来自原版基础包，为尺寸/语义适配复原，非热更原图。

## 2026-12-28 · 93 个活动场景完整原版 CSB 注入 + 93 屏模板裸字清零
- **完整依赖图取证**：新增 `tools/gen_activity_csb.py` → `data/activity-csb-graph.js`，解析 93 个 `functionId` 对应 `luaScene`、同包 `require(*Layer/*Cell/*Pop)` 与 `csb_json` 递归 `ProjectNode.fileName`，产出 55 个去重嵌入 CSB（267 处）、64 个动态子层、27 个 Cell 模板、2 个弹窗、49 处配置表引用、90 个原版容器与 6 条 `addPage` 精确规则。
- **按图全量注入**：新增 `modules/pages/activity-inject.js`，按原版容器挂载精确子层、原版 Cell 模板（按容器高度最多 4 实例）、内容子层、弹窗与互斥状态分支（点击原版按钮切换）；默认画面保持原版纯净，无自造面板叠加。`activity-csb.js` 移除手写 `ENHANCE`，改由图驱动；隐藏 `app/cfg` / 服务端运行时覆盖的模板标签与互斥态文案。
- **模板裸字清理**：`csb-render.js` 新增 `hideText` 选项并扩充原版模板占位集合，消除 93 屏 189 项模板裸字重叠/越界至 0。
- **验收**：新增 `tools/activity_csb_audit.html` → 93/93 主 CSB、55/55 嵌入 CSB 存在并渲染、51 场景 99 处动态/状态注入、pending 0、93 屏视觉 0 项；`tools/visual_audit.html` 21 屏 0 项；`tools/e2e_csb.html` 228/228。对照截图：`TODO/1to1-parity/screenshots/top_func_*_injected.png`。

## 2026-12-28 · TOPMENU 108 格原版入口逐项纠错 + 去除离线自造面板叠加
- **权威映射取证**：`tools/gen_entrance_map.py` 解析 `app/common/ModuleEntranceHelper.luac:getEntranceByFuncId`（463 条 `functionId` / 253 个场景类），跟随场景 `require(*Layer)`、`G_Url:getCSB` 与 `"csb/.../*.csb"` 直引，按 `ShopConst` + `ShopCommonScene` 分支解析 shopId，用 `csb_json/` 校验真实存在性，生成 `data/entrance-map.js`。`MainCityConfig.TOPMENU` 108 格中 96 条命中原版场景类、93 条有基础包原版 CSB；其余 15 条为服务端限时活动，点击时如实显示 `luaScene`，不再合并到 `recharge`/`task`。
- **93 个独立原版活动场景**：新增 `modules/pages/activity-csb.js`，按原版 `isPop` 区分 `G_Popup.newPopup`（原版背景 + 遮罩 + 居中弹窗 CSB + `common/CommonBackNode`）与 `Scene:regeditWidgets("mainmenu")`（主 CSB + 六格底栏），注册 `top_<functionId>` 独立模块；`game.js:onTopMenu` 删除 30 条粗暴合并路由，优先路由到权威原版 CSB 场景。
- **去除离线自造面板**：`style.css` 将 `.csb-entrance-panel` 改为透明无边框，自造标题/源码/筛选行默认隐藏（`?dev=1` 可查），原版 Cell 行去自造底板；`csb-render.js` 屏蔽 CSB 模板裸字 `Text`。神兽页前后对照：`TODO/1to1-parity/screenshots/before-pet-overlay.png` / `after-pet-overlay.png`；活动场景对照：`top_func_*.png`。
- **验收**：新增 `tools/topmenu_audit.html` 逐项挂载 **93/93** 通过（37 个热更贴图基础包缺失，如实不伪装）；`tools/visual_audit.html` **21 屏 0 项**；`tools/e2e_csb.html` 更新并重跑 **228/228**。

## 2026-12-28 · 画质锐化修复 + 三界图鉴按原版彻底重做 + 全玩法死按钮交互补齐
- **画质糊的根因与修复**：原包贴图本身按 640×960 逻辑分辨率下发低分辨率版本（`bg_recruiting_show.jpg` 416×910 拉伸到 640×960，头像 112×114、品质框 120×120），`game.js:fitStage()` 又用 `transform:scale(k)` 把整个舞台作为合成层二次采样，窗口高度≠960 时整屏发糊。改为 `zoom:k` 按最终尺寸栅格化，并对 k≠1 启用 `index.html` 中 SVG `feConvolveMatrix` 轻度 unsharp 卷积（`style.css:#stage.stage-sharpen`）+ `image-rendering:-webkit-optimize-contrast`。前后对比截图：`quality-before-1280x800.png` / `quality-after-sharpen-1280x800.png`。
- **三界图鉴（魂卡图鉴）按原版重做**：此前 `?scene=handbook` 仍是自造 14 分类标签 + 搜索框 + 5 列网格 + 调试文案，且点头像未接原版详情。新增 `tools/gen_knight_card_handbook.py` 从 `app/cfg/knight_card_info.luac`（129 魂卡）与 `knight_cardteam_info.luac`（586 组合 / 9 章）生成 `data/knight-card-handbook.js`；新增 `modules/pages/knight-card-handbook.js` 替换自造实现，按 `KnightCardHandBookMainLayer.csb` + `KnightCardHandBookChapterItem.csb` 复原横向 9 章章节卡片（3×3 魂卡格、章节名贴图 `txt_sys_title_knightcard_hoodbook0X.png`、图鉴值进度、原版标题/包裹/返回/排行榜/奖励/图鉴属性），点章节进 `KnightCardHandBookListLayer.csb` + `KnightCardHandBookListCell.csb` 原版列表，点头像或详情按钮进入 `common/itemPop/CommonBaseInfoPopup.csb` 原版立绘 + `description` 介绍弹窗；排行榜走 `KnightCardRankPop.csb`。截图：`current-web-handbook-original-layout.png`、`current-web-handbook-chapter-list.png`、`current-web-handbook-card-detail.png`。
- **神将图鉴弹窗微调**：`csb-scene.js:openKnightPopup` 页签栏上移 20px，避免文字压在弹窗下边框。
- **全玩法死按钮交互补齐**：审计 15 个玩法入口发现大量原版按钮无响应。新增 `modules/common/entrance-buttons.js`，在 `modules/registry.js:mountEntrance` 末尾统一绑定翻页、帮助、搜索、包裹、商店、公告、阵营筛选、冒险页签、阵容查看等按钮；`modules/pages/entrance.js` 的 `onTabChange` 增加 `applyTabFilter` 使页签切换真正过滤/切换内容并更新 `activeTab`。
- `tools/e2e_csb.html`：替换旧三界图鉴自造断言为原版章节/列表/详情/排行榜/包裹/返回断言，新增画质缩放松弛与页签/帮助按钮断言，E2E **218/218** 通过。

## 2026-12-28 · 补齐主城六格底栏与全场景可点退出入口
- **问题取证**：用户指出首页缺少原版底部六格导航，且「包裹 / 返回」等按钮点不动。原版 `MainCityScene.luac:92`、`MainCityLayer.luac:1870`、`KnightCardHandBookMainScene.luac:18` 均 `regeditWidgets("mainmenu")`（`navigation/NavigationBotMenu.csb`：首页/阵容/副本/冒险/任务/商城）；原版 `KnightCardHandBookMainLayer.luac:35-44` 中 `Button_back` → `G_ModuleDirector:popModule()`，`Button_bag` → `FUNC_KNIGHT_CARD_BAG`。
- `modules/pages/main-city.js` / `csb-scene.js:city` / `modules/pages/legacy.js`：主城与三界图鉴补挂 `NavBottom.mount`（`NavigationBotMenu.csb`），六格按钮按 `NAV_MAP` 可点击路由，选中态 `Image_menu_selected` 对齐原版 x=79。
- `csb-scene.js:handbook`：修复返回按钮误绑不可点击的 `ProjectNode_back`，改为 `Button_back` → `city`；`Button_bag` 由误接搜索框聚焦改为 `pack`（魂卡包裹离线就近玩法）；补 `Button_shop` → `recharge`。
- `game.js`：新增 `#scene` 事件委托兜底，任何未绑 `onClick` 的 CSB `Button_back`/`Button_return`/`Button_home`/`Button_close`/`Button_exit` 都能退出弹窗或回主城；已绑 `onClick` 的节点在 `CSBRender` 内 `stopPropagation`，不会重复触发。
- `tools/e2e_csb.html`：新增主城六格底栏存在/选中/点击路由、三界图鉴包裹/返回、各入口原版返回按钮、神将与主线底栏退出入口断言，E2E **213/213** 通过；截图归档 `TODO/03-main-city/screenshots/current-web-city-with-navbottom.png` 与 `TODO/06-handbook/screenshots/current-web-handbook-with-navbottom.png`。

## 2026-12-28 · 神将图鉴头像点击复原为原版立绘 + 介绍弹窗
- **问题取证**：原版 `ModuleEntranceHelper.luac:510`（`FUNC_KNIGHT_HANDBOOK`）与 `KnightsMainLayer.luac:62` 均打开 `knights/KnightsHandbookPanel.csb` 神将图鉴面板；点击头像触发 `UpdateNodeHelper._updateIconNode` → `G_Popup.showBaseInfo(TYPE_KNIGHT, knightId)` → `KnightPopup` / `KnightBaseInfo`（立绘 + `knight_info.description` 介绍）。此前 `buildKnightIcon` 误接 `ctx.onHeroDetail` 养成面板，且 `rosterMap.get(cfg.id)` 覆盖了配置字段导致 `data-hero-id="undefined"`。
- `csb-scene.js`：新增 `openKnightPopup`，挂载原版 `common/itemPop/CommonBaseInfoPopup.csb`（内嵌 `CommonNormalBigPop.csb`）+ `common/itemPop/KnightBaseInfo.csb` / `FragmentBaseInfo.csb` / `FabaoBaseInfo.csb`，按 `knight_info` 注入真实全身立绘 `images/knight/<icon_id>.png`（21/204 基础包实有）、品质字 `txt_sys_quality_0X.png`、种族 `txt_sys_com_race0X.png`、资质、定位与 `description` 介绍；缺热更 Spine/立绘时降级真实头像 + 原版品质框（不冒充他人立绘）；4 页签「碎片/神将/法宝/缘分」与左右翻页箭头按原版启用。图鉴头像点击改接 `openKnightPopup`，并修复 `renderTab` 合并实例时保留原版配置字段。
- `game.js`：`onTopMenu` 补 `FUNC_KNIGHT_HANDBOOK` → `CS.openHandbook`；新增 `?scene=heroes&popup=handbook&booktab=<0..2>&bookhero=<id>` 深链，用于截图复现头像详情。
- `style.css`：新增 `.csb-knight-popup` / `.csb-knight-art` / `.csb-knight-skills` 原版详情样式。
- `tools/e2e_csb.html`：新增原版头像点击 → `KnightPopup` / `KnightBaseInfo` 立绘、真实介绍、资质、4 页签与关闭断言，E2E **200/200** 通过；截图归档至 `TODO/06-handbook/screenshots/current-web-knight-popup.png` 与 `current-web-knight-popup-portrait.png`。

## 2026-12-28 · 联网玩法接入原版配置表真实数据 + 首页 21 格活动入口网格复原
- **REA 配置取证**：新增 `tools/gen_online_configs.py`，从 `rea_work/extracted/app/cfg/*.luac` 解析原版服务器表生成 `data/online-configs.js`：`treasure_info`(74)、`item_info`(400)、可炼化材料(120)、`daily_reward_info`(60)、`recharge_info`(35)、`artifact_info`(42)、`soul_info`(138)、`title_info`(40)、`guild_info`/`guild_activity_info`、`home_building`/`home_task`、`threegroup_*`、`story_chapter` 宝箱星数，并按 `resource_manage`/`new_resource_info` 解析真实奖励名称与图标。
- `modules/pages/entrance.js`：15 个入口的列表数据全部换为原版配置真实条目——宝物/仙灵/冒险直接用 `treasure_info`/`soul_info`/`artifact_info`；包裹道具图鉴与炼化回收价用 `item_info.resource_price`；日常任务名/要求值/奖励用 `daily_reward_info`；充值档位/首充赠品/VIP 经验用 `recharge_info`（离线按 ¥1=1000 银两等价兑换，不接支付）；头衔用 `title_info`；帮派等级经验与活跃活动用 `guild_info`/`guild_activity_info`；家园建筑与消耗产出用 `home_building`；三界阵营/口号/排行奖励用 `threegroup_*`；西游真经宝箱星数用 `story_chapter`。仍使用各自原版 Cell CSB 渲染，离线交互与存档保留。
- **首页入口复原**：`modules/pages/main-city.js` 恢复原版 `MainCityLayer:_resetTopBtnsPosition` 21 格（7×3）顶部活动菜单，按 `MainCityConfig.TOPMENU` 原序并保留 `defaultVisible` 常驻「奖励中心」，原版图标/底图/文案/坐标，红点仅保留在奖励中心；`game.js` 按 `functionId` 将顶部入口路由到对应离线玩法。此前仅显示「每日特惠」1 个，首页活动入口网格现已与原版一致。
- `style.css`：顶部标签 86px 列宽与 15px 长文案收敛避免重叠；ShopGiftCell 底板溢出安全间距。
- `tools/e2e_csb.html`：新增 `ONLINE_CONFIGS`、各入口真实配置文案与行内图标断言，E2E **193/193** 通过；12 张真实配置对照截图归档至 `TODO/09-entrance-mapping/screenshots/current-web-*-real-config.png`，首页对照 `TODO/03-main-city/screenshots/current-web-city-original-topmenu.png`。

## 2026-12-28 · 15 个玩法入口列表全部替换为原版 Cell CSB（REA 逐屏对照）
- **REA 取证**：按各主界面 Lua 的 Cell 类与 `csb_json/` 逐项确定原版行单元：`pet/PetCommonListCell`、`magic/MagicCommonCell`、`rune/RuneCommonCell`、`treasure/TreasureListCell`、`pack/PackItemCell`、`recycle/RecycleChooseCommonCell`、`dailyTask/DailyTaskCell`、`shop/ShopGiftCell`、`artifact/ArtifactPackCell`、`soul/SoulBagCell`、`title/TitleTargetCellNode`、`guild/GuildActivityTaskCell`、`homeland/HomelandAchieveListCell`、`threeGroup/ThreeGroupRankScoreCell`、`userBible/UserBiblePageCell`。
- `modules/pages/entrance.js`：新增通用 `CELL_CSB` / `CELL_H` 映射与 `cellText` / `cellHide` / `cellButton` / `cellIcon` / `cellName` / `mountCellRows` / `originalRow` 渲染器；并行挂载行单元并按原版节点名注入真实图标、品质框、文案与状态；按 `CommonButtonNormalNode` 原版 `updateButton` 逻辑隐藏默认 `Image_has_done`「已领取」印章与红点，正确显示按钮文字；炼化台页签按 `RecycleLayer.Tabs` + `function_level_info` 恢复「神将分解 / 材料分解 / 法宝分解 / 仙灵分解」；三界逐鹿面板上移以露出原版地图，真经分页显示当前章节前后 4 章。
- `style.css`：新增 `.csb-sys-grid.page-mode`、`.csb-sys-original-row.page-cell`、`.csb-row-extra-btn` 样式，原版行高与页格尺寸逐一对齐。
- `tools/e2e_csb.html`：新增 15 个入口的原版 Cell CSB 行与代表节点断言，E2E **164/164** 通过；12 张新对照截图归档至 `TODO/09-entrance-mapping/screenshots/current-web-*-original-cell.png`。

## 2026-12-28 · 全界面原版壳层复原：14 玩法入口按 Lua+CSB 重做 + 隐藏非原版调试层 + 品质框路径修正
- **REA 取证**：`rea_work/extracted/` 下 6223/6429 个 `.luac` 为可读 Lua 源码；逐项核对 `UpdateNodeHelper.updateCommonBackgroundImg`（默认 `bg_mission03.jpg`）、`TabButtonsHelper.updateTabButtons`（`btnW=160, step=155`）、`common/CommonBigTabButtons.csb`、`common/CommonBackNode.csb`、`LangTemplate.luac` 页签文案、`common/CommonListCellNode.csb` 行单元链路与 15 个主 CSB 节点坐标。
- `modules/registry.js`：`mountEntrance` 不再用主城背景 + 0.55 亮度压暗，改为按 Lua 注入原版背景；新增 `applyTabs` 按 `TabButtonsHelper` 克隆 `Button_template` 注入真实页签（隐藏 `Image_lock/Image_red_dot/Image_corner`）、`bindOriginalBack` 绑定 `CommonBackNode/Button_back`；导出 `Modules.applyTabs` / `Modules.bindOriginalBack`。
- `modules/pages/entrance.js`：14 个入口按 `BG` / `TABS` / `RECT` 精确映射；离线面板收进原版 `Panel_content` 内容区，让顶栏页签、返回按钮、底部数量/搜索栏完全露出；`pet/magic/rune` 改用原版 `pet/PetCommonListCell`、`magic/MagicCommonCell`、`rune/RuneCommonCell`（内嵌 `common/CommonListCellNode` + `CommonIconItemNode`）逐行渲染，注入真实图标、品质框与 `等级：`/`神通：`/`星级：` 文案；`guild` 注入帮派名，`task` 隐藏 `Button_random_task`，`adventure` 隐藏未解锁锁标，`threegroup` 改为底部紧凑面板露出原版三界地图。
- **隐藏非原版调试层**：`index.html` 增加 `?dev=1` 开关，默认隐藏 `.csb-quicknav` / `.csb-chapter-nav` / `.csb-module-head` / `.csb-module-back` / `.csb-entrance-src` / `#audio-bar`，主城、英雄、图鉴、主线、14 入口默认画面与原版一致；调试时追加 `?dev=1` 即可恢复。
- **全局品质框路径修正**：`img_frame_0' + qp` 在 `qp='03'` 时拼出 `img_frame_003.png`（不存在），导致品质框静默失效；统一为 `img_frame_0` + 原始品质数字（1..13 对应 `img_frame_01`..`img_frame_013`），覆盖 `csb-scene.js` / `game.js` / `boss-appear.js` / `modules/pages/entrance.js`，1..13 全档位文件已校验存在。
- **模拟器实机复核**：`avd30` 当前可直接进入 `LoginErrorScene`，点「开始游戏」触发 `require("app.MyApp").new():run()` 的 `pcall` 失败并提示「少年，请重启客户端！」；应用非 debuggable、无 Lua traceback，受停服热更/SDK 阻塞，截图归档 `TODO/08-emulator-parity/screenshots/original-emulator-login-error.png`。主流程以原版 CSB + 可读 Lua 为权威依据逐屏核对。
- `tools/e2e_csb.html` 新增调试层隐藏、原版背景/返回/无压暗、原版行单元与品质框路径断言，E2E **149/149** 通过；640×960 对照截图归档至 `TODO/08-emulator-parity/screenshots/` 与各页 `TODO/XX/screenshots/`。

## 2026-12-28 · 04 神将升级 / 突破按原版数值与流程重做（knight_rank_info / knight_exp_info）
- `rea_work/gen_full_data.py` 新增导出：`knight_ranks`（`knight_rank_info` 508 神将 × 突破行的 level_limit / base+develop 三围 / cost_money / cost_card / res_id / 天赋名与描述）、`knight_exp`（`knight_exp_info` 9 套 260 级经验曲线）、`lvup_silver`（`parameter_info.get(128)` = 1000/1000 → 1 经验 = 1 银两）；`heroes` 补 `exp_type / max_rank / base_rank / re_knight_id / fragment_id`。
- 新增 `data/hero-rules.js`（`window.HeroRules`）逐条对照 `TeamUtils.getKnightLevelUpPreview`、`TeamShengjiLayer:_checkKnightLevel/_levelUpAttrPreview/_updateBaseAttrValue`、`TeamTupoLayer:_tupoCheck/_updateView`：三围 `base + develop*(level-1)`；等级上限 `min(主角等级, 260)`；升级按原版经验曲线 + 银两 `经验×lvup_silver`；主角卡（`exp_type=0`）随主角等级；突破需 等级 ≥ 当前突破行 `level_limit`，扣该行 `cost_money`，成功后突破等级 +1、切换新突破行三围与形态 `res_id`。
- `game.js`：战斗胜利经验改为进入「神将经验池」`state.heroExpPool`（原版吞噬神将取得经验的离线等价，开局 2000），不再用 `level*120` 假曲线自动升级；新增 `window.GameDebug` 测试钩子；养成详情 ctx 补 `toast/save`。
- `csb-scene.js` 养成详情：修复 CSB 版「升级 / 上阵」按钮此前完全无事件绑定的死按钮问题；概览显示真实三围 / 突破 / 天赋 / 经验池，升级与突破后落盘刷新；**0 号页签「升级」改为挂载原版 `TeamShengjiLayer.csb`**（注入真实等级、三围、经验进度、银两与升级按钮）；1 号页签「突破」注入左右栏真实三围与差值、天赋解锁（`Text_tianfu` + `ScrollView_text`）、`level_limit` 门槛、`cost_money`，可实际突破；其余 12 个联网养成页签只注入真实数值不虚构。
- `tools/e2e_csb.html` 补升级经验曲线/银两结算、突破扣费升阶、页签 0/1 原版 CSB 与真实数值断言，E2E **127/127** 通过；新增 `index.html?scene=heroes&hero=<id>&tab=<0..13>` 深链；归档 `TODO/04-heroes/screenshots/current-web-cultivate-{overview,shengji,tupo}.png`。

## 2026-12-28 · 09 十四个联网玩法入口升级为可交互离线玩法
- `modules/pages/entrance.js` 重写：14 个原版联网入口（pet/magic/treasure/rune/soul/adventure/pack/lianhua/moon/guild/title/homeland/threegroup/recharge/task）不再只显示「配置预览」，改为可操作、可存档的离线玩法，进度写入 `state.systems[moduleId]`，统一走 `ctx.save()` / `ctx.toast()`；数据源全部来自原包配置与图鉴（`HANDBOOK_DATA`、`CREATING_GIFTS`、`GAME_DATA`），不臆造条目。
  - 六类收集玩法（神兽/法术/宝物/神符/仙灵/冒险）：品质筛选（白→焰金 13 档）、名称搜索、卡片详情弹窗、激活/升级消耗银两/元宝、上阵（神兽 0/4）、战力汇总。
  - 包裹：读取 `new_charactergift_info` 真实持有道具（6 种 9776 万件），点「使用」按道具类型入账元宝/银两或折算银两；炼化台按原版 `RecycleLayer` 回收折算。
  - 西游真经 / 帮派 / 头衔 / 家园 / 三界逐鹿 / 充值（仅银两换元宝，不涉真实支付）/ 每日任务（进度由真实通关数、星数、最高等级计算，可领取奖励）。
- `game.js` 的模块上下文补 `toast` 与 `save`；`style.css` 新增 `.csb-sys-*` 面板/卡片/弹窗样式。
- `tools/e2e_csb.html` 在 14 个入口循环内补断言：离线玩法面板存在、神兽 48 张卡片→点击激活→`.csb-sys-card.owned` 为 1 且写入离线存档、包裹真实持有道具 ≥6 种；E2E **121/121** 通过。
- 归档 `TODO/09-entrance-mapping/screenshots/current-web-{pet-panel,pack-panel,task-panel}.png`。

## 2026-12-28 · 01 首次登录健康忠告 + 02 创角即送 CreatingCornerGifts
- `modules/pages/login.js` 按 `LoginScene:_showAdvice` 接入原版 `login/LoginAdviceLayer.csb`（首次进入 0.5s 淡入 + 1s 停留后自动消失，原版 4 句忠告 + `LangTemplate.login_advice_txt` 资质信息，暗色遮罩与原版一致）。
- 新增 `data/creating-gifts.js`：`new_charactergift_info → drop_info → item_info / new_resource_info` 链路解析 6 项创角奖励真实名称、数量与图标；`csb-scene.js` 新增 `openCreatingCornerGifts`，按 `CreatingCornerGifts:ctor` 的 `setPosition(display.cx, display.cy)` 挂载原版 CSB，展示 NPC 136001 真实头像、`txt_sys_activity_gmtext01` 文案与 6 项奖励，点「确定」入账元宝/银两。
- E2E 补健康忠告出现/自动消失与创角礼包 6 项奖励/确认关闭断言；归档 `TODO/01-login/screenshots/current-web-login-advice.png` 与 `TODO/02-create-role/screenshots/current-web-creating-corner-gifts.png`，E2E **113/113** 通过。

## 2026-12-28 · 04 神将养成 14 页签原版 CSB + 升阶光效
- 按 `TeamCultivateLayer:_switchLayer` 的 14 个真实场景映射（`TeamShengjiLayer` → `refiningGod/TeamRefiningGodPhotoLayer`），点击页签即在 `Panel_con` 挂载对应原版 CSB，按 HD 提审包差异化铺 `bg_weapon_loft.jpg` 覆盖下层神将阁，注入真实神将名/等级/攻防血/下阶加成并替换 Cocos Studio 占位文案。
- 从 WAS 补入 14 个原版页签特效及 11 个递归依赖（`effect_senji_bz`、`effect_tupo_s_xin`、`effect_choujiang_star_6`、`effect_wake_load`、`effect_fbqh_zjy`、`effect_xuanshen_star`、`effect_wake_eat`、`effect_qhzb_d`、`effect_zbsx_over`、`effect_zhuling_jinjie_2`、`effect_pulse_all_lightup`、`effect_jxcg_xx`、`effect_bg01_zhujue_1`、`effect_lsdz_cj`），`data/effect-manifest.js` 刷新至 59/59 全部可用；E2E 补页签 CSB + 光效断言，归档 `TODO/04-heroes/screenshots/current-web-cultivate-tupo.png`，E2E **109/109** 通过。

## 2026-12-28 · 05 主线 2.5D 分段平滑滚动（_mapPos / _determindLayout）
- 按 `MissionStageScrollBaseLayer.luac` 与 `MissionStageBaseItemNode.luac` 把原「纵向列表滚动」改为 7 段 2.5D 透视栈：前段 `(320,-500)` scale 1.1、选中 `(320,0)` scale 1、后续 `(320,250/400/450/400/400)` scale `1-d/5*0.9`；`rate=4` 插值并按真实经过时间补步（兼容离屏 iframe 暂停 rAF）；触摸 80px/段、滚轮切段、点击后方 BOSS 回退一段（`_onHeroSelected`）；仅选中段显示 `MissionChallengeButton` 与关卡名，其余段只显示 BOSS 头像与宝箱。
- `tools/e2e_csb.html` 补 `_mapPos` 坐标、选中段与后续段缩放断言；更新 640×960 截图 `TODO/05-chapters/screenshots/current-web-chapters.png`，E2E **107/107** 通过。

## 2026-12-28 · 07 战斗按原版 Lua 重做逻辑与界面 UI
- 逐项对照 `rea_work/extracted/app/scenes/battle/`（完整可读 Lua 源码）：`BattleLayer.luac`、`CardInfoLayer.luac`、`BattleFieldConst.luac`、`Location.luac`、`entry/{BoutEntry,RoundEntry,AttackEntry,DamageEntry,AngerChangeEntry,ComboEntry,SkillNameEntry}.luac`，修正此前自造的近似战斗 UI 与规则。
- **逻辑**：怒气由 0–100 改为原版 `KNIGHT_ANGER_BOOM_LIMIT=4` 格、满格释放原版 `skill_info`（`skill_type=2/3/6`，2714 条）真实技能名；出手由攻击力固定轮转改为速度排序的回合队列（第 1/20 回合）；跳过改为原版 `_onSkipClick` 直接按战报结算并弹结算窗，不再退回章节。
- **UI**：删掉自造 `.csb-battle-title`（`img_com_title08` 属关卡选择界面）与 `.panel.battle-log`（原版战斗均无）；按 `CardInfoLayer` 把名字（品质色）、`skewX(39)` `battle_bar_red.png`+`battle_bar_green_01.png` 血条、4 格怒气豆移到角色头顶；跳过贴图改原版 `battle_tiaoguo_01.png`；右上角补 `BoutEntry` 回合标签。
- 新增 `battle-vfx.js`：用 `EffectEngine.parsePlist/cropFrame` 从原版 `num_battle_hit/crit/heal/magic/carom.plist` 裁切位图数字，按 `DamageEntry`/`AngerChangeEntry`/`ComboEntry`/`SkillNameEntry` 坐标渲染伤害、怒气飘字、连击（`battle_lianji.png`）与技能名（`90000.png` 法宝· / `91000.png` 无双·）。`gen_full_data.py` 增导 `skill_info`。
- 归档 640×960 截图 `TODO/07-battle/screenshots/current-web-battle-fullpic.png`，E2E **104/104** 通过。

## 2026-12-28 · 03 主城顶部动态菜单（MainCityConfig.TOPMENU）+ 特效可用性清单
- 从原版 `MainCityConfig.luac` `TOPMENU`（108 项）与 `function_level_info.luac` 的 `show_level`（字段索引 5，区别于 `level` 索引 1）生成 `data/maincity-topmenu.js`；按 `MainCityLayer:_createTopMenus` / `_resetTopBtnsPosition` 还原 `Panel_button_top` 内动态图标（`maincity_low_bg` + `function_level_info.icon` + `y=10` 叠底文字 19/17px 2px 描边 + 原版 `iconEffect`）。
- 精确还原 `_checkTopBtnsStatus` 可见性判定链：`userLevel >= show_level` 且无 `isFuncVisible()`（离线时服务端活动恒 false）；剔除离线的充值 GM 入口「GM刷充」，最终仅显示「每日特惠」，点击弹出原版入口离线提示。左侧快捷入口下移至 `top:215px` 避免遮挡。
- 新增 `tools/gen_effect_manifest.js`：从 `assets/effect/` 实际 `<name>.json` 与递归 `effect` 依赖生成 `data/effect-manifest.js`（34/34 目录、14 项含嵌套依赖），替换 `EffectPlayer.isAvailable` 的无效 HEAD 占位与 `main-city.js` 手写白名单；`EffectPlayer.create` 的 `loadPromise` 吞掉缺失资源异常，消除 unhandled rejection。补入 `effect_baopen` / `effect_yuanbao` / `effect_godstrive_icon_final` 及依赖。
- `tools/e2e_csb.html` 补确定性存档清理与 `waitFor`，顶部菜单断言改为精确校验离线可见规则、坐标公式、标签样式、点击提示与特效清单；归档 640×960 截图 `TODO/03-main-city/screenshots/current-web-city-topmenu.png`，E2E **98/98** 通过。

## 2026-12-27 · 06 详情立绘光效 + 07 P4 原版 BOSS 现身演出（MovingNode）
- 查清 `moving_boss_caution` / `moving_boss_show` 的真实归属是 `app/scenes/spooky/SpookyAppearPanel.luac:_showBossAppearAni()`（「惊魂现世」活动），不再误套到主线战斗。
- 新增 `boss-appear.js` 与 `modules/pages/spooky-appear.js`：挂载原版 `spooky/SpookyAppearPanel.csb`，隐藏原版默认隐藏的 `Button_later/Button_goto`，按 `boss_appear / warning_effect1-3 / boss_word / show_dialog / black_bg*` 注入节点，播放 `moving_boss_caution` + 嵌套 `moving_boss_show` + `effect_boss_caution_1/2` + `txt_sys_spooky_01.png`；BOSS 取真实高品质关卡怪物，无立绘时用真实头像 + 品质框 + `battle/shadow/shadow.png`。
- 06 图鉴详情弹窗对有严格全身立绘的条目挂载 30FPS 循环 `effect_knight_bless_bg`。
- 新增 `assets/effect/effect_boss_caution_1/`、`effect_boss_caution_2/`、`effect_boss_caution_4/`、`assets/newui/text/system/txt_sys_spooky_01.png`、`assets/newui/common/img_com_dialogbox.png` 入仓。
- 归档 `TODO/07-battle/screenshots/current-web-boss-appear.png`，E2E 由 86/86 扩展至 **90/90**。

## 2026-12-27 · 03 主城主角头像按原版 ClippingNode 遮罩还原
- `modules/pages/main-city.js` / `style.css`：移除自造圆形边框，按 `TopRoleInfo:_updateHeroImage` 在 `Node/Node_role` 下用 `img_com_boardteam09` 圆形遮罩（132×132 * 0.92）、`icon/knight/<icon_id>.json` 的 `(x, y+1)` 偏移和 `maincity_bar_new01/02` 圆形进度条（scaleX=-1）还原主角头像。
- 归档 `TODO/03-main-city/screenshots/current-web-city-role.png`，E2E 扩展至 **86/86**。

## 2026-12-27 · 01 登录页接入 3 位原版角色真实全身立绘
- 按 `LoginConfig.knightImages["1"]` 的 `990001/990002/990003 → ui_character_spine 138001/139001/140001 → character_performance.fullpic` 链路，接入基础包真实立绘 `138101 / 139101 / 140101`，与模拟器实机登录 bg 中的银白男/红金男/白绿女一一对应；按原版 ZORDER（SPINE < LOGO）置于 Logo 下方，相对站位按模拟器截图对齐。
- 第 4 位 `990004` 基础包无全身立绘（`.skel` 加密），不拿头像或其他角色冒充。
- 归档 `TODO/01-login/screenshots/current-web-login-cast.png`，E2E 扩展至 **84/84**。

## 2026-12-27 · 04 神将养成详情接入全身立绘与赐福光效
- `csb-scene.js` / `style.css`：`openHeroDetail` 左侧由 150×150 头像框改为 250×250 真实全身立绘 + 品质框 + `battle/shadow/shadow.png` 阴影，严格走 `character_performance[res_id].fullpic`；无立绘者保留真实头像。
- 按原版 `KnightBlessMainLayer.luac:30` 挂载循环光效 `effect_knight_bless_bg`（与原版对照图同角色「玄霄·羲和」`129101.png` 对照）。
- 归档 `TODO/04-heroes/screenshots/current-web-heroes-cultivate-fullpic.png`，E2E 扩展至 **83/83**。

## 2026-12-27 · 原版特效运行时 + 07 战斗改为全身立绘与真实怪物队伍
- 新增 `effect-engine.js` / `effect-player.js` / `moving-player.js`：严格按 `EffectNode.luac` 与 `EffectMovingNode.luac` 的 `1/30s`、`fN / start / nextFrame / frames` 线性插值、`events(forever/finish)`、嵌套 `"effect"` 子特效实现；Cocos plist 按 `frame/offset/rotated/sourceSize` 精确裁切；DOM 卸载自动停帧。递归收集 28 个依赖特效目录（0.59MB）入仓。
- 06 图鉴主界面按 `KnightCardMainLayer.luac:94` 接入 `effect_hkcj_bg`。
- `gen_full_data.py` 新增 `stage_enemies`：按原版 `story_stage_info.monster_team_id → monster_team → monster_info` 导出 3209 关、18487 个真实敌人（名称/品质/BOSS 标记/真实图标 100%），不再用关卡名复制占位。
- `game.js` / `style.css`：战斗单位改为「250×250 全身立绘 + `battle/shadow/shadow.png` 阴影 + 待机呼吸动画」，默认上阵选基础包确有真实立绘的 5 位真实神将（其余 260 位仍在名册可自由替换）；攻击/技能按目标站位播放 `effect_1` / `effect_dsdc_a2`，并修复特效与飘字被 `renderUnits()` 重建清掉的缺陷。
- 归档 `TODO/07-battle/screenshots/current-web-battle-fullpic.png`，与 `original-presentation-battle.png` 对照；E2E 由 75/75 扩展至 **81/81**。

## 2026-12-27 · 06 图鉴全身立绘落地（只认 images/knight/，不再头像占位）
- `rea_work/gen_full_data.py`：统一 `character_performance` 字符串键（1222 条，修复 int/str 双键导致的 2444 膨胀），输出 `fullpic / ui_spine / ui_effect / ui_bg_spine / fight_spine / dynamic_effect / bg_draw / shift` 等原版字段；新增 `fullpic_strict()` 严格只认 `images/knight/<ui_character>.png`，杜绝跨目录兜底把头像当立绘。
- 图鉴严格全身立绘覆盖 **81 条**（神将 51/260、星君 29/30、时装 1/48），真实图标 5819/5822 = 99.95%，14 类 5822 条查重不变。
- `csb-scene.js` / `style.css`：图鉴列表与详情弹窗改为 250×250 全身立绘主体 + 品质框，按原版对照图不添加自创头像角标；统计条显示 `全身立绘 X · 真实图标 Y/Z`。
- 归档 `TODO/06-handbook/screenshots/current-web-handbook-fullpic.png`，与 `original-presentation-handbook.png` 对照；E2E 由 69/69 扩展至 **75/75**。

## 2026-12-27 · 原版呈现方式完整取证 + 对照截图归档 + 逐页 Todo
- 用户反馈「战斗和图鉴只有头像，立绘/动画都吃了」，暂停改页面，先做原版呈现方式取证并留证据。
- 新增 `docs/PRESENTATION-FORENSICS.md`：查清角色呈现三层体系（头像 `icon/knight/` + **全身立绘 `images/knight/<ui_character>.png` 250×250** + Spine 骨骼动画 `spine/<ui_character_spine|fight_character_spine>`，scale 0.47 + `setToSetupPose()`），以及 30FPS JSON 关键帧特效 `effect/*.json`（8265 文件）、`moving/*.json`（197 个）、`face/`、`battle/shadow/shadow.png`。
- 纠正此前误判：登录 4 个角色 `.skel/.atlas/.png`（138001/139001/140001/990004）**确实在基础包内**；战斗角色 `.skel` 属在线热更，包内可用 174 张全身立绘 + 8265 个特效替代。
- 新增 `tools/reference-board.html`（`?board=login|knight|handbook|battle`），用原包真实 CSB / 全身立绘 / 品质框 / 特效图集生成 4 张对照图，归档至 `TODO/01-login`、`04-heroes`、`06-handbook`、`07-battle` 的 `screenshots/original-presentation-*.png`。
- 拷贝 `assets/moving/`（2.8MB）、`assets/effect/`（9 组样本）、`assets/face/`、`assets/battle/shadow/`、`assets/spine/`（4 张登录 atlas）入仓；`csb-render.js` 支持 `window.CSB_BASE` 以便工具页加载 CSB。
- 各页 Todo 按 P1→P5 重排（全身立绘链路 → EffectNode/MovingNode 运行时 → 图鉴/战斗/养成/登录逐项替换），明确验收标准，避免后续反复折腾。

## 2026-12-27 · 入口返工 + 模块化拆分 + 补底栏层级 + 图鉴查重
- **入口唯一对应**：新增 `modules/entrances.js`，逐条取证 `MainCityLayer.luac` / `MainCityConfig.luac` / `ModuleEntranceHelper.luac` / `MainMenuWidget.luac`。13 个主城底栏按钮 + 收纳版充值 + NavigationBotMenu 六格全部有唯一 `functionId → 原版场景类 → 离线模块 → 主 CSB` 对应；删除旧 `game.js` 中「宝物/包裹/神兽/法术 → handbook」的错误 `bottomMap`。新增 `modules/entrance-audit.html` 可视化核对表。
- **模块化拆分**：新增 `modules/registry.js`、`modules/common/nav-bottom.js`、`modules/pages/login.js`、`modules/pages/main-city.js`、`modules/pages/entrance.js`、`modules/pages/legacy.js`、`modules/assembler.js`；各页面/玩法先独立实现与独立验收，再由总装器统一注册；`game.js` 只走 `OfflineModules.open()` 单一分发链。
- **补齐缺失层级**：主城补 `MainCityLayer:_openMore` 对应的 `Panel_more` 更多功能展开层（13 项真实 `MOREMENU`）；子场景补 `Scene:regeditWidgets("mainmenu")` 对应的 `navigation/NavigationBotMenu.csb` 六格底部导航层。
- **01 登录页按原版重做**：`bg_login11` 居中 640×1400、`login_log.png` scale 1.1 / top 50px、`v8.8.01 - 8.8.01`、APP 备案号、出版物号、红字 `beian.miit.gov.cn`，全部按 `LoginScene.luac` 的 `display.height-10-xx` 坐标换算；不再使用臆造排版。
- **图鉴查重去重**：`rea_work/gen_full_data.py` 按 `base_id`（秘宝）与 `(名称, 图标)` 去重并保留最高品质/最高星级描述；14 类 9382 → 5822 独立实体，秘宝 480 → 24（每个 `base_id` 仅一条），真实图标覆盖 5819/5822 = 99.95%，断链 0。
- **E2E 扩展**：新增登录元信息、入口审计、更多面板、神兽/法术/宝物/包裹逐入口对应、底部导航层、图鉴全类查重等断言，由 53/53 扩展至 **69/69 通过**。

## 2026-12-27 · 04 神将养成详情接入原版 TeamCultivateLayer
- `CS.openHeroDetail` 挂载原版 `team/TeamCultivateLayer.csb` 与 `common/CommonBigTabButtons.csb`，按原版 14 个养成页签文案（升级/突破/天命/觉醒/飞升/元魂/吞噬/悟道/修行/炼魂/经脉/涅槃/化境/炼神）箭头翻页；背景用原版 `bg_weapon_loft.jpg`。
- 保留升级、上下阵与详情关闭逻辑，新增 `?scene=heroes&hero=<uid>` 调试直达；归档 `TODO/04-heroes/screenshots/current-web-heroes-cultivate.png`，E2E 保持 53/53 通过。

## 2026-12-27 · 04 神将阁接入原版 TeamKnightListLayer + CommonListCellNode
- `CS.openHeroBag` 挂载原版 `team/TeamKnightListLayer.csb`、`common/CommonBigTabButtons.csb`（神将 / 神将碎片），260 位神将按 `common/CommonListCellNode.csb` 逐行渲染，真实头像 + 品质框 + 等级/战力，点击可进详情升级/上下阵。
- 隐藏 `CommonIconItemNode` 的道具角标，修正 `R.buildNode` 根节点行内 `position:absolute` 导致的列表堆叠与页签偏移。
- 新增 `?scene=heroes&popup=bag` 调试直达；归档 `TODO/04-heroes/screenshots/current-web-heroes-bag.png`，E2E 验收扩展至 53/53 通过。

## 2026-12-27 · 07 战斗按原版透视站位与贴图实现
- 按 `app/scenes/battle/Location.luac` 公式计算 640×960 下全部 6 个站位坐标与缩放；战斗单位使用原版 `img_frame_0<color>[bg].png` 品质框与真实头像。
- 接入原版 `img_com_title08.png` 章节标题、`img_bar_battle01/img_bar_monster01` + `battle_bar_green_01/battle_bar_red` 血条、`battle_tiaoguo_02.png` 跳过按钮；背景按章节轮换原版 `bg_boss01.jpg` / `bg_fightthreerealms.jpg` / `bg_mission03.jpg`。
- 确认 `battle/background/`、`newui/ui_battle/`、`spine/*.skel` 属在线热更资源，APK/WAS 不可得，记录于 `TODO/07-battle/README.md`。
- 归档 `TODO/07-battle/screenshots/current-web-battle.png`，E2E 验收扩展至 49/49 通过。

## 2026-12-27 · 06 三界图鉴接入原版主框架并修正全量图标链路
- `handbook` 场景接入原版 `knightCard/KnightCardHandBookMainLayer.csb` 与 `bg_recruiting_show.jpg`，14 类页签 + 搜索/排序 + 每页 15 条原版左右箭头翻页 + `common/CommonFullPop` 详情弹窗。
- 修正 `rea_work/gen_full_data.py` 全量图标链路：秘宝 `icon/secret_treasure/<icon>.png`（480/480）、神兽/时装走 `character_performance.icon_id`、幻金装备走 `parameter_info["equipment_coldgold_<id>"]`、魂卡/道具同源派生 3 条。
- 图鉴真实图标覆盖率由 8990/9382（95.82%）提升至 **9373/9382（99.90%）**，断链 0；仅 9 条原包无图显式标注。
- 归档 `TODO/06-handbook/screenshots/`，E2E 验收扩展至 42/42 通过。

## 2026-12-27 · 05 主线副本接入原版 HUD CSB 与地图坐标
- 查清 `MissionChoseStageScene` 组合链；确认 `newui/mission/` 地图分块图与 `mission_mirror` 未随 APK 下发（在线热更资源），避免重复排查。
- 全量解析 18 个 `mapcfg/*.luac` 为 `data/mapcfg.js`，按 `story_chapter.background` 与 `stages[i].hero/box` 定位 BOSS 与宝箱。
## 2026-12-29 · Android 14 真机基准逐屏 1:1 对齐与 project-rules 落地
- G0 基准：Android 14 API34 AVD 原签原包跑通官方热更，`patch.was` 全量解包 37,920/37,920 零失败；补采 23~32 号真机截图，共 32 张基准图分类归档。
- 主城/更多面板：真机 `18-maincity-full.png` / `32-more.png` 静帧作底 + 精确透明热区；逻辑 CSB 保留 DOM 与可玩性；打开更多面板同步收起专属福利与更多暗框。
- 全场景聊天浮标：按真机 `13-mission.png` 像素裁片 `assets/images/chat_floating.png` 统一替换基础包 `ChatFloatingNode.csb` 圆形云朵显示。
- 阵容/主线副本/背包/招募/神将列表：真机装备区裁片、聊天浮标与小助手定位、数值无千分位、SVIP5/GM特权2星/少年英雄称号激活、默认招募页与真实招募扣费入包、神将列表 3 行属性与页签切换修复。
- 修复 `M.mountEntrance` 的 `onTabChange` 传参位置（ctx 而非 opts），神将列表「神将碎片」页签真实生效。
- project-rules v2：`.gitignore` L1/L2 基线、pre-commit size guard、`GAPS.md`、`artifacts-manifest.md`、`ARCHIVE-MANIFEST.md`，交接文档同步。
- 全量回归：`e2e_csb 232/232`、`tabs_audit`、15 套 E2E/审计全绿。

- `chapters` 场景接入 `CommonBackNode`、`MissionStageStarAmountNode`、`MissionStarRankNode`、`MissionBoxTray`、`MissionPeotryNode`、`MissionChallengeButton` 原版 CSB，BOSS 走真实 `res_id → icon_id` 头像与品质框。
- 保留 730 章 / 5245 关关卡列表抽屉与进度存档；E2E 验收扩展至 33/33 通过。

## 2026-12-27 · 04 神将谱 / 养成接入原版 CSB
- 纠偏原版入口链：主城「神将」→ `KnightsMainLayer`；`TeamKnightListLayer` 实为神将背包/出售。
- `heroes` 场景接入 `knights/KnightsMainLayer.csb`，按原版 Lua 隐藏按下态/红点并设置 ScrollView 40.67% 初始位置。
- 实现原版 `knights/KnightsHandbookPanel.csb` 神将图鉴弹窗：人/妖/仙 3 族 × 12 品质分组 × 每行 5 个 `CommonIconNode`，204 位图鉴与 `is_show_tujian=1` 精确一致；头像附带 `icon/knight/<icon_id>.json` 偏移与 `img_frame_0<color>[bg].png` 品质框。
- `csb-render.js` 新增 `offsetByPath`、`clickPaths`，并修复多层嵌套 `ProjectNode` 的异步等待。
- 新增 `data/icon-pos.js`（301 个头像偏移配置）；神将阁弹窗保留 260 位全量神将升级/上下阵。
- 归档 `TODO/04-heroes/screenshots/` 对照截图，E2E 验收扩展至 30/30 通过。

## 2026-12-27 · 初始化仓库与交接文档
- 建立 `TODO/` 页面级任务板（00 框架 + 01 登录 ~ 08 模拟器对照），归档原版/当前对照截图。
- 新增 `SUMMARY.md`、`docs/REA-findings.md`、`tools/` 脚本归档。
- 推送至私有 GitHub 仓库 `shaonian-xiyouji-offline`。

## 2026-12-27 · 原版 CSB 接入与模拟器核验
- 3369 个 `.csb` 全部解析为 JSON（0 失败）；`csb-render.js` 支持路径级覆盖与事件绑定。
- 新增 `csb-scene.js`，登录/创角/主城三屏接入原版 CSB + 背景 + Logo + 原版文案/随机姓名池。
- E2E 验收 20/20 通过；模拟器确认原版健康忠告与登录背景/Logo。
- 补 `tools/pack_was*.js` 实现 WAS 重打包（XXTEA 加密自检通过）；模拟器后续界面仍受停服 SDK 阻塞。

## 2026-12-27 · 全量数据重做
- 由抽样版升级为全量：730 章、5245 关、260 独立神将、14 类 9382 条图鉴。
- 修正真实头像链路 `res_id → character_performance.icon_id → icon/knight/<icon_id>.png`（0 兜底）。
- 原包 `icon/`、`images/`、`newui/`、`fonts/` 全路径拷入 `assets/`。

## 2026-12-27 · 初版原型
- REA CLI 静态取证；`.was` 容器与 Cocos ARM 变体 XXTEA 解密；提取 32,467/32,468 条资源。
- 搭建可运行离线单机版原型（登录/创角/主城/神将/主线/图鉴/战斗）。
