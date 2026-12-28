# 09 · 入口对应总表与模块化拆分（返工项）

## 状态
- [x] 逐条取证 `MainCityLayer.luac` / `MainCityConfig.luac` / `ModuleEntranceHelper.luac` / `MainMenuWidget.luac`
- [x] 建立唯一权威入口表 `modules/entrances.js`（`ENTRANCES` / `BOTTOM_MAP` / `NAV_MAP`）
- [x] 删除 `game.js` 中错误的 `bottomMap`（宝物/包裹/神兽/法术 → handbook）
- [x] 13 个主城底栏按钮 + 收纳版充值 + 六格导航，每个对应独立模块与原版主 CSB
- [x] 补齐主城 `Panel_more` 展开层（原版 `_openMore` / `MOREMENU`）
- [x] 补齐子场景 `NavigationBotMenu.csb` 底部导航层（原版 `Scene:regeditWidgets("mainmenu")`）
- [x] `modules/assembler.js` 统一总装与 `audit()` 自检；`modules/entrance-audit.html` 可视化核对
- [x] E2E 逐入口点击验收通过（69/69）
- [x] 14 个联网玩法模块从「原版 CSB + 真实配置预览」升级为完整离线玩法（`state.systems[id]` 存档，见下「离线玩法」）

## 原版入口对照（按钮 → functionId → 原版场景类 → 离线模块）

| 按钮 | 标签 | functionId | 原版场景类 | 模块 | 主 CSB |
|---|---|---|---|---|---|
| Button_lianhua | 炼化台 | FUNC_RECYCLE | app.scenes.recycle.RecycleScene | lianhua | recycle/RecycleLayer |
| Button_knight | 神将 | FUNC_KNIGHT_LIST | app.scenes.knights.KnightsMainScene | heroes | knights/KnightsMainLayer |
| Button_treasure | 宝物 | FUNC_TREASURE_LIST | app.scenes.treasure.TreasureListScene | treasure | treasure/TreasureListLayer |
| Button_moon | 西游真经 | FUNC_USER_BIBLE | app.scenes.userBible.UserBibleScene | moon | userBible/UserBibleScene |
| Button_pack | 包裹 | FUNC_PACK | app.scenes.pack.PackScene | pack | pack/PackViewLayer |
| Button_rune | 神符 | FUNC_RUNE | app.scenes.rune.RunePackScene | rune | rune/RunePackMainLayer |
| Button_more | 更多 | FUNC_MAINCITY_MORE | MainCityLayer:_openMore / MOREMENU | more | mainCity/MainCityLayer |
| Button_guild | 帮派 | FUNC_GUILD | app.scenes.guild.GuildMainScene | guild | guild/GuildMainLayer |
| Button_title | 头衔 | FUNC_TITLE | app.scenes.title.TitleScene | title | title/TitleMainLayer |
| Button_soul | 仙灵 | FUNC_SOUL | app.scenes.soul.SoulMainScene | soul | soul/SoulMainLayer |
| Button_homeland | 家园 | FUNC_HOMELAND | app.scenes.homeland.HomelandScene | homeland | homeland/HomelandMainLayer |
| Button_pet | 神兽 | FUNC_PET | app.scenes.pet.PetPackScene | pet | pet/PetPackMainLayer |
| Button_magic | 法术 | FUNC_MAGIC | app.scenes.magic.MagicPackScene / MagicMainScene | magic | magic/MagicPackMainLayer |
| Button_threegroup | 三界逐鹿 | FUNC_THREE_GROUP | ThreeGroupLoadingHelper.getScene() | threegroup | threeGroup/ThreeGroupMainLayer |
| Button_rechrge | 充值 | FUNC_RECHARGE | app.scenes.shop.ShopScene (VIP_TAG) | recharge | shop/ShopScene |

## 底栏层级依据
- `MainCityLayer:_initBottomButtons()`：`BottomButtonLast.csb` / `BottomButtonNew.csb` + `setPosition(0,85)`。
- `BottomButtonLast.csb` 下排 6 个（y=60）+ 上排 6 个（y=167）+ 独立三界逐鹿（y=277），共 13 个按钮。
- `Panel_more` 初始 scale=0 隐藏，点「更多」后按 `MainCityConfig.MOREMENU` 展开。
- 所有子场景通过 `regeditWidgets("mainmenu")` 额外挂载 `navigation/NavigationBotMenu.csb` 六格底栏（此前缺失的一层）。

## 离线玩法（`modules/pages/entrance.js`）
原版这 14 个入口均为联网服务端玩法，离线版按原包配置/图鉴重建可交互闭环，进度存 `state.systems[moduleId]`：

| 模块 | 原版场景类 | 离线玩法 |
|---|---|---|
| pet / magic / treasure / rune / soul / adventure | PetPackScene / MagicPackScene / TreasureListScene / RunePackScene / SoulMainScene / AdventureScene | 13 档品质筛选 + 名称搜索 + 卡片详情弹窗 + 激活/升级（耗银两/元宝）+ 上阵（神兽 0/4）+ 战力汇总 |
| pack | PackScene（PackViewLayer） | **已按原版做实**（`modules/pages/pack-recycle.js` + `data/pack-kernel.js`）：5230 条 `item_info` / 1340 个 `drop_info` / 1817 个 `box_info` / 39 条 `item_compose_info`，真实持有道具、礼包保底开启、3 选 1、一键开启、原版类型/品质筛选、合成与统一资源账本 |
| lianhua | RecycleScene（RecycleLayer） | **已按原版做实**：挂原版 `RecycleTabEquipMaterialLayer` 等 4 个分解子层与 5/10 个 `Node_icon` 槽位，一键选入、单槽选卡、分解确认弹窗；1276 种 `resource_price` 定价材料按 1 元宝=100 银两批量入账，`tools/pack_e2e.html` 32/32 |
| moon | UserBibleScene | 按主线星数达标的章节宝箱领取真经奖励 |
| guild | GuildMainScene | 创建离线帮派（1000 银两）、捐献（100/500/1000）、帮派任务领奖 |
| title | TitleScene | 头衔随主线通关/星级/等级解锁，佩戴后提供战力 |
| homeland | HomelandScene | 家园建筑升级消耗银两，升级后可收获一次产出 |
| threegroup | ThreeGroupLoadingHelper | 以当前上阵阵容挑战三界阵营，胜率随战力差变化，胜得积分与银两 |
| recharge | ShopScene（VIP_TAG） | 仅银两换元宝的离线兑换，不涉真实支付 |
| task | DailyTaskScene | 进度由真实存档（通关/星数/最高等级）计算，可领取奖励 |

## 截图
- `screenshots/current-web-pet-panel.png`：神兽离线玩法面板（48 张真实神兽卡片 + 品质筛选 + 搜索 + 存档统计）
- `screenshots/current-web-pack-panel.png`：包裹离线玩法面板（`new_charactergift_info` 6 种真实持有道具，历史留存）
- `screenshots/current-web-pack-real.png`：包裹按原版 `item_info/drop_info/box_info` 做实后的当前实现（原版 `PackItemCell` + 真实道具描述/数量/使用按钮）
- `screenshots/current-web-lianhua-real.png`：炼化台按原版 `RecycleLayer` + `RecycleTabEquipMaterialLayer` 做实后的当前实现（5 分解槽、原版「一键分解/分解」文案）
- `screenshots/current-web-task-panel.png`：每日任务面板（进度由真实存档计算，可领取）
- `screenshots/current-web-*-original-cell.png`：15 个入口逐一替换为原版 Cell CSB 后的 640×960 对照截图（12 张新增 + 神兽/法术/神符 3 张）
- `screenshots/current-web-pet.png`：神兽入口独立模块（FUNC_PET / PetPackScene + NavigationBotMenu）
- `screenshots/current-web-magic.png`：法术入口独立模块（FUNC_MAGIC / MagicPackScene + NavigationBotMenu）
- `../03-main-city/screenshots/current-web-city.png`：主城三排底栏
- 可视化核对：`modules/entrance-audit.html`

## 验收方式
1. 打开 `modules/entrance-audit.html` 检查每个按钮的 functionId/场景类/CSB 存在性。
2. 运行 `tools/e2e_csb.html`，确认 `Entrance audit ok`、`No wrong handbook mapping`、四个易错入口逐项跳转、`NavBottom layer present`、`Offline gameplay panel present`、神兽激活入档与包裹真实道具、15 个入口原版 Cell CSB 行断言与 `ONLINE_CONFIGS` 真实配置数据断言全部 PASS（193/193）。
3. 直接打开 `index.html?scene=pet|pack|task|lianhua|moon|guild|title|homeland|threegroup|recharge|treasure|rune|soul|magic|adventure` 可进入对应离线玩法。
