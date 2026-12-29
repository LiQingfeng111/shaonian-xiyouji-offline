# 原版 Lua 直跑路线：从「贴图模拟」改为「原版代码执行」

## 为什么之前复刻不了（真实根因）

不是缺资源、不是缺真机、也不是能力不够。是**主线选错**：

| 过去做法 | 后果 |
|---|---|
| 拿 Android 14 真机静帧当底图，手写 JS / CSS 模拟界面与逻辑 | 一帧像、一动就穿；动态效果全绕开原版代码 |
| 每个页面手写 `Kernel`、手写动画、手写按钮绑定 | 108 个入口 = 108 套手工债，越做越不可维护 |
| 把 `GAPS.md` 里「特效只下发 59 种」当事实 | 实际找错了目录，原版 `extracted/effect/` 有 3192 个完整特效 |

而事实是：**`rea_work/extracted/` 与 `patch_extracted/` 里的 7084 个 `.luac` 全是明文 Lua 源码**，3369 个 CSB、3192 个特效、26 套 Spine、280 张配置表全在手上。
把这些原版代码晾着、自己重写一遍，是最绕远路的做法。

## 已验证的转折点（P0 实测）

在浏览器里启动 Lua 5.3 虚拟机（fengari，506KB，纯 JS），加载原版明文 Lua，**不转译、不改一行业务代码**：

- `framework.functions` → 原版 `class()` 由 Lua VM 直接执行 ✅
- `framework.init` → **65 个原版框架模块全部原样加载通过**，得到 `display` / `transition` / `cc.init` ✅
- `app.const.FunctionConst` → 原版功能常量表原样加载 ✅
- 所有卡点都是标准 cocos2d-x 的 C++ 方法（`cc.Director` / `cc.SpriteFrameCache` / `cc.AnimationCache` / `cc.GLViewImpl` / `cc.SimpleAudioEngine` / `LuaJavaBridge`），按原版报错逐项补桥接桩即可，不涉及业务逻辑重写。

因此正确路线只有一条：**一次做好 C++ 引擎桥接 + 离线数据桩，让 7084 份原版 Lua 自己跑起来**。

## 五阶段计划

### P0 · 原版 Lua 直跑底座（已完成）
- 产物：`vendor/fengari.js`、`runtime/lua-runtime.js`、`tools/lua_runtime_e2e.html`
- 内容：Lua 5.1→5.3 兼容垫片、按模块名从 `/luac/` 加载明文 Lua 的 `package.loaders`、按真实报错补齐的 cocos2d-x 桥接桩
- 验收：`framework.init` 65 模块 0 报错，`class()` / `display` / `FunctionConst` 均为原版代码产出

### P1 · 桥接层补全 + 离线数据与协议桩（已完成）
- 实测结果：`app.global.GlobalVar` 完整初始化（749 原版模块 0 报错）；**369 个入口对应原版 Lua 场景模块 `require` 0 失败**（累计 1471 原版模块依赖闭包）；**原版 `MainCityLayer.new()` 由 `_initUI()` 完整构造成功**，含原版 CSB 节点树（`Panel_con`/`Panel_more`）、`ProjectNode` 外链递归展开、原版 `EffectNode` 帧引擎读取真实 plist/json。
- 新增桥接（全部按真实报错逐项落位，未改一行业务 Lua）：
  - `cjson`（JS JSON 双向转换）、`zlib`/`protobuf`/`lpeg` C 模块桩、`io.open` 内存 VFS、`tolua.*`、`LuaJavaBridge` 设备/版本桩
  - `cc.CSLoader:createNode` 直接加载 `csb_json/` 原版节点树并递归展开 `ProjectNode` 外链 CSB
  - `cc.FileUtils:getStringFromFile` / `getValueMapFromFile` 桥接到 `assets/` 原版资源与 plist frames 解析
  - `cc.Node` 节点树 + `ccui.*` + `cc.Label`/`cc.SpriteLighten`/`sp.SpineCache` 标准 cocos2d-x 方法
  - `runtime/offline-stub.lua`：仅补 `G_PlatformProxy:getLoginServer()` 等服务端/原生返回值
- 入仓：`tools/sync_original_lua.py` 按真实依赖闭包同步 1469 份原版明文 Lua 到 `src_lua/`（33MB，非整包 128MB）
- 验收：`tools/lua_runtime_e2e.html` **8/8**；`node tools/lua_probe.js --scan` **369/369**；`--new app.scenes.mainCity.MainCityLayer` 成功返回 table

### P2 · 原版 Lua 驱动真实 UI 渲染
- 目标：把 `cc.Layer` / `cc.Sprite` / `cc.LabelView` / `cc.Button` / `GUIReader` 桥接到已完成的 `csb-render.js` + `csb-scene.js`
- 动作：原版 `MainCityLayer:ctor()` / `_initUI()` 直接创建并挂载原版 CSB 节点树；`UpdateButtonHelper` 走原版按钮绑定；`PopupAction` / `UpdateAniHelper` / `EffectNode` 走已直译的 `cocos-action-presets.js` / `effect-player.js`
- 验收：主城与 32 屏真机基准逐屏对齐；主城 `ctor` 由原版 Lua 执行而非手写 JS

### P3 · 表现层补齐（动态 / 特效 / Spine）
- 目标：消灭「静帧 + 近似」的最后残留
- 动作：16 种已入仓特效按 `data/csb-lua-effects.js` 全量挂载；26 套原版 Spine（`.skel/.atlas/.png` 共 479 文件）接入 Web Spine 2.1 运行时；`MovingNode`、`PopModNode` 气泡、`UpdateAniHelper` 宝箱入场按原版行号接
- 验收：连续帧截图逐帧不同；32 屏真机基准 + 108 入口分类截图全部入 GitHub

### P4 · 全功能闭环与可维护性
- 目标：删掉自造 `Kernel`，全部功能走原版 Lua + 原版 CFG
- 动作：升级/解锁链走 `FunctionCheck.funcIsOpened` 原版实现；抽卡/商店/任务/战斗/领奖走原版 Lua 逻辑；存档落盘；自动生成映射表与 TODO，不手工维护
- 验收：全量回归（现 18 项 + Lua VM E2E）0 失败；逐按钮点击真实响应

## 铁律（这个计划不再偏离）

1. **原版代码是唯一真相**：任何功能先定位原版 `.luac` / `.csb` / 配置表，再改对应桥接点；禁止另写一套业务逻辑近似。
2. **只改该改的地方**：只补引擎侧缺失的 C++ 方法桩和数据桩，业务 Lua 一字不改。
3. **不确定就上真机**：Android 14 API34 AVD 与 32 张真机基准是最终裁判。
4. **不拿自造物冒充 1:1**：未接的原样登记在 `GAPS.md`，附原版文件与行号。
