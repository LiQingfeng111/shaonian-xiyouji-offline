# 03 · 主城

## 状态
- [x] 三层原版 CSB 已挂载：`MainCityLayer` + `TopRoleInfo` + `BottomButtonLast`
- [x] 原版背景 `bg_maincity01_world1a.jpg` 与主角头像已接入
- [x] 顶部角色名/等级/战力/银两/元宝/精力/灵力已用真实存档数据覆盖
- [x] 底部 13 个按钮文案取自 `LangTemplate.luac`，入口按 `MainCityConfig.BOTMENU`/`BOTMENU_SUB` + `ModuleEntranceHelper.luac` 逐一对应（不再有按钮统一跳图鉴）
- [x] 补齐「底下缺少的一层」：主城 `Panel_more` 更多功能展开层（`MainCityLayer:_openMore` / `MOREMENU` 13 项）；子场景 `NavigationBotMenu.csb` 六格底部导航层（`Scene:regeditWidgets("mainmenu")`）
- [x] 独立模块 `modules/pages/main-city.js`
- [x] 补顶部动态菜单（`MainCityConfig.TOPMENU` 全量 108 条由 `data/maincity-topmenu.js` 生成，`MainCityLayer:_createTopMenus/_resetTopBtnsPosition` 定位与图标/文字按原版还原；离线可见规则按 `_checkTopBtnsStatus` 精确判定）
- [x] 补主角头像圆形遮罩 `img_com_boardteam09` 与 `icon_character_id` 定位（按 `TopRoleInfo:_updateHeroImage` 在 `Node/Node_role` 下用 ClippingNode 遮罩 + `icon/knight/<id>.json` 的 `(x, y+1)` 偏移 + `maincity_bar_new01/02` 圆形进度条）
- [ ] 与模拟器主城画面逐项对照
- [x] E2E 扩展至 98/98（圆形遮罩、进度条、顶部动态菜单离线可见规则与提示断言）

## 截图
- `screenshots/original-csb-MainCityLayer.png`：原版 CSB 渲染图
- `screenshots/current-web-city-with-navbottom.png`：当前网页主城 640×960（21 格 TOPMENU + `BottomButtonLast` + 原版 `NavigationBotMenu` 六格底栏）
- `screenshots/current-web-city-topmenu.png`：历史截图（顶部动态菜单早期效果：离线仅「每日特惠」，文字叠于图标底部）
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
- `app/scenes/mainCity/MainCityLayer.luac`：`_createTopMenus` / `_createTopMenu` / `_resetTopBtnsPosition`（`Panel_button_top` 内按钮 anchor(0.5,0)、iconScale=70/100、x=58+87k、y=220-90j）、`_checkTopBtnsStatus` 可见性判定链
- `app/config/MainCityConfig.luac` `TOPMENU`（108 项）+ `function_level_info.show_level`（索引 5，区别于 `level` 索引 1）+ `data/maincity-topmenu.js`

## 实施方案
1. 从 `MainCityConfig.TOPMENU` / 功能图标表提取顶部按钮图标并用原版 PNG 合成。
2. 用 `img_com_boardteam09` 做 CSS `clip-path`/`mask` 或 SVG 遮罩还原头像框。
3. 逐个核对底部按钮热区与左侧离线快捷入口的遮挡关系。

## 已知差距 / 不要重复踩的坑
- `TopRoleInfo.csb` 与 `BottomButtonLast.csb` 根节点没有 `size`，坐标是相对屏幕顶部/底部定位的，**必须**加 `offsetY`，否则会掉出屏幕。
- `Panel_more`、`Panel_exclusiveevent` 是活动驱动面板，默认隐藏，不要显示空板。
- `TOPMENU` 可见性判定链：`funcIsVisible(fid)`（= `userLevel >= show_level`）**且** `data.isFuncVisible()`（无该方法则默认 true）；`defaultVisible` 只绕过后者、不绕过等级闸门。离线时所有依赖服务器活动的 `isFuncVisible()` 恒 false，故仅「每日特惠」「GM刷充」两条默认可见，后者为充值 GM 入口已离线剔除，最终只显示「每日特惠」。
- 顶部文字是**叠在图标底部**（字号 19/长文本 17、`y=10` 偏移、2px 描边 `#553923`、居中），不是图标下方。图标 `iconEffect` 只在 `EffectPlayer.isAvailable()`（由 `data/effect-manifest.js` 真实文件系统 + 递归依赖生成）为 true 时挂载。
- `effect` 字段的递归依赖正则不能把 `_1/_2` 后缀帧名当成特效名；只有条目的 `effect` 字段是真实依赖。
