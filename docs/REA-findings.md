# REA 技术取证结论

## 1. APK 身份
| 项 | 值 |
|---|---|
| 包名 | `com.ywh.sxbt4.x7sy` |
| 版本 | 8.8.01（version_code 32795） |
| 启动 Activity | `com.mle.splash.SplashActivity` → `org.cocos2dx.lua.AppActivity` |
| 原 Application | `com.supersdk.openapi.SuperSdkApplication` |
| `android.app.lib_name` | `cocos2dlua` |
| 引擎 | Cocos2d-x Lua + LuaJIT 2.1.0-beta3 |
| 类 / 资源数 | 7407 / 2472 |
| 关键资源 | `assets/package.was` 531,146,113 B；`assets/plugin-release.zip` 146.8 MB；`lib/arm64-v8a/libcocos2dlua.so` 16.98 MB |

## 2. WAS 容器与 XXTEA
- `package.was` 共 32,468 条记录；全局头 `0x20` 字节，每条 `0x20` 元数据：
  - `+0x00` 绝对偏移（原生 `PackageFile::initialize` 会校验其是否等于当前文件位置）
  - `+0x04` dataLen、`+0x08` unpackedLen、`+0x0c` compressFlag、`+0x10` encryptFlag、`+0x14` reserved、`+0x18` recSize、`+0x1c` nameLen
  - 随后 NUL 结尾文件名（`nameLen + 1` 字节）与 `dataLen` 字节载荷
- 载荷格式：`4 字节 unpackedLen` + `xxtea_encrypt(zlib_deflate(content))`
- 密钥来自 `FileStorage::setXXTEAKey @ 0xa085e4` 的 UUID `27efb289-bc7f-3636-ae74-e747b1bea17c`，取前 16 字节 `27efb289-bc7f-36`
- Cocos ARM 变体 XXTEA 核心 `@ 0x660de8`：末轮 key 索引 `(sum >> 2) & 3`，不是标准 XXTEA 的 `p ^ (n - 1)`；`rounds = 6 + floor(52 / n)`
- 提取结果：32,467 成功 / 1 失败（文件名含控制字符导致 `ENOENT`），总计 726,736,853 字节：luac 6428、json 3825、png 15817、csb 3369、plist 2553、jpg 302、skel/atlas 各 71、fnt 23、ttf 1、proto 1

## 3. 配置表与资源链路
- `app/cfg/*.luac` 共 965 个配置模块，实际为明文 Lua 表
- 真实神将头像链路（**唯一正确**）：
  `knight_rank_info[knight_id, rank].res_id` → `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`
- 关卡 BOSS 头像：`story_stage_info.icon_id` → 同一 `character_performance` 映射
- 神将图鉴去重：`knight_info` 508 条含同名多品质形态，独立名称 260 个；按 `is_show_tujian` 优先、资质/品质优先保留
- 随机姓名：`rand2_surname_info`（115 姓）+ `rand3_name_info`（男/女各 1669 名）

## 4. CSB 布局（Cocos Studio 2.1 / FlatBuffers）
- Schema：`CSParseBinary.fbs`（根表 `CSParseBinary` → `NodeTree` → `Options`）
- vtable 解析：`vtable = table - int32(table)`，字段偏移 `vtable + 4 + 2 * field_index`
- `Options.data` 是泛型表，必须按 `NodeTree.classname` 映射到具体 options 表：
  `SingleNode` → `SingleNodeOptions`（**不是** `WidgetOptions`）、`ImageView` → `ImageViewOptions` 等
- 坐标换算：Cocos 左下原点 Y 向上 → CSS `left = x - ax * W`，`bottom = y - ay * H`；子节点容器 `width:0;height:0;overflow:visible` 避免父高度叠加
- 无根尺寸的 CSB（如 `TopRoleInfo`、`BottomButtonLast`）由 Lua 用 `setPosition` 定位，渲染时必须补 `offsetY`

## 5. 模拟器对照
- Android SDK：`C:/Users/L2522/AppData/Local/Android/Sdk`；可用 AVD `avd30`（x86_64 + arm64 转译）；`avd30arm` 在 x86_64 host 上不被 QEMU2 支持
- 原包安装后渠道 SDK native 线程崩溃（`sm-http-thread`，`lib39285EFA.so` 缺失）
- 去 SDK 对照包：apktool 改 manifest（Application → `android.app.Application`，MAIN/LAUNCHER → `AppActivity`）、删除 `plugin-release.zip` → `apktool b -s` → `zipalign -p -f 4` → `apksigner`（targetSdk 30 要求 `resources.arsc` 未压缩且 4 字节对齐）
- 确认画面：健康游戏忠告、登录背景 `newui/background/bg_login11.jpg`、Logo `newui/login/login_log.png`（scale 1.1）
- 后续界面被停服 SDK 初始化阻塞；WAS 补丁尝试见 `TODO/08-emulator-parity/README.md`
