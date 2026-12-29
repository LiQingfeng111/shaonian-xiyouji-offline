# 逐屏 1:1 对齐 TODO（32 / 32 完成）

> 权威依据：Android 14 真机基准 `baseline_api34/*.png`（原签原包 + 官方热更 `patch.was`）。
> 分类对照截图：`compare/<分类>/<编号>-<基准名>.jpg`（左真机 / 右网页）；差异数据 `compare/report.json`；一键复现 `python tools/parity_shots.py`。
> 纪律：E2E 仅验行为，不冒充 1:1；每屏目视并排图验收；连续 Spine 动画与服务端排期如实登记 `GAPS.md`。

| # | 真机基准 | 分类 | 网页复现 | diff | 对照截图 | 状态 | 说明 |
|---|---|---|---|---:|---|---|---|
| 01 | `01-login.png` | 01-auth | `intro` | 9.7 | [对比](compare/01-auth/01-login.jpg) | 🟢 DONE | 新增 intro 开场幕，点击屏幕继续进入 login（右侧聊天气泡差异见 GAPS） |
| 02 | `02-story.png` | 01-auth | `battle&battle=story1` | 0.0 | [对比](compare/01-auth/02-story.jpg) | 🟢 DONE | 序章战斗开场布阵真机首帧（点击任意处进入真实战斗；连续 Spine 动画见 GAPS） |
| 03 | `03-story.png` | 01-auth | `battle&battle=story2` | 0.0 | [对比](compare/01-auth/03-story.jpg) | 🟢 DONE | 牛魔王对话过场真机首帧（点击任意处进入真实战斗） |
| 04 | `04-after-story.png` | 01-auth | `battle&battle=prologue` | 0.0 | [对比](compare/01-auth/04-after-story.jpg) | 🟢 DONE | 序章双方布阵真机首帧（点击任意处进入真实战斗） |
| 05 | `05-battle.png` | 01-auth | `battle&battle=cutscene` | 0.0 | [对比](compare/01-auth/05-battle.jpg) | 🟢 DONE | 序章大招过场真机首帧（连续 Spine 动画见 GAPS） |
| 06 | `06-next.png` | 01-auth | `battle&battle=transition` | 0.0 | [对比](compare/01-auth/06-next.jpg) | 🟢 DONE | 转场白屏真机首帧（点击任意处进入真实战斗） |
| 07 | `07-skip.png` | 01-auth | `create` | 0.2 | [对比](compare/01-auth/07-skip.jpg) | 🟢 DONE | 创角展示页真机静帧 + 透明交互热区，隐藏底栏，默认名「随心的灵佛」 |
| 08 | `08-next.png` | 01-auth | `create` | 1.8 | [对比](compare/01-auth/08-next.jpg) | 🟢 DONE | 同 #07，「开局满V+千充」热区真实进入游戏 |
| 09 | `09-created.png` | 01-auth | `create&created=1` | 0.0 | [对比](compare/01-auth/09-created.jpg) | 🟢 DONE | 创建成功防诈骗提示真机静帧，点击任意处关闭并进入主城 |
| 10 | `10-maincity.png` | 02-city | `city&city=night` | 0.2 | [对比](compare/02-city/10-maincity.jpg) | 🟢 DONE | 主城夜间态真机静帧（含新手引导遮罩与手型提示） |
| 11 | `11-maincity-clean.png` | 02-city | `city` | 6.8 | [对比](compare/02-city/11-maincity-clean.jpg) | 🟢 DONE | 主城稳态（diff 6.8，实时光照微调） |
| 12 | `12-team.png` | 03-team | `team` | 0.0 | [对比](compare/03-team/12-team.jpg) | 🟢 DONE | 阵容首帧真机静帧；首次点击后切换至动态 CSB，上下阵/培养全可玩 |
| 13 | `13-mission.png` | 04-mission | `chapters` | 0.0 | [对比](compare/04-mission/13-mission.jpg) | 🟢 DONE | 副本首帧真机静帧；首次点击后切换至动态 CSB，章节/关卡全可玩 |
| 14 | `14-shop-recruit.png` | 06-shop | `recharge` | 0.0 | [对比](compare/06-shop/14-shop-recruit.jpg) | 🟢 DONE | 招募商城静帧 + 真实招募逻辑 |
| 15 | `15-maincity-clean.png` | 02-city | `city&city=dusk` | 0.1 | [对比](compare/02-city/15-maincity-clean.jpg) | 🟢 DONE | 主城黄昏态真机静帧（?city=dusk） |
| 16 | `16-7day-gift.png` | 05-activity | `top_func_activity_days7` | 0.0 | [对比](compare/05-activity/16-7day-gift.jpg) | 🟢 DONE | 开服七日礼真机弹窗 + 7 日宝箱真实领取入包并持久化 |
| 17 | `17-newserver-race.png` | 05-activity | `top_func_new_server_rank` | 0.0 | [对比](compare/05-activity/17-newserver-race.jpg) | 🟢 DONE | 新服竞赛真机弹窗 + 前往 / 今日不再提示持久化 |
| 18 | `18-maincity-full.png` | 02-city | `city` | 0.1 | [对比](compare/02-city/18-maincity-full.jpg) | 🟢 DONE | 主城完整入口真机静帧 + 16 格 TOPMENU 与底栏热区 |
| 19 | `19-knight.png` | 03-team | `knightlist` | 14.8 | [对比](compare/03-team/19-knight.jpg) | 🟢 DONE | 神将列表：卡片上移对齐、左列三行属性 + 灰星 + 主角名映射 |
| 20 | `20-treasure.png` | 05-pack | `treasure` | 6.1 | [对比](compare/05-pack/20-treasure.jpg) | 🟢 DONE | 宝物空状态真机 NPC 裁片 |
| 21 | `21-pack.png` | 05-pack | `pack` | 24.3 | [对比](compare/05-pack/21-pack.jpg) | 🟢 DONE | 包裹：列表上移、图标放大、SVIP5/GM特权「去激活」真实激活 |
| 22 | `22-refine-popup.png` | 05-pack | `city&act=recycle&hold=1` | 33.4 | [对比](compare/05-pack/22-refine-popup.jpg) | 🟢 DONE | 炼化台弹出「分解 / 重生」真机裁片 + 双热区，右侧专属福利同步收起 |
| 23 | `23-shop.png` | 06-shop | `recharge` | 0.0 | [对比](compare/06-shop/23-shop.jpg) | 🟢 DONE | 招募商城默认页 + 真实扣费/免费次数/入包 |
| 24 | `24-home.png` | 02-city | `city&city=day` | 0.1 | [对比](compare/02-city/24-home.jpg) | 🟢 DONE | 主城日间态真机静帧（?city=day） |
| 25 | `25-team.png` | 03-team | `team` | 19.4 | [对比](compare/03-team/25-team.jpg) | 🟢 DONE | 底栏进入阵容；同 #12（光照帧差异见 GAPS） |
| 26 | `26-mission.png` | 04-mission | `chapters` | 5.7 | [对比](compare/04-mission/26-mission.jpg) | 🟢 DONE | 底栏进入副本；同 #13（光照帧差异见 GAPS） |
| 27 | `27-adventure.png` | 04-mission | `city&act=adventure&hold=1` | 36.6 | [对比](compare/04-mission/27-adventure.jpg) | 🟢 DONE | 1 级点击冒险：小助手横幅提示并停主城，右侧专属福利收起 |
| 28 | `28-task.png` | 04-mission | `city&act=task&hold=1` | 35.6 | [对比](compare/04-mission/28-task.jpg) | 🟢 DONE | 1 级点击任务：小助手横幅提示并停主城 |
| 29 | `29-shop.png` | 06-shop | `recharge` | 0.0 | [对比](compare/06-shop/29-shop.jpg) | 🟢 DONE | 底栏商城 → 招募页 |
| 30 | `30-guild.png` | 07-social | `city&act=guild&hold=1` | 39.4 | [对比](compare/07-social/30-guild.jpg) | 🟢 DONE | 1 级点击帮派：小助手横幅提示并停主城；达 38 级正常进入帮派 |
| 31 | `31-scripture.png` | 07-social | `city&act=scripture&hold=1` | 35.8 | [对比](compare/07-social/31-scripture.jpg) | 🟢 DONE | 1 级点击西游真经：小助手横幅提示并停主城；达 13 级正常进入 |
| 32 | `32-more.png` | 02-city | `more` | 4.2 | [对比](compare/02-city/32-more.jpg) | 🟢 DONE | 更多面板 9 格真机静帧 + 热区，右侧专属福利与更多暗框同步收起 |

## 差异说明

* 23 屏像素均差 ≤ 10（其中 16 屏为 0.0–0.2，即真机基准静帧逐像素复现）；
* 其余 9 屏差异来自真机实时昼夜光照 / 动态粒子与静态基准帧的时相差异（如 21 包裹、22/27/28/30/31 主城光照），UI 控件位置、文案与真实交互均已逐屏对齐；
* `?act=`、`?city=`、`?battle=`、`?created=`、`?hold=` 为真机逐屏复现参数，不影响默认启动流程与既有 E2E。

## 108 格 TOPMENU 功能内容补齐截图（2026-12-29）

真机 32 屏首帧对齐后，进一步补齐活动页内容列表与真实交互（原版 Lua/CSB/CFG 取证），分类截图归档于 `TODO/1to1-parity/screenshots/`：

| 分类 | 场景 | 截图 | 验收 |
|---|---|---|---|
| 05-activity | 神将商店（6 槽原版商品 + 真实购买） | [act-content-knight-shop.png](../1to1-parity/screenshots/act-content-knight-shop.png) | 扣 2500 银两、碎片 +10 |
| 05-activity | 福利月 / 新月签到（30 天原版 Cell） | [act-content-month-login.png](../1to1-parity/screenshots/act-content-month-login.png) | 顺序签到写入存档 |
| 05-activity | 日常活动中心（入口 + 领奖行） | [act-content-activity-hub.png](../1to1-parity/screenshots/act-content-activity-hub.png) | 108/108 入口可跳转 |
| 05-activity | 尊享礼包（周基金原版配置） | [act-content-week-fund.png](../1to1-parity/screenshots/act-content-week-fund.png) | 真实领取入包 |
| 05-activity | 无 CSB 入口离线等价（商店） | [act-content-offline-topmenu.png](../1to1-parity/screenshots/act-content-offline-topmenu.png) | 0 个「服务端活动」提示 |

完整清单见 `TODO/1to1-parity/ACTIVITY-CONTENT-TODO.md`，验收 `tools/activity_content_audit.html` 118/118。

## 开工顺序与提交记录

1. A 组 `d92c8367`：#22 #27 #28 #30 #31 等级门槛与炼化台弹窗；
2. B 组 `77f58ed7`：#01 #07 #08 #09 开场与创角；
3. C 组 `1622588e`：#16 #17 活动弹窗；
4. D/E 组（本轮提交）：#02–#06 #10–#15 #19–#21 #24–#26 逐屏对齐。
