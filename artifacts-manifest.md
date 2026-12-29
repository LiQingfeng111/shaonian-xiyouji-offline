# artifacts-manifest.md — L2 大文件索引与拉回命令

> 依据：`https://github.com/LiQingfeng111/project-rules` v2 第二节。
> 原则：**代码进 Git，清单进 Git，大块头不进 Git**。以下均为 L2 实体（>50 MiB / 不可重建或可从官方重新下载），仓库仅保存本清单，不提交实体。

| 文件 | 大小 | sha256 | 存储位置 | 拉回 / 还原命令 | 性质 |
|---|---:|---|---|---|---|
| `Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk` | 791,910,838 B | `b5080feb14e671a948ee1969515f8e767c208ce92aaa923ab9b03125933d95e3` | 本地 `E:/桌面/少年西游记/`（**未上传 L2**） | 从原版分发渠道重新获取；校验 `sha256sum` | 权威完整备份（原签 `X7GAME.RSA`，Android 14 AVD 可运行） |
| `patch.was` | 2,178,338,909 B | `124dd99e52d9e05859c9f0cb3b974c250b45495e209b1d1f24b1885ac907591d` | 本地 `E:/桌面/少年西游记/rea_work/`（**未上传 L2**） | Android 14 AVD `avd34` 运行原签原包自动从官方热更 CDN 拉取；或 `node tools/extract_patch_was.js` 解包 | 权威完整备份（官方热更，37,920/37,920 零失败） |
| `package.was` | 531,146,113 B | `8a9f8ca97c7cd1c42e911bce4b3aeb2400e9f4060f7fb9dc5508f17d2caf1d5e` | 本地 `E:/桌面/少年西游记/rea_work/`（**未上传 L2**） | 由 `base.apk` 内 `assets/package.was` 提取 | 权威完整备份（基础资源包） |
| 热更 UI Spine 集合（4,067 文件：`.skel`/`.atlas`/`.png`/`.json`） | 629,378,733 B | `370759acd4226b16d4f9c31a8833accc4e913a2831278723fd851fbf1c05bab4` | 本地 `E:/桌面/少年西游记/rea_work/patch_extracted/spine/` → 同步到 `assets/spine/`（**未上传 Git，L1 可重建**） | `node tools/extract_patch_was.js` 解包官方 `patch.was` 后执行 `python tools/sync_hotfix_spine.py` | 官方热更 UI 骨骼（含主角 `2.skel`、少年小紫 `1271.skel` 等 1,144 套），本地 1:1 渲染必需；已跟踪的 479 个 P3 基础骨骼仍随仓库提交 |

## 说明

1. `patch.was` 单文件 2.18 GB 超过 GitHub Release 单文件 2 GiB 上限；若需长期远端归档，须切分卷（如 `split -b 1G`）上传至对象存储 / 网盘 / Release，并在拼接后核对上表 sha256。
2. 中文 APK 原名如需上传 GitHub 资产，应改为 ASCII 名（如 `snxyy-8.8.01-base.apk`），并在本表保留中文原名映射。
3. 仓库内 `assets/`（326 MiB）、`csb_json/`（约 80 MiB）、`TODO/08-emulator-parity/baseline_api34/`（35 MiB）为 L0 取证与复现资产，单文件最大 21.6 MiB，均在 GitHub 限额内并已提交。
4. L1 临时产物（`.local/`、解包缓存、对比图、transcript）**不进本表**，见每轮收尾的清理清单；可从 `tools/` 脚本与真机基准重建。
