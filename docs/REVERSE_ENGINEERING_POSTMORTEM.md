# 《少年西游记》REA 复原复盘：踩过的坑、为什么没做到 1:1、下次应该怎么做

> 记录时间：2026-12-28。基于本项目全过程日志（`CHANGELOG.md`、`SUMMARY.md`、`.workbuddy/memory/2026-12-28.md`）与 2026-12-28 晚对模拟器/APK 的实测取证整理。
> 目标读者：下一次做同类手游逆向、客户端复原的人（包括我自己）。

---

## 0. 一句话结论

**做不好不是某个技术点没攻克，而是顺序错了：在没有任何实机基准的前提下，用「CSB 节点结构像」冒充「1:1」，用「自己写的 E2E 全绿」冒充「验收通过」。**

技术层面的工作量是真实存在的（6429 个 `.luac`、3369 个 CSB、8933 张基础包贴图、13 套功能 E2E 全绿），但**这些全是从静态文件推出来的近似**，从未和真机画面对照过。按 1:1 的标准，用户说「没一个对的」是成立的。

---

## 1. 项目取证规模（已查明，勿重复）

| 项 | 事实 |
|---|---|
| APK | `Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk`，791,910,838 字节，`com.ywh.sxbt4.x7sy`，v8.8.01（version_code 32795），Cocos2d-x Lua + LuaJIT 2.1.0-beta3 |
| 签名与完整性 | `META-INF/X7GAME.SF` + `X7GAME.RSA`，全包 `zipfile.testzip()` CRC 通过；**是未损坏的官方基础包** |
| WAS 容器 | `assets/package.was` 531,146,113 字节 / 32467 条索引，含 `LoginScene.luac`、`MyApp.luac`、6429 个 `.luac`、3369 个 CSB、8933 张基础贴图 |
| 解密 | Cocos ARM 变体 XXTEA，末轮 key 索引 `(sum >> 2) & 3`，密钥 `27efb289-bc7f-36`，先 XXTEA 后 `zlib.inflateSync`；32467/32468 成功 |
| 入口权威链 | `app/common/ModuleEntranceHelper.luac:getEntranceByFuncId` 479 条 `functionId` → 257 场景；`MainCityConfig.TOPMENU/BOTMENU/MOREMENU` |
| 模拟器实况 | `emulator-5554` 可连、`com.ywh.sxbt4.x7sy` 前台运行，但停在官方 `LoginErrorScene`（「抱歉！更新出错，请先清除缓存！」） |

### 1.1 决定性阻碍：base.apk ≠ 完整游戏

手机上的「APK 导出器」导出的只是 `base.apk`。游戏运行时下载的热更层写在可写目录：

```
getWritablePath() + "patch.was"
getWritablePath() + "package/"
```

Android 上即 `/data/data/com.ywh.sxbt4.x7sy/files/`。模拟器该目录当前只有：

```
runVerison         -> no_package_directory=true / no_patch=true / version=80801
smallpackageconfig -> package_download_progress=1
userdata/          (空)
```

`LoginErrorScene.luac` 是 APK 自带的官方错误页（清缓存按钮正是删除 `patch.was` 和 `package/`）；点「开始游戏」执行 `require("app.MyApp").new():run()`，因缺热更层而失败，画面留在错误页。**因此实机只能取到 3 张图：健康忠告、登录背景、更新报错。**

后果：
- 17 个热更目录（含 `newui/activity/`、主线分块地图、战斗背景、角色 Spine）在基础包与本地缓存中均不存在；
- 240 处「补齐」的断图是用基础包同系列原图按尺寸/语义 Lanczos 重采样的**适配图**，不是原图；
- 官方停服，热更服务器不可达，在线补齐无从谈起。

---

## 2. 决策级坑（最致命，按顺序）

| # | 坑 | 实际发生 | 教训 |
|---|---|---|---|
| 1 | **没基准就开工** | 模拟器只截到登录前 3 张图，剩下 250+ 界面全靠 CSB + Lua 静态推断 | 逆向第一件事是拿到**可运行的原版 + 逐屏基准图**；拿不到就先解决它，绝不能绕过去 |
| 2 | **混淆 base.apk 与热更层** | 以为 791MB APK 就是完整游戏，实际缺 `patch.was` / `package/` | 导出应用必须同时备份 `/data/data/<pkg>/` 与 `/sdcard/Android/data/<pkg>/`；**先备份，别点「清除缓存」** |
| 3 | **验收口径自欺** | 「CSB 挂载 93/93、E2E 228/228、视觉层级 0 项」全是自建断言，从未与真机图逐像素对照 | E2E 只能证明行为符合**我的实现**，证明不了**像原版**；1:1 只认外部基准 diff |
| 4 | **用 Web/DOM 重绘 Cocos** | 3369 个 CSB 翻成 DOM，靠 69KB `style.css` + 96KB `csb-scene.js` 手工修位置 | CSB 只给节点树与坐标；Spine 骨骼、粒子/Shader、九宫格、裁剪、TTF、动态字体都无等价运行时。选型决定上限：要 1:1 就跑原版引擎，用 Web 只能叫「近似复刻」 |
| 5 | **广度掩盖深度** | 一口气铺 93 活动屏、240 张兜底图，却连页签切换、上阵下阵都是错的 | **先打通一条纵向切片**（登录→主城→阵容→战斗→存档），确认像且能玩，再横向铺 |
| 6 | **掩盖素材缺口** | 断图用同系列贴图重采样「补齐」，审计 0 断图但根本不是原图 | 缺就如实标「缺」并登记外部依赖；伪造近似图会污染之后所有比对，让审计失去意义 |

---

## 3. 技术级坑（可直接借鉴的明细）

### 3.1 资源链路
- **头像唯一正确链路**：`knight_rank_info.res_id` → `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`，另需 `<id>.json` 的 `(x, y+1)` 偏移与品质框。
- **三层角色呈现**：① 112×114 头像；② 全身立绘 `images/knight/<ui_character>.png`（174 张，仅覆盖 51 位后期神将）；③ Spine `spine/<ui_character_spine>.skel/.atlas/.png`（基础包仅 26 个 `.skel`）。三层绝不能混用，早期神将（男主/孙悟空/嫦娥）与 18487 个战斗怪物的立绘属在线热更。
- **神兽图标**按 `pet_info.id` 命名，不是 `res_id` —— 曾造成 15 处断图。
- **配置表按星级/等级展开同一实体**（如「开天辟地斧」在 `secret_treasure_info` 有 10 行），图鉴需按 `base_id` 或 `(名称, 图标)` 去重：9382 行 → 5822 独立实体。

### 3.2 CSB 解析与 DOM 渲染
- Cocos Y-up 转 CSS 用 `bottom` 直接对应；子节点容器 `width:0;height:0;overflow:visible`；`ProjectNode` 的 `opts.pending` 必须共享并循环等待（3369/3369 解析成功）。
- `layoutComponent.leftMargin=-320` 直接套 CSS 会让整个 `Panel_holder` 左移 275px（关卡挑战弹窗偏到屏幕外）。
- Cocos Label 不给宽度就会换行/裁切：`ShopGiftCell.json` 的 `Label_title_xj` 宽 45、`Label_discount_price` 宽 37 都需重设 `left/width/whiteSpace`。
- **模板占位字必须由 Lua 运行时覆盖**：「大型按钮」「从前有座森林…」「活动名称」「111111111」「00:00」等离线不注入就必须 `hideText`，否则与真文案重叠。
- `mainmenu` 层：`Scene:regeditWidgets("mainmenu")` 会把 `NavigationBotMenu.csb` 六格底栏挂到 `_naviRootNode(0,0)`；漏挂就「没有退出入口」。`Button_back` 曾误绑不可点击的 `ProjectNode_back`。

### 3.3 Lua 与配置表字段
- 字段布局不统一：`attr_1_type/attr_1_size` vs 拼错的 `atrr_1_type/atrr_1_value`；`story_stage_info` 是位置索引数组 + `__index_id`；`item_info.id` 取 `record` 字段而非表下标；`guild_info` 末级 `exp=0` 是满级哨兵；`app/data` 文件名大小写与 Lua 调用名不一致。
- 活动奖励/费用三元组字段分散在 `active_award_type_*` / `pay_award_type_*` / `cost_type_1` / `purchase_price` / `toplimit` / `award_type` / `value` / `size` / `weight`；需沿 `luaScene` → `<XxxData>` → `app.cfg.<table>` 权威链取证，不能猜。
- 递归依赖图会把 244 张通用大表拖成 57MB，必须按语义白名单 + 单表 400 行裁剪。
- 顶层菜单可见性按 `function_level_info.show_level`（字段索引 5，不是 `level` 索引 1）与 `data.isFuncVisible()`，不是猜「离线只显示每日特惠」。

### 3.4 UI 挂载与交互
- `registry.applyTabs` 必须**先 `onSelect` 刷新内容，再同步 `is-selected` 高亮**；先高亮后刷新会让点击看起来「没反应」。
- `M.mountEntrance` 的 `onTabChange` 传在 `ctx` 而非 `opts`；冒险页签是 `Layer/Button_tab1..4`，不走通用 `applyTabs`；六大社交主 CSB 无 `TabButtonsHelper`，需自建内容栏页签。
- 空阵位必须显式给「+」占位，隐藏「下将」、保留「更换」可点，提示文案限宽上移才不压按钮。
- 内容面板需 `pointer-events:none` 才不挡原版槽位；装饰层 `Panel_decorate` 在补图后可能污染背景，需隐藏。

### 3.5 数值内核
- **单一真源**：所有系统共用一套账本（`st.bag` / `st.cultivate` / `st.social` / `st.taskStats`），各系统 `teamBonus` 聚合到 `KnightCultivate.collectAttrs`；否则阵容、神将阁、任务进度必然对不上。
- 扣费**先全量校验再扣**，避免部分扣费；`type=5` 材料应扣 `st.bag` 而非折银两；帮派技能唯一键是 `id_lv` 而非 `id`。
- 暴击类随机（`guild_fete_info` 的 `critChance=200 / critMultiplier=500`）会让 E2E 非确定性，需固定随机数分别验证常规/暴击分支。

### 3.6 工程细节
- 并发开多个 Chrome 会导致本地服务 `DONE ERROR`，回归必须串行。
- JS TDZ：局部 `const` 遮蔽外层（`doTab` 里 `const HR`）、函数/变量在声明前使用（`fmt`）；`CSBRender.mount` 返回元素没有 `closest()`。
- 入口映射唯一来源是 `ModuleEntranceHelper.luac`，禁止按按钮名猜、禁止把不同 `functionId` 合并到同一页面。

---

## 4. 下次逆向的正确 SOP

1. **Step 0 · 先保住可运行基准**
   拿到应用先备份 `base.apk` + `/data/data/<pkg>/` + `/sdcard/Android/data/<pkg>/`；确认能进游戏、能截图。**进不去就先解决更新/热更，不往下走。**
2. **Step 1 · 逐屏建立基准库**
   按入口逐屏截真机图，建立 `截图 ↔ functionId ↔ luaScene ↔ 主CSB ↔ 配置表` 的对应表。这就是 TODO 的颗粒度，一屏一条。
3. **Step 2 · 先打通一条纵向切片**
   登录 → 主城 → 阵容 → 战斗 → 存档。验证「渲染路线能否达到像素级」与「交互是否真实」。**这一步过不了就换路线（直接跑原版引擎），不要继续铺功能。**
4. **Step 3 · 明确选型与验收口径**
   要么跑原版 Cocos 客户端，要么诚实标注「近似复刻」。1:1 只以基准图 diff / 目视并排为准；自建 E2E 只验证行为。
5. **Step 4 · 一屏一验收**
   每屏留 before/after 并排图 + 差异清单，过了才进下一屏；定期提交，避免上下文堆砌与重复工作。
6. **Step 5 · 单一数值真源**
   所有系统走同一账本与同一属性聚合入口；每个按钮点击都要能测出「扣费 + 入包 + 数值变化 + 存档持久化」。
7. **Step 6 · 缺口如实登记**
   缺原图、缺服务端协议、缺热更包，单列外部依赖，绝不用相似图顶替。

---

## 5. 当前项目的阻塞与下一步

**唯一正确的下一步不是继续补功能，而是补齐热更层、跑起原版、开始逐屏截图。**

需要从原手机导出（LocalSend 或 root 文件管理器）：

- `/data/data/com.ywh.sxbt4.x7sy/files/patch.was` 或 `package/` 目录
- `/sdcard/Android/data/com.ywh.sxbt4.x7sy/`（如存在）
- 可选：完整 `files/` 目录（含存档与 `runVerison`）

注入模拟器 `/data/data/com.ywh.sxbt4.x7sy/files/` 后重启客户端，若本地热更完整，即可越过 `LoginErrorScene` 进入登录页/主城取基准图。**在此之前，任何「完成」都不该算 1:1。**

---

## 6. 常用命令速查

```bash
python -m http.server 8899 --bind 127.0.0.1
# 原版 CSB 浏览器：http://127.0.0.1:8899/csb.html?f=login/LoginLayer
# 入口对应总表：http://127.0.0.1:8899/modules/entrance-audit.html
# 调试直达：http://127.0.0.1:8899/index.html?scene=team

ADB="/c/Users/L2522/AppData/Local/Android/Sdk/platform-tools/adb.exe"
MSYS_NO_PATHCONV=1 "$ADB" shell "ls -la /data/data/com.ywh.sxbt4.x7sy/files/"
"$ADB" exec-out screencap -p > /tmp/probe.png
```
