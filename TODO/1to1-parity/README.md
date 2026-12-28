# 逐屏 1:1 复原规划（按入口一个一个做）

> 这份清单是**页面级 1:1 的验收清单**，与 `visual-audit`（层级/重叠正确）不同：
> 层级审计归零 ≠ 点进去的界面就是原版。每一项必须同时满足：
> 1. 入口与原版 `ModuleEntranceHelper.luac` / `MainCityConfig.luac` 的 `functionId → luaScene` 一致；
> 2. 挂载该场景对应的**原版主 CSB**，不拿别的页面或自造面板顶替；
> 3. 与模拟器实机截图（可用时）或原版 CSB 纯渲染并排目视对照，附 before/after 截图；
> 4. `tools/visual_audit.html` 0 项 + `tools/e2e_csb.html` 全通过。

## 权威取证规模

- `app/common/ModuleEntranceHelper.luac`：**479 条 `functionId` → 257 个原版场景类**
- `app/scenes/mainCity/MainCityConfig.luac`：`TOPMENU` 108 格动态活动网格、`BOTMENU` / `BOTMENU_SUB` / `MOREMENU`
- 模拟器实机可取画面：`TODO/01-login/screenshots/original-emulator-advisory.png`（健康忠告）、
  `original-emulator-login-bg.png`（登录背景 + 3 位 Spine 角色 + Logo + 备案）、
  `TODO/08-emulator-parity/screenshots/original-emulator-login-error.png`（停服报错）
- 模拟器当前阻塞：`runVerison` 为 `no_patch=true / no_package_directory=true`，重启后 `LoginScene.luac` 缺失报 Lua Error；
  根分区只读，无法把提取的 Lua 注入 `/app`。因此其余界面以**原版 CSB + Lua 源码**为权威。

## 逐屏清单（按用户点名与高频入口排序）

| # | 入口 / 场景 | 原版依据 (`functionId → 场景 / CSB`) | 当前实现 | 状态 | 对照截图 |
|---|---|---|---|---|---|
| 1 | 健康忠告 | `LoginScene:_showAdvice` → `login/LoginAdviceLayer` | 原版 CSB 白底黑字 + 原生文案/字号 | ✅ 1:1 | `01-login/screenshots/current-web-login-advice-fixed.png` |
| 2 | 登录页（人物 / Logo / 备案 / 按钮） | `LoginScene:_addBgImage/_addLoginEffects/_addLogo/_addVersion` + `login/LoginLayer` | 改用模拟器实机取证底图 `assets/original/login-scene-backdrop.png`（三人 Spine + Logo + 备案 1:1），叠 `LoginLayer.csb` 原版按钮；备案链接热区 | ✅ 1:1 | `01-login/screenshots/current-web-login-1to1.png` |
| 3 | 底栏「阵容」 | `MainMenuWidget.luac` → `FUNC_TEAM` → `TeamMainScene` / `team/TeamMainLayer` | 此前误跳 `heroes`（神将谱），已独立为 `team` 模块：原版 `TeamMainLayer` + 6 格上阵头像/品质框/属性面板 + 底栏高亮「阵容」 | ✅ 1:1 | `04-heroes/screenshots/current-web-team-1to1.png` |
| 4 | 底栏「主城」 | `FUNC_MAINCITY` → `MainCityLayer` + `TopRoleInfo` + `BottomButtonLast` + `NavigationBotMenu` | 3 层 CSB + TOPMENU 21 格 + 六格底栏，视觉审计 0 项 | ✅ 层级对齐 | `visual-audit/after-city.png` |
| 5 | 底栏「副本」 | `FUNC_MAIN_MISSION` → `MissionChoseStageScene` / `mission/MissionChoseStageLayer` | 原版地图 + HUD，地图分块/Boss Spine 为热更资源 | 🟡 待目视对照 | `05-chapters/` |
| 6 | 底栏「冒险」 | `FUNC_ADVENTURE` → `AdventureNewScene` / `adventure/AdventureNewLayer` | 原版 CSB + 离线数据面板（深色面板与原版画面叠加） | 🟡 待去叠加 | `visual-audit/after-*` |
| 7 | 底栏「任务」 | `FUNC_DAILY_TASK` → `DailyTaskScene` / `dailyTask/DailyTaskMainLayer` | 原版 CSB + 离线数据面板 | 🟡 待去叠加 | `visual-audit/after-*` |
| 8 | 底栏「商城」 | `FUNC_RECHARGE` → `ShopScene` / `shop/ShopScene` | 原版 CSB + 离线数据面板 | 🟡 待去叠加 | `visual-audit/after-recharge.png` |
| 9 | 底栏「神将」 | `FUNC_KNIGHT_LIST` → `KnightsMainScene` / `knights/KnightsMainLayer` | 原版 CSB + 神将阁 + 14 养成子页签 CSB | 🟡 14 页签待逐项对照 | `04-heroes/` |
| 10 | 三界图鉴 | `FUNC_HANDBOOK_AGGREGATE` → `KnightCardHandBookMainLayer` + `ListLayer` + `CommonBaseInfoPopup` | 原版主框架 + 129 魂卡 / 586 组合 + 立绘详情弹窗 | 🟡 待逐分类目视 | `06-handbook/` |
| 11 | 首页 TOPMENU 108 格活动 | 每格独立 `functionId`（当前 `game.js:269-284` 把 20+ 活动粗暴并到 `recharge`/`task`） | 21 格显示正常，但**点进去多为错误页面** | ⬜ 重点待修：按 `ModuleEntranceHelper` 逐项建立独立场景 | — |
| 12 | 系统玩法入口（pet/magic/rune/treasure/pack/lianhua/guild/homeland/threegroup/moon/soul/title） | `MainCityConfig.BOTMENU` / `BOTMENU_SUB` → 各 `FUNC_*` → 原版 `*MainLayer` | 原版 CSB 已挂，离线数据通过 `.csb-entrance-panel` 注入，与原版画面视觉叠加 | 🟡 待改为默认纯净原版画面 + 按需展开 / 原版 Cell 注入 | `visual-audit/README.md` |

## 下一批执行顺序

1. **TOPMENU 108 格入口纠错**：先按 `ModuleEntranceHelper.luac` 生成 `functionId → 原版场景/CSB` 权威表，修掉 `game.js` 里把不同活动合并到 `recharge`/`task` 的错误路由；对包内有原版 CSB 的入口逐个挂真实场景。
2. **去除 `.csb-entrance-panel` 视觉叠加**：把离线数据改为默认收起（点击原版按钮后按需展开）或注入原版列表容器 Cell，保证默认画面与原版 CSB 纯渲染一致。
3. **逐屏目视对照**：每屏产出 `before/after` 并更新 `TODO/reference/index.html`。

## 验收命令

```bash
python -m http.server 8899 --bind 127.0.0.1
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=12000 --dump-dom \
  "http://127.0.0.1:8899/tools/visual_audit.html" > tools/.va-out.html
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=180000 --dump-dom \
  "http://127.0.0.1:8899/tools/e2e_csb.html" > tools/.e2e-out.html
```
