# 更新记录

## 2026-12-27 · 初始化仓库与交接文档
- 建立 `TODO/` 页面级任务板（00 框架 + 01 登录 ~ 08 模拟器对照），归档原版/当前对照截图。
- 新增 `SUMMARY.md`、`docs/REA-findings.md`、`tools/` 脚本归档。
- 推送至私有 GitHub 仓库 `shaonian-xiyouji-offline`。

## 2026-12-27 · 原版 CSB 接入与模拟器核验
- 3369 个 `.csb` 全部解析为 JSON（0 失败）；`csb-render.js` 支持路径级覆盖与事件绑定。
- 新增 `csb-scene.js`，登录/创角/主城三屏接入原版 CSB + 背景 + Logo + 原版文案/随机姓名池。
- E2E 验收 20/20 通过；模拟器确认原版健康忠告与登录背景/Logo。
- 补 `tools/pack_was*.js` 实现 WAS 重打包（XXTEA 加密自检通过）；模拟器后续界面仍受停服 SDK 阻塞。

## 2026-12-27 · 全量数据重做
- 由抽样版升级为全量：730 章、5245 关、260 独立神将、14 类 9382 条图鉴。
- 修正真实头像链路 `res_id → character_performance.icon_id → icon/knight/<icon_id>.png`（0 兜底）。
- 原包 `icon/`、`images/`、`newui/`、`fonts/` 全路径拷入 `assets/`。

## 2026-12-27 · 初版原型
- REA CLI 静态取证；`.was` 容器与 Cocos ARM 变体 XXTEA 解密；提取 32,467/32,468 条资源。
- 搭建可运行离线单机版原型（登录/创角/主城/神将/主线/图鉴/战斗）。
