# 03 · 主城

## 状态
- [x] 三层原版 CSB 已挂载：`MainCityLayer` + `TopRoleInfo` + `BottomButtonLast`
- [x] 原版背景 `bg_maincity01_world1a.jpg` 与主角头像已接入
- [x] 顶部角色名/等级/战力/银两/元宝/精力/灵力已用真实存档数据覆盖
- [x] 底部 13 个按钮文案取自 `LangTemplate.luac`，入口按 `MainCityConfig.BOTMENU`/`BOTMENU_SUB` + `ModuleEntranceHelper.luac` 逐一对应（不再有按钮统一跳图鉴）
- [x] 补齐「底下缺少的一层」：主城 `Panel_more` 更多功能展开层（`MainCityLayer:_openMore` / `MOREMENU` 13 项）；子场景 `NavigationBotMenu.csb` 六格底部导航层（`Scene:regeditWidgets("mainmenu")`）
- [x] 独立模块 `modules/pages/main-city.js`
- [ ] 补顶部动态菜单（`MainCityConfig.TOPMENU` 由 Lua 动态创建，不在 CSB 内）
- [x] 补主角头像圆形遮罩 `img_com_boardteam09` 与 `icon_character_id` 定位（按 `TopRoleInfo:_updateHeroImage` 在 `Node/Node_role` 下用 ClippingNode 遮罩 + `icon/knight/<id>.json` 的 `(x, y+1)` 偏移 + `maincity_bar_new01/02` 圆形进度条）
- [ ] 与模拟器主城画面逐项对照
- [x] E2E 扩展至 86/86（圆形遮罩与进度条断言）

## 截图
- `screenshots/original-csb-MainCityLayer.png`：原版 CSB 渲染图
- `screenshots/current-web-city-role.png`：当前网页主城（原版圆形遮罩主角头像 + 圆形进度条）
- `screenshots/current-web-city.png`：旧版头像实现（历史留存）

## 原版依据
- `csb_json/mainCity/{MainCityLayer,TopRoleInfo,BottomButtonLast}.json`
- `app/scenes/mainCity/MainCityLayer.luac`：
  - `topRoleInfo:setPosition(0, display.top)` → CSS `offsetY: 960`
  - `_bottomNode:setPosition(0, 85)` → CSS `offsetY: 85`
  - `Image_bg_all` 默认隐藏
- `app/scenes/mainCity/TopRoleInfo.luac`：`_updateHeroImage` 用 `icon_character_id` 配置定位 + `img_com_boardteam09` 遮罩
- `app/lang/LangTemplate.luac` 第 1215–1236 行：底部按钮文案

## 实施方案
1. 从 `MainCityConfig.TOPMENU` / 功能图标表提取顶部按钮图标并用原版 PNG 合成。
2. 用 `img_com_boardteam09` 做 CSS `clip-path`/`mask` 或 SVG 遮罩还原头像框。
3. 逐个核对底部按钮热区与左侧离线快捷入口的遮挡关系。

## 已知差距 / 不要重复踩的坑
- `TopRoleInfo.csb` 与 `BottomButtonLast.csb` 根节点没有 `size`，坐标是相对屏幕顶部/底部定位的，**必须**加 `offsetY`，否则会掉出屏幕。
- `Panel_more`、`Panel_exclusiveevent` 是活动驱动面板，默认隐藏，不要显示空板。
