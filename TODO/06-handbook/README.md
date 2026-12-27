# 06 · 三界图鉴

## 状态
- [x] 全量 14 类 / 9382 条图鉴，搜索、分页、详情弹窗可用
- [ ] 定位原版图鉴总入口与各分类 CSB
- [ ] 补齐无图标条目（如秘宝 480 条中约 300 条）的真实资源映射
- [ ] 接入原版布局并逐分类截图对照

## 截图
- `screenshots/current-web-handbook.png`：图鉴分类页
- `screenshots/current-web-itembook.png`：道具图鉴页

## 原版依据
- `data/handbook-data.js`：14 类 9382 条（神将260、魂卡129、神兽288、星君180、装备204、法宝2021、时装48、道具5233、符文54、神器231、秘宝480、神魂138、法术71、神翼45）
- 相关 CSB（42 个）：`knights/KnightsHandbookPanel`、`knightCard/KnightCardHandBookMainLayer`、`pet/PetPackHandBookLayer`、`avatar/AvatarHandBookLayer`、`dress/DressHandbookLayer` 等
- 生成脚本：`tools/gen_full_data.py`

## 实施方案
1. 用 `app/cfg/handbook*` 与 `LangTemplate.luac` 找到图鉴总入口界面 Lua。
2. 归档原版图鉴 CSB 截图；按分类逐个替换当前网格 UI。
3. 对中国图标条目查 `icon/` 下对应目录补全 `handbook-data.js` 的 `i` 字段，重新运行生成器。
4. 逐分类对比截图后打勾。

## 已知差距 / 不要重复踩的坑
- `csb_json/knights/KnightsHandbookPanel.json` 是子面板，根节点不在 (0,0)，不能直接整屏挂载，需先看其父层定位。
- 部分条目无图标不代表破图，当前用 `assets/icon/knight/1001.png` 兜底；要补齐真实映射而不是简单换兜底图。
