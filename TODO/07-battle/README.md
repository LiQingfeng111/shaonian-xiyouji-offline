# 07 · 战斗

## 状态
- [x] **原版呈现方式已取证并留截图**：`screenshots/original-presentation-battle.png`（左侧为原版 Location 站位 + 全身立绘 + 阴影示意，右侧为资源链路与动画系统证据）
- [x] 回合制战斗可玩，敌人来自原版 `story_stage_info.monster_team_id → monster_team → monster_info` 真实队伍（3209 关、18487 个敌人，真实图标 100%）
- [x] 按原版 `app/scenes/battle/Location.luac` 透视公式计算 640×960 的 6 个站位坐标与缩放
- [x] 接入原版战斗贴图：`img_com_title08.png` 标题、`img_bar_battle01.png` / `img_bar_monster01.png` + `battle_bar_green_01.png` / `battle_bar_red.png` 血条、`battle_tiaoguo_02.png` 跳过按钮、品质框
- [x] 原版 `battle/background/sc*.jpg` 与 `newui/ui_battle/*` 缺失，使用同包 `bg_boss01.jpg` / `bg_fightthreerealms.jpg` / `bg_mission03.jpg` 按章节轮换
- [x] **P6 按原版 Lua 重做战斗逻辑与 UI**（2026-12-28）：怒气改为 `KNIGHT_ANGER_BOOM_LIMIT=4` 格、满 4 格释放原版 `skill_info` 真实技能名并展示 `法宝·/无双·` 前缀；出手顺序按速度排序（不再按攻击力固定轮转）；右上角 `第 X/20 回合`；移除自造标题横幅与战斗日志（原版 `BattleLayer`/`MissionBattleScene` 均无）；血条按 `CardInfoLayer` 置于角色头顶、`skewX(39)`、`battle_bar_red.png` 红底 + `battle_bar_green_01.png` 绿条、24px 品质色名字与 4 格怒气豆；跳过按钮改原版 `battle_tiaoguo_01.png` 且按 `_onSkipClick` 直接结算而非退回章节；新增 `battle-vfx.js` 用 `num_battle_*.plist` 原版位图数字渲染伤害/治疗/暴击/怒气飘字与 `battle_lianji.png` 连击；E2E **104/104**

## 截图
- `screenshots/original-presentation-battle.png`：**原版呈现对照**（真实全身立绘 + `battle/shadow/shadow.png` + Location 12 站位 + 特效证据）
- `screenshots/current-web-battle-fullpic.png`：**全身立绘 + 阴影 + 真实怪物队伍 + 技能特效**（当前实现，与原版对照图同链路）
- `screenshots/current-web-battle.png`：旧版头像占位画面（历史留存，勿再回退）

## 按原版呈现方式逐项修复（一次只做一项）
- [x] **P1 数据链路**：`gen_full_data.py` 输出 1222 条 `character_performance` 全字段与严格 `images/knight/<ui_character>.png` 全身立绘；新增 `stage_enemies`（真实怪物名称/品质/BOSS 标记/头像/立绘链路）
- [x] **P2 战斗单位呈现**：我方默认上阵 5 位改为基础包确有真实全身立绘的真实神将（大圣尊佛/显圣真君/哪吒天尊/道祖鸿钧/悯世女娲），战斗单位为「250×250 全身立绘 + `battle/shadow/shadow.png` 阴影 + 待机呼吸动画」；怪物无立绘者使用 `monster_info.res_id` 真实头像 + 品质框 + 阴影，绝不拿别的角色立绘冒充
- [x] **P3 EffectNode 运行时**：`effect-engine.js` + `effect-player.js`（30 FPS 关键帧 + plist 图集裁切 + 嵌套子特效）；攻击/技能在目标站位播放 `effect_1` / `effect_dsdc_a2`，挂于不被 `renderUnits()` 重建的战斗图层；修复了特效飘字被单位重建清掉的问题
- [x] **P4 MovingNode 动画**：查清 `moving_boss_show` / `moving_boss_caution` 的真实归属是 `app/scenes/spooky/SpookyAppearPanel.luac:_showBossAppearAni()`（「惊魂现世」活动 BOSS 现身演出），**不套用到主线战斗**；新增 `boss-appear.js` + `modules/pages/spooky-appear.js`，按原版 `boss_appear / warning_effect1-3 / boss_word / show_dialog / black_bg*` 节点注入 `moving_boss_caution` + 嵌套 `moving_boss_show` + `effect_boss_caution_1/2` + `txt_sys_spooky_01.png`，BOSS 无全身立绘时用真实头像 + 品质框 + `battle/shadow/shadow.png`。归档 `screenshots/current-web-boss-appear.png`，E2E 90/90
- [x] **P5 逐屏验收**：归档 `current-web-battle-fullpic.png` 与 `original-presentation-battle.png` 对照；E2E 新增阴影贴图、5 位我方全身立绘、真实怪物名称、技能特效节点断言（81/81）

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
- 服务端战报与数值公式不可得：原版 `BattleLayer` 是纯战报回放（`BattleLayer:reset(pack.msg)` → `BoutEntry/RoundEntry/AttackEntry` 逐帧播放），本版用速度排序 + 4 格怒气 + 真实技能名的离线模拟替代，演出骨架与 UI 按原版对齐。
- `newui/battle/battle_ui_pack.plist/.png` 与 `battle/action/`、`battle/effect/`、`battle/tween/`、`newui/ui_battle/`、`battle/background/` 均属在线热更，WAS 32,468 条中确实不存在（已复核 `rea_work/extracted/`）；怒气豆与倍速按钮用原版位置/格数的 CSS/贴图近似，不虚构素材。
- `battle/background/`、`newui/ui_battle/`、`spine/*.skel` 均未在 `package.was` 32,468 条中下发（在线热更资源），不要再耗时搜索。
- 战斗角色 Spine 骨骼动画（`CardSprite.luac:513` → `SpineCache:addSpine(path, 0.47)` → `setToSetupPose()`）的 `.skel` 属在线热更资源，基础包 `spine/` 仅 26 个 `.skel`（登录/UI 用）；`wing/` 另有 105 个 `.skel`。**可用替代是包内 174 张 `images/knight/<ui_character>.png` 250×250 全身立绘 + 8265 个 `effect/` 特效文件 + `battle/shadow/shadow.png` 阴影**，不要再退回头像格子。
- 基础包 174 张全身立绘对应 51 位后期神将（如大圣尊佛/显圣真君/哪吒天尊/道祖鸿钧/悯世女娲），早期形态（男主角/孙悟空/嫦娥/托塔天王/二郎神）与全部 18487 个怪物的立绘/Spine 属在线热更；因此默认上阵选基础包确有真实立绘的 5 位真实神将，怪物保留 `monster_info` 真实头像 + 品质框 + 阴影，不冒充。玩家可在神将阁自由换人。
- 战斗场景 CSS 坐标使用 `bottom`，与 Cocos Y-up 一致。
