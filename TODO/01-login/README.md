# 01 · 登录页

## 状态
- [x] 原版背景/Logo 经模拟器目视确认
- [x] `login/LoginLayer` 已挂载（23 节点，坐标与原版 CSB 一致）
- [x] 用户名/服务器/开始游戏/协议/17+ 提示均可点击
- [x] 按 `LoginScene.luac` 补齐 `bg_login11` 居中 640×1400、`login_log` scale 1.1/top 50px、版本 `v8.8.01 - 8.8.01`、APP 备案号、出版物号、红字 `beian.miit.gov.cn`（用 `display.height-10-xx` + anchor(0,1) 换算 `bottom`）
- [x] 独立模块 `modules/pages/login.js`，不再在 `csb-scene.js` 里零散补丁
- [ ] 与模拟器逐像素对照（字号、阴影、动态特效）
- [ ] 补 `LoginAdviceLayer`（健康忠告，框架已支持 `ctx.showAdvice`）与动态公告层
- [ ] 补原版登录页 4 个角色立绘/特效（`LoginConfig.knightImages["1"]`，id 990004/990001/990002/990003，`spine/138001|139001|140001|990004.skel` 为加密资源，未用错误头像冒充）

## 截图
- `screenshots/original-emulator-login-bg.png`：模拟器实机登录背景 + Logo
- `screenshots/current-web-login.png`：当前网页实现

## 原版依据
- `csb_json/login/LoginLayer.json`
- `app/scenes/login/LoginScene.luac`：`bg_login11` + `G_Url:getUIUrl("login","login_log")`（scale 1.1，`myoffy=50`）
- `app/scenes/login/LoginLayer.luac`：`Button_enter`、`btn_user`、`btn_server`、`label_agree`、`label_agree_privacy`
- `assets/newui/background/bg_login11.jpg`（640×1400）、`assets/newui/login/login_log.png`（244×188）

## 实施方案
1. 保持 `CSBScenes.login()` 的背景 + Logo + CSB 三层结构。
2. 对照模拟器截图逐项核对 `Layer/Button_enter`、`Layer/btn_user/label_user`、协议文字位置。
3. 需要时叠加 `login/LoginAdviceLayer` 与 `ProjectNode_notice` 子 CSB。
4. 完成后更新本页截图并勾选。

## 已知差距
- `ProjectNode_notice` 子 CSB 已加载，但公告内容是联网拉取的，离线版留空。
- 原版登录特效为 Cocos 粒子/骨骼动画，当前未渲染。

## 原版呈现方式取证（2026-12-27 续）
- 对照截图：`screenshots/original-presentation-login.png`（左侧：原版 `bg_login11` + `login_log` + `LoginLayer.csb`；右侧：4 个登录角色真实 atlas PNG + 配置链路）
- 已查清：登录 4 个角色 `.skel/.atlas/.png` **确实在基础包 `spine/` 中**（138001 / 139001 / 140001 / 990004 各含 `_back`/`_fore` 分层），并非热更缺失；此前误判为「全都没了」。
- [ ] P1 解析 4 个加密 `.skel`（或按 `.atlas` 提取首帧）渲染登录角色，按 `LoginConfig.knightImages["1"]` 放在 `pos(320, 750) scale 2`
- [ ] P2 接入 `LoginAdviceLayer` 健康公告层
