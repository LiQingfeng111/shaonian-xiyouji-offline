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

### P2 · 原版 Lua 驱动真实 UI 渲染（已完成）
- 实现：`runtime/lua-dom-bridge.js` 把原版 Lua `cc.Node` 树按 Cocos 左下原点与 z-order 实时同步为 640×1138 DOM；迭代队列 + Lua 注册表引用避免 C 栈溢出；DOM 点击直接调用原版 `clickListener` 并同步 `CocosAction` 解释器播放的 `runAction`。
- 引擎桥接全部按真实报错逐项落位，业务 Lua 一字未改：`cc.CSLoader` + `ProjectNode` 外链递归、`cc.LayerColor`、`cc.TableView`、`cc.TextureCache`、`cc.XMLHttpRequest`、`ccui.RichElement*`、`cc.Director:setTimeScale/getNotificationNode`、`cc.Node:getPosition() -> x,y` / `clone` / `convertToWorldSpace` / `getVirtualRendererSize` 等 40+ 标准 Cocos 方法；`runtime/offline-stub.lua` 补服务端 `play_info` 与空活动列表。
- 入仓：`tools/sync_original_lua.py --all` 全量同步 6429 份原版明文 Lua（131MB），消灭依赖闭包遗漏。
- 验收：`tools/lua_p2_e2e.html` 11/11（主城原版按钮 `_openMore` → `cc.EaseBackOut(cc.ScaleTo)` 真实展开）；`tools/lua_all_scenes_e2e.html` **13/13**（主城/阵容/背包/商城/神将/帮派/副本/冒险/任务/活动/图鉴/七日，构造 + `onEnter()` + DOM 渲染全部通过）；`node tools/lua_scenes_probe.js` 253 个原版场景 **248 构造成功 + 2 个 Helper（非场景）+ 3 个热更包内确实缺失的模块**（见 `GAPS.md` #13）；截图 `TODO/1to1-parity/screenshots/lua_*_p2*.png`。

### P3 · 表现层补齐（动态 / 特效 / Spine）（已完成）
- 原版 Spine 2.1.27 运行时：`vendor/spine21.js`（官方 tag 2.1.25）+ `vendor/spine21-binary.js`（官方 `SkeletonBinary.cs` 逐段直译二进制 `.skel` 解析）+ `runtime/spine21-player.js`（官方 `SkinnedMeshAttachment.c:75` 蒙皮顶点计算、原版 `mask` 图集封装头按需剥离、官方 `spine-js` 2.1.25 的 `IkConstraintTimeline` 时长 NaN 与 `FlipX/FlipYTimeline.apply` 漏写 `this.boneIndex` 两处 bug 的最小垫片，不改 vendor 原文件）。
- Lua 桥接：`sp.SpineCache` / `sp.Spine` 由原版 Lua `createSkeleton` 直接创建真实骨骼节点，`runtime/lua-dom-bridge.js` 按 Lua 节点状态挂载 canvas 并实时响应 `setAnimation`/`setTimeScale`/`clearTracks`；同步补齐 4539 处原版 `cc.p*` 向量函数。
- 验收：`tools/spine21_e2e.html` **27/27 PASS**（26/26 原版 `.skel`，setup + 全部动画帧，0 NaN 骨骼）；`tools/lua_spine_e2e.html` **13/13 PASS**（原版 Lua `createSkeleton` → DOM canvas → 连续帧像素变化）；`tools/lua_p2_e2e.html` / `lua_all_scenes_e2e.html` 接入 Spine 后仍全通过。
- 原版 `EffectNode` 帧动画、59 CSB / 116 处 Lua 特效映射、`PopupAction`/`PopupBase` 弹窗与飘字动画见 P2；32 屏真机基准 + 108 入口分类截图已入 GitHub。

### P4 · 全功能闭环与自造 Kernel 清零（已完成）
- 根 `index.html` 切换为纯原版 Lua 应用（`runtime/lua-app.js`），只装配 9 个引擎桥接脚本；自造 Kernel 及其 19 个历史 E2E 整体迁至 `archive/legacy-kernel/`，交付入口零自造业务代码。
- 引擎桥接补齐：`cc.Director` 场景栈（`replaceScene`/`pushScene`/`popScene`/`popToSceneStackLevel` + `onEnter` 树递归）→ DOM 桥接切场重挂；`ccui.Layout/ImageView/Button/Text/TextBMFont/ScrollView/ListView:create` 保留贴图参数与真实内容尺寸；`tools/gen_image_manifest.py` 生成 20772 张原版图片尺寸清单供 `getContentSize()` 精确返回；`cc.Sprite:create` 不再硬编码 640×1138；DOM 桥接按原图自然像素尺寸渲染无显式尺寸贴图。
- 离线数据桩按真机基准对齐：`runtime/offline-stub.lua` 注入 1 级 QA/超级服账号（`_superStatus=1`、真机 8888 万银两 / 88 万元宝 / 战力 3143 / 体力 100 / 精力 30 / 昵称「随心的灵佛」）与 `isLowMachine()=false`；功能开放与封锁全部由原版 `FunctionCheck.funcIsOpened` / `funcIsVisible` 决定（155/727 开放，3 号阵位仍为「2级开启」）。
- 验收：`tools/lua_app_e2e.html` **8/8**（原版应用启动、662 节点 / 196 贴图 / 62 按钮、原版按钮点击 `_openMore`、原版 Director 切场景到 `TeamMainScene`、零 Lua/JS 异常）；`tools/lua_all_scenes_e2e.html` 13/13；`tools/spine21_e2e.html` 27/27；`tools/lua_spine_e2e.html` 13/13；全量回归 0 失败；截图 `TODO/1to1-parity/screenshots/lua_index_p4.png`。

### P5 · 动态表现层与主城真机逐屏对齐（已完成主体，剩余项见 GitHub Issue #1）
- **动态不是贴图**：`cocos-action.js` 补齐逐动作/逐循环起点捕获、Sequence 瞬时动作顺序、Spawn 字段合并、TargetedAction/CallFuncN/JumpBy/TintBy/`cc.p`/`cc.c3b`、tag 与 `actions/stopAction*/getActionByTag`；`runtime/lua-runtime.js` 落地 `tolua.getcfunction` 帧事件、`scheduleUpdate/schedule/scheduleOnce` 与 `Director:scheduleScriptFunc` 真实 ticker、`ActionManager:addAction`；`runtime/lua-dom-bridge.js` 以 `actionOwnsVisual` 保证动作插值不被 Lua 侧旧字段覆盖。验收 `tools/dynamic_anim_e2e.html` **20/20 PASS**（t0/800/1600 共 52/53 节点 transform 持续变化、2 个原版 Spine canvas 逐帧像素变化、EffectNode `_frameIndex` 2→15、22 种缓动与 tag 接口全通）。
- **原版 MainCityScene 装配**：`runtime/lua-app.js` 改为启动原版 `MainCityScene.new()` 而非自造 `cc.Scene + MainCityLayer`，使 `MainCityScene:onEnter()` 的 `regeditWidgets("mainmenu")` 生效，原版 `MainMenuWidget` + `NavigationBotMenuOneYear.csb` 六格底栏导航真实出现。
- **CSB 垂直自适应**：`cc.CSLoader` 节点解析实现原版 Cocos Studio `layoutComponent` 的 `TopEdge`/`BottomEdge`/`BothEdge` 规则（FIXED_WIDTH 下 CSB 设计 960 → 逻辑视口 1138），三行入口、中央建筑与真机基准精确对齐，消除此前的手工坐标补丁。
- **绘制序与增量同步**：修复 Fengari `lua_next` 对数组逆序导致的 DOM 子节点绘制序反转（底栏背景曾盖住按钮）； children 改按 `1..rawlen` 读取并按 `z + 索引` 稳定排序；`syncNode` 增加增量签名与 `setStyle` 写缓存；`syncScene()` / `__orig_dom_root` 消除 `boot()` 直接调用时的 C 栈索引误用。
- **官方热更 UI Spine**：并入 1,144 套热更骨骼（4,067 文件，629 MB），`runtime/spine21-player.js` 按原版 `mask` 封装（`mask + u32 JPEG 长度 + u32 PNG 长度 + JPEG(RGB) + 灰度 PNG(alpha)`）合成真实 RGBA，消除黑块；`sp.SpineCache:isSpineLoaded` 接入 0.47 缓存缩放。按 `project-rules` v2 归入 L1 可重建资源，`.gitignore` 排除，`artifacts-manifest.md` 登记聚合 sha256 与 `tools/sync_hotfix_spine.py` 一键重建。
- **离线数据桩补齐**：`runtime/offline-stub.lua` 按真机协议注入 `S2C_AllKnight` 全字段、`updateFightResource` 空装备位、`weaponSoulId` 空表与真机服务器时间，修复 `TeamMainScene` 切场景 nil 异常。
- 验收：`tools/lua_app_e2e.html` **8/8 PASS**（零 Lua/JS 异常）、`tools/lua_all_scenes_e2e.html` **13/13 PASS**、截图 `TODO/1to1-parity/screenshots/p5_maincity_api34_parity.png` 与 `p5_maincity_bottom_nav.png`。剩余右侧竖排顶部按钮重叠、顶栏头像偏移与主角 Spine 姿态差异如实登记于 `GAPS.md` #14 与 GitHub Issue #1。

### P13 · 主城逻辑级 1:1：协议入口 -> 数据类 -> 事件 -> 界面（已完成）
- **原则**：离线桩只模拟「服务端回包」——调用原版协议处理函数写数据时用的同一个数据入口方法并按协议字段传参，需要驱动全局单例时按原版顺序派发事件；不再直写数据类内部字段。所有界面数字/文字/红点/显隐由原版代码算出（业务 Lua 一字未改）。
- **改动**：`runtime/offline-stub.lua` 重写 —— `G_ServerTime:setTime`（S2C_GetServerTime）、`userData:setServerSuperStatus(1)`（S2C_GetServerSuperStatus）、`vipData:setVipData{level=25,exp=0}`（S2C_GetVip -> 顶栏 SVIP5）、`userData:setBaseData(user)` + `rechargeData:setTinyRechargeCount` + `EVENT_RECV_ROLE_INFO`（S2C_GetUser -> 顶栏名字/等级/体力/精力/元宝/银两/战力/经验条 + `RecoverManager:reset()`）、`anniversaryActivityData:initData{...version=101}`（S2C_GetAnniversaryInfo -> 「福利月」）、`threeSaintsData:initData`、`expandRedPacketData:setBuyState/setAwardType` + `EVENT_EXPAND_RED_PACKET_GET_INFO`、`activityData.custom:setActivityList` + `exclusivePackageData:refreshData()` + `EVENT_CUSTOM_ACTIVITY_INFO`、`rechargeData:setServerData/setHasRecharged/setHasGotRechargeAwards` + `monthCardData:setMonthCardServerData` + `EVENT_RECHARGE_GET_INFO`、`ThousandFreeShippingData` 按 `_recvThousandFreeShippingInfo` 结构 + 3 个事件、`unlimitedAwardsData:setData` 两次回包（先当日可领=2 建入口、0.05s 后当日已领=3 并只调 `_checkBtnsRedPoint({FUNC_ACTIVITY_UNLIMITED_REWARD})`）。
- **逻辑链跑出的真实修复**：福利月入口文案由 `AnniversaryActivityData:getActivityName()` 取 `anniversary_version_info[version]`，`version=1` 会显示「五月狂欢」；按协议下发 `version=101` 后与真机基准「福利月」一致。
- **验收**：新增 `tools/lua_logic_e2e.html` **27/27 PASS**（顶栏每个值 == 原版方法期望值；16 格 TOPMENU 可见且红点逐项 == `RedPointHelper.isValueReach`；VIP/体力/首充红点/充值红点/膨胀红包显隐改原版入口 + 派发原版事件后 DOM 跟随）；`lua_p2_e2e` fails=0、`lua_all_scenes_e2e` 13/13、`lua_spine_e2e` fails=0；核心回归 `e2e_csb 232/232`、`lua_runtime_e2e`、`lua_app_e2e`、`spine21_e2e`、`dynamic_anim_e2e` 全部 `fails=0`。
- **文档**：`TODO/03-main-city/LOGIC-MAP.md`（界面元素 -> 数据类方法 -> 协议入口 -> 刷新事件 -> 桩回包，含无限抽「可见无红点」、福利月 version、月卡与充值红点等原版特殊态说明与其他场景归位进度）；并排图 `TODO/1to1-parity/screenshots/p13_maincity_api34_sidebyside.png`。

## 铁律（这个计划不再偏离）

1. **原版代码是唯一真相**：任何功能先定位原版 `.luac` / `.csb` / 配置表，再改对应桥接点；禁止另写一套业务逻辑近似。
2. **只改该改的地方**：只补引擎侧缺失的 C++ 方法桩和数据桩，业务 Lua 一字不改。
3. **不确定就上真机**：Android 14 API34 AVD 与 32 张真机基准是最终裁判。
4. **不拿自造物冒充 1:1**：未接的原样登记在 `GAPS.md`，附原版文件与行号。
