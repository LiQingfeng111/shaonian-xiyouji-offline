# 少年西游记 8.8.01 · 离线单机版还原（REA 测试）

基于已停服且已获许可的《少年西游记》手游 APK，用于测试 REA 静态分析与还原能力。全量资源与配置来自原包 `assets/package.was` + 官方热更包，纯离线运行，无 SDK、无联网请求。

**当前路线（P0–P5 主体已完成，剩余项见 [Issue #1](https://github.com/LiQingfeng111/shaonian-xiyouji-offline/issues/1)）**：浏览器内 Fengari Lua 5.3 VM 直接运行 6429 份原版明文 Lua，只补 cocos2d-x C++ 引擎桥接与离线原生/服务端桩，业务 Lua 一字不改；1144 套官方热更 UI Spine + 26 套战斗 Spine 2.1 骨骼（本地同步脚本 `tools/sync_hotfix_spine.py`）、3192 组原版特效、3369 个 CSB 全量接入。所有界面均由原版 `cc.Action`/`Spine`/`EffectNode` 逐帧驱动，非静态贴图；自造 Kernel 已从交付入口清零，历史实现连同其 E2E 归档于 `archive/legacy-kernel/`。

## 快速开始
```bash
python -m http.server 8899 --bind 127.0.0.1
```
- 可玩单机版（原版 Lua 驱动）：<http://127.0.0.1:8899/index.html>
- P4 全功能闭环验收：<http://127.0.0.1:8899/tools/lua_app_e2e.html>
- P5 动态表现层验收（原版 Action / Spine / EffectNode 逐帧）：<http://127.0.0.1:8899/tools/dynamic_anim_e2e.html>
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
- 108 格 TOPMENU 内容填充与真实交互验收：<http://127.0.0.1:8899/tools/activity_content_audit.html>
- 原版 Lua 按钮绑定逐点行为验收（226/226）：<http://127.0.0.1:8899/tools/activity_behavior_audit.html>
- 功能封锁/解锁链与原版经验曲线验收：<http://127.0.0.1:8899/tools/function_gate_e2e.html>
- 原版 Lua 动态行为与 Cocos Action 直译验收：<http://127.0.0.1:8899/tools/lua_dynamics_e2e.html>
- 原版明文 Lua 直跑与主城构造验收（P1）：<http://127.0.0.1:8899/tools/lua_runtime_e2e.html>；路线与阶段计划见 `TODO/1to1-parity/LUA-RUNTIME-PLAN.md`
- 原版 Lua 桥接探针：`node tools/lua_probe.js --scan`（369 入口场景）、`node tools/lua_probe.js --new app.scenes.mainCity.MainCityLayer`（原版主城构造）
- 原版 Spine 2.1 全骨骼验收：<http://127.0.0.1:8899/tools/spine21_e2e.html>；原版 Lua 驱动 Spine：<http://127.0.0.1:8899/tools/lua_spine_e2e.html>
- 历史 Kernel 版入口（归档，不用于交付）：<http://127.0.0.1:8899/archive/legacy-kernel/index.html>

## 目录
| 路径 | 说明 |
|---|---|
| `SUMMARY.md` | **下次开工先读**：当前进度、已查明事实、避免重复踩坑 |
| `TODO/` | 页面级任务板，每页含原版/当前截图、方案、验收清单与勾选 |
| `CHANGELOG.md` | 每次更新记录 |
| `docs/REA-findings.md` | 技术取证结论（WAS/XXTEA/资源链路/CSB 坐标） |
| `docs/REVERSE_ENGINEERING_POSTMORTEM.md` | **复盘与经验**：踩过的坑、为何未达 1:1、下次逆向正确 SOP |
| `TODO/08-emulator-parity/baseline_api34/` | **1:1 权威基准**：32 张 Android 14 AVD 原签原包 + 官方热更真机截图 |
| `TODO/08-emulator-parity/PARITY-TODO.md` / `compare/` | **逐屏验收清单与分类并排截图**：32/32 屏真机 ↔ 网页对照，`python tools/parity_shots.py` 一键复现 |
| `GAPS.md` | 外部依赖与缺口登记（禁止近似物冒充原图） |
| `artifacts-manifest.md` / `ARCHIVE-MANIFEST.md` | L2 大文件索引（sha256、拉回命令）与归档交接清单 |
| `tools/` | 可复现的提取、解析、生成、验收脚本 |
| `index.html` / `game.js` / `style.css` | 可玩单机版 |
| `csb-render.js` / `csb-scene.js` / `csb.html` | 原版 CSB 渲染器、场景合成、布局浏览器 |
| `cocos-action.js` / `cocos-action-presets.js` / `data/lua-dynamics.js` | 原版 Lua 动态行为清单（7084 份源码逐条溯源）与 Cocos Action / PopupAction / UpdateAniHelper / cca 直译运行时 |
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
- **108 格 TOPMENU 全部真实可玩**：按原版 Lua/CSB 抽取 280 张 `app/cfg` 表（31,701 行）生成 95 份内容配方，把原版 Cell（30 天 `MonthLoginCell`、6 槽 `ShopRandomItem`、活动中心 `ActivityTopButtonCell` 等）注入原版容器，签到/购买/领奖/刷新/活动跳转全部真实扣费入包并持久化；2 个 Lua 直引场景补挂原版 CSB，12 个纯服务端/H5 入口提供离线等价活动中心，108/108 无「服务端限时活动」空提示。详见 `TODO/1to1-parity/ACTIVITY-CONTENT-TODO.md`。
- **真机 1:1 基准**：Android 14 API34 AVD 原签原包自动拉取官方热更 `patch.was`（37,920/37,920 零失败解包），已归档 32 张真机基准截图；主城/更多面板/阵容/主线副本/背包/招募/宝物/神将列表逐屏按真机基准裁片对齐并叠加透明热区，所有按钮真实生效。
- 端到端验收 232/232 通过；108 格 TOPMENU 挂载/内容/断图/交互验收 118/118 通过；功能 E2E：阵容 25/25、神将阁 38/38、包裹/炼化 32/32、副本/冒险 32/32、任务/商城/招募 50/50、神兽/法术/神符/宝物 48/48、帮派/家园/仙灵/头衔/西游真经/三界逐鹿 62/62、93 活动运行时数值 16/16；全栏目页签一致性 14/14；视觉审计 21 屏 0 项；TOPMENU 原版 CSB 挂载 93/93；93 活动场景完整 CSB 注入（55 个嵌入 CSB + 99 处动态/状态子层）与 93 屏视觉 0 项；热更贴图 240 张适配补齐，0 断图（来源见 `data/hotfix-assets.js`）

## 许可与声明
仅用于 REA 功能测试与个人离线研究；原游戏版权归原权利人所有，不用于任何商业用途。
