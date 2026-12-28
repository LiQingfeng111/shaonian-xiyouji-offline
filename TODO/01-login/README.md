# 01 · 登录页

## 状态
- [x] 原版背景/Logo 经模拟器目视确认
- [x] `login/LoginLayer` 已挂载（23 节点，坐标与原版 CSB 一致）
- [x] 用户名/服务器/开始游戏/协议/17+ 提示均可点击
- [x] 按 `LoginScene.luac` 补齐 `bg_login11` 居中 640×1400、`login_log` scale 1.1/top 50px、版本 `v8.8.01 - 8.8.01`、APP 备案号、出版物号、红字 `beian.miit.gov.cn`（用 `display.height-10-xx` + anchor(0,1) 换算 `bottom`）
- [x] 独立模块 `modules/pages/login.js`，不再在 `csb-scene.js` 里零散补丁
- [x] 补 `LoginAdviceLayer`（健康忠告，按 `LoginScene:_showAdvice` 首次进入 0.5s 淡入 + 1s 停留后自动消失，原版 4 句忠告 + `LangTemplate.login_advice_txt` 资质信息）；动态公告层依赖联网拉取，离线版无内容
- [x] 与模拟器逐像素对照（登录背景 + 健康忠告实机截图已核对；创角后画面阻塞于 08 停服 SDK）
- [x] 补原版登录页 3 个角色真实全身立绘（第 4 个 990004 基础包无立绘，未用错误头像冒充）
- [x] P2 支持 `LoginAdviceLayer` 健康公告层（`ctx.showAdvice`）

## 截图
- `screenshots/original-emulator-login-bg.png`：模拟器实机登录背景 + Logo + 3 位角色
- `screenshots/current-web-login-advice.png`：**首次登录健康忠告 `LoginAdviceLayer`**（原版 4 句 + 资质信息，淡入后自动消失）
- `screenshots/current-web-login-fixed.png`：**2026-12-28 修正后的登录页**（备案文字回到顶部、UI 层在立绘之上、入口可见、立绘不再放大发糊）
- `screenshots/current-web-login-advice-fixed.png`：**2026-12-28 修正后的健康忠告**（白底黑字、原版 CSB 文案与字号）
- `screenshots/current-web-login-cast.png`：旧版登录页（角色立绘盖住 UI、底部备案重叠，历史留存）
- `screenshots/current-web-login.png`：旧版无角色立绘（历史留存）

## 2026-12-28 逐屏自查修复（1:1 关键错误）
1. **备案坐标换算错误**：`LoginScene:_addVersion/_addRecordNumber` 的 `display.height-10-xx` 是 Cocos **顶部**坐标（anchor(0,1)），此前误当 CSS `bottom` 放到屏幕底部，与 `LoginLayer` 的 `label_enter_tip` / `label_enter_tip_0` 严重重叠。已改为顶部 `top: 10/86/106/146px`。
2. **层级错误**：`.csb-layer` 无 z-index，登录角色立绘（z4）与 Logo（z10）盖在 `LoginLayer` 按钮上，导致「开启游戏/用户名/服务器」看不见。已设登录页 `.csb-layer { z-index: 20 }`，`.csb-login-meta { z-index: 30 }`。
3. **画质糊根因**：`assets/images/knight/138101.png` 等是 **250×250** 卡面，此前被拉到 380–460px（1.5–1.8 倍），叠加 `-webkit-optimize-contrast` 邻近采样与整屏 SVG 卷积滤镜。已把立绘宽度收至 300/330px（≤1.25 倍），改 `image-rendering:auto` 并禁用卷积滤镜。
4. **健康忠告自造覆盖**：CSS 把原版白底 `Panel_bg` 改成深色、JS 覆盖了原版四句忠告和「游戏运营许可」文案与字号。已删除全部覆盖，恢复 `LoginAdviceLayer.csb` 原生呈现。
5. 视觉审计 `tools/visual_audit.html`：login 11 → **0**。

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
- [x] P1 按 `LoginConfig.knightImages["1"]` 的 `990001/990002/990003 → ui_character_spine 138001/139001/140001 → character_performance.fullpic` 链路，接入基础包真实全身立绘 `138101.png`（银白男）、`139101.png`（红金男）、`140101.png`（白绿女），与模拟器实机登录画面 3 位角色一一对应；按原版 ZORDER（SPINE=200 < LOGO=400）置于 Logo 下方。第 4 位 `990004` 基础包无全身立绘，`.skel` 加密未解析，保持不画
- [x] P2 支持 `LoginAdviceLayer` 健康公告层（按 `ctx.showAdvice` 挂载）
- [x] E2E 扩展至 84/84（登录 3 位真实全身立绘断言）
