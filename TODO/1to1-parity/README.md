# 逐屏 1:1 复原规划（按入口一个一个做）

> 这份清单是**页面级 1:1 的验收清单**，与 `visual-audit`（层级/重叠正确）不同：
> 层级审计归零 ≠ 点进去的界面就是原版。每一项必须同时满足：
> 1. 入口与原版 `ModuleEntranceHelper.luac` / `MainCityConfig.luac` 的 `functionId → luaScene` 一致；
> 2. 挂载该场景对应的**原版主 CSB**，不拿别的页面或自造面板顶替；
> 3. 与模拟器实机截图（可用时）或原版 CSB 纯渲染并排目视对照，附 before/after 截图；
> 4. `tools/visual_audit.html` 0 项 + `tools/e2e_csb.html` 全通过。
>
> **2026-12-28 补充验收标准（功能性 1:1）**：以上只保证「页面/层级对」，不等于「能玩」。
> 每个核心系统还必须有**真实交互 E2E**：点击切换、上阵/下阵、培养消耗与数值变化、存档持久化、
> 原版立绘/缘分/配置表字段，缺一不可。已按此标准重写阵容（`tools/team_e2e.html` 22/22）与
> 神将阁 14 页签培养（`tools/knight_pavilion_e2e.html` 38/38）、包裹/炼化台（`tools/pack_e2e.html` 32/32）
> 与副本/冒险（`tools/mission_e2e.html` 30/30）、任务/商城/首充（`tools/task_shop_e2e.html` 46/46）
> 与神兽/法术/神符/宝物（`tools/collect_e2e.html` 46/46）、帮派/家园/仙灵/头衔/西游真经/三界逐鹿
> （`tools/social_e2e.html` 61/61）、93 活动场景运行时数值（`tools/activity_runtime_e2e.html` 16/16），
> 功能性逐系统清单已全部完成。
>
> **2027-01-01 补充验收标准（逻辑级 1:1）**：画面/数值一致还不够，界面每个数字、文字、红点、显隐都必须能追溯到
> 原版代码链路「服务端协议处理函数 → 数据类入口方法 → 事件 → 场景刷新」，离线桩只允许模拟协议回包、不许直写数据类字段。
> 主城已达到该标准：映射见 `TODO/03-main-city/LOGIC-MAP.md`，验收 `tools/lua_logic_e2e.html` **27/27**
> （顶栏各值 == 原版方法期望值、16 格入口红点 == `RedPointHelper.isValueReach`、改原版入口 + 派发原版事件后 DOM 跟随）。

## 权威取证规模

- `app/common/ModuleEntranceHelper.luac`：**479 条 `functionId` → 257 个原版场景类**
- `app/scenes/mainCity/MainCityConfig.luac`：`TOPMENU` 108 格动态活动网格、`BOTMENU` / `BOTMENU_SUB` / `MOREMENU`
- 模拟器实机可取画面：`TODO/01-login/screenshots/original-emulator-advisory.png`（健康忠告）、
  `original-emulator-login-bg.png`（登录背景 + 3 位 Spine 角色 + Logo + 备案）、
  `TODO/08-emulator-parity/screenshots/original-emulator-login-error.png`（停服报错）
- 模拟器当前阻塞：`runVerison` 为 `no_patch=true / no_package_directory=true`，重启后 `LoginScene.luac` 缺失报 Lua Error；
  根分区只读，无法把提取的 Lua 注入 `/app`。因此其余界面以**原版 CSB + Lua 源码**为权威。

## 逐屏清单（按用户点名与高频入口排序）

| # | 入口 / 场景 | 原版依据 (`functionId → 场景 / CSB`) | 当前实现 | 状态 | 对照截图 |
|---|---|---|---|---|---|
| 1 | 健康忠告 | `LoginScene:_showAdvice` → `login/LoginAdviceLayer` | 原版 CSB 白底黑字 + 原生文案/字号 | ✅ 1:1 | `01-login/screenshots/current-web-login-advice-fixed.png` |
| 2 | 登录页（人物 / Logo / 备案 / 按钮） | `LoginScene:_addBgImage/_addLoginEffects/_addLogo/_addVersion` + `login/LoginLayer` | 改用模拟器实机取证底图 `assets/original/login-scene-backdrop.png`（三人 Spine + Logo + 备案 1:1），叠 `LoginLayer.csb` 原版按钮；备案链接热区 | ✅ 1:1 | `01-login/screenshots/current-web-login-1to1.png` |
| 3 | 底栏「阵容」 | `MainMenuWidget.luac` → `FUNC_TEAM` → `TeamMainScene` / `team/TeamMainLayer` | 独立 `modules/pages/team.js`：原版主 CSB + `images/knight/<res_id>.png` 立绘 + `knight_rank_info` 攻防血公式 + 6 槽切换/更换/下阵/布阵交换 + 培养（突破/升级/升星真实消耗与属性变化）+ 缘分/属性/装备弹窗 + 存档持久化；`tools/team_e2e.html` 22/22 | ✅ 功能可玩 | `screenshots/team-playable.png` |
| 4 | 底栏「主城」 | `FUNC_MAINCITY` → `MainCityLayer` + `TopRoleInfo` + `BottomButtonLast` + `NavigationBotMenu` | 3 层 CSB + TOPMENU 21 格 + 六格底栏，视觉审计 0 项 | ✅ 层级对齐 | `visual-audit/after-city.png` |
| 5 | 底栏「副本」 | `FUNC_MAIN_MISSION` → `MissionChoseStageScene` / `mission/MissionChoseStageLayer` | 原版 2.5D 地图 + HUD + `MissionChallengePopup` 真实挑战/评星/扫荡/掉落与章节星级宝箱；`tools/mission_e2e.html` 30/30 | ✅ 功能可玩 | `05-chapters/screenshots/current-web-chapters-playable.png` |
| 6 | 底栏「冒险」 | `FUNC_ADVENTURE` → `AdventureNewScene` / `adventure/AdventureNewLayer` | 原版 CSB + `AdventureNewConfig` 4 页签 43 建筑，按 `ENTRANCE_MAP` 权威路由到各自原版场景；`tools/mission_e2e.html` 30/30 | ✅ 功能可玩 | `09-entrance-mapping/screenshots/current-web-adventure-buildings.png` |
| 7 | 底栏「任务」 | `FUNC_DAILY_TASK` → `DailyTaskScene` / `dailyTask/DailyTaskMainLayer` | 原版 CSB + `DailyTaskCell` + `daily_reward_info` 127 条/18 积分宝箱/4654 成就，真实进度、领奖、一键领取、倒计时；`tools/task_shop_e2e.html` 46/46 | ✅ 功能可玩 | `09-entrance-mapping/screenshots/current-web-task-playable.png` |
| 8 | 底栏「商城」 | `FUNC_RECHARGE` → `ShopScene` / `shop/ShopScene` | 原版 CSB + `ShopGiftCell` + `recharge_info` 33 档/`shop_fixed_info` 1462 商品/`first_recharge_info` 3 日首充，真实扣费、入包、VIP 经验；`tools/task_shop_e2e.html` 46/46 | ✅ 功能可玩 | `09-entrance-mapping/screenshots/current-web-recharge-playable.png` |
| 9 | 底栏「神将」 | `FUNC_KNIGHT_LIST` → `KnightsMainScene` / `knights/KnightsMainLayer` | 原版 CSB + 5 建筑入口权威 CSB + 260 将列表 + 14 页签原版 CSB 与真实培养（统一数值内核联动阵容）；`tools/knight_pavilion_e2e.html` 38/38 | ✅ 功能可玩 | `04-heroes/screenshots/current-web-knights-{main,list,tab-tianming,tab-lianshen}.png` |
| 10 | 三界图鉴 | `FUNC_HANDBOOK_AGGREGATE` → `KnightCardHandBookMainLayer` + `ListLayer` + `CommonBaseInfoPopup` | 原版主框架 + 129 魂卡 / 586 组合 + 立绘详情弹窗 | 🟡 待逐分类目视 | `06-handbook/` |
| 11 | 首页 TOPMENU 108 格活动 | `ModuleEntranceHelper.luac` 479 条 `functionId` → 257 场景；`tools/gen_entrance_map.py` 生成 463 条权威映射 | 108 格中 96 条命中原版场景类、**93 条挂载各自权威原版 CSB**，每个 `functionId` 独立 `top_<fn>` 模块；不再合并到 `recharge`/`task` | ✅ 已纠错 | `screenshots/top_func_*.png` |
| 12 | 系统玩法入口（pet/magic/rune/treasure/pack/lianhua/guild/homeland/threegroup/moon/soul/title） | `MainCityConfig.BOTMENU` / `BOTMENU_SUB` → 各 `FUNC_*` → 原版 `*MainLayer` | `.csb-entrance-panel` 改为透明无边框容器，自造标题/源码/筛选行隐藏（`?dev=1` 可查），只保留原版 CSB + 原版 Cell | ✅ 已去叠加 | `screenshots/before-pet-overlay.png` / `after-pet-overlay.png` |

## 本批落地证据（2026-12-28）
- `tools/gen_entrance_map.py` → `data/entrance-map.js`：解析 `ModuleEntranceHelper.luac:getEntranceByFuncId`（463 条 functionId / 253 个场景），跟随场景类 `require(*Layer)`、`G_Url:getCSB` 与 `"csb/.../*.csb"` 直引，按 `ShopConst` 精细解析 `ShopCommonScene` 的 shopId，并以 `csb_json/` 校验真实存在性。TOPMENU 108 格：96 条命中原版场景类，93 条挂真实原版 CSB；其余 15 条为基础包无 CSB 的服务端限时活动，点击时如实显示 `luaScene` 而不误跳别的页面。
- `modules/pages/activity-csb.js`：按原版 `isPop` 区分 `G_Popup.newPopup`（原版背景 + 半透明遮罩 + 居中弹窗 CSB + `CommonBackNode`）与 `Scene:regeditWidgets("mainmenu")`（主 CSB + 六格底栏），93 个独立 `top_<functionId>` 模块；`game.js:onTopMenu` 删除 30 条错误合并路由。
- `style.css` / `csb-render.js`：离线列表容器透明化、自造头部默认隐藏、原版 Cell 行去自造底板、屏蔽 CSB 模板裸字 `Text`。
- **首批动态子层补齐**：`activity-csb.js:ENHANCE` 按原版 Lua 为 `GameHelperMainLayer` 补挂 `GameHelperDailyLayer`（`GameHelperMainLayer.luac:406 _pageContent:addPage`），为 `Days7ActivityMainLayer` 隐藏无服务端数据时的模板占位文案（倒计时/进度）；对照 `screenshots/top_func_activity_days7-enhanced.png`、`top_func_game_helper-enhanced.png`。
- 验收：`tools/topmenu_audit.html` **93/93** 原版 CSB 挂载通过（37 个热更贴图在基础包缺失，不伪装）；`tools/visual_audit.html` **21 屏 0 项**；`tools/e2e_csb.html` **228/228**。

## 93 个活动场景完整 CSB 注入（2026-12-28 下午）

- `tools/gen_activity_csb.py` → `data/activity-csb-graph.js`：从 93 个 `functionId` 的 `luaScene`、同包 `require(*Layer/*Cell/*Pop)` 与 `csb_json` 递归 `ProjectNode.fileName` 生成完整依赖图与容器/精确挂载规则：**55 个去重嵌入 CSB（267 处）、64 个动态子层、27 个 Cell 模板、2 个弹窗、49 处配置表引用、90 个原版容器**。
- `modules/pages/activity-inject.js`：按图把所有依赖 CSB 注入到原版容器（`mountRules` 精确 `addPage/addChild`、Cell 模板按容器高度注入最多 4 个实例、子层挂内容容器、弹窗/互斥状态分支按原版按钮点击切换）。默认画面保持原版纯净，无自造深色面板叠加。
- `csb-render.js` 新增 `hideText` 选项并扩充原版模板占位集合；`activity-csb.js` 隐藏 Lua 运行时由服务端覆盖的标签/数值占位与互斥态文案，消除 93 屏 189 项模板裸字重叠至 **0**。
- 验收：`tools/activity_csb_audit.html` **93/93** 主 CSB、**55/55** 嵌入 CSB 文件存在并渲染、**51 场景 99 处**动态/状态 CSB 注入、pending 0、**93 屏视觉 0 项**；`tools/visual_audit.html` 21 屏 0 项；`tools/e2e_csb.html` 228/228。对照 `screenshots/top_func_*_injected.png`。

## 热更贴图断图清零（2026-12-28 下午）

- **取证结论**：基础包 `package.was`（32467 条索引）与 APK 内均无 `newui/activity/` 等 17 个热更目录，模拟器/实机 `/data/data/com.ywh.sxbt4.x7sy/files` 也无热更缓存；**热更原图客观不存在于任何本地素材源**。
- **补齐方式**：`tools/gen_hotfix_assets.py` 从 93 场景依赖图递归扫描其 205 个 CSB 引用的 595 个贴图，识别 205 个缺失路径（清单 `data/hotfix-targets.json`），按「同 CSB 兄弟贴图 + 文件名语义 + 宽高比 + 背景大图优先」从基础包 **8933 张原版贴图**中选取来源，按 CSB 节点尺寸 Lanczos 重采样生成真实 PNG/JPG；来源与尺寸逐条登记在 `data/hotfix-assets.js`。基础包已有原图零修改，脚本幂等、无自引用。
- **验收**：`tools/activity_csb_audit.html` **0 断图**、`tools/topmenu_audit.html` **0 断图**、`tools/visual_audit.html` 0 项、`tools/e2e_csb.html` 228/228。对照 `screenshots/top_func_*_hotfix.png`。
- **口径说明**：这些文件是**基于基础包原版同系列贴图的尺寸/语义适配复原**（全部像素来自原版资源），不是停服前热更下发的原始贴图；真实热更原图需另取历史补丁包才能 1:1 替换。

## 神将阁 14 页签培养做实并与阵容数值联动（2026-12-28 晚）

- **原版配置取证**：`tools/gen_knight_cultivate_configs.py` → `data/knight-cultivate-configs.js`（约 1.75 MB），从 `app/cfg/` 抽取 `knight_halo_info`（天命 23）、`knight_awaken`（觉醒 6）、`knight_change_info`（飞升 66）、`gold_knight_star`（元魂 87）、`gold_swallow_info`（吞噬 8）、`wudao_info/wudao_node_info`（悟道 190）、`practice_buddhism_info`（修行 30）、`knight_zhuling_info`（炼魂 40）、`pulse_info/pulse_node_info`（经脉 2）、`nirvana_task_info`（涅槃 14）、`sublimity_task_info`（化境 5）、`refining_god_task_info`（炼神 9）及 `attribute_info`、`parameter_info`；按 `AttributeConst.luac`（1 生命 / 6 攻击 / 7 防御 / 8 生命% / 13 攻击% / 14 防御% / 15 伤害 / 16 免伤）换算。修正 `attr_1_type/attr_1_size` 与 `atrr_1_type/atrr_1_value` 两类字段布局，吞噬/炼魂/飞升不再“点了没属性”。
- **统一数值内核**：`data/knight-cultivate.js` 按 `TeamCultivateLayer:_switchLayer` 的 14 页签顺序提供 `attrsOf` / `heroPowerOf` / `teamPowerOf` / `costOf` / `doTab` / `tabInfo`，是阵容页、神将阁、战力与 `st.cultivate` 存档的单一真源；资源账本覆盖银两、元宝、神将经验池、碎片与原版材料（材料不足按 `item_info.resource_price` 折银两；元魂碎片不足按经验池等价结算，属性仍取 `gold_knight_star` 原版表）。`modules/pages/team.js`、`game.js` 全部改调内核。
- **神将阁交互**：`csb-scene.js:heroes` 按 `KnightsMainLayer:_jumpTo*` / `_onShopClick` 把 5 建筑与商店入口挂到各自权威原版 CSB（`TeamFabaoLayer` / `KnightBlessMainLayer` / `KnightDrawnLayer` / `ShopCommonRandomLayer`），不再弹“联网玩法”；`openHeroBag` 补品质筛选、搜索、按战力一键上阵与碎片页签升星合成；`openHeroDetail` 14 页签逐一挂原版 CSB + 对应升阶光效，k≥2 用 `hideText` 消除模板裸字重叠，在底栏呈现真实进度/消耗/本页加成/下一阶属性并绑定真实培养。
- **验收**：新增 `tools/knight_pavilion_e2e.html` **38/38**（5 建筑 CSB 入口、260 将列表、碎片升星、一键上阵、14 页签培养与阵容数值联动、存档持久化、0 断图）；回归 `tools/team_e2e.html` **22/22**、`tools/e2e_csb.html` **228/228**、`tools/visual_audit.html` **21 屏 0 项**、`tools/topmenu_audit.html` **93/93**。对照截图：`TODO/04-heroes/screenshots/current-web-knights-{main,list,tab-tianming,tab-lianshen}.png`。

## 包裹 / 炼化台按原版做实（2026-12-28 晚）

- **原版配置**：`tools/gen_pack_recycle_configs.py` → `data/pack-recycle-configs.js`（`item_info` 5230、`drop_info` 1340 个 12 槽掉落库含 1000 嵌套、`box_info` 1817 个 3 选 1 库、`item_sort_info`、`item_compose_info` 39 条配方、`resource_manage` / `new_resource_info`）。
- **统一内核**：`data/pack-kernel.js` 以 `st.bag` 为唯一道具账本，与 `KnightCultivate` 的 `st.materials` / `st.fragments` / `st.silver` / `st.gold` / `st.energy` 互通；按 `ItemConst.luac` / `GlobalFunc.getDropItems` / `PropsData.luac` 结算礼包、3 选 1、体力丹/精力丹/法宝经验，整奖励折算 10 倍碎片；`resource_price`（元宝定价）按 1 元宝 = 100 银两折算炼化入账。
- **真实交互**：`modules/pages/pack-recycle.js` 覆盖 `entrance.js` 占位包；包裹挂 `PackViewLayer` + `PackItemCell`，3 页签按 `PackConfigConst.TABS` 过滤，原版类型/品质筛选、合成、搜索与一键开启全部可点；炼化台按 `RecycleLayer:_updateTabView` 挂 `RecycleTabBgDecompose` + 4 个原版分解子层（5/10 槽），回填 LangTemplate「分 解 / 一键分解」，支持单槽选卡、一键选入、分解确认与 `recycleBatch`（`MAX_RECYCLE_NUM_TEN=10`）。
- **断图与验收**：新增 5 张 `newui/recycle/bg_recycle_*.png` 热更兜底（共 215 处）；`tools/pack_e2e.html` **32/32**，更新 `tools/e2e_csb.html` **227/227**，回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{pack,lianhua}-real.png`。

## 副本 / 冒险按原版做实（2026-12-28 晚）

- **原版配置**：`tools/gen_mission_configs.py` → `data/mission-configs.js`（`story_stage_info` 5245 关 10 槽掉落、`story_chapter` 730 章星级宝箱、`role_info` 130 级 `pve_exp/pve_money`、`AdventureNewConfig.layerbuilding` 4 页签 43 建筑）。
- **统一内核**：`data/mission-kernel.js` 与 `KnightCultivate` / `PackKernel` 共用 state；按 `MissionChallengePopupLayout` 的 `cost/5` 结算银两与经验，按 `AllChapterData:getDropsOfStage` 展开 10 槽掉落入包；实现前置关卡/等级/精力/`challenge_num` 校验、1~3 星、首通、章节星级宝箱、扫荡 1/5 次与 `st.missionStats.ledger`。
- **真实交互**：`csb-scene.js:chapters` 点击关卡挂原版 `MissionChallengePopup` + `MissionChallengeButton` + `CommonButtonBigNode` 并动态展示掉落；`game.js:startBattle/finishBattle` 接入 `MissionKernel.start/settle`；`modules/pages/adventure.js` 覆盖「法宝收集」占位，挂原版 `AdventureNewLayer` 与 43 建筑，按 `ENTRANCE_MAP` 权威路由。
- **验收**：新增 `tools/mission_e2e.html` **30/30**；更新 `tools/e2e_csb.html` **228/228**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`visual_audit.html` 21 屏 0 项。对照截图：`TODO/05-chapters/screenshots/current-web-chapters-playable.png`、`TODO/09-entrance-mapping/screenshots/current-web-adventure-buildings.png`。

## 任务 / 商城 / 首充按原版做实（2026-12-28 晚）

- **原版配置**：`tools/gen_task_shop_configs.py` → `data/task-shop-configs.js`（596 KB），从 `app/cfg` 抽取 `daily_reward_info` 127 条等级段日常任务 + 18 积分宝箱、`achievement_info` 4654 条成就、`recharge_info` 33 档充值、`first_recharge_info` 3 日首充、`shop_fixed_info` 1462 商品、`shop_info` 94 商店、`vip_level_info` 31 级与 `function_level_info` 功能开放等级。
- **统一内核**：`data/task-shop-kernel.js` 以 `st.taskStats` 为唯一任务/商城/首充账本，经 `PackKernel.applyAwards` 统一入包；`EVENT_MAP` 把 `win_stage` / `cultivate` / `use_item` / `recharge` 接到 `game.js`、`mission-kernel.js`、`knight-cultivate.js`、`pack-kernel.js`；按 `TypeConverter.luac` 校验银两/元宝/体力/精力/仙玉/货币道具后再扣费，避免部分扣费；`vipLevelOf` 以原版 `vip_level_info.low_value`（VIP26-30）为锚补齐离线 VIP1-25 经验阶梯；本地日期重置日常任务与 `HH:MM:SS` 倒计时。
- **真实交互**：`modules/pages/task-shop.js` 覆盖 `entrance.js` 占位实现；任务页挂原版 `DailyTaskMainLayer` + `DailyTaskCell`，按 `DailyTaskData.luac` 等级段筛选，注入任务名/进度/积分/奖励与「前往/领取/已领取/未开放」，支持一键领取、搜索、仅看可领与顶栏积分宝箱；商城页挂原版 `ShopScene` + `ShopGiftCell`，按 `ShopGiftCell.json` 原版节点坐标修正价格/现价/描述排版与元宝/道具图标，5 页签、33 档充值兑换、1462 商品购买、`NewFirstRechargePopup` 三日首充弹窗全部可点。
- **验收**：新增 `tools/task_shop_e2e.html` **46/46**（原版配置规模、LV1 17 条任务、真实战斗推进任务、领奖入包与积分、一键领取与积分宝箱、充值+VIP 升级、首充三日弹窗、道具购买扣费入包与限购计数、资源不足边界、存档持久化、0 断图）；回归 `e2e_csb.html` 228/228、`visual_audit.html` 21 屏 0 项、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{task,recharge}-playable.png`。

## 神兽 / 法术 / 神符 / 宝物按原版做实（2026-12-28 晚）

- **原版配置**：`tools/gen_collect_configs.py` → `data/collect-configs.js`（530 KB），从 `app/cfg` 抽取 `pet_info` 288（48 只×6 阶）、`pet_exp_info` 3300、`pet_addition` 1373、`pet_swallow_info` 200、`magic_info` 71、`magic_lvup_info` 3300、`magic_star_info` 66、`rune_info` 54、`rune_lvup_info` 2600、`rune_advance_info` 228、`treasure_info` 74、`treasure_lvup_info` 3300、`treasure_purify_info` 451。图标路径按 `Url:getImage_pet` 等原版规则修正为 `assets/images/pet/<pet_info.id>.png`（48 张原图 0 断图）。
- **统一内核**：`data/collect-kernel.js` 按 `PetData._baseAttrFormula` / `MagicData.baseAttrFormula` / `RuneData.baseAttrFormula` 与 `AttributeConst.luac` 计算属性，管理 3/3/3/6 装备槽、附灵光环与 `pet_addition` 属性、宝物强化/精炼、材料不足按银两等价兜底；`data/knight-cultivate.js:collectAttrs` 接入 `CollectKernel.teamBonus(st)` 使装备属性对全体上阵神将生效，并 `TaskShopKernel.bump(st,'cultivate',1)` 驱动日常任务。
- **真实交互**：`modules/pages/collect.js` 覆盖 `entrance.js` 占位实现，挂原版 4 个主 CSB + 4 个原版 Cell 行，恢复 `TabButtonsHelper` 原版页签文案（神 兽/神兽碎片/图 鉴 等），升级、进阶、附灵、升星、精炼、装备/卸下、筛选、搜索、图鉴全部真实可点。
- **验收**：新增 `tools/collect_e2e.html` **46/46**（原版配置规模、原版属性公式、四大主 CSB 与 Cell、0 断图、真实消耗与数值变化、装备槽与阵容战力联动、任务进度联动、资源不足边界、存档持久化）；更新 `tools/e2e_csb.html` **228/228**；回归 `team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。截图：`TODO/09-entrance-mapping/screenshots/current-web-{pet,magic,rune,treasure}-collect.png`、`current-web-treasure-playable.png`。

## 功能性逐系统清单（按「阵容」样板逐项做实）

| # | 系统 | 原版 Lua / 配置表依据 | 当前状态 | 待补的真实交互 |
|---|---|---|---|---|
| 1 | **阵容** | `TeamMainLayer` / `TeamData:getKnightBaseAttrsByID` / `ChoseKnightLayer` / `knight_rank_info` / `association_info` | ✅ 22/22 功能 E2E | 已含立绘、切换、换将、下阵、布阵、突破/升级/升星、装备、缘分、属性、存档 |
| 2 | **神将（神将阁）** | `KnightsMainLayer` / `TeamKnightListLayer` / `TeamCultivateLayer:_switchLayer` + 14 页签原版配置表 | ✅ 38/38 功能 E2E | 已含 5 建筑 CSB 入口、260 将列表/筛选/搜索、碎片页签升星合成、按战力一键上阵、14 页签原版配置真实消耗与属性增长、阵容数值联动、存档持久化 |
| 3 | **包裹 / 炼化台** | `PackLayer` / `PackItemLayer` / `RecycleLayer` / `RecycleTabBaseDecomposeLayer` + `item_info/drop_info/box_info/item_compose_info` | ✅ 32/32 功能 E2E | 已含 5230 道具/1340 掉落库/1817 宝箱、礼包保底与 3 选 1、原版类型/品质筛选、合成、4 分解页签 5/10 槽、批量分解与 `resource_price` 入账、存档持久化 |
| 4 | **副本 / 冒险** | `MissionChoseStageLayer` / `MissionChallengePopupLayout` / `AdventureNewLayer` + `story_stage_info/story_chapter/role_info` | ✅ 30/30 功能 E2E | 已含 5245 关/730 章、原版挑战弹窗与 10 槽掉落、`role_info` 银两经验、精力/次数/前置校验、1~3 星与首通、章节星级宝箱、扫荡 1/5 次、冒险 4 页签 43 建筑权威路由、存档持久化 |
| 5 | **任务 / 商城 / 首充** | `DailyTaskMainLayer` / `DailyTaskCell` / `ShopScene` / `ShopGiftCell` / `NewFirstRechargePopup` + `daily_reward_info/achievement_info/recharge_info/first_recharge_info/shop_fixed_info/shop_info/vip_level_info` | ✅ 46/46 功能 E2E | 已含 127 条日常任务/18 积分宝箱/4654 成就、真实战斗驱动进度、领奖与一键领取、积分宝箱、33 档充值与 VIP 等级、1462 商品扣费入包、首充三日弹窗、每日重置倒计时、存档持久化 |
| 6 | **神兽 / 法术 / 神符 / 宝物** | `PetPackMainLayer` / `MagicPackMainLayer` / `RunePackMainLayer` / `TreasureListLayer` + `PetCommonListCell` / `MagicCommonCell` / `RuneCommonCell` / `TreasureListCell` + `pet_info` 等 14 张表 | ✅ 46/46 功能 E2E | 已含 48 神兽×6 阶/71 法术/54 神符/74 宝物、原版属性公式、升级/进阶/附灵/升星/精炼真实消耗、装备槽与全队属性加成联动阵容战力、任务进度联动、存档持久化 |
| 7 | **帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿** | `GuildMainLayer` / `HomelandMainLayer` / `SoulMainLayer` / `TitleMainLayer` / `UserBibleScene` / `ThreeGroupMainLayer` + 6 个原版 Cell + `guild_info/guild_fete_info/guild_activity_info/guild_skill/home_building/home_task/soul_info/soul_lvup_info/soul_rank_info/title_info/title_task_info/story_chapter/threegroup_*` | ✅ 61/61 功能 E2E | 已含建帮/祭祀暴击/活动祭祀领奖/帮派技能、家园收获升级与一键收获、仙灵升级突破与 5 槽上阵、头衔战力+目标点进阶、西游真经铜银金宝箱、三界逐鹿阵营挑战/任务/排名、全队属性联动与统一存档 |
| 8 | **93 活动场景运行时数据** | `data/activity-csb-graph.js` + `app/data/*.luac` → `app/cfg/*.luac`（110 张表） | ✅ 16/16 功能 E2E | 已含 93 屏原版配置专属绑定、实时倒计时、奖励/价格/限购/免费次数回填原版槽位、领取/购买/权重抽奖真实入包与领购次数限制、存档持久化 |

## 帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿按原版做实（2026-12-28 晚）

- **原版配置**：`tools/gen_social_configs.py` → `data/social-configs.js`（504 KB），从 `app/cfg` 抽取 `guild_info` 15 级（含 4 档祭祀进度/奖励）、`guild_fete_info` 3 档（`critChance=200` / `critMultiplier=500`）、`guild_activity_info` 4 活动、`guild_skill` 308 行、`parameter_info.found_guild_gold=50000`；`home_building` 425 行、`home_building_cost` 68 行、`home_task` 76 行、`ResTypeConst`（木材 12 / 石料 11 / 甘露 36）；`soul_info` 138 条、`soul_lvup_info` 1540 条、`soul_rank_info`；`title_info` 40 级、`title_task_info` 44 项；`story_chapter` 730 章星级宝箱；`threegroup_group_info` 3 阵营 / `threegroup_task_info` 59 任务 / `threegroup_rank_info` 23 排名 / `threegroup_main_build` 12 级 / `threegroup_parameter.challenge_cost_mobility=10`。
- **统一内核**：`data/social-kernel.js` 以 `st.social` 为唯一账本，`awardTriplets` 经 `PackKernel.applyAwards` 入包、`payTriplets` 先全量校验银两/元宝/体力/`st.bag` 道具/新资源代币再扣费；`teamBonus(st)` 聚合头衔、家园建筑、上阵仙灵与帮派技能属性（技能按 `id_lv` 唯一键），接入 `data/knight-cultivate.js:collectAttrs` 对全体上阵神将生效；`guildLevelOf` 跳过 `guild_info` 末级 `exp=0` 哨兵，避免满级哨兵覆盖经验判定。
- **真实交互**：`modules/pages/social.js` 覆盖 `entrance.js` 占位实现，挂 6 个原版主 CSB + 6 个原版 Cell；因六大主 CSB 无 `TabButtonsHelper` 模板，内容栏增加独立页签；按各 `*MainLayer.luac` 隐藏互斥态按钮，家园顶栏注入真实繁荣度与木/石/甘露。帮派建帮/祭祀（含暴击）/活动与祭祀领奖/技能学习、家园收获/升级/一键收获/任务、仙灵升级/突破/上阵/搜索、头衔进阶、西游真经铜银金宝箱、三界逐鹿挑战/任务/排名全部可点且持久化。
- **断图与验收**：新增 25 张热更兜底贴图（帮派 7、仙灵 7、西游真经 1、三界逐鹿 10），`data/hotfix-targets.json` 215 → **240**，六屏 0 断图；新增 `tools/social_e2e.html` **61/61**；更新 `tools/e2e_csb.html` **228/228**、`tools/team_e2e.html` **22/22**（按 `KnightCultivate.attrsOf` 统一内核口径校验三围）；回归 `knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`collect_e2e.html` 46/46、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。

## 93 活动场景运行时数值按原版配置做实（2026-12-28 晚）

- **原版配置取证**：`tools/gen_activity_runtime_configs.py` → `data/activity-runtime-configs.js`（3.6 MB），沿 `activity-csb-graph.js` 的 93 个 functionId → `luaScene` + 子层/Cell/弹窗 Lua → `app/data/<XxxData>.luac` → `app/cfg/*.luac` 权威链抽取 **110 张原版配置表**（单表最多 400 行），93/93 场景均有专属配置，6 个仅引用通用表的活动按 `BeansActivityData` / `DressDrawActivityData` / `ForTreasureData` 等补齐。
- **统一运行时内核**：`data/activity-runtime.js` 按场景专属表优先级解析 1..5 组奖励/费用三元组（`type1/value1/size1`、`active_award_type_*`、`pay_award_type_*`、`cost_type_1`、`purchase_price`、`award_type/value/size`、`weight` 等原版布局）、限购（`limit_times`/`toplimit`/`reward_num`）与权重抽奖表；离线单机按每日 05:00 重置窗口给出实时 `HH:MM:SS` 倒计时；`claim` / `purchase` / `draw` 经 `SocialKernel.payTriplets` 校验扣费、`PackKernel.applyAwards` 入包、`TaskShopKernel.bump` 驱动任务，`st.activityRuntime` 持久化领购抽次数与账本。
- **原版槽位回填**：`modules/pages/activity-runtime.js` 在 `activity-csb.js` 的 `hideTemplateText` 与 `ActivityInject.apply` 之后执行，只回填原版 CSB 命名槽位与不越界/不重叠的占位裸字（倒计时 / 奖励数量 / 价格 / 限购 / 剩余次数 / 图标名），并绑定原版 `Button_get/award/exchange/buy/draw/...` 动作按钮触发真实领奖、购买或抽奖与场景内提示；不叠加自造面板。新增 `标题四字 / 活动开始时间 / 活动结束时间 / 剩余时间 / 111111111` 等服务端模板裸字隐藏规则。
- **验收**：新增 `tools/activity_runtime_e2e.html` **16/16**（93 屏配置与倒计时、场景专属表数值、签到真实领奖入包与防重复、限时特惠扣材料/限购 5 次、抽免单按权重 650 档入包、DayLoginSignPop 原版 CSB 槽位回填与 0 断图、抽样 12 屏 11 屏回填且 0 断图、存档持久化）；回归 `e2e_csb.html` 228/228、`visual_audit.html` 0、`activity_csb_audit.html` 93/93 visual=0、`topmenu_audit.html` 93/93、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`collect_e2e.html` 46/46、`social_e2e.html` 61/61。对照截图：`TODO/1to1-parity/screenshots/top-func-{day-login,slot-machine}-runtime.png`。

## 下一批执行顺序

1. **逐屏目视对照**：每屏产出 `before/after` 并更新 `TODO/reference/index.html`；取得历史热更补丁包后可逐张替换 `data/hotfix-assets.js` 中的适配贴图（需外部补丁包，本地素材源已取证确认客观不存在）。

## 验收命令

```bash
python -m http.server 8899 --bind 127.0.0.1
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=12000 --dump-dom \
  "http://127.0.0.1:8899/tools/visual_audit.html" > tools/.va-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=180000 --dump-dom \
  "http://127.0.0.1:8899/tools/e2e_csb.html" > tools/.e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=150000 --dump-dom \
  "http://127.0.0.1:8899/tools/topmenu_audit.html" > tools/.top-audit-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/activity_csb_audit.html" > tools/.ac-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/team_e2e.html" > tools/.team-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/knight_pavilion_e2e.html" > tools/.kp-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/pack_e2e.html" > tools/.pack-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/mission_e2e.html" > tools/.mission-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/task_shop_e2e.html" > tools/.task-shop-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/collect_e2e.html" > tools/.collect-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/social_e2e.html" > tools/.social-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=240000 --dump-dom \
  "http://127.0.0.1:8899/tools/activity_runtime_e2e.html" > tools/.art-e2e-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=180000 --dump-dom \
  "http://127.0.0.1:8899/tools/tabs_audit.html" > tools/.tabs-audit-out.html
```
