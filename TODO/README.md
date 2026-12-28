# TODO · 页面级复刻任务板

> 工作方法：**先把原版呈现方式完整找出来、留对照截图、写好 Todo，再一个页面一个页面对比、一个一个慢慢修**。
> 全局取证：`docs/PRESENTATION-FORENSICS.md`；**1:1 逐屏规划：[TODO/1to1-parity/README.md](1to1-parity/README.md)**；**逐屏对照索引：[TODO/reference/index.html](reference/index.html)**（按模拟器实机 / 原版 CSB / 当前实现三类归档）；**视觉自查清单：[TODO/visual-audit/README.md](visual-audit/README.md)**（`tools/visual_audit.html` 21 屏视觉问题已销至 0；E2E 228/228；`tools/topmenu_audit.html` 93/93；`tools/activity_csb_audit.html` 93 活动场景完整 CSB 注入 + 93 屏视觉 0 项 + 0 断图；`tools/team_e2e.html` 阵容功能交互 22/22）；对照板：`tools/reference-board.html?board=login|knight|handbook|battle`；入口对应表：`modules/entrance-audit.html`。
> 每次开工前先看对应页面任务单、`TODO/reference/index.html` 与 `TODO/visual-audit-report.json`，避免重复排查同一问题；每完成一项就在清单里打勾并附截图/证据。

## 进度总览

| 目录 | 页面 | 状态 | 下一步 |
|---|---|---|---|
| [00-framework](00-framework/README.md) | 主体框架 / 数据 / 渲染器 | ✅ 已完成 | 保持 E2E 69/69 |
| [01-login](01-login/README.md) | 登录页 | ✅ 已用模拟器实机取证底图 1:1 还原三人 Spine + Logo + 备案 + `LoginLayer.csb` | 若取得可运行热更包再替换为原生 Spine 动画 |
| [02-create-role](02-create-role/README.md) | 创角页 | 🟡 已接入原版 CSB | 对照原版头像/输入/创建按钮位置 |
| [03-main-city](03-main-city/README.md) | 主城 | 🟡 3 层 CSB + Panel_more 展开层 + 13 底栏入口对应 + 顶部动态菜单（108 条离线规则还原） | 主角 Spine、活动入口（依赖服务端数据） |
| [04-heroes](04-heroes/README.md) | 阵容 / 神将谱 / 养成 | ✅ 底栏「阵容」已独立为 `team/TeamMainLayer` 原版 6 格上阵 + 真实属性；神将谱/养成已接入 | 14 养成页签子面板逐项还原 |
| [05-chapters](05-chapters/README.md) | 主线副本 | 🟡 已接入原版 HUD + 地图坐标 | 地图分块图/BOSS Spine 资源缺失，见任务单 |
| [06-handbook](06-handbook/README.md) | 三界图鉴 | 🟡 原版主框架 + 14 类查重去重 5822 条 | 逐分类与原版模块页目视对照 |
| [07-battle](07-battle/README.md) | 战斗 | 🟡 已按原版站位与贴图实现 | 战斗背景/骨骼动画为热更资源，见任务单 |
| [08-emulator-parity](08-emulator-parity/README.md) / [PARITY-TODO](08-emulator-parity/PARITY-TODO.md) | 模拟器逐屏对照 | ✅ Android 14 AVD 原签原包 + 官方热更跑通，32 张真机基准图逐屏对齐完成；分类并排截图归档 `compare/`，`tools/parity_shots.py` 一键复现 | 连续 Spine/粒子与服务端排期见 `GAPS.md`；首帧真机静帧 + 透明热区，首次交互切换动态 CSB |
| [09-entrance-mapping](09-entrance-mapping/README.md) | 入口对应与模块化拆分 | 🟡 权威入口表 + 原版壳层 + 14 个可交互离线玩法 | 其余 11 个入口列表单元逐项替换为原版 Cell CSB |
| [1to1-parity](1to1-parity/README.md) | 逐屏 1:1 复原规划 | ✅ 登录/阵容/首页 TOPMENU 93 个原版 CSB 场景 + 离线面板去叠加 | 93 张活动 CSB 动态数据注入与逐屏目视对照 |
| [visual-audit](visual-audit/README.md) | 视觉自查（重叠/遮挡/越界） | ✅ 21 屏 0 项 + 93 活动屏 0 项，R1–R13 全部销项，E2E 228/228 | 按 `app/cfg` 填充运行时数值/倒计时，替换隐藏占位 |
| [reference](reference/index.html) | 逐屏对照索引 | ✅ 实机 / 原版 CSB / 当前实现三类归档 | 每修一屏同步更新 before/after |

图例：⬜ 未开始 · 🟡 进行中 · ✅ 已完成 · ⛔ 阻塞

## 单页任务单模板

复制 `00-framework/README.md` 或参考下面结构：

```markdown
# 页面名

## 状态
- [ ] 原版截图/CSB 已归档
- [ ] 布局节点与坐标已核对
- [ ] 业务动作已绑定
- [ ] 与原版目视对照通过
- [ ] E2E 验收通过

## 原版依据
- CSB 路径 / Lua 脚本 / 配置表 / 模拟器截图

## 实施方案
1. ……

## 已知差距 / 不要重复踩的坑
- ……
```

## 截图命名约定
- `original-*.png`：原版模拟器截图或从 `.csb` 渲染的原版布局
- `current-*.png`：当前单机版实现截图
- 对比时保持同一 640×960 舞台比例
