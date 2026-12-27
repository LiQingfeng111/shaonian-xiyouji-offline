# 01 · 登录页

## 状态
- [x] 原版背景/Logo 经模拟器目视确认
- [x] `login/LoginLayer` 已挂载（23 节点，坐标与原版 CSB 一致）
- [x] 用户名/服务器/开始游戏/协议/17+ 提示均可点击
- [ ] 与模拟器逐像素对照（字号、阴影、动态特效）
- [ ] 补 `LoginAdviceLayer`（健康忠告）与动态公告层
- [ ] 补原版登录页角色立绘/特效（`effect_login_bg`）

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
