# 06 · 三界图鉴

## 状态
- [x] **原版呈现方式已取证并留截图**：`screenshots/original-presentation-handbook.png`（左侧为全身立绘 + 品质框在原版 `bg_recruiting_show` 上的呈现，右侧为资源链路与特效证据）
- [x] 查清原版图鉴入口：原版没有独立「三界图鉴」总页，图鉴分散在各玩法模块；本页按全量配置聚合 14 类
- [x] 接入原版 `knightCard/KnightCardHandBookMainLayer.csb` 作为主框架（标题栏、包裹/返回、左右翻页箭头、底部统计条），背景按原版 Lua `updateCommonBackgroundImg({imgUrl="bg_recruiting_show"})`
- [x] **查重去重完成**：原版配置表按星级/等级展开同一实体（如 `secret_treasure_info` 同 `base_id=1`「开天辟地斧」有 10 行），已按 `base_id`（秘宝）/ `(名称,图标)` 去重，9382 行 → **5822 独立实体**，秘宝 480 → **24**（每 `base_id` 一条），保留最高品质/最高星级描述
- [x] 去重后真实图标覆盖率 **5819/5822 = 99.95%**，断链 0
- [x] 14 类页签、搜索、排序（配置序/品质↓/名称）、每页 15 条翻页、详情弹窗（原版 `common/CommonFullPop` + 品质框）
- [x] E2E 验收 **75/75** 通过（含全类 `(名称,图标)` 唯一性、严格 `images/knight/` 全身立绘、无自创头像角标断言）
- [x] **神将图鉴头像详情复原**：原版入口 `FUNC_KNIGHT_HANDBOOK` → `knights/KnightsHandbookPanel.csb`（人/妖/仙 3 页签 + 品质分组 + 每行 5 头像）；点击头像按 `UpdateNodeHelper._updateIconNode` → `G_Popup.showBaseInfo(TYPE_KNIGHT, knightId)` 打开原版 `common/itemPop/CommonBaseInfoPopup.csb` + `KnightBaseInfo.csb`（全身立绘 + `knight_info.description` 介绍 + 品质/种族/资质 + 碎片/神将/法宝/缘分 4 页签）。基础包内 21/204 图鉴神将有严格全身立绘，其余 183 条为在线热更 Spine，降级真实头像 + 品质框，不冒充他人立绘。深链 `?scene=heroes&popup=handbook&booktab=2&bookhero=1917`。

## 截图
- `screenshots/original-presentation-handbook.png`：**原版呈现对照**（包内真实全身立绘 + 品质框 + 立绘光效 + 字段链路）
- `screenshots/current-web-handbook-with-navbottom.png`：**三界图鉴补齐底部六格导航 + 可点「包裹/返回」**（`KnightCardHandBookMainLayer` + `NavigationBotMenu`）
- `screenshots/current-web-knight-popup.png`：**神将图鉴头像详情（原版 KnightPopup/KnightBaseInfo）**，玄霄·羲和真实全身立绘 + `knight_info.description` 介绍
- `screenshots/current-web-knight-popup-portrait.png`：无热更立绘时的降级展示（如来佛祖真实头像 + 红将品质框 + 完整介绍）
- `screenshots/before-knights-handbook.png`：改造前的原版神将图鉴面板（点击头像误入养成弹窗）
- `screenshots/current-web-handbook-fullpic.png`：**全身立绘改造后**（星君图鉴 29/30 为真实 250×250 全身立绘，与原版对照图同链路）
- `screenshots/current-web-handbook.png`：三界图鉴主页面（神将图鉴，原版 CSB 主框架，改造前旧版留存）
- `screenshots/current-web-handbook-treasure.png`：秘宝图鉴分类（去重后 24/24 真实图标，无重复条目）
- `screenshots/current-web-itembook.png`：旧版道具图鉴页（历史留存）

## 原版依据
- `app/scenes/knightCard/KnightCardHandBookMainLayer.luac` / `.csb`：图鉴主框架、`updateCommonBackgroundImg("bg_recruiting_show")`、`Button_back` / `Button_bag` / `Button_rank` / `Button_lf` / `Button_rt`
- `app/setting/Url.luac`：
  - `getIcon_secretTreasure(id)` → `icon/secret_treasure/<id>.png`（此前错映射到 `images/treasure/` 导致秘宝 300 条缺图）
  - `getIcon_knight(id)` → `icon/knight/<id>.png`
- `app/scenes/pet/PetPackHandBookLayer.luac`、`app/scenes/dress/DressHandbookLayer.luac`：神兽/时装图鉴走 `KnightImg(res_id)` Spine，静态图标对应 `character_performance[res_id].icon_id`
- `app/scenes/equip/EquipCommon.luac` + `app/cfg/parameter_info.luac`：幻金装备 `equipment_coldgold_<id>` → `91001..91004` → `icon/equipment/<value>.png`
- `data/handbook-data.js`：14 类 **5822 条查重后独立实体**（原始 9382 行，各条保留 `raw` 字段；神将 260、魂卡 129、神兽 48、星君 30、装备 8、法宝 155、时装 48、道具 4770、符文 54、神器 42、秘宝 24、神魂 138、法术 71、神翼 45）
- **原版三层呈现**（`docs/PRESENTATION-FORENSICS.md`）：`TypeConverter.luac:359,865` 的 `_temp.icon`（头像 112×114）与 `_temp.pic`（全身立绘 250×250，`images/knight/<ui_character>.png`），再叠加 `KnightImg` Spine（热更）与 `effect_hkcj_bg` / `effect_knight_bless_bg` 立绘光效
- 生成器：`rea_work/gen_full_data.py`

## 图标链路修复明细
| 类别 | 修复前 | 修复后（真实链路） |
|---|---|---|
| 秘宝 480 | `images/treasure/<suffix>.png`（180/480） | `icon/secret_treasure/<icon>.png`（473/480），余 7 条取同 `base_id` 最高阶真实图 |
| 神兽 288 | `images/pet/<res_id>.png`（228/288） | `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`（288/288） |
| 时装 48 | `icon/dress/<res_id>.png`（33/48） | `character_performance[res_id].icon_id` → `icon/dress/<icon_id>.png`（48/48） |
| 装备 204 | 构造式拼接（199/204） | `parameter_info["equipment_coldgold_<id>"]` → `icon/equipment/<value>.png`（204/204） |
| 魂卡 129 | 直接 `icon/knight/<icon>`（128/129） | 魂·孔雀公主 `2492` 取同角色进阶卡 `12001`（129/129） |
| 道具 5233 | `icon/item/<res_id>`（5229/5233） | 红色鞋子图纸 +5/+6 取同系列 `icon/instrument/94.png`（5231/5233） |

## 按原版呈现方式逐项修复（一次只做一项）
- [x] **P1 数据链路**：`gen_full_data.py` 统一 `character_performance` 为字符串键（1222 条，不再 int/str 双键膨胀），输出 `fullpic / ui_spine / fight_spine / dynamic_effect / bg_draw / shift` 等全量原版字段；新增 `fullpic_strict()` 只认 `images/knight/<ui_character>.png`，绝不跨目录把头像冒充立绘。严格命中 **81 条**：神将 51/260、星君 29/30、时装 1/48。
- [x] **P2 列表格子**：从「只有头像」改为「250×250 全身立绘为主体 + 品质框」，按原版对照图不添加自创头像角标；无立绘者降级真实图标 + 品质框，并在统计条显示 `全身立绘 X · 真实图标 Y/Z`。
- [x] **P3 详情弹窗**：`common/CommonFullPop` 内放 210×210 全身立绘 + 名称/品质/描述/关闭，不再显示头像格子。
- [x] **P4 立绘光效**：主界面按 `KnightCardMainLayer.luac:94` 挂载 `effect_hkcj_bg`；详情弹窗对有严格全身立绘的条目按原版 `KnightBlessMainLayer.luac:30` 挂载 30FPS 循环光效 `effect_knight_bless_bg`（`csb-scene.js`），E2E 90/90 含该断言
- [x] **P5 逐类验收**：归档 `current-web-handbook-fullpic.png` 与 `original-presentation-handbook.png` 对照；E2E 扩展至 75/75（严格路径、全身立绘节点、无角标、星君列表与详情）

## 2026-12-28 · 三界图鉴按原版魂卡图鉴彻底重做
- 上述 14 类聚合视图（`.csb-book-main-*` 自造标签/搜索/网格）已废弃并移除；`?scene=handbook` 现完全按 `KnightCardHandBookMainLayer.csb` + `KnightCardHandBookChapterItem.csb` + `KnightCardHandBookListLayer.csb` + `KnightCardHandBookListCell.csb` 渲染（`modules/pages/knight-card-handbook.js`）。
- 数据由 `tools/gen_knight_card_handbook.py` 从 `knight_card_info.luac`（129 魂卡）与 `knight_cardteam_info.luac`（586 组合 / 9 章）生成 `data/knight-card-handbook.js`。主界面 9 章横向滚动、每章 3×3 魂卡格与章节名贴图；点章节进原版列表；点头像/「查看」进 `CommonBaseInfoPopup.csb` 立绘 + `knight_card_info.description` 介绍弹窗；排行榜走 `KnightCardRankPop.csb`。
- 截图：`screenshots/current-web-handbook-original-layout.png`（主界面）、`current-web-handbook-chapter-list.png`（章节列表）、`current-web-handbook-card-detail.png`（魂卡立绘+介绍）；画质前后对比 `quality-before-1280x800.png` / `quality-after-sharpen-1280x800.png`。

## 已知差距 / 不要重复踩的坑
- 仅 3 条去重后原包确无图标（法宝「怪物法宝」1 条占位 + 道具 2 条热更 `斗战胜符`/`争霸宝匣`），页面显式显示「原包无图」，不使用错误兜底图。
- 大量新神将的全身立绘/Spine 为在线热更资源，基础包只有 174 张立绘；不可用错误角色的立绘冒充，缺图时保留真实头像 + 品质框。
- `R.mount(container, ...)` 会清空 `container.innerHTML`，自定义覆盖层必须在 `mount()` 之后追加。
- `KnightCardHandBookMainLayer` 的标题 `Image_title` 路径是 `Layer/Image_bg_title/Image_title`，不是 `Layer/Image_title`。
- 原版 42 个 HandBook 相关 CSB 分别属于各玩法模块（魂卡/仙灵/神兽/时装/神翼/星君等），本页为聚合视图，不逐个整屏套用；后续逐模块复刻时再按各自 Lua 接入。
