# 07 · 战斗

## 状态
- [x] 回合制战斗可玩，敌人使用真实 `icon_id` 头像
- [ ] 定位战斗场景原版 CSB / 角色站位 / 血条样式
- [ ] 对照原版战斗画面逐项修正
- [ ] 截图归档并打勾

## 截图
- `screenshots/current-web-battle.png`：当前网页实现

## 原版依据（待补齐 CSB 路径）
- `app/scenes/battle/` 与 `csb/battle/`
- 敌人头像：`story_stage_info.icon_id → character_performance.icon_id → icon/knight/<icon_id>.png`
- 技能名来自 `app/cfg/skill_info.luac`（4702 条）

## 实施方案
1. 查 `app/scenes/battle/` 中战斗主界面 Lua，确认背景图与 CSB 组合。
2. 用 `csb.html` 渲染战斗层并归档原版截图。
3. 用原版背景 + 角色站位替换当前 CSS 绝对定位，保留战斗自动推进与结算弹窗。
4. 与原版截图对比后打勾。

## 已知差距
- 服务端战斗数值/技能效果不可得，当前为按战力缩放的近似回合制。
- 骨骼动画（`.skel`/`.atlas` 共 71 组）未渲染。
