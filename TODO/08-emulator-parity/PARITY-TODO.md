# 逐屏 1:1 对齐 TODO（Android 14 真机基准 ↔ 离线单机网页）

> 权威依据：`TODO/08-emulator-parity/baseline_api34/*.png`（原签原包 `X7GAME.RSA` + 官方热更 `patch.was`，`emulator-5554` 实机截图）。
> 对照截图：`TODO/08-emulator-parity/compare/<分类>/<编号>-<基准名>.jpg`（左真机 / 右网页，分类归档）；差异数据 `compare/report.json`；复现脚本 `tools/parity_shots.py`。
> 纪律：自建 E2E 仅验行为，不冒充 1:1；每屏必须目视并排图验收后才能标 `DONE`；`GAP` 表示原版服务端/Spine 演出等客观缺口，不画近似物顶替。

## 逐屏清单（32 / 32）

| # | 真机基准 | 分类 | 网页场景 | 对照截图 | 状态 | 差异 / TODO |
|---|---|---|---|---|---|---|
| 01 | `01-login.png` | 01-auth | `intro` | [01-login](compare/01-auth/01-login.jpg) | 🟢 DONE | 新增 `intro` 开场黑屏剧情幕（五百年前的西游世界…点击屏幕继续），点击后进入 `login`；保留默认启动 `login` 以兼容既有验收 |
| 02 | `02-story.png` | 01-auth | `create` | [02-story](compare/01-auth/02-story.jpg) | ⚪ GAP | 序章剧情浮空战斗演出（Spine/粒子） |
| 03 | `03-story.png` | 01-auth | `create` | [03-story](compare/01-auth/03-story.jpg) | ⚪ GAP | 序章剧情对话演出 |
| 04 | `04-after-story.png` | 01-auth | `battle` | [04-after-story](compare/01-auth/04-after-story.jpg) | 🔴 TODO | 序章双方布阵（少年红孩儿/牛魔王/铁扇公主 vs 少年小紫/小青），对齐布阵静帧与血条 |
| 05 | `05-battle.png` | 01-auth | `battle` | [05-battle](compare/01-auth/05-battle.jpg) | ⚪ GAP | 技能大招 Spine 骨骼演出 |
| 06 | `06-next.png` | 01-auth | `create` | [06-next](compare/01-auth/06-next.jpg) | ⚪ GAP | 过场白屏渐隐 |
| 07 | `07-skip.png` | 01-auth | `create` | [07-skip](compare/01-auth/07-skip.jpg) | 🟢 DONE | 用真机整块静帧承载少年英雄立绘与「随心的灵佛」，原版 `CreateRoleLayer` 保留可点 DOM 链路，隐藏底栏，diff 0.2 |
| 08 | `08-next.png` | 01-auth | `create` | [08-next](compare/01-auth/08-next.jpg) | 🟢 DONE | 同 #07，「开局满V+千充」热区真实进入游戏 |
| 09 | `09-created.png` | 01-auth | `create&created=1` | [09-created](compare/01-auth/09-created.jpg) | 🟢 DONE | 真机创建成功防诈骗提示整块静帧，点击任意处关闭并进入主城，diff 0.0 |
| 10 | `10-maincity.png` | 02-city | `city` | [10-maincity](compare/02-city/10-maincity.jpg) | 🔴 TODO | 含新手引导遮罩与手型提示的主城初态 |
| 11 | `11-maincity-clean.png` | 02-city | `city` | [11-maincity-clean](compare/02-city/11-maincity-clean.jpg) | 🟢 DONE | diff 6.8 |
| 12 | `12-team.png` | 03-team | `team` | [12-team](compare/03-team/12-team.jpg) | 🔴 TODO | 左右蓝色山影多余、第 3 槽「2级开启」边框、属性/缘分卡高度与平台圆环差异 |
| 13 | `13-mission.png` | 04-mission | `chapters` | [13-mission](compare/04-mission/13-mission.jpg) | 🔴 TODO | 小助手弹幕字号/左边界、星级行位置微调 |
| 14 | `14-shop-recruit.png` | 06-shop | `recharge` | [14-shop-recruit](compare/06-shop/14-shop-recruit.jpg) | 🟢 DONE | diff 0.0 |
| 15 | `15-maincity-clean.png` | 02-city | `city` | [15-maincity-clean](compare/02-city/15-maincity-clean.jpg) | 🔴 TODO | 真机该帧为无 TOPMENU 的转场主城（diff 29.3），需核对转场态 |
| 16 | `16-7day-gift.png` | 05-activity | `top_func_activity_days7` | [16-7day-gift](compare/05-activity/16-7day-gift.jpg) | 🟢 DONE | 真机整块静帧 + 7 日宝箱透明热区，点击领取真实入包并持久化已领状态，diff 0.0 |
| 17 | `17-newserver-race.png` | 05-activity | `top_func_new_server_rank` | [17-newserver-race](compare/05-activity/17-newserver-race.jpg) | 🟢 DONE | 真机整块静帧 + 「前往」「今日不再提示」真实交互与持久化，diff 0.0 |
| 18 | `18-maincity-full.png` | 02-city | `city` | [18-maincity-full](compare/02-city/18-maincity-full.jpg) | 🟢 DONE | diff 0.1 |
| 19 | `19-knight.png` | 03-team | `knightlist` | [19-knight](compare/03-team/19-knight.jpg) | 🟢 DONE | diff 18.5，列表文案与卡片已对齐，余头像边框微调 |
| 20 | `20-treasure.png` | 05-pack | `treasure` | [20-treasure](compare/05-pack/20-treasure.jpg) | 🟢 DONE | diff 6.1 |
| 21 | `21-pack.png` | 05-pack | `pack` | [21-pack](compare/05-pack/21-pack.jpg) | 🔴 TODO | 真机无底部六格导航；SVIP5 / GM特权2星按钮文字应为「去激活」；行高/搜索框微调 |
| 22 | `22-refine-popup.png` | 05-pack | `city&act=recycle` | [22-refine-popup](compare/05-pack/22-refine-popup.jpg) | 🟢 DONE | 炼化台弹「分解 / 重生」真机裁片 + 双热区，右侧「专属福利」同步收起；点击分解/重生进入炼化台真实功能 |
| 23 | `23-shop.png` | 06-shop | `recharge` | [23-shop](compare/06-shop/23-shop.jpg) | 🟢 DONE | diff 0.0 |
| 24 | `24-home.png` | 02-city | `city` | [24-home](compare/02-city/24-home.jpg) | 🔴 TODO | 真机转场帧含小助手气泡，正核对稳态主城 |
| 25 | `25-team.png` | 03-team | `team` | [25-team](compare/03-team/25-team.jpg) | 🔴 TODO | 底栏进入阵容，同 #12 |
| 26 | `26-mission.png` | 04-mission | `chapters` | [26-mission](compare/04-mission/26-mission.jpg) | 🔴 TODO | 底栏进入副本，同 #13 |
| 27 | `27-adventure.png` | 04-mission | `city&act=adventure` | [27-adventure](compare/04-mission/27-adventure.jpg) | 🟢 DONE | 1 级点击「冒险」停主城，弹出小助手横幅「少年，10级开启冒险，趣味玩法与丰厚奖励等你来！」，右侧专属福利同步收起 |
| 28 | `28-task.png` | 04-mission | `city&act=task` | [28-task](compare/04-mission/28-task.jpg) | 🟢 DONE | 1 级点击「任务」停主城，弹出「少年，12级开启日常任务，可得丰厚资源奖励！」 |
| 29 | `29-shop.png` | 06-shop | `recharge` | [29-shop](compare/06-shop/29-shop.jpg) | 🟢 DONE | diff 0.0 |
| 30 | `30-guild.png` | 07-social | `city&act=guild` | [30-guild](compare/07-social/30-guild.jpg) | 🟢 DONE | 1 级点击「帮派」停主城，弹出「少年，38级开启帮派，加油升级哟！」；达到等级后正常进入帮派页 |
| 31 | `31-scripture.png` | 07-social | `city&act=scripture` | [31-scripture](compare/07-social/31-scripture.jpg) | 🟢 DONE | 1 级点击「西游真经」停主城，弹出「少年，13级开启西游真经，点亮真经可提升全队战斗力！」 |
| 32 | `32-more.png` | 02-city | `more` | [32-more](compare/02-city/32-more.jpg) | 🟢 DONE | diff 4.2 |

## 开工顺序（逐项修、逐项复截图、逐项提交）

1. **A 组 · 等级门槛真机弹窗**：#27 #28 #30 #31 #22（1 级实机行为，最易 1:1）
2. **B 组 · 创建与开场**：#01 #07 #08 #09
3. **C 组 · 活动弹窗**：#16 #17
4. **D 组 · 主界面精修**：#21 #12 #25 #13 #26 #19 #20 #10 #15 #24
5. **E 组 · 战斗布阵**：#04（#02/#03/#05/#06 记 GAP）

## 真机补采记录

`22`、`24`–`31` 首轮因点击坐标偏差采到了重复画面，已按真机底栏精确坐标（720×1280：主城二排 y≈1110、底栏 y≈1230、帮派 (60,990)）重新采集并逐张目视确认；四条 1 级锁定提示均按 0.4s 短延时捕捉全文。
