-- 离线数据桩：只补原版依赖原生 SDK / 联网服务端返回的运行时数据，
-- 在原版 GlobalVar 初始化完成后注入；所有业务 Lua 保持原版一字不改。
if G_PlatformProxy then
  function G_PlatformProxy:getLoginServer()
    return { id = 1, name = '离线服', ip = '127.0.0.1', port = 0, area_id = 1 }
  end
  function G_PlatformProxy:showDebugInfo() end
  function G_PlatformProxy:getUserId() return 'offline_player' end
  function G_PlatformProxy:getUserName() return '离线玩家' end
  function G_PlatformProxy:getServerId() return 1 end
  function G_PlatformProxy:isGuest() return false end
  function G_PlatformProxy:getPayToken() return '' end
  -- 真机 Android 14 AVD 为高画质档，离线不识别设备型号时按高配处理，
  -- 避免原版 MainCityRequestHelper.requestQualitySet 误弹低画质提示
  function G_PlatformProxy:isLowMachine() return false end
end

-- 离线存档：对齐 Android 14 API34 真机基准 18-maincity-full.png / 12-team.png
-- 真机为 1 级 QA/超级服账号（_superStatus=1），由原版 FunctionCheck.funcIsOpened /
-- funcIsVisible 按 function_level_info.super_level 自然判定功能开放与封锁，不绕过原版逻辑
if G_Me and G_Me.userData then
  local u = G_Me.userData
  u.id = 1
  u.name = '随心的灵佛'
  u.level = 1
  u._superStatus = 1
  u.vit = 100
  u.spirit = 30
  u.money = 88880000
  u.gold = 880000
  u.power = 3143
end
if G_Me and G_Me.vipData then
  G_Me.vipData._level = 0
end

-- 离线无服务端活动列表时 WListView 尚未 reloadData，等价于服务端下发空列表
local WListView = require("app.ui.WListView")
if WListView then
  local __orig_getCreatedCells = WListView.getCreatedCells
  function WListView:getCreatedCells()
    return __orig_getCreatedCells(self) or {}
  end
end

-- 三圣试炼：play_info 由服务端下发，离线给出三种模式的默认开启数据
if G_Me and G_Me.threeSaintsData then
  local C = require("app.const.ThreeSaintsConst")
  local d = G_Me.threeSaintsData
  for _, mode in ipairs({C.NORMAL, C.ELITE, C.INCUBI}) do
    if not d._PlayInfo[mode] then
      d._PlayInfo[mode] = { isOpen = 0, nowStage = 1 }
    end
  end
end
