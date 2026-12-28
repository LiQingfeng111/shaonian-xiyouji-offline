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

## 截图
- `screenshots/original-csb-KnightsMainLayer.png`：原版 `KnightsMainLayer` CSB 渲染
- `screenshots/current-web-heroes.png`：当前网页 `KnightsMainLayer`（含原版滚动位置）
- `screenshots/original-csb-KnightsHandbookPanel.png`：原版 `KnightsHandbookPanel` 单独 CSB
- `screenshots/current-web-heroes-handbook.png`：当前网页神将图鉴弹窗（人族）
- `screenshots/current-web-heroes-handbook-scroll.png`：当前网页神将图鉴滚动区（橙色/蓝色神将）
- `screenshots/original-csb-TeamKnightListLayer.png`：已纠偏——这是神将背包/出售界面
- `screenshots/current-web-heroes-bag.png`：当前网页神将阁（原版 `TeamKnightListLayer` + `CommonListCellNode`）
- `screenshots/current-web-cultivate-tupo.png`：**突破页签原版 TeamTupoLayer.csb + effect_tupo_s_xin 光效**（真实神将名/属性注入，替换 Cocos Studio 占位文案）
- `screenshots/current-web-heroes-cultivate-fullpic.png`：**养成详情全身立绘 + 赐福光效**（玄霄·羲和 `129101.png`，与 `original-presentation-knight.png` 同角色对照）
- `screenshots/current-web-heroes-cultivate.png`：旧版头像占位养成详情（历史留存）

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
- 14 个养成页签中仅「升级」有单机交互，其余为联网玩法提示；`TeamCultivateLayer` 的子养成面板待逐项还原。
- 法宝/护佑/画卷为联网玩法入口，仅给出原版提示。
- `NodeAction` / `TimeLine` 动画与 `showFrameEffect` 光效未实现。

## 原版呈现方式取证与待修（2026-12-27 续）
- 对照截图：`screenshots/original-presentation-knight.png`（左侧：原版 `bg_weapon_loft` + `TeamCultivateLayer` + 250×250 全身立绘 `images/knight/129101.png`；右侧：三层呈现链路与特效证据）
- 完整链路见 `docs/PRESENTATION-FORENSICS.md`：`TypeConverter.luac:359,865` 同时返回 `_temp.icon`（头像）与 `_temp.pic`（全身立绘 `images/knight/<ui_character>.png`）；`KnightImg.luac` 再叠加 Spine（scale 0.47、fore/back 分层、法宝、神翼、阴影）与 `effect/` 升阶特效。
- [x] P1 养成详情左侧改为 250×250 全身立绘 + 品质框 + `battle/shadow/shadow.png` 脚下阴影，无立绘者保留真实头像 + 品质框
- [x] P2 接 `character_performance[res_id].fullpic`（严格 `images/knight/<ui_character>.png` 链路）与赐福背景光效 `effect_knight_bless_bg`（原版 `KnightBlessMainLayer.luac:30`）；`ui_character_spine` 加密 `.skel` 与 `images/knight/<id>.json` 偏移待后续逐项核对
- [x] P3 接 14 个养成页签对应的 `effect/` 升阶光效：从 WAS 补入 14 个原版页签特效（`effect_senji_bz` / `effect_tupo_s_xin` / `effect_choujiang_star_6` / `effect_wake_load` / `effect_fbqh_zjy` / `effect_xuanshen_star` / `effect_wake_eat` / `effect_qhzb_d` / `effect_zbsx_over` / `effect_zhuling_jinjie_2` / `effect_pulse_all_lightup` / `effect_jxcg_xx` / `effect_bg01_zhujue_1` / `effect_lsdz_cj`）及 11 个递归依赖，特效清单 59/59 全部可用，切换页签即播放对应原版光效
- [x] E2E 扩展至 83/83（养成详情全身立绘与 `effect_knight_bless_bg` 断言）
