# 07 · 战斗

## 状态
- [x] 回合制战斗可玩，敌人使用真实 `icon_id` 头像与技能名
- [x] 按原版 `app/scenes/battle/Location.luac` 透视公式计算 640×960 的 6 个站位坐标与缩放
- [x] 接入原版战斗贴图：`img_com_title08.png` 标题、`img_bar_battle01.png` / `img_bar_monster01.png` + `battle_bar_green_01.png` / `battle_bar_red.png` 血条、`battle_tiaoguo_02.png` 跳过按钮、品质框
- [x] 原版 `battle/background/sc*.jpg` 与 `newui/ui_battle/*` 缺失，使用同包 `bg_boss01.jpg` / `bg_fightthreerealms.jpg` / `bg_mission03.jpg` 按章节轮换
- [x] 截图归档并 E2E 验收 49/49 通过

## 截图
- `screenshots/current-web-battle.png`：当前网页战斗画面（原版透视站位 + 原版血条贴图）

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
- 原版 71 组 `.skel`/`.atlas` 骨骼动画未渲染，用 `icon/knight/<icon_id>.png` 头像 + 品质框替代；战斗场景 CSS 坐标使用 `bottom`，与 Cocos Y-up 一致。
