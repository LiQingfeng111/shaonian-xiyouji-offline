# LUA-DYNAMICS-TODO.md — 原版 Lua 动态行为逐条对齐清单

> 依据 `project-rules` v2：**不从非零起点自造替代物**。本清单由 `tools/extract_lua_dynamics.py`
> 直接扫描 `rea_work/extracted` 与 `rea_work/patch_extracted` 下全部明文 Lua 源码生成，
> 每条行为带 `文件:行号` 溯源。渲染端以 `cocos-action.js` / `cocos-action-presets.js` 忠实直译，
> 禁止再手写近似 CSS 动画。

生成时间：2026-12-29 11:01

## 规模

| 指标 | 数量 |
|---|---:|
| totalLuacFiles | 7101 |
| plainLuaFiles | 7084 |
| filesWithDynamics | 1280 |
| audioCalls | 382 |
| dynamicLines | 4530 |
| runActionCalls | 1366 |
| csbRefs | 580 |
| effectNodes | 1047 |
| updateAniCalls | 13 |
| popupActionCalls | 26 |

## 原版 Action 类使用频次（Top 30）

| Action | 次数 |
|---|---:|
| `cc.Sequence` | 866 |
| `cc.ScaleTo` | 590 |
| `cc.CallFunc` | 519 |
| `cc.DelayTime` | 447 |
| `cc.MoveTo` | 297 |
| `cc.MoveBy` | 294 |
| `cc.Spawn` | 278 |
| `cc.EaseBackOut` | 246 |
| `cc.FadeIn` | 194 |
| `cc.RemoveSelf` | 155 |
| `cc.RepeatForever` | 151 |
| `cc.FadeOut` | 135 |
| `cc.FadeTo` | 121 |
| `cc.RotateTo` | 77 |
| `cc.EaseExponentialOut` | 54 |
| `cc.Show` | 51 |
| `cc.EaseSineIn` | 47 |
| `cc.EaseSineOut` | 36 |
| `cc.RotateBy` | 18 |
| `cc.EaseBounceOut` | 15 |
| `cc.ScaleBy` | 13 |
| `cc.EaseBackIn` | 12 |
| `cc.Repeat` | 10 |
| `cc.EaseExponentialInOut` | 7 |
| `cc.EaseInOut` | 6 |
| `cc.Hide` | 5 |
| `cc.EaseOut` | 4 |
| `cc.JumpTo` | 3 |
| `cc.EaseBackInOut` | 3 |
| `cc.ProgressFromTo` | 3 |

## 通用动画助手（直译目标）

| 函数 | 次数 | 实现文件 |
|---|---:|---|
| `PopupAction.popupAction` | 15 | `cocos-action-presets.js` |
| `PopupAction.tipAction` | 3 | `cocos-action-presets.js` |
| `PopupAction.popupSineActionNoScale` | 3 | `cocos-action-presets.js` |
| `PopupAction.popupBackAction` | 3 | `cocos-action-presets.js` |
| `PopupAction.awardSummaryIconAction` | 1 | `cocos-action-presets.js` |
| `PopupAction.awardSummaryIconNameAction` | 1 | `cocos-action-presets.js` |
| `UpdateAniHelper.runAppearAction` | 4 | `cocos-action-presets.js` |
| `UpdateAniHelper.addBezierShow` | 2 | `cocos-action-presets.js` |
| `UpdateAniHelper.addJumpShow` | 2 | `cocos-action-presets.js` |
| `UpdateAniHelper.runShakeActon` | 1 | `cocos-action-presets.js` |
| `UpdateAniHelper.runScaleActon` | 1 | `cocos-action-presets.js` |
| `UpdateAniHelper.runAppearActionLeft` | 1 | `cocos-action-presets.js` |
| `UpdateAniHelper.runAppearActionRight` | 1 | `cocos-action-presets.js` |
| `UpdateAniHelper.runAppearActionBottom` | 1 | `cocos-action-presets.js` |

## 原版 EffectNode 特效（Top 40）

| 特效名 | 引用次数 | 首个溯源 |
|---|---:|---|
| `effect_knife` | 48 | `app/scenes/activeChapter/ActiveChapterIsLandNode.luac:59` |
| `effect_box_light` | 26 | `app/common/CommonProcessScoreNode.luac:200` |
| `effect_around1` | 23 | `app/scenes/activity/backServer/BackServerBoxProgressNode.luac:114` |
| `effect_cardshow` | 19 | `app/scenes/cloudPalace/CloudPalaceKnightNode.luac:103` |
| `effect_ui_sxxl` | 18 | `app/common/CommonRankShowLayer.luac:372` |
| `effect_dazhan_ren_1` | 18 | `app/scenes/cloudPalace/CloudPalaceUpLayer.luac:351` |
| `effect_ssyc_b` | 16 | `app/scenes/artifact/ArtifactLevelUpLayer.luac:689` |
| `effect_zbsx_over` | 15 | `app/scenes/activity/activityYouth/ActivityYouthStatueMainLayer.luac:458` |
| `effect_ssyc_c` | 15 | `app/scenes/artifact/ArtifactLevelUpLayer.luac:705` |
| `effect_lingjiang_b` | 14 | `app/scenes/activity/ActivityTopButtonCell.luac:93` |
| `effect_dazhan_b_5` | 11 | `app/scenes/cloudPalace/CloudPalaceUpLayer.luac:454` |
| `effect_guildboss_hit` | 11 | `app/scenes/countryWar/CountryWarMonsterBossLayer.luac:533` |
| `effect_changjing01_jiemian_baixiaoge` | 11 | `app/scenes/godStrive/GodStriveBetLayer.luac:146` |
| `effect_ssyc_a` | 9 | `app/scenes/artifact/ArtifactLevelUpLayer.luac:413` |
| `effect_huore_hy` | 9 | `app/scenes/fierce/FierceButtonCell.luac:59` |
| `effect_bxtd_1` | 9 | `app/scenes/netherWorld/NetherWorldMapLayer.luac:503` |
| `effect_bxtd_2` | 9 | `app/scenes/netherWorld/NetherWorldMapLayer.luac:507` |
| `effect_xlxd_bg` | 9 | `app/scenes/soulPve/SoulPveStageLayer.luac:229` |
| `effect_szfb_saoguang` | 8 | `app/scenes/common/CommonHandBookActivePop.luac:83` |
| `effect_BG_lianhuatai` | 8 | `app/scenes/coolName/CoolNameMainLayer.luac:431` |
| `effect_huzhen_start_04` | 8 | `app/scenes/dress/DressBlessLayer.luac:392` |
| `effect_xgkkqtx` | 7 | `app/scenes/activeChapter/ActiveChapterScrollLayer.luac:110` |
| `effect_jingji_s_za` | 7 | `app/scenes/arena/LadderItem.luac:216` |
| `effect_guildboss_shengji` | 7 | `app/scenes/bloodDemon/BloodDemonBossLayer.luac:76` |
| `effect_dazhan_die` | 7 | `app/scenes/cloudPalace/CloudPalaceUpLayer.luac:531` |
| `effect_jct_buff` | 7 | `app/scenes/guild/GuildDungeonDetailLayer.luac:162` |
| `effect_shenshou_chuxian` | 7 | `app/scenes/magic/MagicRankShowLayer.luac:70` |
| `effect_leiyinsi_bg` | 7 | `app/scenes/thunderTemple/ThunderTempleFinaHistoryLayer.luac:408` |
| `effect_win_4` | 6 | `app/scenes/battle/summary/BSAwardAnimationNode.luac:110` |
| `effect_win_9` | 6 | `app/scenes/battle/summary/BSAwardAnimationNode.luac:113` |
| `effect_win_10` | 6 | `app/scenes/battle/summary/BSAwardAnimationNode.luac:116` |
| `effect_szqh_qiehuan` | 6 | `app/scenes/dress/DressUIHelper.luac:435` |
| `effect_baopen` | 5 | `app/common/CommonProcessScoreNode.luac:211` |
| `effect_finger` | 5 | `app/scenes/battle/summary/BSFailureTipPanelAnimationNode.luac:269` |
| `effect_dazhan_die_4` | 5 | `app/scenes/cloudPalace/CloudPalaceUpLayer.luac:535` |
| `effect_jct_buff_zi` | 5 | `app/scenes/dressDrawActivity/DressDrawMainLayer.luac:201` |
| `effect_bg_hs` | 5 | `app/scenes/fairFightChallenge/FairFightChallengeMainLayer.luac:760` |
| `effect_bg_sjdf` | 5 | `app/scenes/fiveFinger/FiveFingerMainLayer.luac:138` |
| `effect_soul_round_up` | 5 | `app/scenes/fiveFinger/FiveFingerStageKnightNode.luac:159` |
| `effect_ui_syyc_2` | 5 | `app/scenes/wing/WingResonanceLayer.luac:112` |

## 主城逐条动态（MainCityLayer.luac）

| 行号 | 原版动作 | 接入状态 |
|---:|---|---|
| 312 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 313 | `EaseBackOut` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 314 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 316 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 317 | `EaseExponentialOut` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 318 | `Sequence,CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 321 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1092 | `RotateTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1093 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1115 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1116 | `EaseBackOut` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1117 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1119 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1120 | `EaseExponentialOut` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1121 | `Sequence,CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1124 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1235 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1236 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1237 | `DelayTime` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1238 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1239 | `CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1242 | `Sequence` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1243 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1285 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1286 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1287 | `DelayTime` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1288 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1289 | `CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1292 | `Sequence` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1293 | `runAction` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2126 | `CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2131 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2132 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2133 | `DelayTime` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2134 | `ScaleTo` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2135 | `CallFunc` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2138 | `Sequence` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 2139 | `RepeatForever` | 已按原版参数直译接入 `modules/pages/main-city.js` |
| 1306 | `EffectNode.new("effect_ui01_button_rotate")` | 由 `EffectPlayer` 30FPS 帧引擎播放 |

## 验收口径

- 连续帧截图验证：同一界面在 t=0.05s / 0.20s / 0.40s 的像素必须不同，且满足原版时长与缓动。
- 动态参数（时长、缩放、位移、缓动类型、特效名）须能回溯到上表 `文件:行号`。
- `tools/lua_dynamics_e2e.html` 自动核对原版清单与 Web 运行时的一致性。
