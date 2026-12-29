# 逐点实测与功能解锁链 TODO（完全体口径）

> 用户诉求：逐个测试原版每个点击点在干嘛、每个活动在干嘛，把已拆出的 Lua/CSB/CFG 对应上；同时复刻功能封锁→升级→解锁全过程，在此之前先把所有能进去的、有活动的东西 1:1 复刻。

## 1. 取证与对应链

| 环节 | 权威源 | 产物 |
|---|---|---|
| 点击点清单 | `../rea_work/extracted/app/scenes/**/*.luac` + `data/activity-csb-graph.js` | `tools/audit_activity_click_points.py` → `data/activity-click-points.js`（93 功能 / 3036 绑定线索） |
| 按钮→回调→行为 | `UpdateButtonHelper` / `updateUIBigButton` / `addClickEventListenerEx` 行级解析 | `tools/gen_activity_button_bindings.py` → `data/activity-button-bindings.js`（95 功能 / 530 个精确绑定） |
| 行为内核 | 绑定表 + 原版配置表 `data/activity-cfg-all.js` | `modules/pages/activity-behaviors.js`（单抽/十连、兑换、任务、日志、奖励预览、刷新、自动购买、领取、挑战、导航） |
| 功能封锁/解锁 | `app/responder/FunctionCheck.luac` + `ConditionCheck.luac` + `UserCheck.luac` + `app/cfg/function_level_info.luac` | `tools/gen_function_level_info.py` → `data/function-level-info.js`（727 条）+ `modules/common/function-gate.js` |
| 主角升级曲线 | `app/cfg/role_info.luac` | `data/role-level-info.js`（130 级经验曲线）+ `data/mission-kernel.js` 战斗/扫荡结算 |

## 2. 逐点实测结果

初始巡检（`.local/click_audit.js`，108 格全部按 Lv.130 完全体进入，点击 2230 个可见元素）：
- 仅 **305** 个点击产生真实变化，**1925** 个点击无反应；缺口集中在原版 CSB 上已画出但只填了列表、没接回调的按钮（单抽/十连、兑换、任务、日志、刷新、帮助、宝库）。

接入 `activity-behaviors.js` 后：
- `tools/activity_behavior_audit.html`：**108/108 场景挂载、108/108 有真实内容、226/226 原版 Lua 绑定按钮点击产生真实效果（账本/弹窗/飘字/场景切换）**。
- 所有抽奖、兑换、任务、日志均写入统一账本 `activityRuntime` + `PackKernel` + `SocialKernel` 并持久化。

## 3. 解锁链 1:1 复刻

`FunctionCheck.funcIsOpened` / `funcIsVisible` / `getFunctionDesc` 与 `ConditionCheck.match` 完整对应：
- 108 格 `fid` 全部命中 `function_level_info`，开启等级逐项一致。
- 真机 1 级四条门槛飘字逐字吻合：冒险 10 级、日常任务 12 级、西游真经 13 级、帮派 38 级；重生 11 级。
- 战斗与扫荡结算按原版 `role_info.experience` 累计经验升级（Lv.1→10 需 1230 经验，Lv.10→50 需 831200 经验），跨级输出解锁清单；主角卡等级同步跟随。
- 主城点等级文本打开「功能解锁总览」，列出每级解锁功能与原版飘字文案、当前经验与下一解锁预告。

## 4. 分类截图（`TODO/1to1-parity/screenshots/`）

- `gate-lv1-adventure.png`：1 级点冒险按原版 comment 飘字拦截
- `gate-unlock-panel.png`：功能解锁总览（原版每级解锁文案）
- `act-behavior-draw1.png`：幻金祈灵 `ProjectNode_open_one` 单抽结果（扣元宝、入包、积分、日志）
- `act-behavior-shop.png`：幻金祈灵 `ProjectNode_exchange` 兑换商店
- `act-behavior-task.png`：幻金祈灵 `ProjectNode_task` 活动任务与进度领取
- `act-behavior-knight-shop.png`：神将商店原版 6 槽商品与购买/刷新

## 5. 验收

- `tools/activity_behavior_audit.html`：108/108 + 226/226
- `tools/function_gate_e2e.html`：14/14
- 全量回归见 `README.md`；等价口径（抽奖结果弹窗为原版风格面板、服务端 H5 活动离线等价）已登记 `GAPS.md`。
