# 当前工作总结（交接用 · 避免无用功）

> 更新时间：2026-12-27 · 目标：把已停服且获许可的《少年西游记》8.8.01 还原成「一模一样」的离线单机版，用于测试 REA 功能。

## 一句话状态
**主体框架已搭好**：WAS 全量解密、全量配置与真实头像链路、3369 个原版 CSB 解析完成；**登录 / 创角 / 主城 / 神将养成主入口 + 神将图鉴 / 主线副本 HUD / 三界图鉴主框架已接入原版 CSB 布局**；14 类 9382 条图鉴真实图标覆盖 99.90%；战斗按原版 `Location.luac` 透视站位 + 原版血条/跳过贴图实现；端到端 49/49 通过。下一步回头修 `04-heroes` 神将阁与 `01~03` 逐像素对照。

## 已经查明、不要再重复做的事
1. **APK 身份**：`com.ywh.sxbt4.x7sy`，v8.8.01（version_code 32795），Cocos2d-x Lua + LuaJIT 2.1.0-beta3，启动 `com.mle.splash.SplashActivity` / `org.cocos2dx.lua.AppActivity`。
2. **WAS 容器**：`assets/package.was` 531,146,113 字节，32,468 条；`0x20` 全局头 + 每条 `0x20` 元数据（`+0` 绝对偏移、`+4` dataLen、`+8` unpackedLen、`+12` compressFlag、`+16` encryptFlag、`+24` recSize、`+28` nameLen）+ NUL 结尾文件名 + 载荷。
3. **解密**：Cocos ARM 变体 XXTEA，末轮 key 索引 `(sum >> 2) & 3`（非标准 `p ^ (n-1)`），密钥取原生 UUID 前 16 字节 `27efb289-bc7f-36`；载荷先 XXTEA 解密（前 4 字节为 unpackedLen），再 `zlib.inflateSync`。`tools/extract_was.js` 成功 32,467/32,468（1 条文件名含控制字符失败）。
4. **头像唯一正确链路**：`knight_rank_info[knight_id, rank].res_id`（或 `story_stage_info.res_id`）→ `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`。直接用 `res_id` 当图片名是错的。图鉴图标还需 `icon/knight/<icon_id>.json` 的 `(x, y+1)` 偏移与 `newui/common/frame/img_frame_0<color>[bg].png` 品质框。
5. **CSB 解析**：`CSParseBinary.fbs` FlatBuffers；`Options.data` 必须按 `NodeTree.classname` 映射到具体 options 表，`SingleNode`→`SingleNodeOptions`；Cocos Y-up 转 CSS `bottom`，子节点容器 `width:0;height:0;overflow:visible`。3369/3369 成功，输出 `csb_json/`。
6. **CSB 嵌套嵌入**：`ProjectNode` 的 `opts.pending` 必须共享并由 `mount` 循环等待，否则 `CommonFullPop → CommonFullPopBg → CommonPopupTitleNode` 等深层节点来不及挂载。
7. **主城坐标补偿**：`TopRoleInfo.csb` 需 `offsetY:960`，`BottomButtonLast.csb` 需 `offsetY:85`；`Image_bg_all` / `Panel_more` / `Panel_exclusiveevent` 默认隐藏。
8. **神将入口链**：主城 `Button_knight` → `KnightsMainScene` → `knights/KnightsMainLayer`（`Panel_con` 滚动初始 40.67%，即 `offsetByPath y:-195`）；`Button_handbook` → `knights/KnightsHandbookPanel`（`KnightListGroup={4,3,1}` 对应人/妖/仙各 68 位，`is_show_tujian=1` 共 204 位）；`Panel_bag` → `TeamKnightListScene` → `team/TeamKnightListLayer`（神将背包/出售）。`TeamKnightListLayer` 不是主神将谱，别再误判。
9. **主线地图资源缺失**：`newui/mission/` 整个目录（含 `stageImages/`、`mission_mirror01/02.png`）在 `package.was` 与 `plugin-release.zip` 中均不存在（在线热更资源），BOSS 又是 `KnightImg` Spine 动画。主线页已接入原版 HUD CSB + 18 个 `mapcfg` 坐标 + BOSS 真实头像静态替代，别再花时间找这些图。
10. **图鉴真实链路**：秘宝 `icon/secret_treasure/<icon>.png`（不是 `images/treasure/`）；神兽/时装走 `character_performance[res_id].icon_id`；幻金装备走 `parameter_info["equipment_coldgold_<id>"]` → `icon/equipment/91001..91004`。`R.mount()` 会清空容器，自定义覆盖层需在 mount 后追加。原版无独立「三界图鉴」总页，本页为 `KnightCardHandBookMainLayer` 主框架 + 14 类聚合。
11. **战斗资源边界**：`battle/background/`、`newui/ui_battle/`、`spine/*.skel` 均不在 APK/WAS 中（在线热更资源）。战斗站位按 `app/scenes/battle/Location.luac` 精确计算（640×960：我方后排 y=105.6、前排 y=296.3、敌方前排 y=600.4、后排 y=742.8），血条/跳过按钮用 `newui/common/` 与 `newui/text/battle/` 原版贴图。

## 全量数据规模
- `data/game-data.js`：730 章、5245 关、508 条神将形态（同名去重 260 位独立神将，其中 204 位 `is_show_tujian=1`）、1222 条角色表现、4702 技能名，头像 0 兜底。
- `data/handbook-data.js`：14 类图鉴共 9382 条（神将 260、魂卡 129、神兽 288、星君 180、装备 204、法宝 2021、时装 48、道具 5233、符文 54、神器 231、秘宝 480、神魂 138、法术 71、神翼 45）。
- `data/random-names.js`：原版随机姓名池 115 姓 + 男/女各 1669 名。
- `data/icon-pos.js`：301 个 `icon/knight/*.json` 头像偏移配置。
- `data/mapcfg.js`：18 个 `app/scenes/mission/mapcfg/*.luac` 原版主线地图配置。
- `assets/`：原包 `icon/`、`images/`、`newui/`、`fonts/`、音频，共 199MB；`csb_json/`：59MB。

## 下一步该做什么（按固定顺序）
**不要东改一下西改一下。** 按 `TODO/` 目录顺序，一次只做一个页面：
1. 打开 `TODO/04-heroes/README.md` → 把神将阁换成原版 `team/TeamKnightListLayer.csb` + `TeamKnightListCell`，详情换 `TeamCultivateScene`。
2. 再逐个对照 `01-login` / `02-create-role` / `03-main-city` 的原版 CSB 细节。
3. 每完成一页：更新对应 `screenshots/current-*.png`、勾选清单、在 `CHANGELOG.md` 追加一条记录、重跑 `tools/e2e_csb.html` 确保 49/49 不退步，然后提交推送。

## 当前已知限制
- 服务端玩法逻辑不可得；战斗、养成、任务按客户端配置实现单机近似版。
- 战斗角色使用原版头像 + 品质框替代在线热更的 Spine 骨骼动画。
- 图鉴仅 9/9382 条原包确无图标（7 条「怪物法宝」占位 + 2 条热更道具），已显示「原包无图」而非错误兜底。
- 模拟器已确认登录背景与 Logo；停服渠道 SDK 阻塞后续界面，见 `TODO/08-emulator-parity/README.md`。

## 常用命令
```bash
python -m http.server 8899 --bind 127.0.0.1
# 原版 CSB 浏览器：http://127.0.0.1:8899/csb.html?f=login/LoginLayer
# E2E 验收：http://127.0.0.1:8899/tools/e2e_csb.html
# 调试直达：http://127.0.0.1:8899/index.html?scene=heroes
# 神将图鉴直达：http://127.0.0.1:8899/index.html?scene=heroes&popup=handbook&booktab=0
# 三界图鉴直达：http://127.0.0.1:8899/index.html?scene=handbook&book=treasure
# 战斗直达：http://127.0.0.1:8899/index.html?scene=battle&stage=<id>
```
