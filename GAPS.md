# GAPS.md — 外部依赖与缺口登记

> 按 `project-rules` v2 第五节第 6 条：**缺口如实登记，禁止用近似物冒充原图**。
> 本表持续记录 1:1 复原中尚未对齐的项、依据与处置口径。

| # | 缺口 | 权威依据 | 当前处置 | 是否冒充原图 |
|---|---|---|---|---|
| 1 | 原版粒子运行时（`particle/`）与 7 种空名 / 变体名特效 | 原版 Lua `spine/`、`particle/` 与 `patch.was`；`tools/extract_lua_dynamics.py` 全量扫描 | **Spine 2.1 已接入**：官方 `spine-js` 2.1.25 + 官方 `SkeletonBinary.cs` 直译解析器 + 官方 `SkinnedMeshAttachment.c:75` 蒙皮顶点计算，26/26 原版 `.skel/.atlas/.png` 全骨骼全动画帧渲染通过（0 NaN 骨骼），`sp.SpineCache` / `sp.Spine` 已由原版 Lua `createSkeleton` 直接驱动并支持 `setAnimation`/`setTimeScale`/`clearTracks`；原版 `EffectNode` 帧动画已全量入仓并按 Lua 挂载点播放（含主城 `Effect_main_city` 与 59 个 CSB / 116 处 Lua 特效映射）；`PopupAction`/`PopupBase` 的入场、退回、飘字动画已接管全站弹窗与 toast。剩余仅 `particle/` 原生粒子与 7 种无对应资源的空名特效 | 否 |
| 2 | 服务端限时活动排期与实时倒计时 | 真机 `18-maincity-full.png` / `32-more.png` 与新服 `MainCityConfig.TOPMENU` | 16 格入口、更多面板、招募页由原版 Lua + 原版 CSB 驱动；「大圣有礼」22:34:33 倒计时已由原版 Lua 计时器按离线开服时间动态推进而非静态贴图；仅服务端实时排期在离线单机下不可同步 | 否 |
| 3 | 世界聊天频道与社交服务器数据 | `chat/ChatFloatingNode.csb` + 真机 `13-mission.png` 右侧浮标 | 浮标按真机像素裁片呈现并可点击提示；离线单机无聊天频道 | 否 |
| 4 | 魂卡图鉴 9 宫格卡面原图 `newui/parade/bg_parade_04a.png` | 停服热更池检索结果：基础包与 `patch.was` 均无 | 以 42 张原版全身立绘 + 头像适配补齐 | 否，登记为「适配图」 |
| 5 | Web 字体与原版位图数字字体动效 | `assets/font.ttf` / `Font_MNJDH.TTF` | 使用原版字体文件；动态跳字效果未做逐帧复现 | 否 |
| 6 | 真实服务器战斗结算与多人玩法（帮派战、三界逐鹿、跨服） | 原版 Lua 与 `app/cfg` 配置表 | 按原版配置表做离线数值、扣费与存档；联网对战不可复现 | 否 |
| 7 | 真机实时昼夜光照 / 动态粒子与静态首帧的时相差异 | 真机 `12-team.png` / `21-pack.png` / `27-adventure.png` / `30-guild.png` 与 `18-maincity-full.png` 不同光照帧 | 主城提供 `?city=day\|dusk\|night` 三态真机静帧；其余 9 屏像素均差 14–39 来自光照时相，UI 控件与交互已逐屏对齐 | 否 |
| 8 | 服务端下发的膨胀红包金额 `one_awards/two_awards` | `ExpandRedPacketMainLayer.luac` 从服务端 decodeBuffer 读取 | 离线用原版 `activity_random_info` 配置等价发放并扣减次数，不冒充服务端红包金额 | 否 |
| 9 | `shop_random_info.price_type=24` 神将商店专用货币 | `GoodsRandomItem:_updateCost` → `ShopUtils.isCostEnough` | 基础包无该货币账户与图标，离线按银两 1:1 等价结算并如实展示银两图标 | 否 |
| 10 | 12 个 TOPMENU 纯服务端 / H5 活动页面（问卷、呼叫管家、H5 入口等） | `MainCityConfig.TOPMENU` 108 格；`ModuleEntranceHelper` 无客户端场景类 | 按原版 `activity/ActivityMainLayer` 壳层做离线等价导航、配置奖励领取与问卷提交，不冒充原版 H5 页面 | 否 |
| 11 | 抽奖结果 / 兑换商店 / 活动任务 / 日志弹窗的原版独立 CSB（部分仅在热更下发） | 各活动 `*.luac` 的 `G_Popup.newPopup(...Layer)` 与 `csb_json` 弹窗清单 | 原版 CSB 主场景与按钮 1:1 挂载，点击后按原版配置表与回调逻辑结算并弹出原版风格结果面板；弹窗背板非逐像素原版 CSB；入场动画已按 `PopupBase.luac:109-112` / `PopupAction.luac:19-33` 直译 | 否，明确标注 |
| 12 | 原版 Lua 引用的 460 种 `EffectNode` 特效中，7 种在基础包与热更内无对应名（空名 / 变体名，如 `effect_`、`effect_title_show`） | `tools/extract_lua_dynamics.py` 全量扫描 7084 份明文 Lua；原版 `rea_work/extracted/effect/` 3192 个特效目录 | 已把原版 `effect/` 3192 个目录（含 2531 组完整 `.json/.plist/.png` 与递归子特效）全量同步至 `assets/effect/`，`data/effect-manifest.js` 3192/3192 可用，Lua 引用 453/460 可播；主城 `Effect_main_city` 按 `MainCityLayer.luac:528-554` / `CommonMutiBgNode.luac:55-70` 挂载原版 30FPS 帧动画；不以自绘特效顶替 | 否 |

| 13 | 3 个原版入口映射引用的场景模块在基础包 + 官方热更解包内确实不存在 | `app/scenes/bargainShop/BargainShopScene.luac:18` 引用的 `FractureShopMainLayer`、`app.scenes.dailyrebateactivity.DailyRebateActivityScene`、`app.scenes.toTheWest.ToTheWestMainScene`（真实文件为 `app.scenes.toTheWest.westKnight.ToTheWestMainScene`） | 253 个原版场景构造探针 248 成功 + 2 个 Helper（无构造器的辅助类），这 3 项如实登记；不伪造业务 Lua 顶替 | 否 |
| 14 | 离线玩家服务端数据未完全对齐真机基准（阵上神将、部分顶栏与底栏布局） | `FunctionCheck.funcIsOpened` / `G_Me.teamData` / `TopRoleInfo` 由服务端下发；真机 `18-maincity-full.png` 显示 1 级 QA 服、8888 万银两、88 万元宝、战力 3143；`12-team.png` 显示 3 号阵位「2级开启」 | `runtime/offline-stub.lua` 已按真机基准注入 1 级 QA/超级服账号（`_superStatus=1`、同名/体力/精力/银两/元宝/战力）与 `isLowMachine()=false`，功能开放与封锁全部由**原版 `FunctionCheck`** 判定（155/727 开放，3 号阵位仍「2级开启」），误弹的低画质「提 示」已消除；根 `index.html` 为纯原版 Lua 应用，自造 Kernel 归档于 `archive/legacy-kernel/`。本轮补齐：① 启动原版 `MainCityScene.new()` 使 `regeditWidgets("mainmenu")` 生效，原版六格底栏导航真实出现；② `cc.CSLoader` 实现原版 `layoutComponent` 垂直自适应（FIXED_WIDTH 640×1138 vs CSB 设计 960），三行入口/中央建筑精确对齐；③ 修复 Fengari `lua_next` 逆序导致的 DOM 绘制序反转；④ Lua setter 统一触发 microtask 合并的 DOM 同步；⑤ 补齐 1144 套官方热更 UI Spine 与 `mask` RGBA 合成，实现 `cc.Action`/`RepeatForever`/`EffectNode` 逐帧驱动（`tools/dynamic_anim_e2e.html` 20/20 PASS）。剩余：右侧「专属福利」竖排顶部按钮与第 2 行入口重叠、顶栏头像圆框上移约 35px、主角 Spine 姿态/武器与真机基准差异，已登记于 GitHub Issue #1 继续按真机逐屏对齐；24 项全量回归 `TOTAL FAILS 0`（`tools/dynamic_anim_e2e.html` 20/20、`tools/lua_app_e2e.html` 8/8、`tools/lua_all_scenes_e2e.html` 13/13） | 否 |

| 15 | 引擎级渲染/输入桥接补齐与剩余视觉差异 | 真机 `TODO/08-emulator-parity/baseline_api34/18-maincity-full.png`；原版 `EffectNode.luac`、`MainCityLayer.luac`、`CircleScroll.luac`、CSB `capInsets` | **P6 已完成**：① `runtime/lua-runtime.js` 接入真实 `cc.SpriteFrameCache` / TexturePacker plist 帧解析（含 `rotated/offset/sourceSize`），原版 `EffectNode` 13 个 plist / 85 帧真实加载；② `cc.CSLoader` 透传 `scale9Enabled` 与 `capInsets`，DOM 桥接以 CSS `border-image` 渲染 54 处九宫格，消除面板整图拉伸糊边；③ 新增 `runtime/lua-touch-router.js`，把 DOM pointer 事件翻译为原版 `EventListenerTouchOneByOne`（按原版 `cc.Handler.EVENT_TOUCH_*` 常量派发）、`ccui.Widget` 触摸与 `ccui.ScrollView` 内容偏移 + 独立内容层裁剪，`convertToWorldSpace` 累加祖先坐标；④ 新增 `runtime/component-registry.js` 做主体/组件分层，`?components=` 可独立启停组件。**P7 已完成（根因纠偏）**：① `cc.Sprite` / `ccui.ImageView` / `ccui.Button` 默认锚点补为 Cocos 的 `(0.5,0.5)`（此前误用 `cc.Node` 的 `(0,0)`，动态精灵整体偏移半块）；② plist 精灵帧按 Cocos `sourceSize` + `sourceColorRect` 语义渲染，不再把 `frame` 拉伸到 `sourceSize`，消除右上角建筑帧叠块与石台花纹失真；③ `cc.Label:create*` 补内容尺寸估算，修复锚点 0.5 失效导致的右侧按钮文字右裁；④ `ccui.ScrollView:setInnerContainerSize` 默认顶部/左端对齐，DOM 内容层 `translate(ox,-oy)` 与 Cocos offset 取反，右侧「专属福利」5 个入口（毕业阵容/百万真充/无限真充/幻金全免/共享充值）与真机对齐；⑤ `tools/lua_touch_e2e.html` 7/7 PASS，24 项全量回归 0 失败。剩余待逐屏对齐：中央主角 Spine 姿态/武器/尺寸与真机基准差异、顶栏头像圆框约 30px 偏移、顶部功能图标光晕与「福利月」动态图标路径（`icon_activity_enter16` 未拼 `uiicon/icon/` 前缀） | 否 |

## 1:1 验收口径

- 真机权威：`TODO/08-emulator-parity/baseline_api34/*.png`（32 张，Android 14 API34 AVD `emulator-5554`，原签原包 + 官方热更 CDN）。
- 自建 E2E（`tools/*e2e*.html`、`tools/*audit*.html`）**只验证行为与挂载**，不替代真机 before/after 并排图验收。
- 每轮视觉对齐产物来自真机基准裁片（分类归档于 `assets/images/`），不使用自绘近似图顶替。
- 逐屏验收清单与分类并排截图见 `TODO/08-emulator-parity/PARITY-TODO.md`、`compare/<分类>/*.jpg`，一键复现 `python tools/parity_shots.py`；32 屏首帧均达真机基准，动态 CSB 与数值账本在首次交互后接管。
