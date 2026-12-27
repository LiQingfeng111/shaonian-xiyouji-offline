# TODO · 页面级复刻任务板

> 工作方法：**先把主体框架搭好，再一个页面一个页面对比、一个一个慢慢修**。
> 每次开工前先看对应页面任务单，避免重复排查同一问题；每完成一项就在清单里打勾并附截图/证据。

## 进度总览

| 目录 | 页面 | 状态 | 下一步 |
|---|---|---|---|
| [00-framework](00-framework/README.md) | 主体框架 / 数据 / 渲染器 | ✅ 已完成 | 保持 E2E 49/49 |
| [01-login](01-login/README.md) | 登录页 | 🟡 已接入原版 CSB | 与模拟器逐像素对照、补动态 logo/公告层 |
| [02-create-role](02-create-role/README.md) | 创角页 | 🟡 已接入原版 CSB | 对照原版头像/输入/创建按钮位置 |
| [03-main-city](03-main-city/README.md) | 主城 | 🟡 已接入 3 层 CSB | 补顶部动态菜单、主角头像遮罩、活动入口 |
| [04-heroes](04-heroes/README.md) | 神将谱 / 养成 | 🟡 已接入原版主入口 + 图鉴 | 神将阁换 `TeamKnightListLayer`、详情换 `TeamCultivateScene` |
| [05-chapters](05-chapters/README.md) | 主线副本 | 🟡 已接入原版 HUD + 地图坐标 | 地图分块图/BOSS Spine 资源缺失，见任务单 |
| [06-handbook](06-handbook/README.md) | 三界图鉴 | 🟡 已接入原版主框架 + 全量真实图标 | 逐分类与原版模块页目视对照 |
| [07-battle](07-battle/README.md) | 战斗 | 🟡 已按原版站位与贴图实现 | 战斗背景/骨骼动画为热更资源，见任务单 |
| [08-emulator-parity](08-emulator-parity/README.md) | 模拟器逐屏对照 | 🟡 部分完成 | 突破停服 SDK 阻塞后补截图 |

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
