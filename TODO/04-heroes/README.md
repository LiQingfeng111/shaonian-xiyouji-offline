# 04 · 神将谱 / 养成

## 状态
- [x] 全量 260 位独立神将 + 搜索 + 品质筛选 + 升级 + 上下阵可用
- [ ] 定位并拼装原版神将界面 CSB
- [ ] 对照原版神将列表/详情布局
- [ ] 截图归档并逐项打勾

## 截图
- `screenshots/original-csb-KnightsMainLayer.png`：原版神养成入口 CSB
- `screenshots/original-csb-TeamKnightListLayer.png`：原版神将列表面板
- `screenshots/current-web-heroes.png`：当前网页实现（全量数据网格）

## 原版依据
- `app/scenes/knights/KnightsMainLayer.luac` → `knights/KnightsMainLayer.csb`（神将养成/法宝养成/神将护佑入口）
- `app/scenes/knights/KnightsHandbookPanel.luac` → `knights/KnightsHandbookPanel.csb`
- `team/TeamKnightListLayer.csb` + `team/TeamKnightListCell.csb`（列表与单卡）
- 头像链路：`knight_rank_info.res_id → character_performance.icon_id → icon/knight/<icon_id>.png`

## 实施方案（按顺序）
1. 先查 `app/scenes/team/TeamKnightListLayer.luac` 的定位/背景图，确认它在哪个父层下。
2. 用 `CSBScenes` 扩展 `heroes()`：背景 + 顶部标题/资源条 CSB + 原版卡片单元格。
3. 把 260 位神将填入原版滚动列表（分页/虚拟滚动，避免一次建 260×N 个 DOM）。
4. 保留现有升级/上下阵弹窗逻辑，逐步替换为原版详情 CSB。
5. 每完成一步截取 `current-*.png` 与原版对比。

## 已知差距
- 当前是 HTML/CSS 网格，虽然数据 100% 全量，但视觉不是原版。
- 服务端突破/觉醒/资质养成逻辑不可得，仅实现单机等级与上下阵。
