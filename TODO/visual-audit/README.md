# 视觉自查 · 重叠 / 遮挡 / 排版 Todo

> 背景：此前 E2E 只校验 DOM 节点存在与点击绑定，218/218 全过但肉眼仍见文字重叠、入口被挡、按钮发虚。
> 因此新增 `tools/visual_audit.html`，在 640×960 舞台下逐屏检测：
> `text-overlap`（文本互压）、`text-covered`（文字被图片/面板盖住）、`entry-covered`（入口按钮被盖住）、
> `text-out-of-bounds`（文本越界）、`entry-out-of-stage`（入口跑出舞台）。
> 完整机器可读结果见 `TODO/visual-audit-report.json`；逐屏截图见 `TODO/reference/index.html`。

## 运行方式

```bash
python -m http.server 8899 --bind 127.0.0.1
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=12000 --dump-dom \
  "http://127.0.0.1:8899/tools/visual_audit.html" > tools/.va-out.html
python tools/gen_reference_index.py
```

带 `?debug=1` 可输出遮挡元素的祖先链、CSB 路径与矩形，便于定位根因。

## 根因分类（先修根因，再逐屏销项）

| 根因 | 影响 | 状态 |
|---|---|---|
| R1 `display.height-10-xx` 被误当 CSS `bottom`，备案文字落到页面底部与 LoginLayer 忠告重叠 | 登录页 | ✅ 已修，改为顶部 `top` 坐标 |
| R2 `.csb-layer` 无 z-index，登录角色立绘/Logo 盖在 LoginLayer 之上 | 登录页入口不可见 | ✅ 已修，登录页 UI 层 z-index 20 |
| R3 `-webkit-optimize-contrast` + 整屏 SVG 卷积锐化 + 250px 卡面放大 1.8 倍 → 发糊 | 全站 | ✅ 已修，改高质量采样、去掉卷积滤镜、控制放大倍率 ≤1.25 |
| R4 `.csb-advice-layer` 把原版白底改成黑底、覆盖原版文案与字号 | 健康忠告 | ✅ 已修，恢复原版 CSB 文案/字号/白底黑字 |
| R5 注入的 `.csb-entrance-panel` / `.csb-module-head` 层叠盖住原版入口 | city / soul / guild / homeland / threegroup | ✅ 已批量提层（原版按钮 z=26），并按原版按钮几何收窄面板 `RECT` |
| R5b 原版 `BottomButtonLast` 的「宝物」与「神符」互斥未处理（`isShowMainCity`） | city | ✅ 已修，隐藏 `Image_bg_rune`，city 9→3 |
| R6 CSB 同层节点缺少 ZOrder，装饰图片盖住按钮/文本 | 全场景 | ✅ 已修，`.csb-node` 中 Button z=2、Text z=3 高于装饰图 |
| R7 通用按钮模板占位文案（「大型按钮」「小按钮」「Text Label」）未清理 | moon / pack / task / recharge | ✅ 已修，`csb-render.js` 过滤占位文本，仅保留显式注入的真实文案 |
| R8 原版互斥态节点全量渲染（`Text_clear`/`Text_closed`、`Node_top_my`/`Node_top_other`、`UIButtton_reset`/`UIButtton_redpacket`、`Panel_limit_con`/`Panel_cost_con`） | moon / homeland / guild | ✅ 已按原版 Lua 隐藏，恢复 `_updateShow` / `_updateView` / `_initUI` 显隐 |
| R9 页签数量/位置与原版不符（`PackConfigConst.TABS` 仅 3 项；`TabButtonsHelper` 的 `tabsOffsetX`/`scrollRect`） | pack / lianhua / recharge | ✅ 已修，pack 改 3 页签、lianhua 偏移 21px、recharge 横向滚动裁剪 525px |
| R10 底栏 `NavigationBotMenu` 背景图盖住 upper-layer 数量/诗句文本 | pet / magic / treasure / moon / chapters | ✅ 已修，相关文本提至 z=29 |
| R11 装饰特效帧拦截入口点击 | city | ✅ 已修，`.csb-effect-player/.csb-effect-frame` 设 `pointer-events:none !important` |
| R12 `TopRoleInfo` VIP 徽章坐标越界并被头像进度条压住 | city | ✅ 已修，`offsetByPath` 平移 `Node/Image_vip` 并提层 z=4 |
| R13 三界逐鹿 `ScrollView_bg` 大地图未启用滚动，势力按钮跑出舞台 | threegroup | ✅ 已修，恢复原版可滚动大地图并提层 `Button_honorwall` |

## 逐屏销项（21 屏 0 项，含本轮新增 team）

计数演进：`173`（初版审计，含文本容器双重计数与按钮自身标签误报）
→ `123`（修正文本命中前）
→ `67`（修正审计器：排除 `.csb-node.csb-text` 容器、入口检测关闭文本命中、滚动内按钮排除）
→ `49`（通用 CSB 层级规则）
→ `22`（占位文本清理 + 原版互斥态 + 面板 `RECT` 避让）
→ **`0`**（逐项按原版 Lua 修复）

- [x] **login 11 → 0**：备案/忠告重叠、入口被立绘盖住、健康忠告样式，见 `01-login/screenshots/current-web-login-fixed.png` 与 `current-web-login-advice-fixed.png`
- [x] **homeland 28 → 0**：隐藏 `Node_top_other`/`Node_other_catch`，`RECT` 避让材料/经验文本，见 `visual-audit/after-homeland.png`
- [x] **moon 30 → 0**：隐藏 `Text_clear`/`Text_closed`/`Panel_limit_con`，恢复「点亮」文案，`RECT` 避让原版按钮，见 `visual-audit/after-moon.png`
- [x] **threegroup 7 → 0**：恢复 `ScrollView_bg` 滚动、提层 `Button_honorwall`，见 `visual-audit/after-threegroup.png`
- [x] **guild 9 → 0**：隐藏 `UIButtton_reset`，`RECT` 避让底部奖励按钮，见 `visual-audit/after-guild.png`
- [x] **pack 13 → 0**：按 `PackConfigConst.TABS` 改 3 页签，露出「合成」按钮，见 `visual-audit/after-pack.png`
- [x] **recharge 7 → 0**：`scrollRect` 525px 横向滚动，露出 `Button_recharge`，见 `visual-audit/after-recharge.png`
- [x] **city 9 → 0**：`V0` 平移、特效层不拦点击、宝物/神符互斥、TOPMENU 提层，见 `visual-audit/after-city.png`
- [x] **chapters 6 → 0**：诗句提层高于底栏、可见 `Button_rank`，见 `visual-audit/after-chapters.png`
- [x] **task 6 → 0**：按钮模板占位文本清理、提层
- [x] **handbook / pet / magic / treasure / soul / heroes / lianhua / title**：全部归零

## 验收标准与已知局限

- 本清单验收的是 **DOM/层级级视觉正确性**（文字互压、被盖、越界、入口不可见），21 屏 0 项；E2E 功能验收 **224/224 PASS**，两者并行、互不替代。
- **1:1 像素级对照不等于层级审计归零**，逐屏规划见 [TODO/1to1-parity/README.md](../1to1-parity/README.md)。本轮已按模拟器实机与 `ModuleEntranceHelper.luac` 修掉两处最严重的 1:1 错位：登录页三人 Spine 形象与 Logo（改用实机取证底图 `assets/original/login-scene-backdrop.png`）、底栏「阵容」误跳 `heroes`（改为独立 `team` 模块 + `team/TeamMainLayer` 原版 CSB）。
- 剩余更深层的 1:1 差距：部分场景中为承载离线配置数据注入的 `.csb-entrance-panel` 深色面板，虽然已避开所有原版按钮与文本命中，但在视觉上仍与原版场景画面重叠（如 `homeland` 的建筑总览区、`moon` 的真经宝珠区、`guild` 的活动列表区）。要达成真正 1:1，需把这些面板改为「默认不覆盖原版画面 + 数据通过原版 Cell CSB 注入原版列表容器 / 按需展开」。
