# 02 · 创角页

## 状态
- [x] `createRole/CreateRoleLayer` 已挂载
- [x] 原版背景 `bg_createrole.jpg` + 顶部活动 logo 已接入
- [x] 男女头像切换、原版随机姓名、角色名输入、创建按钮已绑定
- [ ] 与模拟器创角实机截图逐项对照（阻塞于 08：停服渠道 SDK 初始化，已按 `CreateRoleLayer.csb` 坐标与 `CreateRoleScene.luac` 核对）
- [x] 补 `CreatingCornerGifts` 弹窗（原版 `createRole/CreatingCornerGifts.csb` + `new_charactergift_info → drop_info → item_info` 真实 6 项奖励与图标，原版 `txt_sys_activity_gmtext01` 文案、NPC 136001 真实头像、确认即领取元宝/银两）

## 截图
- `screenshots/original-csb-CreateRoleLayer.png`：原版 CSB 渲染图
- `screenshots/current-web-creating-corner-gifts.png`：**创角即送 `CreatingCornerGifts` 原版 CSB 弹窗**（6 项真实配置奖励 + 原版浮岛与文案）
- `screenshots/current-web-create.png`：当前网页实现

## 原版依据
- `csb_json/createRole/CreateRoleLayer.json`
- `app/scenes/createRole/CreateRoleScene.luac`：`imgUrl="bg_createrole"`，`newui/text/system/txt_sys_activity_bonusrain05a.png` scale 1.2
- `app/scenes/createRole/CreateRoleLayer.luac`：
  - `Image_text_bg` 挂 `CommonInputBox`（maxLength 6）
  - `Button_create` → `sendCreateRole(nameTxt, self._roleSex)`
  - `Button_random` → `rand2_surname_info` + `rand3_name_info`
  - `Button_avatar` 选中 opacity 255 / 未选 125

## 实施方案
1. 核对 `Layer/Panel_layoutContent/Node_bottom/Image_text_bg` 与输入框覆盖位置。
2. 核对两侧 `Button_avatar` 头像与选中透明度。
3. 对比原版后微调字体/描边/按钮热区。

## 已知差距
- 当前选中透明度用 1 / 0.49，与原版 255 / 125 接近，需目视确认。
- `CreatingCornerGifts` 礼包弹窗未接入。
