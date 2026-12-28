# 少年西游记 8.8.01 · 离线单机版还原（REA 测试）

基于已停服且已获许可的《少年西游记》手游 APK，用于测试 REA 静态分析与还原能力。全量资源与配置来自原包 `assets/package.was`，纯离线运行，无 SDK、无联网请求，存档在 `localStorage`。

## 快速开始
```bash
python -m http.server 8899 --bind 127.0.0.1
```
- 可玩单机版：<http://127.0.0.1:8899/index.html>
- 原版 CSB 布局浏览器（3369 个）：<http://127.0.0.1:8899/csb.html?f=login/LoginLayer>
- E2E 验收：<http://127.0.0.1:8899/tools/e2e_csb.html>
- TOPMENU 原版 CSB 逐项验收：<http://127.0.0.1:8899/tools/topmenu_audit.html>
- 93 活动场景完整 CSB 注入审计：<http://127.0.0.1:8899/tools/activity_csb_audit.html>
- 阵容功能交互验收：<http://127.0.0.1:8899/tools/team_e2e.html>
- 神将阁 14 页签培养与阵容联动验收：<http://127.0.0.1:8899/tools/knight_pavilion_e2e.html>
- 包裹 / 炼化台功能交互验收：<http://127.0.0.1:8899/tools/pack_e2e.html>
- 副本 / 冒险功能交互验收：<http://127.0.0.1:8899/tools/mission_e2e.html>
- 任务 / 商城 / 首充功能交互验收：<http://127.0.0.1:8899/tools/task_shop_e2e.html>
- 神兽 / 法术 / 神符 / 宝物功能交互验收：<http://127.0.0.1:8899/tools/collect_e2e.html>
- 帮派 / 家园 / 仙灵 / 头衔 / 西游真经 / 三界逐鹿功能交互验收：<http://127.0.0.1:8899/tools/social_e2e.html>
- 93 活动场景运行时数值与领奖/购买/抽奖验收：<http://127.0.0.1:8899/tools/activity_runtime_e2e.html>
- 调试直达：<http://127.0.0.1:8899/index.html?scene=city>

## 目录
| 路径 | 说明 |
|---|---|
| `SUMMARY.md` | **下次开工先读**：当前进度、已查明事实、避免重复踩坑 |
| `TODO/` | 页面级任务板，每页含原版/当前截图、方案、验收清单与勾选 |
| `CHANGELOG.md` | 每次更新记录 |
| `docs/REA-findings.md` | 技术取证结论（WAS/XXTEA/资源链路/CSB 坐标） |
| `docs/REVERSE_ENGINEERING_POSTMORTEM.md` | **复盘与经验**：踩过的坑、为何未达 1:1、下次逆向正确 SOP |
| `tools/` | 可复现的提取、解析、生成、验收脚本 |
| `index.html` / `game.js` / `style.css` | 可玩单机版 |
| `csb-render.js` / `csb-scene.js` / `csb.html` | 原版 CSB 渲染器、场景合成、布局浏览器 |
| `data/` | 全量配置与图鉴数据（JS） |
| `csb_json/` | 3369 个 CSB 的 FlatBuffers 解析结果 |
| `assets/` | 原版图片、字体、音频（按原相对路径） |

## 还原规模
- 730 章 / 5245 关 / 260 位独立神将（508 条形态）/ 14 类图鉴 9382 条
- 登录、创角、主城、神将、主线、图鉴、战斗及 14 个玩法入口均已接入原版 CSB 布局与原版 Lua 背景/页签/返回/列表单元；非原版调试层默认隐藏（`?dev=1` 开启）
- 首页 TOPMENU 108 格按 `ModuleEntranceHelper.luac` 逐项纠错：93 个独立原版 CSB 场景，不再误跳商城/任务；离线列表容器透明化，去除自造深色面板叠加
- 阵容与神将阁共用统一数值内核 `data/knight-cultivate.js`：14 页签培养按 `app/cfg` 原版配置真实消耗与属性增长，联动阵容三围/战力与存档；5 个神将阁建筑入口挂各自权威原版 CSB
- 包裹与炼化台按原版 `item_info/drop_info/box_info/item_compose_info` 做实（`data/pack-kernel.js` + `modules/pages/pack-recycle.js`）：5230 道具、1340 掉落库、1817 宝箱、礼包保底与 3 选 1、4 个分解子层与 5/10 槽批量炼化，统一资源账本联动
- 副本/冒险共用 `data/mission-kernel.js`：5245 关/730 章原版配置、原版挑战弹窗与 10 槽掉落、`role_info` 银两经验、精力/次数/前置校验、评星/首通/章节宝箱/扫荡；冒险 4 页签 43 建筑按 `ENTRANCE_MAP` 权威路由
- 任务/商城/首充按原版 `daily_reward_info/achievement_info/recharge_info/first_recharge_info/shop_fixed_info/vip_level_info` 做实（`data/task-shop-kernel.js`）；神兽/法术/神符/宝物按原版属性公式、装备槽与全队战力联动做实（`data/collect-kernel.js`）；帮派/家园/仙灵/头衔/西游真经/三界逐鹿按原版六大系统做实并联动全队属性（`data/social-kernel.js`）；93 活动场景按 110 张原版 `app/cfg` 表回填倒计时/奖励/价格/限购并支持真实领奖、购买、权重抽奖（`data/activity-runtime.js`）
- 端到端验收 228/228 通过；功能 E2E：阵容 22/22、神将阁 38/38、包裹/炼化 32/32、副本/冒险 30/30、任务/商城/首充 48/48、神兽/法术/神符/宝物 46/46、帮派/家园/仙灵/头衔/西游真经/三界逐鹿 61/61、93 活动运行时数值 16/16；全栏目页签一致性 13/13；视觉审计 21 屏 0 项；TOPMENU 原版 CSB 挂载 93/93；93 活动场景完整 CSB 注入（55 个嵌入 CSB + 99 处动态/状态子层）与 93 屏视觉 0 项；热更贴图 240 张适配补齐，0 断图（来源见 `data/hotfix-assets.js`）

## 许可与声明
仅用于 REA 功能测试与个人离线研究；原游戏版权归原权利人所有，不用于任何商业用途。
