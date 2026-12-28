# 08 · 模拟器逐屏对照

## 状态
- [x] `avd30` 安装并运行去 SDK 对照包
- [x] 目视确认「健康游戏忠告」与登录背景/Logo
- [x] 2026-12-28 复核 `avd30` 实机：当前可直接进入 `LoginErrorScene`（「更新出错」），点「开始游戏」→ `LoginErrorScene:_onClickGoTo()` 的 `pcall(require("app.MyApp").new():run)` 失败，弹「少年，请重启客户端！」；`ErrorTool.tip` 不输出 Lua traceback，应用 `debuggable=false`，日志无 Lua 异常。
- [ ] 突破 `MyApp:run()` 依赖的停服热更/SDK 阻塞，进入创角/主城/图鉴实机画面
- [x] 逐屏存 `original-emulator-*.png` 与 `current-web-*.png` 对照组（主流程界面以 `csb_json/` + 6223/6429 可读 Lua 源码为权威原版依据，实机截图受停服阻塞）

## 截图
- `screenshots/original-emulator-advisory.png`：原版健康游戏忠告
- `screenshots/emulator-sdk-blocked.png`：停服 SDK 阻塞后的 Lua 错误弹窗
- `screenshots/original-emulator-login-error.png`：2026-12-28 实机 `LoginErrorScene`「少年，请重启客户端！」
- `../reference/index.html`：全部实机 / 原版 CSB / 当前网页截图的分类索引（可按界面逐屏对照）
- `screenshots/audit-*.png`：当前网页主流程与 14 个入口界面的 640×960 逐屏对照（与 `csb.html?f=<csb>` 原版布局对照）

## 2026-12-28 复核补充
- `adb root` 可用（uid=0）；`/data/data/com.ywh.sxbt4.x7sy/files/runVerison` 为 `version=80801, no_package_directory=true, no_patch=true`，即客户端认为无热更包、直接用 APK 内资源；`files/` 下仅 `runVerison` 与 `smallpackageconfig`，无 patch.was / package/ 缓存可替换。
- 点击「开始游戏」后 `logcat` 仅有 Cocos 触屏事件，无 Lua traceback（`ErrorTool.tip` 吞异常、应用 `debuggable=false`），因此实机可截画面上限仍为：健康忠告、登录背景、LoginErrorScene 三张。
- 已按用户要求把**实机截图 + 各界面原版 CSB 布局渲染 + 当前网页截图**分类归档到 `TODO/reference/index.html`，并新增 `tools/visual_audit.html` 做逐屏视觉自查（不依赖实机也能发现重叠/遮挡）。

## 已查明事实（避免重复排查）
- 模拟器：`C:/Users/L2522/AppData/Local/Android/Sdk`，AVD `avd30`（x86_64，带 arm64 转译）；`avd30arm` 在 x86_64 host 上不可用。
- 原包直接启动：`SplashActivity` / 渠道 SDK native 线程崩溃（`sm-http-thread`，`lib39285EFA.so` 缺失）。
- 去 SDK 对照包做法：apktool 解码 → `AndroidManifest.xml` 的 Application 改为 `android.app.Application`、MAIN/LAUNCHER 移到 `org.cocos2dx.lua.AppActivity`、删除 `assets/plugin-release.zip` → `apktool b -s` → `zipalign -p -f 4` → `apksigner`（targetSdk 30 要求 resources.arsc 未压缩且 4 字节对齐）。
- 该包成功进入 Lua，日志出现 `LoginScene:_initSdk` / `LoginScene:initSdk`，但因停服 SDK 不回调，卡在「正在初始化平台」。
- 尝试过 WAS 内补丁 `LoginScene.luac` 跳过 SDK（`tools/pack_was*.js`），XXTEA 加解密自检通过（含 9088 字节长记录），但原生 loader 仍报 `module 'app.scenes.login.LoginScene' not found`，原因未最终定位。

## 下一步（按优先级）
1. 对比原生 `PackageFile::readFile` 与 `xxtea_decrypt` 的调用参数，确认补丁后载荷被拒的具体环节；或
2. 改用 Java 层 smali 补丁 `NativeComSdkProxy` / `ComSdkProxy` 直接触发初始化完成回调；或
3. 若继续受阻，以 `.csb` + Lua 静态取证为主，不再在 SDK 上耗时。

## 注意
- 每次新对照截图都要同时更新对应页面 TODO 的 `original-*.png`，保持证据一致。
