# 08 · 模拟器逐屏对照

## 状态
- [x] `avd30` 安装并运行去 SDK 对照包
- [x] 目视确认「健康游戏忠告」与登录背景/Logo
- [ ] 突破停服渠道 SDK 初始化阻塞，进入创角/主城/图鉴实机画面
- [ ] 逐屏存 `original-emulator-*.png` 与 `current-web-*.png` 对照组

## 截图
- `screenshots/original-emulator-advisory.png`：原版健康游戏忠告
- `screenshots/emulator-sdk-blocked.png`：停服 SDK 阻塞后的 Lua 错误弹窗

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
