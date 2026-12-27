# 07 · 战斗

## 状态
- [x] **原版呈现方式已取证并留截图**：`screenshots/original-presentation-battle.png`（左侧为原版 Location 站位 + 全身立绘 + 阴影示意，右侧为资源链路与动画系统证据）
- [x] 回合制战斗可玩，敌人使用真实 `icon_id` 头像与技能名
- [x] 按原版 `app/scenes/battle/Location.luac` 透视公式计算 640×960 的 6 个站位坐标与缩放
- [x] 接入原版战斗贴图：`img_com_title08.png` 标题、`img_bar_battle01.png` / `img_bar_monster01.png` + `battle_bar_green_01.png` / `battle_bar_red.png` 血条、`battle_tiaoguo_02.png` 跳过按钮、品质框
- [x] 原版 `battle/background/sc*.jpg` 与 `newui/ui_battle/*` 缺失，使用同包 `bg_boss01.jpg` / `bg_fightthreerealms.jpg` / `bg_mission03.jpg` 按章节轮换
- [x] 截图归档并 E2E 验收 49/49 通过

## 截图
- `screenshots/original-presentation-battle.png`：**原版呈现对照**（真实全身立绘 + `battle/shadow/shadow.png` + Location 12 站位 + 特效证据）
- `screenshots/current-web-battle.png`：当前网页战斗画面（只有头像，**差距明显，待按下面清单修**）

## 按原版呈现方式逐项修复（一次只做一项）
- [ ] **P1 数据链路**：`gen_full_data.py` 输出 1222 条 `character_performance` 全字段（`icon_id / ui_character / ui_character_spine / fight_character_spine / bg_draw / shift / dynamic_effect`），关联 `images/knight/<ui_character>.png` 全身立绘（包内 174 张）
- [ ] **P2 战斗单位呈现**：把当前裸头像格子改为「全身立绘（有则显示） + `battle/shadow/shadow.png` 阴影 + 品质框 + 呼吸/待机动画」，无立绘者用真实头像 + 立绘框而非裸头像
- [ ] **P3 EffectNode 运行时**：实现 `effect-player.js`（30 FPS 图层关键帧 + plist 图集），接入 `effect/effect_1` 等战斗/技能特效
- [ ] **P4 MovingNode 动画**：接入 `moving/moving_boss_show.json` 等 BOSS 出场/飘字动画
- [ ] **P5 逐屏验收**：更新 `current-web-battle.png`，与 `original-presentation-battle.png` 对照，E2E 增加「立绘/阴影/特效节点存在」断言

## 原版依据
- `app/scenes/battle/Location.luac`：640×960 下透视站位计算结果（Y 为 Cocos 左下原点）：
  - 我方后排 `y=105.6, x=142.9/320/497.1, scale=0.879`
  - 我方前排 `y=296.3, x=157.6/320/482.4, scale=0.806`
  - 敌方前排 `y=600.4, x=181.0/320/459.0, scale=0.690`
  - 敌方后排 `y=742.8, x=192.0/320/448.0, scale=0.636`
- `app/scenes/battle/BattleLayer.luac`：`battle/background/sc000014@range_640x1136@noshadow.jpg`、`battle_tiaoguo_02`
- `app/scenes/battle/CardSprite.luac`、`BattleFieldConst.luac`、`Location.luac`
- `newui/common/`：`battle_bar_green_01.png`、`battle_bar_red.png`、`img_bar_battle01.png`、`img_bar_monster01.png`
- `newui/text/battle/battle_tiaoguo_02.png`
- 敌人头像：`story_stage_info.res_id → character_performance.icon_id → icon/knight/<icon_id>.png`
- 技能名来自 `app/cfg/skill_info.luac`（4702 条）

## 已知差距 / 不要重复踩的坑
- 服务端战斗数值/技能效果不可得，当前为按战力缩放的近似回合制。
- `battle/background/`、`newui/ui_battle/`、`spine/*.skel` 均未在 `package.was` 32,468 条中下发（在线热更资源），不要再耗时搜索。
- 战斗角色 Spine 骨骼动画（`CardSprite.luac:513` → `SpineCache:addSpine(path, 0.47)` → `setToSetupPose()`）的 `.skel` 属在线热更资源，基础包 `spine/` 仅 26 个 `.skel`（登录/UI 用）；`wing/` 另有 105 个 `.skel`。**可用替代是包内 174 张 `images/knight/<ui_character>.png` 250×250 全身立绘 + 8265 个 `effect/` 特效文件 + `battle/shadow/shadow.png` 阴影**，不要再退回头像格子。
- 战斗场景 CSS 坐标使用 `bottom`，与 Cocos Y-up 一致。
