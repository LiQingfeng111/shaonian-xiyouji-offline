# 05 · 主线副本

## 状态
- [x] 全量 730 章 / 5245 关、章节下拉、关卡搜索、战斗入口可用
- [ ] 定位主线关卡选择界面的原版 CSB 与 Lua
- [ ] 对照原版章节地图/关卡节点样式
- [ ] 接入原版布局并截图验收

## 截图
- `screenshots/current-web-chapters.png`：当前网页实现

## 原版依据（待补齐 CSB 路径）
- `app/cfg/story_chapter.luac`（730 章）、`app/cfg/story_stage_info.luac`（5245 关）
- 线索目录：`app/scenes/activeChapter/`、`csb/activeChapter/ActiveChapterMainLayer.csb`、`ActiveChapterStageLayer.csb`
- 关卡 BOSS 头像同样走 `res_id → character_performance.icon_id`

## 实施方案
1. 在 `app/scenes/` 中grep `story_stage_info` 找到主线关卡界面 Lua 与 CSB。
2. 用 `csb.html?f=<路径>` 渲染并归档原版截图。
3. 按 730 章 / 每章关卡列表接入原版节点，保留搜索与进度存档。
4. 与原版截图对比后打勾。

## 已知差距
- 当前是列表式 UI，非原版章节地图。
- 星级/宝箱/扫荡等联网逻辑未实现。
