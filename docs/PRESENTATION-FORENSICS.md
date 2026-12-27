# 原版呈现方式完整取证（立绘 / 骨骼动画 / 特效）

> 取证日期：2026-12-27 · 方法：全量解包 `assets/package.was`（32,468 条）+ 原版 Lua 源码逐行核对 + 原版 CSB 渲染对照
> 目的：先把「原版到底怎么呈现」查透并留下截图证据，再逐项实现，杜绝用头像占位糊弄。

## 一、角色呈现是三层体系，不是只有一个头像

| 层 | 资源路径 | 尺寸/格式 | 原版调用链 | 包内情况 |
|---|---|---|---|---|
| ① 头像 | `icon/knight/<icon_id>.png` | 112×114 | `knight_rank_info.res_id` → `character_performance[res_id].icon_id` → `Url:getIcon_knight`；偏移 `icon/knight/<icon_id>.json`；品质框 `newui/common/frame/img_frame_0<color>[bg].png` | ✅ 778 个全在 WAS |
| ② 全身立绘 | `images/knight/<ui_character>.png` | 250×250 | `Path.getKnightPic(resID)` / `Url:getImage_knight(character_per.ui_character)` / `TypeConverter.luac:359,865` 的 `_temp.pic`；偏移 `images/knight/<id>.json` | ⚠️ 174 个在 WAS（覆盖 142 个 `ui_character`），其余为热更 |
| ③ 骨骼动画（Spine） | `spine/<ui_character_spine>.skel/.atlas/.png`、`fight_character_spine`、`dress/`、`knight/`、`<back>/<fore>` 分层 | Spine 骨架 + 图集 | `KnightImg.luac:292` / `CardSprite.luac:513`：`SpineCache:addSpine(path, 0.47)` → `createSkeleton` → `setToSetupPose()`；另含 `_spineForeAnimation`、`_spineBackAnimation`、`_spineBGAnimation`、`_wingSpine`、`_fabaoNode`、`battle/shadow/shadow.png` | ⚠️ 仅 26 个 `.skel` 在 WAS（登录/UI 用），战斗角色 `.skel` 为在线热更资源；`spine/` 共 479 文件（含 427 PNG 图集） |

**关键结论：`character_performance.luac` 共 1222 条，含 473 个 `ui_character`、622 个 `ui_character_spine`，但基础包只带 142 个全身立绘 PNG 和 6 个对应 Spine。原版主力呈现是 Spine 骨骼动画（在线热更），基础包内可用的最高保真替代是 `images/knight/<ui_character>.png` 全身立绘 + `effect/` 粒子关键帧动画。此前网页版只用了①头像，把②③全丢了。**

### 关键源码证据
```lua
-- app/common/KnightImg.luac:268,292
local spinePath = prefixPath .. tostring(character_performance.ui_character_spine)
local ret = G_SpineCacheManager:addSpineAsync(spinePath, 0.47, function ()
    local spineAni = SpineCache:createSkeleton(spinePath)
    spineAni:setContentSize(self._size)   -- 600*0.47 x 680*0.47
    spineAni:setAnchorPoint(cc.p(0.5, 0))
    spineAni:setToSetupPose()
end)
-- 低端机/资源缺失时退化为静态全身图
local spineImg = display.newSprite(G_Url:getImage(spinePath))
spineImg:pos(0,100):scale(1.2):runAction(cca.breathe(1.19,1.21,1))

-- app/scenes/battle/CardSprite.luac:497,513
local _ret = SpineCache:addSpine(path, 0.47)
component = SpineCache:createSkeleton(path)
component:setToSetupPose()

-- app/common/TypeConverter.luac:359
_temp.pic = Url:getImage_knight(character_per.ui_character)  -- 全身立绘
_temp.icon = Url:getIcon_knight(character_per.icon_id)       -- 头像
```

## 二、动画与特效体系（在基础包内，可直接复刻）

原版不是「静态图」，而是 **30 FPS JSON 关键帧动画系统**：

- `effect/<effect_name>/<effect_name>.json` + `.png` + `.plist`，共 **8265 文件**在 WAS（`assets/effect/`，178MB）。
- 运行时 `app/effect/EffectNode.luac`（`effectDesignInterval = 1/30`）：按图层（如 `"图层 2_0"`）读取帧 `f1, f2, ...`，每帧含 `start`/`mid`/`end` 的 `x, y, rotation, scaleX, scaleY, opacity, png`，以及 `events: {fN: "finish"}`、`scale`。
- `moving/moving_*.json` 共 **197 个**（`EffectMovingNode.luac` / `EffectSingleMoving.luac`），驱动 UI 位移动画、BOSS 出场 `moving_boss_show`、属性飘字 `moving_attr_move` 等。
- 角色战斗特效由 `character_performance.dynamic_effect`、`scene_effect_info.effect_1..N`、`skill_info.play_info_id` 关联；战斗阴影为 `battle/shadow/shadow.png`（64×64）。
- 表情 `face/<id>.png` 40 个；`wing/<id>.skel/.atlas/.png` 神翼骨骼 315 个。

样例 `effect/effect_1/effect_1.json`：
```json
{"图层 2_0":{"f1":{"start":{"x":"0","y":"0","rotation":"0","scaleX":"1","scaleY":"1","opacity":"255","png":"effect_1_1.png"}},"order":"0"},"events":{"f2":"finish"},"scale":"2","png":"effect_1.png"}
```

## 三、各页面原版呈现方式逐项对照

| 页面 | 原版呈现 | 包内可用 | 当前网页版差距 | Todo |
|---|---|---|---|---|
| 01 登录 | `bg_login11` + `login_log` + 4 个 `KnightImg` Spine（990004/990001/990002/990003，`spine/138001|139001|140001|990004`）+ `LoginLayer.csb` + 版本/备案 | ✅ 4 个登录 `.skel/.atlas/.png` 全在 WAS；登录 CSB 在 | 已还原背景/Logo/版本/备案/CSB；**4 个立绘/骨骼形象未渲染**（`.skel` 加密待解） | `TODO/01-login` |
| 03 主城 | `MainCityLayer.csb` + `TopRoleInfo.csb` + `BottomButtonLast.csb` + `_createMenus` 动态按钮 + `KnightScroll`（主角 Spine 轮播）+ 按钮光效 `effect_ui01_button_rotate` + `Panel_more` | ✅ CSB/按钮光效在；主角 Spine 热更 | 已还原 3 层 CSB + `Panel_more`；**主角轮播、按钮光效、动态顶部菜单未接入** | `TODO/03-main-city` |
| 04 神将详情 | `TeamCultivateLayer.csb` + `KnightImg` 全身 Spine（含 fore/back/法宝/神翼/阴影）+ 头像 + 品质框 + 升阶特效 `EffectNode` | ✅ 部分全身立绘 `images/knight/<ui_character>.png` + `effect/` 在 | 已接 CSB + 头像；**立绘/骨骼/升阶特效未接入** | `TODO/04-heroes` |
| 06 三界图鉴 | 各子图鉴（如 `KnightCardHandBookMainLayer.csb` + `KnightCardHandBookListLayer`）展示全身立绘/Spine + 品质框 + 详情弹窗 `common/CommonFullPop` + 立绘光效 `effect_hkcj_bg` / `effect_knight_bless_bg` | ✅ 21 张神将全身立绘、35 张时装立绘、30 张星君、42 张神器、24 张秘宝、54 张符文、28 张神翼 + 特效在 | **只有头像格子，全身立绘与特效完全缺失**；已修查重（5822 条） | `TODO/06-handbook` |
| 07 战斗 | `Location.luac` 站位 + `CardSprite`  Spine 骨骼（0.47，`setToSetupPose` + 待机/攻击/受击/死亡动画）+ `battle/shadow/shadow.png` + 法宝/神翼/fore/back + `effect/` 技能特效 + `moving_boss_show` | ✅ 站位/阴影/142 张全身立绘/8265 特效文件在；**战斗角色 `.skel` 为热更缺失** | **只有头像格子 + 血条/标题/跳过贴图，无立绘、无阴影、无动画、无技能特效** | `TODO/07-battle` |

## 四、参考截图（原版呈现证据）

所有原版对照截图归档在对应 `TODO/XX/screenshots/original-*.png`，由 `tools/reference-board.html` 用原包真实 CSB / 全身立绘 / 头像 / 特效帧渲染生成，随仓库提交：
- `TODO/01-login/screenshots/original-presentation-login.png`
- `TODO/04-heroes/screenshots/original-presentation-knight.png`
- `TODO/06-handbook/screenshots/original-presentation-handbook.png`
- `TODO/07-battle/screenshots/original-presentation-battle.png`

## 五、实施顺序（先证据后实现，一次只做一项）

1. **P0 证据**：本文件 + `tools/reference-board.html` + 4 张原版呈现对照图 + 逐页 Todo 清单（本次完成）。
2. **P1 立绘链路**：扩展 `gen_full_data.py`，为 1222 条 `character_performance` 全量输出 `ui_character / ui_character_spine / fight_character_spine / bg_draw / shift / dynamic_effect`，全量关联 `images/knight/<ui_character>.png` 全身立绘。
3. **P2 EffectNode JS 运行时**：按 `effectDesignInterval=1/30` 与图层关键帧格式实现 `effect-player.js`，先支持 `effect_1 / effect_1star / effect_ui01_button_rotate / effect_hkcj_bg / effect_knight_bless_bg` 等包内特效。
4. **P3 图鉴**：格子改「头像 + 全身立绘（有则显示）」，详情弹窗放 250×250 立绘 + 原版品质框 + 立绘光效。
5. **P4 战斗**：站位改「全身立绘 + `battle/shadow/shadow.png` 阴影 + 呼吸/待机动画 + 技能特效」，无立绘的用真实头像+立绘框而非裸头像。
6. **P5 登录/主城**：解析登录 4 个加密 `.skel`（或提取 atlas 首帧）补角色形象；主城接 `KnightScroll` 与按钮光效。
