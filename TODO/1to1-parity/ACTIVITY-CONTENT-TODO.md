# 108 格 TOPMENU 内容填充与真实功能补齐 TODO

> 针对「活动页只挂原版 CSB 外壳、列表与商品格空白」的缺口，按原版 Lua + CSB + `app/cfg` 逐项补齐真实内容、数值与交互。全部资产来自 REA 解包原版文件，不臆造；服务端动态下发内容按 `GAPS.md` 如实登记离线等价口径。

## 取证链（L0 可复现）

| 步骤 | 脚本 / 文件 | 依据 |
|---|---|---|
| 1 | `tools/gen_activity_cfg_all.py` → `data/activity-cfg-all.js`（280 表 / 31701 行） | 93 个活动场景同包 `app/scenes/*.luac` 的 `require("app.cfg.X")` / `G_ConfigHelper.get("X")` + 运行时配置引用表；按 `record_X.<field>` 列序解析 `_data`；`miniicon` 清单防断图 |
| 2 | `tools/gen_activity_content_recipes.py` → `data/activity-content-recipes.js`（95 份配方） | `activity-csb-graph.js` 93 场景 + 16 个精确配方（逐条核对 `MonthLoginMainLayer.luac`、`ShopCommonRandomLayer.luac`、`ActivityMainLayer.luac`、`GoodsRandomItem.luac` 等）+ 2 个 Lua 直引场景（`SecretTreasureArouseSoulLayer`、`BargainShopScene`） |
| 3 | `modules/pages/activity-content.js` | 按配方把原版 Cell CSB 注入原版容器，严格写入原版命名槽位，绑定统一账本 |
| 4 | `modules/pages/topmenu-offline.js` | 14 个无基础包 CSB 入口中的 12 个纯服务端/H5 入口，离线等价活动中心（不再 toast「不可用」） |
| 5 | `modules/pages/activity-csb.js` | 补 `EXTRA_CSB` 2 个场景、隐藏「上仙，您还没有任何XXX哦！」模板气泡文案、在 `ActivityRuntimeUI.bind` 之后调用 `ActivityContent.apply` |
| 6 | `tools/activity_content_audit.html` | 108/108 挂载、内容非空、0 断图、0 模板裸字、95/95 配方生效 + 4 项真实交互写入存档 |

## 逐项清单

| # | 场景 / 入口 | 原版依据 | 已补齐的真实功能 | 验收 | 截图 |
|---|---|---|---|---|---|
| 1 | 福利月 / 无限抽（新月签到） | `MonthLoginMainLayer:_updateListView` / `MonthLoginCell:updateCell` / `monthlogin_award_info` | 6 行 × 5 列 = 30 天原版 `MonthLoginCell`，逐日填 `Text_day` / `Image_icon_icon` / `Text_item_num` / `Image_check` / `Text_vip_show`，点击顺序签到、防重复、经 `PackKernel.applyAwards` 入包 | 签到写入 `st.activityRuntime.monthSign`，30 格真实渲染 | `act-content-month-login.png` |
| 2 | 神将商店 / 每日特惠 | `ShopCommonRandomLayer:_updateGoodsIcons` / `GoodsRandomItem:_initUI` / `shop_random_info` | 6 个原版 `ShopRandomItem` 商品槽，填武将头像、名称、数量、价格与购买态；真实扣费、碎片入包、刷新换一批 | 单次购买扣 2500 银两、碎片 +10、写入 `purchased` | `act-content-knight-shop.png` |
| 3 | 日常活动 / 限时活动 / 折扣商店 / 奖励商店 / 基金 / 骨折商店等 8 个 | `ActivityMainLayer:_initPageView` / `_initBtnListView` / `ActivityTopButtonCell` | 5 个/页原版活动入口 Cell + 左右翻页 + 真实跳转对应 TOPMENU 场景；6 条原版 `common_activity_login` 奖励行真实领取入包 | 108/108 入口跳转、领奖写入 `claimed` | `act-content-activity-hub.png` |
| 4 | 尊享礼包 / 周基金 / 百元免单 / 日历 / 斩妖等其余 78 个配方场景 | 各自 `app/scenes/*.luac` + `app/cfg/*.luac` | 按场景专属配置表生成真实奖励/商品行，经 `ActivityRuntime.claim/purchase` 与 `PackKernel` 统一账本结算，防重复领取/限购 | 95/95 配方生效 | `act-content-week-fund.png` |
| 5 | 14 个原无 CSB 入口（商店/日常/助力秘卷/玩法活动/周年回忆/活动预览/H5/呼朋唤友/西游锦鲤/直播/问卷/呼叫管家等） | `MainCityConfig.TOPMENU`；`SecretTreasureArouseSoulLayer.luac`、`BargainShopScene.luac` | 2 个有真实 CSB 的入口补挂原版场景；12 个纯服务端入口挂 `activity/ActivityMainLayer` 提供真实导航、配置奖励与问卷提交领奖 | 108/108 模块注册、0 个「服务端限时活动」提示 | `act-content-offline-topmenu.png` |

## 验收结果（2026-12-29）

- 新增 `tools/activity_content_audit.html`：**118/118 PASS**，108/108 场景挂载且有真实内容、0 断图、0 模板裸字、95/95 配方应用、4 项真实交互写入存档。
- 回归：`e2e_csb 232/232`、`topmenu_audit 107/107`、`activity_csb_audit 93/93 visual=0`、`activity_runtime_e2e 16/16`、`team 25/25`、`knight_pavilion 38/38`、`pack 32/32`、`mission 32/32`、`task_shop 50/50`、`collect 48/48`、`social 62/62`、`visual_audit / tabs_audit / audit_clicks` 全通过。

## 已知离线等价口径（详见 `GAPS.md`）

1. 膨胀红包 `one_awards/two_awards` 由服务端下发，离线按 `activity_random_info` 原版配置等价发奖；
2. `shop_random_info.price_type=24`（商店专用货币）按银两 1:1 等价结算；
3. 无基础包 CSB 的 12 个 H5/服务端活动入口按原版活动中心壳层呈现，不冒充原版 H5 页面。
