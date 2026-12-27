# 当前工作总结（交接用 · 避免无用功）

> 更新时间：2026-12-27 · 目标：把已停服且获许可的《少年西游记》8.8.01 还原成「一模一样」的离线单机版，用于测试 REA 功能。

## 一句话状态
**已完成入口返工与模块化拆分**：`modules/` 下每个页面/玩法独立成模块，由 `modules/assembler.js` 统一拼装；`modules/entrances.js` 是唯一权威入口表（逐项取证自 `MainCityLayer.luac`、`MainCityConfig.luac`、`ModuleEntranceHelper.luac`、`MainMenuWidget.luac`），彻底修正了此前「神兽/法术/宝物/包裹全跳图鉴」的错误；补齐主城 `Panel_more` 展开层与子场景 `NavigationBotMenu` 六格底部导航层；登录页按 `LoginScene.luac` 还原背景/Logo/版本/备案/协议位置；14 类图鉴全量查重去重（9382 → 5822 独立实体，秘宝按 `base_id` 480 → 24）。E2E 69/69 通过。

## 已经查明、不要再重复做的事
1. **APK 身份**：`com.ywh.sxbt4.x7sy`，v8.8.01（version_code 32795），Cocos2d-x Lua + LuaJIT 2.1.0-beta3，启动 `com.mle.splash.SplashActivity` / `org.cocos2dx.lua.AppActivity`。
2. **WAS 容器**：`assets/package.was` 531,146,113 字节，32,468 条；`0x20` 全局头 + 每条 `0x20` 元数据 + NUL 结尾文件名 + 载荷。
3. **解密**：Cocos ARM 变体 XXTEA，末轮 key 索引 `(sum >> 2) & 3`，密钥 `27efb289-bc7f-36`；先 XXTEA 后 `zlib.inflateSync`。`tools/extract_was.js` 成功 32,467/32,468。
4. **头像唯一正确链路**：`knight_rank_info.res_id` → `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`。图鉴还需 `icon/knight/<icon_id>.json` 的 `(x, y+1)` 偏移与品质框。
5. **CSB 解析**：3369/3369 成功；Cocos Y-up 转 CSS `bottom`，子节点容器 `width:0;height:0;overflow:visible`；`ProjectNode` 的 `opts.pending` 必须共享并循环等待。
6. **主城底栏层级（勿再猜）**：`MainCityLayer:_initBottomButtons()` 用 `BottomButtonLast.csb`（或收纳版 `BottomButtonNew.csb`）并 `setPosition(0,85)`；`BottomButtonLast` 下排 6 个 + 上排 6 个 + 独立 `Image_bg_threegroup (61,277)` 共 13 个按钮；`Panel_more` 初始 scale=0 隐藏，点 `Button_more` 展开 `MainCityConfig.MOREMENU`；右侧另有 `Panel_exclusiveevent` / `ExclusiveEventNode`。
7. **入口映射唯一来源**：`modules/entrances.js`。`Button_treasure`→`FUNC_TREASURE_LIST`→`TreasureListScene`、`Button_pack`→`FUNC_PACK`→`PackScene`、`Button_pet`→`FUNC_PET`→`PetPackScene`、`Button_magic`→`FUNC_MAGIC`→`MagicPackScene`/`MagicMainScene`、`Button_soul`→`FUNC_SOUL`→`SoulMainScene`、`Button_rune`→`FUNC_RUNE`→`RunePackScene`、`Button_threegroup`→`FUNC_THREE_GROUP`→`ThreeGroupLoadingHelper.getScene()`。**禁止再把不同按钮统一映射到 handbook。**
8. **子场景缺失的一层**：`Scene:regeditWidgets("mainmenu")` 会把 `MainMenuWidget`（`NavigationBotMenu.csb` 六格底栏：主城/阵容/副本/冒险/任务/商城）挂到 `_naviRootNode`（0,0）。现由 `modules/common/nav-bottom.js` 统一挂载。
9. **登录页原版组合**：`LoginScene:_initUI()` = `bg_login11`（CENTER 640×1400）+ 4 个 Spine 形象（`LoginConfig.knightImages["1"]`，id 990004/990001/990002/990003，`ui_character_spine` 138001/139001/140001/990004）+ `login/login_log.png`（scale 1.1，CSS top 50px）+ 版本 `v8.8.01 - 8.8.01` + APP 备案号/出版物号/红字 `beian.miit.gov.cn` + `LoginLayer.csb`。
10. **图鉴查重规则**：原版多张配置表按星级/等级展开同一实体（如 `secret_treasure_info` 中「开天辟地斧」同 `base_id=1` 有 10 行），图鉴列表按 `base_id`（秘宝）或 `(名称, 图标)` 去重，保留最高品质/最高星级/最长描述。原始 9382 行 → 5822 独立实体。
11. **主线与战斗热更资源**：`newui/mission/`、`battle/background/`、`newui/ui_battle/` 在 APK/WAS/plugin 中不存在，属在线热更资源，别再找。战斗站位按 `app/scenes/battle/Location.luac` 精确计算。
12. **入口对应总表**：打开 `modules/entrance-audit.html` 可逐条核对按钮/functionId/原版场景类/离线模块/CSB 存在性。

## 全量数据规模
- `data/game-data.js`：730 章、5245 关、508 条神将形态（260 独立神将，204 图鉴神将）、1222 条角色表现、4702 技能名。
- `data/handbook-data.js`：14 类 **5822 条去重后独立实体**（保留 `raw` 原始行数），真实图标覆盖 5819/5822 = 99.95%。
- `data/random-names.js`、`data/icon-pos.js`（301 条）、`data/mapcfg.js`（18 个）。
- `assets/` 199MB；`csb_json/` 59MB。

## 模块架构（分别做、最后拼）
```
modules/entrances.js          唯一权威入口表 + BOTTOM_MAP / NAV_MAP
modules/registry.js           模块注册表 + mountEntrance 通用挂载
modules/common/nav-bottom.js  缺失的 NavigationBotMenu 底部导航层
modules/pages/login.js        01 登录（按 LoginScene.luac）
modules/pages/main-city.js    03 主城（含 Panel_more 展开层）
modules/pages/entrance.js     14 个独立玩法入口模块（各自原版 CSB + 真实配置）
modules/pages/legacy.js       02/04/05/06 已验收页面桥接
modules/assembler.js          总装 + audit() 自检
modules/entrance-audit.html   入口对应表可视化核对
```

## 下一步该做什么（按固定顺序）
**不要东改一下西改一下。** 按 `TODO/` 顺序逐页对照，每次只改一个模块：
1. `TODO/01-login/README.md`：补登录 4 个 Spine 形象（`.skel` 加密待解，当前未伪造）。
2. `TODO/03-main-city/README.md`：逐像素对照主城底栏与 `Panel_more` 图标/文字。
3. `TODO/08-entrances/README.md`：把 14 个独立玩法模块从「原版 CSB + 真实配置预览」升级到完整离线玩法。
4. 每完成一页：更新 `screenshots/current-*.png`、勾选清单、`CHANGELOG.md` 追加记录、重跑 `tools/e2e_csb.html`（当前 69/69），再提交推送。

## 当前已知限制
- 服务端玩法逻辑不可得；14 个联网玩法入口已各自对应原版场景与原版 CSB，但离线内容为真实配置预览而非完整联网玩法。
- 登录页 4 个 Spine 形象 `.skel` 为加密资源，当前未渲染（未用错误头像冒充）。
- 战斗角色用原版头像 + 品质框替代在线热更 Spine 动画。
- 3/5822 条图鉴原包确无图标（去重后 1 条「怪物法宝」占位 + 2 条热更道具「斗战胜符」「争霸宝匣」）。
- 模拟器已确认登录背景与 Logo；停服渠道 SDK 阻塞后续界面，见 `TODO/08-emulator-parity/README.md`。

## 常用命令
```bash
python -m http.server 8899 --bind 127.0.0.1
# 原版 CSB 浏览器：http://127.0.0.1:8899/csb.html?f=login/LoginLayer
# E2E 验收：http://127.0.0.1:8899/tools/e2e_csb.html
# 入口对应总表：http://127.0.0.1:8899/modules/entrance-audit.html
# 调试直达：http://127.0.0.1:8899/index.html?scene=pet
# 三界图鉴秘宝：http://127.0.0.1:8899/index.html?scene=handbook&book=treasure
# 战斗直达：http://127.0.0.1:8899/index.html?scene=battle&stage=<id>
```
