# ARCHIVE-MANIFEST.md — 归档交接索引

- 仓库：`https://github.com/LiQingfeng111/shaonian-xiyouji-offline`
- 规范单一事实源：`https://github.com/LiQingfeng111/project-rules`（v2）
- 归档时间：2026-12-29
- 最新 commit：见 `git log -1`（本轮真机基准逐屏对齐与规范落地提交）
- Release tag：暂无（L2 实体仍保留在本地外部工作区，见 `artifacts-manifest.md`）

## Git 本体

- 远端大小：约 373 MiB（工作区 `.git` 约 370 MiB），已跟踪文件约 22,326 个，工作树约 459 MiB。
- 包含内容：L0 源码、全量配置数据、原版 UI 原图与热更适配图、3369 个 CSB JSON、32 张 Android 14 AVD 真机基准截图、页面级 `TODO/`、验收脚本与交接文档。
- 单文件上限自检：最大已跟踪文件 21.6 MiB（`assets/newui/background/bg_dress_skygold_05.jpg`），无 >50 MiB 文件，无 L1/L2 实体进入历史。
- 推送前守卫：`.git/hooks/pre-commit` 已安装（拦截 `.local/`、L1/L2 扩展名与 >100 MiB 文件，>50 MiB 警告）。

## L2 大文件与 Release 附件

- 当前无 Release 附件。原版 `base.apk`（791.9 MB）、`patch.was`（2.18 GB）、`package.was`（531.1 MB）的 sha256 与本地路径见 `artifacts-manifest.md`。
- 后续如需远端归档：`patch.was` 超过 Release 2 GiB 上限，须分卷并核对 sha256；其余可上传 Release 或对象存储。

## 本地清理结论

- 已推送内容完整性：全部 L0 源码、素材、基准证据、清单与文档已提交推送；远端不含任何 L1 临时目录。
- 本地可安全删除范围（**须用户明确确认后执行**）：`.local/` 下全部临时诊断截图、并排对比图、DOM dump 与临时脚本（约 52 MiB）；`../rea_work/` 下解包缓存与中间 WAS（不含权威 `patch.was` / `package.was`）。
- 禁止删除：`base.apk`、`patch.was`、`package.was`、`.workbuddy/`、仓库 `.git/`。
