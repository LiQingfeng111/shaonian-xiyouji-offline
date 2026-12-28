# 视觉自查 · 重叠 / 遮挡 / 排版 Todo

> 背景：此前 E2E 只校验 DOM 节点存在与点击绑定，218/218 全过但肉眼仍见文字重叠、入口被挡、按钮发虚。
> 因此新增 `tools/visual_audit.html`，在 640×960 舞台下逐屏检测：
> `text-overlap`（文本互压）、`text-covered`（文字被图片/面板盖住）、`entry-covered`（入口按钮被盖住）、
> `text-out-of-bounds`（文本越界）、`entry-out-of-stage`（入口跑出舞台）。
> 完整机器可读结果见 `TODO/visual-audit-report.json`；逐屏截图见 `TODO/reference/index.html`。

## 运行方式

```bash
python -m http.server 8899 --bind 127.0.0.1
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
  --window-size=1280,960 --virtual-time-budget=12000 --dump-dom \
  "http://127.0.0.1:8899/tools/visual_audit.html" > tools/.va-out.html
python tools/gen_reference_index.py
```

## 根因分类（先修根因，再逐屏销项）

| 根因 | 影响 | 状态 |
|---|---|---|
| R1 `display.height-10-xx` 被误当 CSS `bottom`，备案文字落到页面底部与 LoginLayer 忠告重叠 | 登录页 | ✅ 已修，改为顶部 `top` 坐标 |
| R2 `.csb-layer` 无 z-index，登录角色立绘/Logo 盖在 LoginLayer 之上 | 登录页入口不可见 | ✅ 已修，登录页 UI 层 z-index 20 |
| R3 `-webkit-optimize-contrast` + 整屏 SVG 卷积锐化 + 250px 卡面放大 1.8 倍 → 发糊 | 全站 | ✅ 已修，改高质量采样、去掉卷积滤镜、控制放大倍率 ≤1.25 |
| R4 `.csb-advice-layer` 把原版白底改成黑底、覆盖原版文案与字号 | 健康忠告 | ✅ 已修，恢复原版 CSB 文案/字号/白底黑字 |
| R5 注入的 `.csb-entrance-panel` / `.csb-module-head` 层叠盖住原版入口 | city / soul / guild / homeland / threegroup | ✅ 已批量提层（原版按钮 z=26），-30 项 |
| R5b 原版 `BottomButtonLast` 的「宝物」与「神符」互斥未处理（`isShowMainCity`） | city | ✅ 已修，隐藏 `Image_bg_rune`，city 9→3 |
| R6 CSB 兄弟节点与注入列表容器层级冲突，导致 `Button_*` 被 `csb-img` 盖住 | heroes / handbook / magic / pack / lianhua / task / recharge / title | ⬜ 待修 |
| R7 模板占位文本未清理（"大型按钮"/"小按钮"/"未完成"印章/"Text Label"） | moon / pack / task / recharge | ⬜ 待修 |
| R8 原版隐藏态节点（`Text_clear` / `Text_closed` / `Text_my_boom` / `Text_other_boom`）在前端未隐藏 | moon / homeland / guild | ⬜ 待修 |

## 逐屏销项（基线 173 → 当前 123；已销 50 项）

- [x] **login 11 → 0**：底部备案/忠告重叠、入口被立绘盖住、健康忠告样式，见 `01-login/screenshots/current-web-login-fixed.png` 与 `current-web-login-advice-fixed.png`
- [ ] **moon 30**："大型按钮"占位文本与 `Text_clear`/`Text_closed` 重叠；`Text_cost_word`/`Text_limit_word` 重叠
- [ ] **homeland 37 → 28**：`Text_my_boom` / `Text_other_boom` 互斥态未排它；`Button_open_build` / `Button_visit_friend` 等被 `csb-img` / `csb-sys-card` 盖住
- [ ] **pack 13**："觉醒道具"越界；`Button_tab_4` / `Button_normal` 被 `csb-img` 盖住；"小按钮"未替换
- [ ] **guild 9**：多处"奖 励"印章重复；`Button_ui` / `Button_msg_board` 被资源面板盖住
- [ ] **recharge 7**："礼 包"越界；`Button_tab_4/5` 被 `csb-img` 盖住；"兑换"占位印章
- [ ] **threegroup 7**：`Button_xian`/`Button_dragon`/`Button_dragon_gve` 跑出舞台；`Button_ren`/`Button_yao`/`Button_mid` 被地图与 `csb-module-head` 盖住
- [ ] **chapters 6**：`Button_rank` 被 `csb-map-stage` 盖住；`Text_1`/`Text_2`/`挑战` 被 `csb-img` 盖住
- [ ] **task 6**：`Button_tab_4` 被 `csb-img` 盖住；"未完成"印章与按钮文字重叠
- [ ] **city 9 → 3**：已修「宝物/神符」互斥与 TOPMENU 遮挡，见 `03-main-city/screenshots/current-web-city-fixed.png`；余 `V0` 越界等
- [ ] **handbook 3**：`Button_bag` 被 `csb-img` 盖住；`Text_attr_desc` 被 `csb-effect-frame` 盖住
- [ ] **pet 2** / **magic 2** / **treasure 2** / **soul 2**：数量文本或被 `csb-img` 盖住
- [ ] **heroes 1** / **lianhua 1** / **title 1**：`Button_handbook` / `Button_help` 被 `csb-img` 盖住

## 验收标准

每修一项：重跑视觉审计 → 该项计数下降 → 更新 `TODO/visual-audit-report.json` → 附 `before/after` 截图到对应页面目录 → 更新本清单勾选。
最终目标：**20 个场景视觉审计 0 项**（与 E2E 功能验收并行，不互相替代）。
