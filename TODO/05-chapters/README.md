# 05 · 主线副本

## 状态
- [x] 原版入口链查清：`MissionChoseStageScene` → `MissionChoseStageLayer` + `MissionStageGUILayout` + `MissionStageScrollLayer`
- [x] `chapters` 场景接入原版 HUD CSB：`CommonBackNode`、`MissionStageStarAmountNode`、`MissionStarRankNode`、`MissionBoxTray`、`MissionPeotryNode`、`MissionChallengeButton`
- [x] 18 个原版 `app/scenes/mission/mapcfg/*.luac` 全量解析为 `data/mapcfg.js`；按 `story_chapter.background` 取 `stages[i]` 的 `hero(x,y)` / `box(x,y)` 定位 BOSS 与宝箱
- [x] BOSS 头像走真实链路 `story_stage_info.res_id → character_performance.icon_id → icon/knight/<icon_id>.png` + 品质框
- [x] 章节切换（上一章/下一章）、章节诗句、星数进度、挑战进战斗可用
- [x] 关卡列表抽屉保留 730 章 / 5245 关全量检索与进度存档
- [x] `tools/e2e_csb.html` 扩展至 33/33 通过
- [ ] `newui/mission/stageImages/` 分块地图图与 `mission_mirror01/02.png` 在 APK 中缺失（在线热更资源），当前用原版 `bg_dungeon_mainline.jpg` / `bg_mission02.jpg` / `bg_mission03.jpg` 替代
- [ ] BOSS 为 Spine 动画（`KnightImg`），当前用真实头像 + 品质框静态替代
- [x] 2.5D 分段平滑滚动动画（`_mapPos` 缩放/位移）：按 `MissionStageScrollBaseLayer._determindLayout` / `_adJustOrder` 与 `MissionStageBaseItemNode.onEnterFrame` 实现 7 段坐标 `(-500/0/250/400/450/400/400)`、`rate=4` 时间补偿插值、80px 手势/滚轮切段、后方 BOSS 点击回退一段；仅当前选中段显示挑战 CTA 与关卡名；E2E **107/107**

## 截图
- `screenshots/current-web-chapters.png`：当前网页主线副本（原版 HUD + 真实 BOSS 映射 + 挑战按钮）
- `screenshots/current-web-chapters-playable.png`：原版地图 + 挑战弹窗链路做实后画面
- `../09-entrance-mapping/screenshots/current-web-adventure-buildings.png`：冒险 4 页签建筑做实后画面

## 原版依据
- `app/scenes/mission/MissionChoseStageScene.luac`、`MissionChoseStageLayer.luac`、`MissionStageScrollLayer.luac`
- `app/scenes/mission/stageLayout/MissionStageBaseItemNode.luac`、`MissionStageScrollBaseLayer.luac`、`MissionStageHeroLayout.luac`
- `app/scenes/mission/MissionStageGUILayout.luac`、`MissionBoxTrayLayout.luac`
- `app/scenes/mission/mapcfg/*.luac`（18 个）→ `data/mapcfg.js`
- `csb_json/mission/MissionChallengeButton.json`、`MissionStageStarAmountNode.json`、`MissionStarRankNode.json`、`MissionBoxTray.json`、`MissionPeotryNode.json`
- `app/cfg/story_chapter.luac`（730 章）、`app/cfg/story_stage_info.luac`（5245 关）

## 关键取证结论（避免重复劳动）
- `newui/mission/` 整个目录在 `assets/package.was`（32,468 条）与 `assets/plugin-release.zip` 内全部不存在，原始二进制中检索 `stageImages` / `bg_dungeon_palace` / `mission_mirror` 均为 0 命中，说明这些是停服前的在线动态下载资源，无法从 APK 离线还原。
- `MissionStageScrollBaseLayer._mapPos` 分段坐标：前一段 `(cx,-500)`，选中 `(cx,0)`，后续 `(cx,250)`、`(cx,400)`、`(cx,450)`、`(cx,400)`；每段 `hero` 坐标相对段原点 `(cx, ypos)`。
- `MissionStageItemNode:getHeroPerformace(resId)` 使用 `KnightImg` Spine 动画，不是静态 PNG；因此 BOSS 用 `icon/knight/<icon_id>.png` 作为离线静态替代。

- [x] 按 `MissionChallengePopupLayout.luac` 做实挑战弹窗（原版 `MissionChallengePopup` + `MissionChallengeButton` + `CommonButtonBigNode`）：真实精力消耗、推荐/我方战力、`role_info.pve_money/pve_exp * cost/5` 银两与经验、`story_stage_info` 10 槽掉落与次数、挑战 / 扫荡 1 次 / 扫荡 5 次 / 阵容入口
- [x] 战斗结算与 `PackKernel` 统一账本联动：按存活人数与回合评 1~3 星、首通标记、章节星级宝箱自动领取、`st.missionStats.ledger` 持久化；新增 `tools/mission_e2e.html` **30/30**
- [x] 冒险按 `AdventureNewConfig.layerbuilding` 做实 4 页签 × 43 建筑，点击建筑按 `ENTRANCE_MAP` 权威路由到对应原版场景（`modules/pages/adventure.js`），不再用「法宝收集」列表顶替

## 已知差距
- 地图分块美术与 Spine 动态 BOSS 缺失，属于资源层面不可得。
- 星数排行（跨服联网）未实现；挑战次数重置按本地日期口径未做自动刷新。
