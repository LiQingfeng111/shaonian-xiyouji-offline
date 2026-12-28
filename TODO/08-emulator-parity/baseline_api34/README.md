# G0 真机基准已建立（Android 14 AVD，原版未改 APK）

采集时间：2026-12-29（GMT+8）  
设备：`emulator-5554` / `sdk_gphone64_x86_64` / Android 14 (API 34) / `x86_64` + `libndk_translation`  
APK：`Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk`（`X7GAME.RSA` 原签，sha256 `b5080feb14e671a948ee1969515f8e767c208ce92aaa923ab9b03125933d95e3`，未做任何修改）  
游戏内版本：`v8.8.69 - 8.8.01`，热更后 `patch.was` 2,178,338,909 字节  
账号/角色：游客 `146464416` → `随心的灵佛`（`role_id=13580001000467`，S422-三界422服）

## 结论：此前「模拟器进不去 / 官方停服」判断全部推翻

1. **官方服务器与热更 CDN 均在线**：`cdn-wx-studio.uuzuonline.com/product-156/cdn-bt4/online/package8.8.1/9.9.99/config` 返回 HTTP 200；`patch.sxbt4.youzu.com` 与 `gssf.youzu.com` 均返回 200；官方公告写明「补偿礼包将于 2027年1月1日后三个工作日内发放」。
2. **热更层可自动补齐**：原版首次启动触发 5 组分片更新（约 343MB × 5 + 514MB），合并出 `patch.was` 2.18GB 和 `package/`，之后进入登录页与主城。此前判断「缺热更且无法补」只在 Android 11 环境下成立。
3. **崩溃根因是 Android 11 ART + 数美 SDK，不是包、不是架构、不是沙箱**：
   - 斗罗大陆与本作同为 `arm64-v8a` 原生库、同一台 x86_64 模拟器，但斗罗大陆 40 个 `.so` 和全部 29.4MB DEX **无 `ishumei` / `smantifraud`**；
   - 本作含 `lib/arm64-v8a/libsmsdk.so`（859,176 B，`com.ishumei.smantifraud.dfp.SMSDK`），在 Android 11 ART 上触发 `NotifyHiddenApiListener → GetFieldID → DoTrampoline_JNIEnv_GetFieldID` 的 SIGSEGV；
   - `hidden_api_policy=1..5`、`setenforce 0`、放行网络均无法绕过；换 Android 14（API 34）系统镜像后**同一原包不崩溃，直接跑通热更→登录→创建角色→主城**。

## 复现步骤

1. 镜像：`system-images;android-34;google_apis;x86_64`（腾讯镜像 `x86_64-34_r14.zip`），新建 AVD `avd34`，320×480 / 160dpi、8G 分区、4G 内存；
2. `adb install -r -d "E:/桌面/少年西游记/Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk"`（必须原签原包，切勿重签/删 SDK 组件）；
3. 放行网络启动模拟器与 adb 命令（避免 SDK 域名被代理拦截）；
4. 启动游戏，依次关闭「全屏提示」「公告」「用户协议与隐私政策」，点「马上更新」，等 5 组分片与资源合并完成；
5. 登录页点「登录」→ 选服（如 S422-三界422服）→「开始游戏」→ 同意隐私 → 跳过剧情 → 创建角色 → 进入主城。

注意：`wm size` 与 `screencap` 均为 **720×1280**，触摸坐标直接用 720×1280；新手引导遮罩会拦截所有点击，须先点右上角「跳过引导」(615,48) 再确认 (500,815)。系统「返回」键在主城会弹「退出游戏」确认框，需点 (220,830) 取消。

## 基准图清单

| 文件 | 画面 |
|---|---|
| `01-login.png` | 公告弹窗（含官方停服/迁移公告文案） |
| `02-story.png` / `03-story.png` | 剧情文字与开场 |
| `04-after-story.png` | 序章战斗（少年红孩儿/牛魔王/铁扇公主 vs 少年小紫/小青） |
| `05-battle.png` | 战斗进行中 |
| `06-next.png` | 过场动画 |
| `07-skip.png` | 剧情跳过 |
| `08-next.png` | 角色创建页（少年英雄） |
| `09-created.png` | 创建成功提示 |
| `10-maincity.png` | **主城真实界面**（TOPMENU 入口、BOTMENU 六格、角色/战力/资源栏，带新手引导） |
| `11-maincity-clean.png` | 跳过引导后的主城 |
| `12-team.png` | **阵容页**：等级 1/130、攻击 139、防御 46、生命 1215、缘分列表、6 槽解锁状态 |
| `13-mission.png` | **副本页**：仙界/主线/阴阳/日常四页签，第1回「南天门试炼」0/15★ |
| `14-shop-recruit.png` | **商城/招募**：红色神将、金色神将两档，SVIP5 标识 |
| `15-maincity-clean.png` | 跳过引导后的主城（无 TOPMENU 展开） |
| `16-7day-gift.png` | **开服七日礼**真实活动界面（7 日宝箱） |
| `17-newserver-race.png` | **新服竞赛**弹窗（结束时间 2027-01-03 22时） |
| `18-maincity-full.png` | **主城完整入口**：TOPMENU 16 格 + 右侧 6 格 + 底部 帮派/神将/宝物/西游真经/包裹/炼化台/更多 |
| `19-knight.png` | **神将**：神将/神将碎片页签、出售/返回、上阵中标记、神将数量 2/690 |
| `20-treasure.png` | **宝物**：去寻宝/图鉴/返回、「少年，您还没有任何宝物哦！」 |
| `21-pack.png` | **包裹**：道具/升品材料/觉醒道具/合成，选择类型与品质下拉 |
| `22-refine-popup.png` | **炼化台**弹出菜单：分解 / 重生 |
| `23-shop.png` | **招募商城**：默认招募页，红/金两档招募 + 5 页签（招募/道具/充值/无限抽/礼包） |
| `24-home.png` / `25-team.png` / `26-mission.png` | 底栏六格导航复采：首页 / 阵容 / 副本（底栏 y≈1225） |
| `27-adventure.png` / `28-task.png` / `29-shop.png` | 底栏六格导航复采：冒险 / 任务 / 商城 |
| `30-guild.png` / `31-scripture.png` | 主城底栏：帮派 / 西游真经 |
| `32-more.png` | **更多面板**：9 格（贵族/设置/好友/邮件/图鉴/我要变强/称号/法宝包裹/变身卡），打开时收起右侧「专属福利」 |

## 官方热更层已完全解包

`E:/桌面/少年西游记/rea_work/patch.was`（2,178,338,909 B，sha256 `124dd99e52d9e05859c9f0cb3b974c250b45495e209b1d1f24b1885ac907591d`，37,920 条 WAS 索引）。**载荷密钥与基础包相同**（`27efb289-bc7f-36`），沿用 Cocos ARM XXTEA 变体（`rounds=6+52/n`、末轮 key 索引 `(sum>>2)&3`）即可 37,920/37,920 零失败解包，工具见 `tools/extract_patch_was.js`，输出 2,439,005,659 字节 / 14,121 PNG、13,405 JSON、6,308 plist、672 luac、43 csb。

已据此落地到项目：
- `assets/newui/` 全量导入 4,118 张官方 UI 原图（106.4MB），其中 236 张直接替换此前重采样适配图；`data/hotfix-assets.js` 逐条标注 `official:patch.was` 或 `adapted:`；
- `csb_json/` 新增 43 个官方热更 CSB（含 `team/TeamMainLayer.csb` 等）并更新 21 个与基础包同名的 CSB；`tools/csb_parser.py` 改用随项目保存的 `tools/CSParseBinary.fbs`，已用 `TeamMainLayer.csb` 验证解析结果与旧版逐字段完全一致。

## 下一步（按复盘 SOP）

G0 = GO 已成立。已按这 32 张真机基准图逐屏做 before/after 对齐，主城/更多面板/阵容/主线副本/背包/招募/宝物/神将列表已对齐；动态 Spine、粒子及服务端活动排期见 `GAPS.md`，不得再以自建 E2E 断言冒充 1:1。
