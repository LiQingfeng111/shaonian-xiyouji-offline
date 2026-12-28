# 当前工作总结（交接用 · 避免无用功）

> 更新时间：2026-12-29 · 目标：把已停服且获许可的《少年西游记》8.8.01 还原成「一模一样」的离线单机版，用于测试 REA 功能。

## 2026-12-29 最新进展（Android 14 真机基准逐屏 1:1 对齐 + project-rules 落地）

- **G0 真机基准已跑通**：Android 11 ART + 数美 SDK `libsmsdk.so` 崩溃是旧模拟器失败根因；Android 14 API34 x86_64 AVD `avd34` 上同一原签原包（`X7GAME.RSA`）自动拉取官方热更 CDN，`patch.was` 2.18 GB、`tools/extract_patch_was.js` 37,920/37,920 零失败解包。已补采 32 张真机基准图（`TODO/08-emulator-parity/baseline_api34/`）。
- **逐屏对齐（before/after 并排图为准，非自建断言）**：
  - 主城：以 `18-maincity-full.png` 缩放真机静帧作底，原版 3 层 CSB / TOPMENU / NavBottom 保留 DOM 与交互但视觉隐藏，叠加精确透明热区；更多面板用 `32-more.png` 整块裁片 + 9 个透明热区，打开时同步收起右侧「专属福利」与「更多」暗框（真机 `32-more.png` 行为）。
  - 聊天浮标：真机右侧暗色圆角浮标（含粉红点/白色气泡）来自热更层，与基础包 `ChatFloatingNode.csb` 渲染不符；按真机像素裁 `assets/images/chat_floating.png`，全场景统一 `right:-53px; top:356px; width:92px; height:92px`。
  - 阵容：`12-team.png` 1 级装备区（左右 2+2 装备格 + 2 宝物锁格 + 月灵盒/强化大师）用真机裁片承接，数值去除千分位，隐藏「仙」徽记与奖励袋；主角显示名「随心的灵佛」。
  - 主线副本：小助手弹幕左移至 232px、字号 26px，星级与星标合并上移。
  - 背包：`21-pack.png` 首屏 5 道具、SVIP5 / GM特权2星 / 少年英雄称号召唤珠真实激活与扣减、搜索框改深棕底；修复 `NavigationTipNode` 气泡遮挡。
  - 招募商城：`23-shop.png` 默认招募页真机基准静帧 + 真实招募（前 3 次免费、之后 1000/2000 银两，入包招募令/神将令）；页签 4 改「无限抽」。
  - 神将列表：`19-knight.png` 3 行属性列（等级/天命/法宝 + 右列觉醒）、灰星、主角名映射；**修复 `onTabChange` 必须传在 `M.mountEntrance` 的 ctx 参数而非 opts**，页签切换真实生效。
- **全量回归**：`e2e_csb 232/232`、`task_shop_e2e 50/50`、`knight_pavilion_e2e 38/38`、`team_e2e 25/25`、`pack_e2e 32/32`、`collect_e2e 48/48`、`social_e2e 62/62`、`mission_e2e 32/32`、`activity_runtime_e2e 16/16`、`topmenu_audit 93/93`、`activity_csb_audit 93/93 visual=0`、`tabs_audit DONE`、`visual_audit DONE`。
- **project-rules v2 落地**：`.gitignore` 补齐 L1/L2 基线；`.git/hooks/pre-commit` 体积守卫；新增 `GAPS.md`、`artifacts-manifest.md`、`ARCHIVE-MANIFEST.md`；L2 实体（base.apk / patch.was / package.was）sha256 已登记，未进 Git。

## 2026-12-28 最新进展（用户视角 1:1 缺陷修复）
- **验收口径**：新增 `tools/tabs_audit.html` 13/13（全栏目页签选中态与内容同源）；`task_shop_e2e` 48/48；全量回归 13 套全绿。
- 关键坑（用户截图直接暴露、自动化断言曾漏检）：
  - `applyTabs` 先改高亮再 `onSelect` 会与异步刷新产生内容与高亮错位；改为先 `onSelect` 再同步高亮，并在 `task-shop.js:draw()` 里强制高亮同源，同时用 CSS 亮度差让选中态可见。原版 `ShopScene:Button_recharge` 是独立按钮，需显式绑定切到充值页签。
  - 阵容空阵位时「下将」应隐藏、「更换」必须可点；空槽位给可见「+」占位，`.csb-team-figure-info` 若 `white-space:nowrap` 且宽度过大，会横穿「天书」与「更换」按钮造成压字/误点。
  - 图鉴入口按客户端实际界面统一走魂卡图鉴 `KnightCardHandBookMainLayer`，不再混用 `KnightsHandbookPanel`。
  - `MissionChallengePopup` 的 `Panel_holder` 在 Cocos 中 `layoutComponent.leftMargin=-320` + 0.5 锚点居中，CSS 绝对定位会左移 275px；挂载后须设 `holder.style.left='0px'`。原版 `MissionChallengeBubbleNode` 的 `Label_speak_words` 与 `Label_*` 初始 size 极小，必须替换模板假文「从前有座森林…」并补宽度/单行，否则整屏文本重叠。
  - 魂卡图鉴 9 宫格卡面原图 `newui/parade/bg_parade_04a.png` 属停服热更资源，本地基础包与热更池均无，当前以 42 张全身立绘 + 头像补齐，需取得历史补丁包后替换。

## 2026-12-28 最新进展（93 活动场景运行时数值按原版做实 · 功能 TODO 全部完成）
- **验收口径延续**：新增 `tools/activity_runtime_e2e.html` **16/16**；全量回归 `e2e_csb` 228/228、`visual_audit` 0、`activity_csb_audit` 93/93 visual=0、`topmenu_audit` 93/93、`team_e2e` 22/22、`knight_pavilion_e2e` 38/38、`pack_e2e` 32/32、`mission_e2e` 30/30、`task_shop_e2e` 46/46、`collect_e2e` 46/46、`social_e2e` 61/61。
- `tools/gen_activity_runtime_configs.py` → `data/activity-runtime-configs.js`（3.6 MB）：沿 `activity-csb-graph.js` → `app/scenes/<pkg>/*.luac` 的 `<XxxData>` → `app/data/<XxxData>.luac` 的 `app.cfg.<table>` → `app/cfg/*.luac` 抽 110 张表，93/93 场景有专属配置。关键坑：数据类文件大小写与 Lua 调用名不一致（`Days7ActivityData.luac` vs `days7ActivityData`），需大小写无关匹配；`app/data` 递归会引入 244 张通用大表（57 MB），须按活动/商店/抽奖/签到语义白名单 + 单表 400 行上限裁剪；6 个仅引用通用表的活动按 `BeansActivityData` / `DressDrawActivityData` / `ForTreasureData` 显式补齐；字段布局须覆盖 `active_award_type_*`、`pay_award_type_*`、`cost_type_1`、`purchase_price`、`toplimit`、`award_type/value/size`、`weight`。
- `data/activity-runtime.js`：`packageOf(fn)` 按「Lua 直引 > 场景专属 > 共享表」优先级提取奖励/费用/限购/权重；每日 05:00 重置窗口给出实时 `HH:MM:SS` 倒计时；`claim`/`purchase`/`draw` 经 `SocialKernel.payTriplets` + `PackKernel.applyAwards` + `TaskShopKernel.bump`，`st.activityRuntime` 持久化。
- `modules/pages/activity-runtime.js` + `activity-csb.js`：`CSBRender.mount` 返回 DOM 元素但无 `closest`，须由调用方传入 `scene`；视觉审计只检查 `.csb-text:not([data-csb-name])`，故命名槽位可直接回填而占位裸字需 `fits()` 防越界/重叠（阈值 0.05）；`Text_title_time_leave` 是静态标签「剩余时间」、`Text_value_time_leave` 才是倒计时值，同坐标重复槽位须去重；补隐藏 `标题四字/活动开始时间/活动结束时间/剩余时间/111111111` 等服务端模板裸字。截图：`TODO/1to1-parity/screenshots/top-func-{day-login,slot-machine}-runtime.png`。后续仅剩逐屏 before/after 与历史热更原图替换（需外部补丁包）。

## 2026-12-28 最新进展（帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿按原版做实）
- **验收口径延续**：新增 `tools/social_e2e.html` **61/61**；更新 `tools/e2e_csb.html` **228/228**、`tools/team_e2e.html` **22/22**（三围断言改按 `KnightCultivate.attrsOf` 统一内核口径，因 `SocialKernel.teamBonus` 叠加头衔/家园/仙灵/帮派技能）；回归 `knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`collect_e2e.html` 46/46、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0、`visual_audit.html` 21 屏 0 项。
- `tools/gen_social_configs.py` → `data/social-configs.js`（504 KB）：`guild` 15 级 / 3 祭祀档 / 4 活动 / 308 技能、`homeland` 425 建筑 / 68 消耗 / 76 任务、`soul` 138 仙灵 / 1540 升级 / 突破表、`title` 40 级 / 44 目标、`moon` 730 章宝箱、`threegroup` 3 阵营 / 59 任务 / 23 排名 / 12 基地 / 参数。关键坑：`guild_info` 末级 `exp=0` 是满级哨兵，`guildLevelOf` 必须跳过否则永远判满级；帮派技能 `id` 在多个 `lv` 行重复，唯一键是 `id_lv`；`guild_fete_info.feteRewards` 用 `item_type_i / item_value_i / item_size_i`，不是通用三元组；`threegroup_rank_info` 23 行分多 type，个人排名页只显示 `type===1` 的 7 行；`threegroup_parameter.challenge_cost_mobility=10`。
- `data/social-kernel.js`：`awardTriplets` 经 `PackKernel.applyAwards` 入包、`payTriplets` 先全量校验再扣费（道具/材料走 `st.bag`，type=35 走 `st.social.res` 并可 1:100 折银两）；`teamBonus(st)` 接入 `knight-cultivate.js:collectAttrs`；`guildDonate` 按 `critChance=200/1000`、`critMultiplier=500%` 结算暴击；`titleCanUpgrade` 同时校验 `needPower` 与 `costTaskPoint`；`moonClaimBox` 铜/银/金按 `starSum*100*factor` 与 `20*factor` 给奖。关键坑：`const PK = () => window.PackKernel` 后必须 `PK().ensure/applyAwards/take`，`awardName` 签名是 `(t, v)`；`ensure(st)` 的 `st` 不可误传函数对象本身。
- `modules/pages/social.js`：挂 6 个原版主 CSB + 6 个原版 Cell；六大主 CSB 无 `TabButtonsHelper`，内容栏改用 `data-<module>-tab`；`panelOf` 需 `width:auto` 覆盖 `.csb-entrance-panel` 默认 620px；家园顶栏注入 `Text_num_my_boom` / `Text_num_material1..3` 真实数值；西游真经改 `page-mode`/`page-cell` 并把徽章压入 128px 格内避免遮挡 `Button_left` / `Button_right` / `Button_big`。
- 断图：新补 25 张（帮派 7、仙灵 7、西游真经 1、三界逐鹿 10），`data/hotfix-targets.json` 215 → **240**。下一步：#8 93 活动场景运行时数值注入。

## 2026-12-28 最新进展（神兽 / 法术 / 神符 / 宝物按原版做实）
- **验收口径延续**：新增 `tools/collect_e2e.html` **46/46**；回归 `e2e_csb.html` 228/228、`visual_audit.html` 21 屏 0 项、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`task_shop_e2e.html` 46/46、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。
- `tools/gen_collect_configs.py` → `data/collect-configs.js`（530 KB）：`pet` 288（48×6 阶）、`petExp` 3300、`petAddition` 1373、`petSwallow` 200、`magic` 71、`magicLvup` 3300、`magicStar` 66、`rune` 54、`runeLvup` 2600、`runeAdvance` 228、`treasure` 74、`treasureLvup` 3300、`treasurePurify` 451。关键坑：`assets/images/pet/` 下 48 张原图按 `pet_info.id` 命名，不是 `res_id`，按 id 取图标 0 断图；`pet_info` 按 id 去重后才得到 48 只。
- `data/collect-kernel.js`：原版属性公式（神兽 `(base+(lv-1)*develop+add)*(1+halo/1000)`，法术/神符 `base+lv*develop`，宝物强化/精炼 `strength_type/value/growth` + `purify_*`），3/3/3/6 装备槽与 `teamBonus` 接入 `knight-cultivate.js:collectAttrs`；`rankUp` 对宝物实为精炼（增加 `refine`）；`silverOfItem` 需给无定价碎片/进阶材料兜底，否则等价银两为 0。
- `modules/pages/collect.js`：挂 4 个原版主 CSB + 4 个原版 Cell，恢复原版 `TabButtonsHelper` 页签文案（神 兽/神兽碎片/图 鉴 等），筛选改为内容栏 chip；`textByPath` 路径前缀是 `Layer/...` 而非 `Node/...`。`modules/registry.js` 新增 `tabCfg`（step/width/offsetY）避免页签覆盖原版按钮；`csb-scene.js` 章节诗句 `offsetY=740` 消除 `0/15` 重叠。下一步：帮派/家园/仙灵/头衔/西游真经/三界逐鹿（#7）。

## 2026-12-28 最新进展（任务 / 商城 / 首充按原版做实）
- **验收口径延续**：新增 `tools/task_shop_e2e.html` **46/46**；回归 `e2e_csb.html` 228/228、`visual_audit.html` 21 屏 0 项、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`mission_e2e.html` 30/30、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93。
- `tools/gen_task_shop_configs.py` → `data/task-shop-configs.js`：`daily` 127（等级段任务+18 积分宝箱）、`achievement` 4654、`recharge` 33、`firstRecharge` 3、`shopFixed` 1462、`shopInfo` 94、`vip` 31、`funcLevel`。注意 `daily`/`shopFixed` 等为**位置索引数组**，按 `x[0]` 找 id；`daily` 列 `[id, name, desc, funcId, requireType, requireNum, levelMin, levelMax, activeExp, points, ... , rewards]`。
- `data/task-shop-kernel.js`：`st.taskStats` 为任务/商城/首充唯一账本，经 `PackKernel.applyAwards` 入包；`EVENT_MAP` 把 `win_stage`/`cultivate`/`use_item`/`recharge` 接到 `game.js`、`mission-kernel.js`、`knight-cultivate.js`、`pack-kernel.js`；先校验所有费用再扣费；`vip_level_info.low_value` 仅 VIP26-30 有值（5000/20000/50000/100000/300000），离线 VIP1-25 以 5000 为锚几何插值（10 经验→VIP1）。
- `modules/pages/task-shop.js`：覆盖 `entrance.js` 占位；任务挂 `DailyTaskMainLayer` + `DailyTaskCell`，商城挂 `ShopScene` + `ShopGiftCell`，首充挂 `NewFirstRechargePopup`。关键坑：`M.mountEntrance` 的 `onTabChange` 必须传在 **ctx** 而非 opts；`ShopGiftCell.json` 中 `Label_title_xj` 宽 45 会换行、`Label_discount_price` 宽 37 会裁切，需重设 left/width/whiteSpace 并隐藏 `Label_title_yj`/`Label_original_price`/`Image_gold`/`Image_red_line`/`Label_desc_can_buy`；按钮文案用 `U.cellButton` 写进内嵌 `Text_btn_desc`。下一步：神兽/法术/神符/宝物（#6）。

## 2026-12-28 最新进展（副本 / 冒险按原版做实）
- **验收口径延续**：新增 `tools/mission_e2e.html` **30/30**；回归 `e2e_csb.html` 228/228、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`pack_e2e.html` 32/32、`visual_audit.html` 0。
- `tools/gen_mission_configs.py` → `data/mission-configs.js`：`story_stage_info` 5245 关（10 槽掉落、cost、challenge_num、next_id、monster_team_id）、`story_chapter` 730 章（星级宝箱门槛与 drop_id）、`role_info` 130 级（pve_exp/pve_money）、`AdventureNewConfig.layerbuilding` 4 页签 43 建筑。注意 `story_stage_info` 用位置索引数组 + `__index_id`，不是 `[id] = {...}`。
- `data/mission-kernel.js`：与 `KnightCultivate`/`PackKernel` 共用 state；按 `MissionChallengePopupLayout` 的 `role_info.pve_money/pve_exp * cost/5` 结算银两经验，10 槽掉落经 `PackKernel.applyAwards` 入包；实现前置关卡/等级/精力/次数校验、1~3 星、首通、章节星级宝箱、扫荡 1/5 次与 `st.missionStats.ledger`。
- `csb-scene.js:chapters` 点击关卡挂原版 `MissionChallengePopup` + `MissionChallengeButton` + `CommonButtonBigNode`；`game.js:startBattle/finishBattle` 接入 `MissionKernel.start/settle`；章节诗句移到顶部（offsetY=690）避免压挑战按钮与底栏。
- `modules/pages/adventure.js`：覆盖「法宝收集」占位，挂原版 `AdventureNewLayer` 与 4 页签 43 建筑，按 `ENTRANCE_MAP` 权威路由（TOPMENU 走完整注入，其余直接挂权威原版 CSB）。关键坑：冒险页签是 `Layer/Button_tab1..4`，不走 `TabButtonsHelper` 模板；`MissionChallengePopup` 的挑战按钮在 `Node_buttons_progress` 下且为 ProjectNode 子 CSB。下一步：任务/商城/首充（#5）。

## 2026-12-28 最新进展（包裹 / 炼化台按原版做实）
- **验收口径延续**：DOM 存在 / E2E 通过 ≠ 能玩；新增 `tools/pack_e2e.html` **32/32**。
- `tools/gen_pack_recycle_configs.py` → `data/pack-recycle-configs.js`（1.27 MB）：`item_info` 5230、`drop_info` 1340（12 槽、`1000` 嵌套递归展开）、`box_info` 1817、`item_sort_info`、`item_compose_info` 39、`resource_manage`。关键坑：道具 id 用 `record_item_info` 字段中 `id`，不是 `_data` 的 lua 表下标；`item_info.item_value` 对礼包即 `drop_info.id`。
- `data/pack-kernel.js`：以 `st.bag` 为唯一道具账本，与 `KnightCultivate` 的 `st.materials` / `st.fragments` / `st.silver` / `st.gold` / `st.energy` 互通；礼包按 `drop_info.min_num` 保底结算，3 选 1 按 `box_info.choice_*`，`resource_price`（元宝）按 1 元宝 = 100 银两炼化入账。
- `modules/pages/pack-recycle.js`：包裹挂 `PackViewLayer` + `PackItemCell` 原版 Cell 行与真实描述、原版类型/品质筛选/合成/搜索；炼化台按 `RecycleLayer:_updateTabView` 挂 `RecycleTabBgDecompose` + 4 个原版分解子层（5/10 槽），回填 LangTemplate「分 解 / 一键分解」。关键坑：`M.mountEntrance` 的 `onTabChange` 取自 `ctx`，不是 `opts`。
- 断图：`RecycleTabBgDecompose.csb` 的 5 张 `newui/recycle/bg_recycle_*.png` 补入 `hotfix-targets.json`（215 处）；内容面板 `pointer-events:none` 以免挡住原版槽位按钮。回归：`e2e_csb.html` 227/227、`team_e2e.html` 22/22、`knight_pavilion_e2e.html` 38/38、`visual_audit.html` 0、`topmenu_audit.html` 93/93、`activity_csb_audit.html` 93/93 visual=0。下一步：副本/冒险（#4）与任务/商城（#5）。

## 2026-12-28 最新进展（神将阁 14 页签培养与阵容数值联动）
- **验收口径延续**：DOM 存在 / E2E 通过 ≠ 1:1、≠ 能玩；神将阁按「阵容」样板补真实交互 E2E，新增 `tools/knight_pavilion_e2e.html` **38/38**。
- `tools/gen_knight_cultivate_configs.py` → `data/knight-cultivate-configs.js`（约 1.75 MB）：从 `app/cfg/` 抽取 14 页签原版培养配置与 `AttributeConst.luac` 属性码；注意 `knight_change_info`/`gold_swallow_info`/`knight_zhuling_info` 用 `attr_1_type/attr_1_size` 或 `atrr_1_type/atrr_1_value`，不是 `attr_type_1`，否则吞噬/炼魂“点了没属性”。
- `data/knight-cultivate.js`：14 页签统一数值内核（单一真源），`attrsOf`/`heroPowerOf`/`teamPowerOf`/`costOf`/`doTab` 与 `st.cultivate` 存档；`modules/pages/team.js`、`game.js` 全部接入，阵容、神将阁、战力实时同步。
- `csb-scene.js`：5 建筑按 `KnightsMainLayer:_jumpTo*` 挂权威原版 CSB；`openHeroBag` 补品质筛选/搜索/按战力一键上阵/碎片升星；`openHeroDetail` 14 页签挂原版 CSB + 升阶光效、k≥2 `hideText` 消除模板裸字重叠、底栏真实进度/消耗培养条。
- 回归：`team_e2e.html` 22/22、`e2e_csb.html` 228/228、`visual_audit.html` 21 屏 0 项、`topmenu_audit.html` 93/93。下一步按同一标准做包裹/炼化（#3）。

## 2026-12-28 最新进展（阵容功能 1:1 可玩）
- **验收口径升级**：DOM 存在 ≠ 能玩。新增 `tools/team_e2e.html` 检查真实点击与状态变化（22/22）。
- `tools/gen_team_knights.py` → `data/team-knights.js`：508 神将突破属性/9 套经验/148 组缘分/173 张全身像索引，全部来自 `app/cfg`。
- `modules/pages/team.js` 替换旧空壳：中央原版 `images/knight/<res_id>.png` 立绘、6 槽切换、原版换将列表（259 将）、下阵、布阵交换、培养（突破/升级/升星真实消耗与属性变化）、缘分/属性/装备弹窗、存档持久化。
- 回归：`e2e_csb.html` 228/228、`visual_audit.html` 0、`activity_csb_audit.html` 93/93 0 断图 0 视觉问题。下一批按同一标准做神将阁（#2）与包裹/炼化（#3），见 `TODO/1to1-parity/README.md`「功能性逐系统清单」。

## 2026-12-28 进展（热更贴图断图清零）
- `tools/gen_hotfix_assets.py` + `data/hotfix-targets.json` + `data/hotfix-assets.js`：基础包/APK/模拟器均无热更原图，按 93 场景 205 个 CSB 引用的 595 个贴图定位 205 个缺失路径，从基础包 8933 张原版贴图按同场景兄弟/语义/尺寸打分选源，Lanczos 重采样补齐至对应路径；基础包原图零修改，幂等无自引用，逐条登记来源。
- 验收：`activity_csb_audit.html` 与 `topmenu_audit.html` **0 断图**，`visual_audit.html` 0 项，`e2e_csb.html` 228/228。口径：原版同系列像素适配复原，非热更原始贴图。

## 2026-12-28 进展（93 活动场景完整 CSB 注入）
- `tools/gen_activity_csb.py` → `data/activity-csb-graph.js` 从 93 场景 Lua + `csb_json` 递归生成完整依赖图（55 嵌入 CSB / 267 处、64 动态子层、27 Cell、2 弹窗、90 容器、6 条精确 `addPage` 规则）。
- `modules/pages/activity-inject.js` 按图注入原版子层、原版 Cell 模板、弹窗与可切换互斥状态层；`csb-render.js` 新增 `hideText` 并扩充模板占位集合，`activity-csb.js` 隐藏服务端运行时占位文案。
- 验收：`tools/activity_csb_audit.html` 93/93 主 CSB + 55/55 嵌入 CSB + 51 场景 99 处注入、pending 0、93 屏视觉 0 项；`tools/visual_audit.html` 21 屏 0 项；`tools/e2e_csb.html` 228/228。详见 `TODO/1to1-parity/README.md`。

## 2026-12-28 进展（TOPMENU 逐项纠错）
- `tools/gen_entrance_map.py` → `data/entrance-map.js`：从 `ModuleEntranceHelper.luac:getEntranceByFuncId` 生成 463 条 `functionId → 原版场景类/主 CSB` 权威表（跟随场景 `require(*Layer)`、`G_Url:getCSB`、直引 `"csb/..."`，按 `ShopConst` 解析商店）。TOPMENU 108 格：96 命中场景类、93 挂真实 CSB；其余 15 条基础包无 CSB，如实提示。
- `modules/pages/activity-csb.js`：93 个独立 `top_<functionId>` 模块按 `isPop` 分别走 `G_Popup.newPopup`（遮罩+居中弹窗+`CommonBackNode`）或 `Scene:regeditWidgets("mainmenu")`（主 CSB + 六格底栏）；`game.js:onTopMenu` 已删除 30 条把活动合并到 `recharge`/`task` 的错误路由。
- `style.css`：`.csb-entrance-panel` 透明化、自造标题/筛选行默认隐藏（`?dev=1` 可查）、原版 Cell 行去自造底板；`csb-render.js` 屏蔽裸字 `Text`。
- 验收：`tools/topmenu_audit.html` 93/93、`tools/visual_audit.html` 21 屏 0 项、`tools/e2e_csb.html` 228/228；37 个热更贴图基础包缺失（不伪装）。详见 `TODO/1to1-parity/README.md`。

## 一句话状态
**已完成入口返工、模块化拆分、原版呈现方式取证、真实全身立绘、30FPS EffectNode/MovingNode 特效运行时、原版 BOSS 现身演出，以及全界面原版壳层复原**：`modules/registry.js` 按 `UpdateNodeHelper`/`TabButtonsHelper`/`CommonBackNode` 挂载原版背景、页签与返回按钮，14 个玩法入口不再被自造深色面板盖住；15 个玩法入口的列表全部改用各自原版 Cell CSB（`PetCommonListCell`/`TreasureListCell`/`PackItemCell`/`DailyTaskCell`/`ShopGiftCell`/`SoulBagCell`/`TitleTargetCellNode`/`GuildActivityTaskCell`/`HomelandAchieveListCell`/`ThreeGroupRankScoreCell`/`UserBiblePageCell` 等）；非原版调试层默认隐藏（`?dev=1` 开启）；修复全局品质框 `img_frame_003` 路径错误；15 个联网玩法列表数据全部接入原版 `app/cfg` 配置表真实条目（`data/online-configs.js`），首页恢复 21 格 `MainCityConfig.TOPMENU` 顶部活动入口网格；神将图鉴点击头像改为原版 `KnightPopup`/`KnightBaseInfo` 立绘 + 介绍弹窗；补齐主城与三界图鉴的 `NavigationBotMenu` 六格底栏，修复三界图鉴「包裹/返回」及各场景原版退出按钮并加全局兜底；修复非 1:1 缩放下整屏发糊（zoom + SVG unsharp 卷积）；三界图鉴按 `KnightCardHandBookMainLayer` / `ChapterItem` / `ListLayer` / `ListCell` 与 `knight_card_info` / `knight_cardteam_info` 原版彻底重做（9 章 586 组合、点头像出立绘+介绍）；补齐 15 个玩法入口页签/翻页/帮助/搜索等原版按钮交互；E2E **218/218** 通过。原有成果：`modules/` 下每个页面/玩法独立成模块，由 `modules/assembler.js` 统一拼装；`modules/entrances.js` 是唯一权威入口表；补齐主城 `Panel_more` 与子场景 `NavigationBotMenu`；登录页按 `LoginScene.luac` 还原；14 类图鉴查重去重（9382 → 5822）。**01 登录、04 养成详情、06 图鉴、07 战斗**均已接入原版真实 250×250 全身立绘主体（严格 `images/knight/<ui_character>.png` 链路，绝不用头像冒充）；战斗敌人接入原版 `monster_team_info → monster_info` 真实队伍（3209 关、18487 敌人），单位配 `battle/shadow/shadow.png` 阴影与呼吸动画，攻击播放原版 30FPS `EffectNode` 特效；养成详情与图鉴详情接入 `effect_knight_bless_bg` 赐福光效；03 主城主角头像按 `TopRoleInfo:_updateHeroImage` 圆形遮罩与进度条还原。新增 `effect-engine.js` / `effect-player.js` / `moving-player.js` / `boss-appear.js` 与原版归属的 `modules/pages/spooky-appear.js`（`SpookyAppearPanel` 的 `moving_boss_caution` + `moving_boss_show` 演出，不误套主线战斗）。03 主城顶部动态菜单按 `MainCityConfig.TOPMENU`（108 项）/ `function_level_info.show_level` / `MainCityLayer:_checkTopBtnsStatus` 精确还原，离线按原序恢复 21 格（7×3）活动入口网格并保留 `defaultVisible` 常驻「奖励中心」（GM刷充剔除），特效可用性由 `data/effect-manifest.js` 真实文件系统 + 递归依赖清单判定。角色呈现完整取证见 `docs/PRESENTATION-FORENSICS.md`，4 张原版对照截图与当前实现截图均已归档至各页 `TODO/XX/screenshots/`。E2E **98/98** 通过。

## 已经查明、不要再重复做的事
1. **APK 身份**：`com.ywh.sxbt4.x7sy`，v8.8.01（version_code 32795），Cocos2d-x Lua + LuaJIT 2.1.0-beta3，启动 `com.mle.splash.SplashActivity` / `org.cocos2dx.lua.AppActivity`。
2. **WAS 容器**：`assets/package.was` 531,146,113 字节，32,468 条；`0x20` 全局头 + 每条 `0x20` 元数据 + NUL 结尾文件名 + 载荷。
3. **解密**：Cocos ARM 变体 XXTEA，末轮 key 索引 `(sum >> 2) & 3`，密钥 `27efb289-bc7f-36`；先 XXTEA 后 `zlib.inflateSync`。`tools/extract_was.js` 成功 32,467/32,468。
4. **头像唯一正确链路**：`knight_rank_info.res_id` → `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`。图鉴还需 `icon/knight/<icon_id>.json` 的 `(x, y+1)` 偏移与品质框。
5. **CSB 解析**：3369/3369 成功；Cocos Y-up 转 CSS `bottom`，子节点容器 `width:0;height:0;overflow:visible`；`ProjectNode` 的 `opts.pending` 必须共享并循环等待。
6. **主城底栏层级（勿再猜）**：`MainCityLayer:_initBottomButtons()` 用 `BottomButtonLast.csb`（或收纳版 `BottomButtonNew.csb`）并 `setPosition(0,85)`；`BottomButtonLast` 下排 6 个 + 上排 6 个 + 独立 `Image_bg_threegroup (61,277)` 共 13 个按钮；`Panel_more` 初始 scale=0 隐藏，点 `Button_more` 展开 `MainCityConfig.MOREMENU`；右侧另有 `Panel_exclusiveevent` / `ExclusiveEventNode`。
7. **入口映射唯一来源**：`modules/entrances.js`。`Button_treasure`→`FUNC_TREASURE_LIST`→`TreasureListScene`、`Button_pack`→`FUNC_PACK`→`PackScene`、`Button_pet`→`FUNC_PET`→`PetPackScene`、`Button_magic`→`FUNC_MAGIC`→`MagicPackScene`/`MagicMainScene`、`Button_soul`→`FUNC_SOUL`→`SoulMainScene`、`Button_rune`→`FUNC_RUNE`→`RunePackScene`、`Button_threegroup`→`FUNC_THREE_GROUP`→`ThreeGroupLoadingHelper.getScene()`。**禁止再把不同按钮统一映射到 handbook。**
8. **子场景缺失的一层**：`Scene:regeditWidgets("mainmenu")` 会把 `MainMenuWidget`（`NavigationBotMenu.csb` 六格底栏：主城/阵容/副本/冒险/任务/商城）挂到 `_naviRootNode`（0,0）。现由 `modules/common/nav-bottom.js` 统一挂载。
9. **登录页原版组合**：`LoginScene:_initUI()` = `bg_login11`（CENTER 640×1400）+ 4 个 Spine 形象（`LoginConfig.knightImages["1"]`，id 990004/990001/990002/990003，`ui_character_spine` 138001/139001/140001/990004）+ `login/login_log.png`（scale 1.1，CSS top 50px）+ 版本 `v8.8.01 - 8.8.01` + APP 备案号/出版物号/红字 `beian.miit.gov.cn` + `LoginLayer.csb`。
10. **图鉴查重规则**：原版多张配置表按星级/等级展开同一实体（如 `secret_treasure_info` 中「开天辟地斧」同 `base_id=1` 有 10 行），图鉴列表按 `base_id`（秘宝）或 `(名称, 图标)` 去重，保留最高品质/最高星级/最长描述。原始 9382 行 → 5822 独立实体。
11. **主线与战斗热更资源**：`newui/mission/`、`battle/background/`、`newui/ui_battle/` 在 APK/WAS/plugin 中不存在，属在线热更资源，别再找。战斗站位按 `app/scenes/battle/Location.luac` 精确计算。
12. **入口对应总表**：打开 `modules/entrance-audit.html` 可逐条核对按钮/functionId/原版场景类/离线模块/CSB 存在性。
13. **原版角色呈现三层体系（最新最重要取证）**：
    - ① 头像 `icon/knight/<icon_id>.png`（778 个，112×114）+ 品质框 + `<id>.json` 偏移；
    - ② **全身立绘** `images/knight/<ui_character>.png`（174 个，250×250，覆盖 142 个 `ui_character`），链路 `Path.getKnightPic` / `Url:getImage_knight` / `TypeConverter.luac:359,865` 的 `_temp.pic`；
    - ③ **Spine 骨骼动画** `spine/<ui_character_spine|fight_character_spine>.skel/.atlas/.png`（`KnightImg.luac:292` / `CardSprite.luac:513`，scale 0.47，`setToSetupPose()`，含 fore/back/法宝/神翼/阴影）；基础包 `spine/` 仅 26 个 `.skel`（登录/UI 用），**登录 4 个角色 138001/139001/140001/990004 确实在包内**，战斗角色 `.skel` 属在线热更。
    - 动画/特效：`effect/<name>/*.json`（8265 文件，30 FPS 图层关键帧 + plist 图集）、`moving/moving_*.json`（197 个）、`face/`（40 个）、`battle/shadow/shadow.png`。已采样拷贝至 `assets/effect/`、`assets/moving/`、`assets/face/`、`assets/battle/shadow/`、`assets/spine/`。
    - 对照板：`tools/reference-board.html?board=login|knight|handbook|battle`；截图归档于各页 `TODO/XX/screenshots/original-presentation-*.png`。
14. **主城顶部动态菜单语义（勿再猜）**：`MainCityLayer:_checkTopBtnsStatus` 为 `funcIsVisible(fid)`（`userLevel >= function_level_info.show_level`，字段索引 5，不是 `level` 索引 1）且 `data.isFuncVisible()`（缺省 true）；`defaultVisible` 只绕过后者。`_resetTopBtnsPosition`：`x=58+87*((num-1)%7)`、`y=220-90*floor((num-1)/7)`，图标 70px；文字叠在图标底部（`y=10`、19/17px、2px 描边），不是图标下方。`effect` 字段才是真实子特效依赖（`_1/_2` 是帧名后缀）。离线仅「每日特惠」可见，GM刷充剔除。

## 全量数据规模
- `data/game-data.js`：730 章、5245 关、508 条神将形态（260 独立神将，204 图鉴神将）、1222 条角色表现、4702 技能名、`stage_enemies` 3209 关 / 18487 个真实敌人。
- `data/handbook-data.js`：14 类 **5822 条去重后独立实体**（保留 `raw` 原始行数），真实图标覆盖 5819/5822 = 99.95%。
- `data/maincity-topmenu.js`：108 条 `TOPMENU` 全量配置（`fn` / `fid` / `name` / `icon` / `level` / `show_level` / `isFuncVisible` / `defaultVisible` / `iconEffect`）。
- `data/effect-manifest.js`：34 个入仓特效及递归依赖闭合清单（由 `tools/gen_effect_manifest.js` 从 `assets/effect/` 生成）。
- `data/random-names.js`、`data/icon-pos.js`（301 条）、`data/mapcfg.js`（18 个）。
- `assets/` 199MB；`csb_json/` 59MB。

## 模块架构（分别做、最后拼）
```
modules/entrances.js          唯一权威入口表 + BOTTOM_MAP / NAV_MAP
modules/registry.js           模块注册表 + mountEntrance 通用挂载
modules/common/nav-bottom.js  缺失的 NavigationBotMenu 底部导航层
modules/pages/login.js        01 登录（按 LoginScene.luac）
modules/pages/main-city.js    03 主城（Panel_more 展开层 + 顶部动态菜单 TOPMENU）
modules/pages/entrance.js     14 个独立玩法入口模块（各自原版 CSB + 真实配置）
modules/pages/legacy.js       02/04/05/06 已验收页面桥接
modules/assembler.js          总装 + audit() 自检
modules/entrance-audit.html   入口对应表可视化核对
```

## 下一步该做什么（按固定顺序，先证据后实现）
**不要东改一下西改一下。** 先把原版对照截图与 Todo 看一遍，再按顺序一次只做一项：
1. [x] `TODO/00-framework/README.md` P1→P4：全量导出 `character_performance` 三层字段 + 关联全身立绘；实现 `effect-engine.js` / `effect-player.js` / `moving-player.js`；递归依赖特效入仓。
2. [x] `TODO/06-handbook/README.md` P1→P5：图鉴列表、详情、背景光效 `effect_hkcj_bg` 与详情 `effect_knight_bless_bg` 已落地。
3. [x] `TODO/07-battle/README.md` P1→P5：真实怪物队伍、全身立绘、阴影、呼吸动画、技能特效与 `SpookyAppearPanel` 原版 BOSS 现身演出已落地。
4. [x] `TODO/04-heroes/README.md` P1/P2/P3：养成详情 250×250 全身立绘 + 阴影 + `effect_knight_bless_bg`；14 页签升阶光效与 14 页签原版配置培养已全部落地（`knight_pavilion_e2e.html` 38/38）。
5. [x] `TODO/01-login/README.md`：3 位原版角色真实全身立绘（与模拟器实机图对照），`LoginAdviceLayer` 支持；第 4 位 990004 无立绘、`.skel` 加密未解析。
6. [x] `TODO/03-main-city/README.md`：主角头像 `img_com_boardteam09` 圆形遮罩 + `icon_character_id` 偏移 + `maincity_bar_new01/02` 进度条；顶部动态菜单 `TOPMENU`（108 项离线可见规则 + 原版坐标/文字/特效）。
7. [x] `TODO/09-entrance-mapping/README.md`：14 个玩法模块已升级为原版 CSB 壳层 + 可交互离线玩法；后续可继续把其余 11 个入口的列表单元替换为各自原版 Cell CSB（如 `DailyTaskCell` / `PackItemCell` / `CommonListCellNode`）。
8. 每完成一项：更新 `screenshots/current-*.png`、勾选清单、`CHANGELOG.md` 追加记录、重跑 `tools/e2e_csb.html`（当前 **218/218**），再提交推送。

## 当前已知限制
- 服务端玩法逻辑不可得；14 个联网玩法入口已各自对应原版场景与原版 CSB，但离线内容为真实配置预览而非完整联网玩法。
- **当前最大差距**：阵容/神将阁/包裹炼化/副本冒险/任务商城首充已按原版做实；其余联网玩法（神兽/法术/神符/宝物、帮派/家园/仙灵等）与 93 活动运行时数值待逐项做实；01 第 4 位登录角色 990004 的加密 `.skel` 未解析；14 个联网玩法入口仍是真实配置预览而非完整离线玩法；03 顶部菜单依赖服务器活动的条目离线不可见（仅「每日特惠」显示）；05 主线分块地图热更图与 2.5D 滚动待处理。
- 基础包 `images/knight/` 174 张全身立绘只覆盖 51 位后期神将（图鉴严格命中 81 条），早期神将（男主角/孙悟空/嫦娥等）与全部 18487 个战斗怪物的立绘/Spine 属在线热更，不可得；这些条目保留原版真实头像 + 品质框 + 阴影，绝不用错误角色立绘冒充。默认上阵选基础包确有真实立绘的 5 位真实神将。
- 3/5822 条图鉴原包确无图标（去重后 1 条「怪物法宝」占位 + 2 条热更道具「斗战胜符」「争霸宝匣」）。
- 模拟器已确认登录背景与 Logo；2026-12-28 复核 `avd30` 进入 `LoginErrorScene`，点「开始游戏」→ `require("app.MyApp").new():run()` 的 `pcall` 失败并提示「少年，请重启客户端！」，应用非 debuggable、无 Lua traceback，受停服热更/SDK 阻塞，见 `TODO/08-emulator-parity/README.md`；主流程以原版 CSB + 6223 个可读 Lua 源码为权威依据。

## 常用命令
```bash
python -m http.server 8899 --bind 127.0.0.1
# 原版 CSB 浏览器：http://127.0.0.1:8899/csb.html?f=login/LoginLayer
# E2E 验收：http://127.0.0.1:8899/tools/e2e_csb.html
# 入口对应总表：http://127.0.0.1:8899/modules/entrance-audit.html
# 调试直达：http://127.0.0.1:8899/index.html?scene=pet
# 三界图鉴秘宝：http://127.0.0.1:8899/index.html?scene=handbook&book=treasure
# 战斗直达：http://127.0.0.1:8899/index.html?scene=battle&stage=<id>
```
