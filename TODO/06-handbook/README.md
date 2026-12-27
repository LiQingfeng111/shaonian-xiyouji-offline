# 06 · 三界图鉴

## 状态
- [x] 查清原版图鉴入口：原版没有独立「三界图鉴」总页，图鉴分散在各玩法模块；本页按全量配置聚合 14 类
- [x] 接入原版 `knightCard/KnightCardHandBookMainLayer.csb` 作为主框架（标题栏、包裹/返回、左右翻页箭头、底部统计条），背景按原版 Lua `updateCommonBackgroundImg({imgUrl="bg_recruiting_show"})`
- [x] **查重去重完成**：原版配置表按星级/等级展开同一实体（如 `secret_treasure_info` 同 `base_id=1`「开天辟地斧」有 10 行），已按 `base_id`（秘宝）/ `(名称,图标)` 去重，9382 行 → **5822 独立实体**，秘宝 480 → **24**（每 `base_id` 一条），保留最高品质/最高星级描述
- [x] 去重后真实图标覆盖率 **5819/5822 = 99.95%**，断链 0
- [x] 14 类页签、搜索、排序（配置序/品质↓/名称）、每页 15 条翻页、详情弹窗（原版 `common/CommonFullPop` + 品质框）
- [x] E2E 验收 69/69 通过（含全类 `(名称,图标)` 唯一性断言）

## 截图
- `screenshots/current-web-handbook.png`：三界图鉴主页面（神将图鉴，原版 CSB 主框架）
- `screenshots/current-web-handbook-treasure.png`：秘宝图鉴分类（去重后 24/24 真实图标，无重复条目）
- `screenshots/current-web-itembook.png`：旧版道具图鉴页（历史留存）

## 原版依据
- `app/scenes/knightCard/KnightCardHandBookMainLayer.luac` / `.csb`：图鉴主框架、`updateCommonBackgroundImg("bg_recruiting_show")`、`Button_back` / `Button_bag` / `Button_rank` / `Button_lf` / `Button_rt`
- `app/setting/Url.luac`：
  - `getIcon_secretTreasure(id)` → `icon/secret_treasure/<id>.png`（此前错映射到 `images/treasure/` 导致秘宝 300 条缺图）
  - `getIcon_knight(id)` → `icon/knight/<id>.png`
- `app/scenes/pet/PetPackHandBookLayer.luac`、`app/scenes/dress/DressHandbookLayer.luac`：神兽/时装图鉴走 `KnightImg(res_id)` Spine，静态图标对应 `character_performance[res_id].icon_id`
- `app/scenes/equip/EquipCommon.luac` + `app/cfg/parameter_info.luac`：幻金装备 `equipment_coldgold_<id>` → `91001..91004` → `icon/equipment/<value>.png`
- `data/handbook-data.js`：14 类 9382 条（神将 260、魂卡 129、神兽 288、星君 180、装备 204、法宝 2021、时装 48、道具 5233、符文 54、神器 231、秘宝 480、神魂 138、法术 71、神翼 45）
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

## 已知差距 / 不要重复踩的坑
- 仅 9 条原包确无图标（法宝「怪物法宝」7 条占位配置 + 道具 `810050` 斗战胜符、`810051` 争霸宝匣为热更图标），页面显式显示「原包无图」，不使用错误兜底图。
- `R.mount(container, ...)` 会清空 `container.innerHTML`，自定义覆盖层必须在 `mount()` 之后追加。
- `KnightCardHandBookMainLayer` 的标题 `Image_title` 路径是 `Layer/Image_bg_title/Image_title`，不是 `Layer/Image_title`。
- 原版 42 个 HandBook 相关 CSB 分别属于各玩法模块（魂卡/仙灵/神兽/时装/神翼/星君等），本页为聚合视图，不逐个整屏套用；后续逐模块复刻时再按各自 Lua 接入。
