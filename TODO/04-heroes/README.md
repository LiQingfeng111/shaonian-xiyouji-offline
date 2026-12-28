# 04 · 神将谱 / 养成

## 状态
- [x] 原版入口链查清：主城 `Button_knight` → `KnightsMainScene` → `KnightsMainLayer`；`Button_handbook` → `KnightsHandbookPanel`；`Panel_bag` → `TeamKnightListScene`
- [x] `heroes` 场景接入原版 `knights/KnightsMainLayer.csb`（背景 `bg_shenjiang.jpg`、5 建筑、顶部标题/图鉴/返回/商店、ScrollView 初始 40.67%）
- [x] 原版 `knights/KnightsHandbookPanel.csb` 图鉴弹窗（3 族页签 × 12 品质分组 × 每行 5 个 `CommonIconNode`）
- [x] 204 位图鉴神将按 `is_show_tujian=1`、`group/color` 与 `knights_color_title2..13` 原版精确分组
- [x] 头像链路：`knight_rank_info.res_id → character_performance.icon_id → icon/knight/<icon_id>.png` + `icon/knight/<icon_id>.json` 偏移 + `img_frame_0<color>[bg].png`
- [x] 神将阁换成原版 `team/TeamKnightListLayer.csb` + `common/CommonListCellNode.csb` + `common/CommonBigTabButtons.csb`，260 位全量神将列表、搜索、点击详情（升级/上下阵）可用
- [x] 神将养成详情换成原版 `team/TeamCultivateLayer.csb` + `common/CommonBigTabButtons.csb`（14 养成页签箭头翻页、原版背景 `bg_weapon_loft.jpg`、升级/上下阵可用）
- [x] `tools/e2e_csb.html` 扩展至 53/53 通过
- [x] 法宝养成 / 神将护佑 / 画卷入口的原版 CSB 对接：14 个养成页签按 `TeamCultivateLayer:_switchLayer` 真实场景映射挂载原版 CSB（`TeamShengjiLayer` / `TeamTupoLayer` / `TeamTianmingLayer` / `TeamAwakenLayer` / `TeamFlyUpLayer` / `TeamStarUpLayer` / `TeamSwallowLayer` / `TeamWudaoTree` / `TeamPracticeLayer` / `TeamZhuLingLayer` / `pulse/TeamPulseLayer` / `nirvana/TeamNirvanaLayer` / `sublimity/TeamSublimityLayer` / `refiningGod/TeamRefiningGodPhotoLayer`），并注入真实神将名/等级/属性与替换占位文案
- [x] **神将阁 5 建筑入口 + 260 将列表做实**：`csb-scene.js:heroes` 按 `KnightsMainLayer:_jumpTo*` / `_onShopClick` 把法宝 / 护佑 / 画卷 / 商店入口挂到各自权威原版 CSB（`TeamFabaoLayer` / `KnightBlessMainLayer` / `KnightDrawnLayer` / `ShopCommonRandomLayer`），不再弹“联网玩法”；`openHeroBag` 补品质筛选、搜索、按战力一键上阵、碎片页签 260 将升星合成
- [x] **14 页签培养全部按原版配置做实并联动阵容**：新增 `tools/gen_knight_cultivate_configs.py` → `data/knight-cultivate-configs.js` 与统一数值内核 `data/knight-cultivate.js`；`modules/pages/team.js` 与 `game.js` 全部接入同一内核，14 页签真实扣资源、写 `st.cultivate`、即时同步阵容三围与战力；新增 `tools/knight_pavilion_e2e.html` **38/38**（14/14 原版 CSB 挂载、13/14 页签实测真实培养增长，余「飞升」在当前测试神将上无配置阶）

- [x] **原版数值接入（升级 / 突破）**：`gen_full_data.py` 从 `knight_rank_info`（508 神将 × 突破行：level_limit、base/develop 三围、cost_money/cost_card/res_id、天赋 attr_name/attr_description_min）、`knight_exp_info`（9 套 260 级经验曲线）、`parameter_info.lvup_silver` 导出 `knight_ranks / knight_exp / lvup_silver`；新增 `data/hero-rules.js` 按 `TeamUtils.getKnightLevelUpPreview` / `TeamShengjiLayer:_checkKnightLevel` / `TeamTupoLayer:_tupoCheck` 实现等级上限（≤主角等级且 ≤260）、经验曲线、1 经验 = 1 银两、突破等级门槛与消耗
- [x] **养成详情概览修复**：此前 CSB 版养成详情的「升级 / 上阵」按钮无任何事件绑定（死按钮）；现绑定 升级（扣神将经验池 + 银两）、突破、上下阵，数值变化后落盘并重开刷新；显示原版真实三围 `base + develop*(level-1)`、突破等级、天赋
- [x] **0 号页签「升级」挂载原版 `TeamShengjiLayer.csb`**（此前被自定义概览覆盖）：注入真实 等级/攻击/防御/生命/经验进度/银两消耗，底部「升级」按原版结算
- [x] **1 号页签「突破」可执行**：左栏当前三围、右栏下一突破行三围与差值、天赋解锁名称与描述（注入 `ScrollView_text`）、`Level_limit` 门槛提示、`cost_money` 银两；点击后突破等级 +1 并按新突破行刷新三围与形态
- [x] E2E 扩展至 **127/127**（升级按原版经验曲线扣经验池与银两、突破扣 cost_money 并升阶、页签 0/1 挂载原版 CSB）

## 截图
- `screenshots/original-csb-KnightsMainLayer.png`：原版 `KnightsMainLayer` CSB 渲染
- `screenshots/current-web-heroes.png`：当前网页 `KnightsMainLayer`（含原版滚动位置）
- `screenshots/original-csb-KnightsHandbookPanel.png`：原版 `KnightsHandbookPanel` 单独 CSB
- `screenshots/current-web-heroes-handbook.png`：当前网页神将图鉴弹窗（人族）
- `screenshots/current-web-heroes-handbook-scroll.png`：当前网页神将图鉴滚动区（橙色/蓝色神将）
- `screenshots/original-csb-TeamKnightListLayer.png`：已纠偏——这是神将背包/出售界面
- `screenshots/current-web-heroes-bag.png`：当前网页神将阁（原版 `TeamKnightListLayer` + `CommonListCellNode`）
- `screenshots/current-web-cultivate-overview.png`：养成概览（真实三围 `knight_rank_info`、突破 0/18、神将经验池、升级/突破/上下阵）
- `screenshots/current-web-cultivate-shengji.png`：**升级页签原版 `TeamShengjiLayer.csb`**（等级 1、攻击 1457 / 防御 484 / 生命 12130、经验 0/1000）
- `screenshots/current-web-cultivate-tupo.png`：**突破页签原版 TeamTupoLayer.csb + effect_tupo_s_xin 光效**（左栏 1457/484/12130 → 右栏 5240/1747/43670，天赋「攻击+1200」，消耗 20000 银两）
- `screenshots/current-web-heroes-cultivate-fullpic.png`：**养成详情全身立绘 + 赐福光效**（玄霄·羲和 `129101.png`，与 `original-presentation-knight.png` 同角色对照）
- `screenshots/current-web-heroes-cultivate.png`：旧版头像占位养成详情（历史留存）
- `screenshots/current-web-knights-main.png`：神将阁主场景 `KnightsMainLayer`（5 建筑与顶部图鉴/商店入口）
- `screenshots/current-web-knights-list.png`：神将列表 `TeamKnightListLayer`（260 将、品质筛选、战力与一键上阵）
- `screenshots/current-web-knights-tab-tianming.png`：天命页 `TeamTianmingLayer` 原版 CSB + 真实进度/消耗/加成
- `screenshots/current-web-knights-tab-lianshen.png`：炼神页 `TeamRefiningGodPhotoLayer` 原版 CSB + 真实培养条

## 原版依据
- `app/common/ModuleEntranceHelper.luac`：`FUNC_KNIGHT_LIST → app.scenes.knights.KnightsMainScene`
- `app/scenes/knights/KnightsMainLayer.luac` + `knights/KnightsMainLayer.csb`
- `app/scenes/knights/KnightsHandbookPanel.luac` + `knights/KnightsHandbookPanel.csb`
- `app/common/TabButtonsHelper.luac`、`csb/common/CommonSmallTabButtons.csb`
- `csb/common/CommonIconNode.csb`、`app/common/UpdateNodeHelper.luac:_updateIconNode`
- `app/setting/Colors.luac`：`COLOR_QUALITY` / `COLOR_QUALITY_DARK`
- `app/lang/LangTemplate.luac`：`knights_handbook_title`、`knights_tab_title1..3`、`knights_progress_title1..3`、`knights_color_title2..13`
- `app/cfg/knight_info.luac`：508 行，`is_show_tujian=1` 共 204 条，人/妖/仙各 68 条

## 关键实现说明
1. `KnightListGroup = {4, 3, 1}` 对应页签「人 族 / 妖 族 / 仙 族」，`group=4` 是唐僧/孙悟空等人族，`group=3` 是妖族，`group=1` 是天庭仙族。
2. 每个品质块是 `Image_list1` 的克隆，高度 `70 + row * 140`（每行 5 个）；`Panel_top` 的 `anchorY=1`，`setPositionY(conHeight)` 表示顶边贴面板顶部。
3. 每个图标是 `CommonIconNode.csb` 缩放 `0.9`，`posX = 60 + ((index-1)%5)*107`，`posY = conHeight - 115 - floor((index-1)/5)*140`；头像 112×114 按 `icon/knight/<icon_id>.json` 的 `(x, y+1)` 偏移。
4. 嵌套 `ProjectNode` 的 `pending` 必须共享并循环等待，否则 `CommonFullPop → CommonFullPopBg → CommonPopupTitleNode` 的标题与关闭按钮来不及挂载。
5. `csb-render.js` 新增 `offsetByPath`（用于 `Panel_con` 的滚动位置）与 `clickPaths`（用于 `Panel_bag` 等 Panel 建筑点击）。

## 已知差距
- 14 个养成页签已全部挂原版 CSB 并接入原版配置表驱动真实消耗与属性增长（统一内核 `data/knight-cultivate.js`；E2E 实测 13/14 页签产生真实战力增长，「飞升」在该测试神将上无配置阶，仍按配置提供真实按钮状态）；`NodeAction` / `TimeLine` 动画与 `showFrameEffect` 逐帧光效未实现，现为静态原版升阶光效图层。
- 法宝 / 神将护佑 / 画卷 / 商店建筑入口已挂各自权威原版 CSB，但内部仍为配置预览与离线等价操作，未实现联网服务端玩法（抽卡结果、跨服排行、商店限购刷新等）。
- 资源等价口径：原版经验来自「吞噬其他神将」，离线以 `state.heroExpPool` 神将经验池等价承载；材料不足按 `item_info.resource_price` 折银两，元魂碎片不足按经验池等价结算但属性仍取 `gold_knight_star` 原版表；原版吞噬选卡界面与同名卡校验未做。
- 战力由统一内核 `KnightCultivate.heroPowerOf` / `teamPowerOf` 按三围与 14 页签加成计算（原版服务端战力公式不可得，战斗数值缩放沿用此口径）。
- 主角卡（`exp_type=0`，22 位）等级跟随主角等级，不参与单独升级。

## 原版呈现方式取证与待修（2026-12-27 续）
- 对照截图：`screenshots/original-presentation-knight.png`（左侧：原版 `bg_weapon_loft` + `TeamCultivateLayer` + 250×250 全身立绘 `images/knight/129101.png`；右侧：三层呈现链路与特效证据）
- 完整链路见 `docs/PRESENTATION-FORENSICS.md`：`TypeConverter.luac:359,865` 同时返回 `_temp.icon`（头像）与 `_temp.pic`（全身立绘 `images/knight/<ui_character>.png`）；`KnightImg.luac` 再叠加 Spine（scale 0.47、fore/back 分层、法宝、神翼、阴影）与 `effect/` 升阶特效。
- [x] P1 养成详情左侧改为 250×250 全身立绘 + 品质框 + `battle/shadow/shadow.png` 脚下阴影，无立绘者保留真实头像 + 品质框
- [x] P2 接 `character_performance[res_id].fullpic`（严格 `images/knight/<ui_character>.png` 链路）与赐福背景光效 `effect_knight_bless_bg`（原版 `KnightBlessMainLayer.luac:30`）；`ui_character_spine` 加密 `.skel` 与 `images/knight/<id>.json` 偏移待后续逐项核对
- [x] P3 接 14 个养成页签对应的 `effect/` 升阶光效：从 WAS 补入 14 个原版页签特效（`effect_senji_bz` / `effect_tupo_s_xin` / `effect_choujiang_star_6` / `effect_wake_load` / `effect_fbqh_zjy` / `effect_xuanshen_star` / `effect_wake_eat` / `effect_qhzb_d` / `effect_zbsx_over` / `effect_zhuling_jinjie_2` / `effect_pulse_all_lightup` / `effect_jxcg_xx` / `effect_bg01_zhujue_1` / `effect_lsdz_cj`）及 11 个递归依赖，特效清单 59/59 全部可用，切换页签即播放对应原版光效
- [x] E2E 扩展至 83/83（养成详情全身立绘与 `effect_knight_bless_bg` 断言）
