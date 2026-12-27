# 当前工作总结（交接用 · 避免无用功）

> 更新时间：2026-12-27 · 目标：把已停服且获许可的《少年西游记》8.8.01 还原成「一模一样」的离线单机版，用于测试 REA 功能。

## 一句话状态
**主体框架已搭好**：WAS 全量解密、全量配置与真实头像链路、3369 个原版 CSB 解析完成；**登录 / 创角 / 主城三屏已接入原版 CSB 布局**，其余玩法页仍用承载全量数据的 HTML 界面；端到端 20/20 通过。

## 已经查明、不要再重复做的事
1. **APK 身份**：`com.ywh.sxbt4.x7sy`，v8.8.01（version_code 32795），Cocos2d-x Lua + LuaJIT 2.1.0-beta3，启动 `com.mle.splash.SplashActivity` / `org.cocos2dx.lua.AppActivity`。
2. **WAS 容器**：`assets/package.was` 531,146,113 字节，32,468 条；`0x20` 全局头 + 每条 `0x20` 元数据（`+0` 绝对偏移、`+4` dataLen、`+8` unpackedLen、`+12` compressFlag、`+16` encryptFlag、`+24` recSize、`+28` nameLen）+ NUL 结尾文件名 + 载荷。
3. **解密**：Cocos ARM 变体 XXTEA，末轮 key 索引 `(sum >> 2) & 3`（非标准 `p ^ (n-1)`），密钥取原生 UUID 前 16 字节 `27efb289-bc7f-36`；载荷先 XXTEA 解密（前 4 字节为 unpackedLen），再 `zlib.inflateSync`。`tools/extract_was.js` 成功 32,467/32,468（1 条文件名含控制字符失败）。
4. **头像唯一正确链路**：`knight_rank_info[knight_id, rank].res_id`（或 `story_stage_info.res_id`）→ `character_performance[res_id].icon_id` → `icon/knight/<icon_id>.png`。直接用 `res_id` 当图片名是错的（男主角 res=1→icon=2；托塔天王 res=3361→icon=1341；巨灵神 res=1161→icon=4016）。
5. **CSB 解析**：`CSParseBinary.fbs` FlatBuffers；`Options.data` 必须按 `NodeTree.classname` 映射到具体 options 表，`SingleNode`→`SingleNodeOptions`；Cocos Y-up 转 CSS `bottom`，子节点容器 `width:0;height:0;overflow:visible`。3369/3369 成功，输出 `csb_json/`。
6. **主城坐标补偿**：`TopRoleInfo.csb` 需 `offsetY:960`（Lua `setPosition(0,display.top)`），`BottomButtonLast.csb` 需 `offsetY:85`（Lua `setPosition(0,85)`）；`Image_bg_all` / `Panel_more` / `Panel_exclusiveevent` 默认隐藏。

## 全量数据规模
- `data/game-data.js`：730 章、5245 关、508 条神将形态（同名去重 260 位独立神将）、1222 条角色表现、4702 技能名，头像 0 兜底。
- `data/handbook-data.js`：14 类图鉴共 9382 条（神将 260、魂卡 129、神兽 288、星君 180、装备 204、法宝 2021、时装 48、道具 5233、符文 54、神器 231、秘宝 480、神魂 138、法术 71、神翼 45）。
- `data/random-names.js`：原版随机姓名池 115 姓 + 男/女各 1669 名。
- `assets/`：原包 `icon/`、`images/`、`newui/`、`fonts/`、音频，共 199MB；`csb_json/`：59MB。

## 下一步该做什么（按固定顺序）
**不要东改一下西改一下。** 按 `TODO/` 目录顺序，一次只做一个页面：
1. 打开 `TODO/04-heroes/README.md` → 归档原版截图 → 拼装原版 CSB → 对比 → 打勾。
2. 再做 `05-chapters`、`06-handbook`、`07-battle`。
3. 每完成一页：更新对应 `screenshots/current-*.png`、勾选清单、在 `CHANGELOG.md` 追加一条记录、重跑 `tools/e2e_csb.html` 确保 20/20 不退步，然后提交推送。

## 当前已知限制
- 服务端玩法逻辑不可得；战斗、养成、任务按客户端配置实现单机近似版。
- 神将谱/主线/图鉴/战斗仍是 HTML UI，与原版视觉有差距（见各页 TODO）。
- 部分图鉴条目（如秘宝约 300 条）无图标，当前用兜底图，待补真实映射。
- 模拟器已确认登录背景与 Logo；停服渠道 SDK 阻塞后续界面，见 `TODO/08-emulator-parity/README.md`。

## 常用命令
```bash
python -m http.server 8899 --bind 127.0.0.1
# 原版 CSB 浏览器：http://127.0.0.1:8899/csb.html?f=login/LoginLayer
# E2E 验收：http://127.0.0.1:8899/tools/e2e_csb.html
# 调试直达：http://127.0.0.1:8899/index.html?scene=create
```
