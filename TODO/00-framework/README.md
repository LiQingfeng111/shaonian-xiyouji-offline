# 00 · 主体框架（已完成）

## 状态
- [x] WAS 容器全量解密提取（32,467/32,468）
- [x] 全量配置表解析与真实资源链路
- [x] 3369 个 `.csb` 全部解析为 JSON（0 失败）
- [x] CSB 渲染器 + 路径级覆盖/事件绑定
- [x] 单机业务：登录/创角/主城/神将谱/主线/图鉴/战斗/本地存档
- [x] E2E 验收 20/20 通过（见 `tools/e2e_csb.html`）

## 核心文件
| 文件 | 职责 |
|---|---|
| `index.html` | 可玩单机版入口 |
| `csb.html` | 3369 个原版 CSB 布局浏览器（`?f=login/LoginLayer`） |
| `csb-render.js` | FlatBuffers JSON → DOM，支持 `textByPath`/`assetByPath`/`hideByPath`/`fontSizeScale`/`offsetX`/`offsetY`/`onClick` |
| `csb-scene.js` | 按原版 Lua 组合顺序合成登录/创角/主城三屏 |
| `game.js` | 全量业务与存档，`renderCSB()` 接入原版布局，`?scene=` 可直达调试 |
| `data/game-data.js` | 730 章 / 5245 关 / 508 形态 / 260 独立神将 / 1222 表现 / 4702 技能 |
| `data/handbook-data.js` | 14 类图鉴 9382 条 |
| `data/random-names.js` | 原版随机姓名池（115 姓 + 男/女各 1669 名） |
| `csb_json/` | 3369 个 CSB JSON（59MB） |
| `assets/` | 原版 `icon/`、`images/`、`newui/`、`fonts/`、音频（199MB） |

## 验收方式
```bash
python -m http.server 8899 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8899/index.html
# 浏览器打开 http://127.0.0.1:8899/tools/e2e_csb.html 查看 20/20 结果
```

## 约定
- 舞台固定 640×960，`#stage` 等比缩放。
- 头像唯一正确链路：`knight_rank_info.res_id → character_performance.icon_id → icon/knight/<icon_id>.png`。
- 新增页面时先读 `SUMMARY.md` 与 `docs/REA-findings.md`，不要再重新逆向 WAS/XXTEA。

## 原版呈现方式基础能力（2026-12-27 续，见 docs/PRESENTATION-FORENSICS.md）
- [ ] P1 `gen_full_data.py` 全量导出 `character_performance` 三层呈现字段：`icon_id / ui_character / ui_character_spine / fight_character_spine / ui_character_effect / ui_character_bg_spine / bg_draw / shift / dynamic_effect`，并为 1222 条关联 `images/knight/<ui_character>.png` 全身立绘
- [ ] P2 实现 `effect-player.js`：按 `app/effect/EffectNode.luac`（`effectDesignInterval=1/30`）解析 `effect/<name>/<name>.json` + `.plist` 图集，支持图层关键帧 `start/mid/end`、`x/y/rotation/scaleX/scaleY/opacity/png`、`events`、嵌套 `"effect"` 子特效
- [ ] P3 实现 `moving-player.js`：按 `app/effect/EffectMovingNode.luac` 解析 `moving/moving_*.json`（197 个，含 `nextFrame`/`frames` 关键帧插值）
- [ ] P4 把 `assets/moving/`（2.8MB）、`assets/effect/`（已采样 9 组）、`assets/face/`（232K）、`assets/battle/shadow/` 纳入版本管理
