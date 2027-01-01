/* 原版明文 Lua 运行时桥接（P0）
 * 唯一真相：rea_work/extracted 下的 7084 份原版 .luac 均为明文 Lua 源码。
 * 本文件不转译、不重写业务逻辑，只做三件事：
 *   1. 启动 Lua 5.3 VM（fengari）并补 Lua 5.1 -> 5.3 兼容垫片
 *   2. 实现 package.loaders，从原版解包目录按需加载明文 Lua
 *   3. 提供 cocos2d-x C++ 侧最小桥接桩（按原版真实报错逐项扩展）
 * 业务代码全部保持原版一字不改。
 */
(function (global, fengari) {
  'use strict';
  const { lua, lauxlib, lualib, to_luastring, to_jsstring } = fengari || global.fengari;

  const BRIDGE_LUA = `
cc = cc or {}
cc.Action = cc.Action or {}
-- cocos2d-x Node 节点树桥接骨架：保留原版 Lua 构建的真实父子结构，P2 再同步到 CSB DOM
cc.Node = cc.Node or {}
-- 注意：不给 cc.Node 设通用 __index 兜底，否则未初始化字段（如 _scriptEventListeners_）
-- 会被误读成函数，导致原版 Lua 逻辑错乱；缺方法按真实报错逐项补。
tolua = setmetatable(tolua or {}, {__index = function() return function() return nil end end})
function tolua.cast(u) return u end
function tolua.type() return 'userdata' end
function tolua.isnull() return false end
-- DOM 桥接钩子：未挂载舞台时为 noop，LuaDomBridge.attach 时接管
__orig_dom_sync = __orig_dom_sync or function() end
__orig_dom_register = __orig_dom_register or function() end
-- 原版 cc.Label / ccui.Text 排版度量（Cocos 标签内容尺寸随文本自动撑开）：
-- 全角 CJK 步进 = 字号，半角字母数字约 0.56 字号，行高 1.3 倍；用于锚点定位与居中
function __orig_label_metrics(txt, size)
  local s = tostring(txt or '')
  local f = tonumber(size) or 20
  local w = 0
  for _, cp in utf8.codes(s) do
    if cp == 10 or cp == 13 then
    elseif cp >= 0x2E80 then w = w + f
    elseif cp == 32 then w = w + f * 0.3
    else w = w + f * 0.56 end
  end
  if w < 1 then w = 1 end
  return math.floor(w + 0.5), math.ceil(f * 1.3)
end
-- 帧事件与调度器引擎桥接：framework/cocos2dx/NodeEx.luac 通过 tolua.getcfunction 取 C 侧实现
cc.NODE_EVENT = cc.NODE_EVENT or 0
cc.NODE_ENTER_FRAME_EVENT = cc.NODE_ENTER_FRAME_EVENT or 1
cc.NODE_TOUCH_EVENT = cc.NODE_TOUCH_EVENT or 2
cc.NODE_TOUCH_CAPTURE_EVENT = cc.NODE_TOUCH_CAPTURE_EVENT or 3
cc.KEYPAD_EVENT = cc.KEYPAD_EVENT or 4
cc.ACCELERATE_EVENT = cc.ACCELERATE_EVENT or 5
function tolua.getcfunction(obj, name)
  if obj and name and type(cc.Node) == 'table' then
    local impl = cc.Node['__c_' .. name]
    if impl then return impl end
  end
  return function() return nil end
end
function cc.Node:create()
  return setmetatable({children = {}, parent = nil, name = '', visible = true,
    x = 0, y = 0, sx = 1, sy = 1, opacity = 255, tag = 0, z = 0,
    width = 0, height = 0, ax = 0, ay = 0}, {__index = self})
end
function cc.Node:setName(n) self.name = tostring(n or '') return self end
function cc.Node:getName() return self.name end
-- Cocos 语义：向已运行场景树 addChild 时，新子树立即收到 onEnter / NODE_EVENT('enter')
local function __orig_in_running_scene(n)
  local running = cc.Director:getInstance():getRunningScene()
  local guard = 0
  while n and guard < 256 do
    if n == running then return true end
    n = n.parent
    guard = guard + 1
  end
  return false
end
function cc.Node:addChild(c, z, tag)
  if c then
    c.parent = self; c.z = z or c.z or 0; c.tag = tag or c.tag or 0; table.insert(self.children, c)
    -- 向已运行场景树挂载子树时，整棵子树都要收到 enter（Cocos addChild 语义）；
    -- __orig_enter_tree 按 __entered 去重，避免重复 onEnter / 重入
    if __orig_in_running_scene(self) then __orig_enter_tree(c) end
  end
  return c
end
function cc.Node:removeChild(c)
  if c then
    -- Cocos 语义：节点离开运行树时触发 onExit / NODE_EVENT('exit')，并清除 entered 标志；
    -- 否则 G_widgets 池化复用的组件（如 mainmenu）重新挂到新场景时不会触发 onEnter，
    -- 导致 MainMenuWidget._enableClick 永远为 false、底部导航点击被吞。
    if c.__entered then
      c.__entered = nil
      __orig_dispatch_node_event(c, 'exit')
      if type(c.onExit) == 'function' then pcall(c.onExit, c) end
    end
    for i = #(self.children or {}), 1, -1 do
      if self.children[i] == c then table.remove(self.children, i); break end
    end
    if __orig_dom_drop then __orig_dom_drop(c) end
    c.parent = nil
    __orig_dom_sync(self)
  end
  return self
end
function cc.Node:removeChildByName(n)
  for i = #(self.children or {}), 1, -1 do
    local c = self.children[i]
    if c and c.name == n then
      if c.__entered then
        c.__entered = nil
        __orig_dispatch_node_event(c, 'exit')
        if type(c.onExit) == 'function' then pcall(c.onExit, c) end
      end
      table.remove(self.children, i)
      if __orig_dom_drop then __orig_dom_drop(c) end
      c.parent = nil
      __orig_dom_sync(self)
      return c
    end
  end
  return nil
end
function cc.Node:removeFromParent() if self.parent then self.parent:removeChild(self) end return self end
function cc.Node:removeAllChildren()
  for _, c in ipairs(self.children or {}) do
    if __orig_dom_drop then __orig_dom_drop(c) end
    c.parent = nil
  end
  self.children = {}
  if __orig_dom_sync then __orig_dom_sync(self) end
end
function cc.Node:getChildren() return self.children or {} end
function cc.Node:getParent() return self.parent end
function cc.Node:isRunning() return self.__running ~= false end
function cc.Node:sortAllChildren() return self end
-- 原版 MissionIslandBaseScroller:_setSelectedIndex 用 reorderChild 调整岛屿层级（按 z 值渲染）
function cc.Node:reorderChild(c, z)
  if c then c.z = z or c.z or 0; if __orig_dom_sync then __orig_dom_sync(c) end end
  return self
end
function cc.Node:seekNodeByName(n)
  if self.name == n then return self end
  for _, c in ipairs(self.children or {}) do
    local r = c.seekNodeByName and c:seekNodeByName(n)
    if r then return r end
  end
  return nil
end
function cc.Node:getSubNodeByName(n) return self:seekNodeByName(n) end
function cc.Node:getChildByName(n) return self:seekNodeByName(n) end
function cc.Node:getChildByTag(tag)
  for _, c in ipairs(self.children or {}) do
    if c.tag == tag then return c end
  end
  return nil
end
function cc.Node:setPosition(x, y) if type(x) == 'table' then self.x, self.y = x.x or 0, x.y or 0 else self.x, self.y = x or 0, y or 0 end return self end
function cc.Node:getPosition() return self.x or 0, self.y or 0 end
function cc.Node:setPositionX(x) self.x = x or 0 return self end
function cc.Node:setPositionY(y) self.y = y or 0 return self end
function cc.Node:setAnchorPoint(a, b) if type(a) == 'table' then self.ax, self.ay = a.x or 0, a.y or 0 else self.ax, self.ay = a or 0, b or 0 end return self end
function cc.Node:getAnchorPoint() return {x = self.ax or 0, y = self.ay or 0} end
function cc.Node:setBackGroundImageScale9Enabled(v) self.__bgScale9 = (v == true); return self end
function cc.Node:setBackGroundImageCapInsets(r) self.__bgCapInsets = r; return self end
function cc.Node:isBackGroundImageScale9Enabled() return self.__bgScale9 == true end
function cc.Node:setExtendCellHeight(h) self.__extendCellHeight = h or 0; return self end
function cc.Node:setScale(s, sy) self.sx = tonumber(s) or 1; self.sy = (sy == nil) and self.sx or (tonumber(sy) or 1) return self end
function cc.Node:getScale() return self.sx or 1 end
function cc.Node:getScaleX() return self.sx or 1 end
function cc.Node:getScaleY() return self.sy or 1 end
function cc.Node:getPositionX() return self.x or 0 end
function cc.Node:getPositionY() return self.y or 0 end
function cc.Node:getRotation() return tonumber(self.rotation) or 0 end
-- 原版 Cocos 旋转/倾斜/翻转：EffectNode 特效（刀剑、光圈）、转盘、箭头等大量依赖真实旋转
function cc.Node:setRotation(r) self.rotation = tonumber(r) or 0; return self end
function cc.Node:setRotationSkewX(r) self.rotation = tonumber(r) or 0; return self end
function cc.Node:setRotationSkewY(r) self.rotY = tonumber(r) or 0; return self end
function cc.Node:getRotationSkewX() return tonumber(self.rotation) or 0 end
function cc.Node:getRotationSkewY() return tonumber(self.rotY or self.rotation) or 0 end
function cc.Node:setFlippedX(v) self.flipX = (v == true); return self end
function cc.Node:setFlippedY(v) self.flipY = (v == true); return self end
function cc.Node:isFlippedX() return self.flipX == true end
function cc.Node:isFlippedY() return self.flipY == true end
function cc.Node:setScaleX(s) self.sx = tonumber(s) or 1 return self end
function cc.Node:setScaleY(s) self.sy = tonumber(s) or 1 return self end
function cc.Node:setVisible(v) self.visible = v ~= false return self end
function cc.Node:isVisible() return self.visible ~= false end
function cc.Node:setOpacity(o) self.opacity = tonumber(o) or 255 return self end
function cc.Node:getOpacity() return self.opacity or 255 end
-- 原版不透明度/颜色级联开关：默认关闭（子节点不继承父透明度），显式开启才向下传导
function cc.Node:setCascadeOpacityEnabled(v) self.cascadeOpacity = (v == true); return self end
function cc.Node:isCascadeOpacityEnabled() return self.cascadeOpacity == true end
function cc.Node:setCascadeColorEnabled(v) self.cascadeColor = (v == true); return self end
function cc.Node:isCascadeColorEnabled() return self.cascadeColor == true end
function cc.Node:getColorOffset() return self._colorOffset or cc.c4f(0, 0, 0, 0) end
function cc.Node:setColorOffset(c) self._colorOffset = c return self end
-- 原版 Label/Widget 颜色与描边：NodeExtend.updateLabel & KnightItem 竖排名字牌按此设置
function cc.Node:setColor(c)
  if type(c) == 'table' and c.r ~= nil then self.color, self.textColor = c, c end
  return self
end
function cc.Node:setTextColor(c) self.textColor = c return self end
function cc.Node:setFontColor(c) self.textColor = c return self end
function cc.Node:enableOutline(c, size) self.outlineColor, self.outlineSize = c, size or 2 return self end
function cc.Node:enableShadow(...) self.shadowEnabled = true return self end
function cc.Node:setLineHeight(h) self.lineHeight = h; return self end
-- cc.Label / ccui.Text 动态改文案与字号（商店刷新、倒计时、飘字等大量使用）
-- 原版 Label 文案变化后内容尺寸随之重算（锚点 (0.5,0.5) 居中依赖真实宽高）
function __orig_set_text(node, t, fontSize)
  if fontSize ~= nil then node.fontSize = tonumber(fontSize) or 20 end
  if t ~= nil then node.text = tostring(t) end
  local cls = node.class
  if node.text ~= nil and not node.__fixedSize and (cls == nil or cls == 'Label' or cls == 'Text' or cls == 'TextBMFont') then
    node.width, node.height = __orig_label_metrics(node.text, node.fontSize)
  end
  return node
end
function cc.Node:setString(t) return __orig_set_text(self, t, nil) end
function cc.Node:setText(t) return __orig_set_text(self, t, nil) end
function cc.Node:setFontSize(s) return __orig_set_text(self, nil, s) end
function cc.Node:setFontName(f) self.font = f; return self end
function cc.Node:setContentSize(w, h)
  if type(w) == 'table' then self.width, self.height = w.width or 0, w.height or 0 else self.width, self.height = w or 0, h or 0 end
  if (self.width or 0) ~= 0 or (self.height or 0) ~= 0 then self.__fixedSize = true end
  if self.__syncScrollOffset then self:__syncScrollOffset() end
  return self
end
function cc.Node:getContentSize() return {width = self.width or 0, height = self.height or 0} end
function cc.Node:getVirtualRendererSize() return {width = self.width or 0, height = self.height or 0} end
function cc.Node:convertToWorldSpace(p)
  local x, y = (p and p.x or 0), (p and p.y or 0)
  local n = self
  while type(n) == 'table' do
    x = x + (n.x or 0)
    y = y + (n.y or 0)
    n = n.parent
  end
  return {x = x, y = y}
end
function cc.Node:convertToNodeSpace(p)
  return {x = (p and p.x or 0) - (self.x or 0), y = (p and p.y or 0) - (self.y or 0)}
end
function cc.Node:getContentOffset() return {x = 0, y = 0} end
-- 原版 ccui.PageView 的页面容器语义（ anniversary/周年庆等页面 addPage 后立刻 getPage:initUI ）
function cc.Node:addPage(page)
  if page then
    self.__pages = self.__pages or {}
    table.insert(self.__pages, page)
    self:addChild(page)
  end
  return self
end
function cc.Node:insertPage(page, i)
  if page then
    self.__pages = self.__pages or {}
    table.insert(self.__pages, (i or 0) + 1, page)
    self:addChild(page)
  end
  return self
end
function cc.Node:getPage(i)
  return self.__pages and self.__pages[(i or 0) + 1] or nil
end
function cc.Node:getPageCount() return #(self.__pages or {}) end
function cc.Node:getCurrentPageIndex() return self.__curPage or 0 end
function cc.Node:goToPage(i) self.__curPage = i or 0; return self end
function cc.Node:removeAllPages()
  for _, p in ipairs(self.__pages or {}) do if p.parent then p:removeFromParent() end end
  self.__pages = {}
  return self
end
-- 原版 ccui.ListView 的 item 容器语义（活动/礼包列表 pushBackCustomItem 等）
function cc.Node:pushBackCustomItem(item)
  if item then
    self.__items = self.__items or {}
    table.insert(self.__items, item)
    self:addChild(item)
  end
  return self
end
function cc.Node:insertCustomItem(item, i)
  if item then
    self.__items = self.__items or {}
    table.insert(self.__items, (i or 0) + 1, item)
    self:addChild(item)
  end
  return self
end
function cc.Node:removeLastItem()
  local items = self.__items or {}
  local item = table.remove(items)
  if item and item.parent then item:removeFromParent() end
  return item
end
function cc.Node:removeItem(i)
  local item = self.__items and table.remove(self.__items, (i or 0) + 1)
  if item and item.parent then item:removeFromParent() end
  return item
end
function cc.Node:getItem(i) return self.__items and self.__items[(i or 0) + 1] or nil end
function cc.Node:getItems() return self.__items or {} end
function cc.Node:getIndex(item)
  for i, v in ipairs(self.__items or {}) do if v == item then return i - 1 end end
  return -1
end
function cc.Node:removeAllItems()
  for _, v in ipairs(self.__items or {}) do if v.parent then v:removeFromParent() end end
  self.__items = {}
  return self
end
function cc.Node:setItemsMargin(m) self.__itemsMargin = m or 0; return self end
function cc.Node:getItemsMargin() return self.__itemsMargin or 0 end
function cc.Node:scrollToItem(i) return self end
function cc.Node:jumpToItem(i) return self end
function cc.Node:ignoreAnchorPointForPosition(v) self.__ignoreAnchor = (v == true); return self end
function cc.Node:getCreatedCells() return {} end
cc.TEXT_ALIGNMENT_LEFT = 0
cc.TEXT_ALIGNMENT_CENTER = 1
cc.TEXT_ALIGNMENT_RIGHT = 2
function cc.Node:setTag(t) self.tag = t or 0 return self end
function cc.Node:getTag() return self.tag or 0 end
function cc.Node:setLocalZOrder(z) self.z = z or 0 return self end
function cc.Node:getLocalZOrder() return self.z or 0 end
function cc.Node:setTouchMode(m) self.touchMode = m return self end
function cc.Node:registerScriptTouchHandler(fn) self.touchHandler = fn return self end
-- 原版 WidgetExtend:addTouchEventListenerEx 的滑动距离判定读取这两个 Cocos 触摸位置
function cc.Node:getTouchBeganPosition()
  return rawget(_G, '__orig_touch_start') or {x = 0, y = 0}
end
function cc.Node:getTouchEndPosition()
  return rawget(_G, '__orig_touch_point') or {x = 0, y = 0}
end
function cc.Node:getTouchLocation()
  return rawget(_G, '__orig_touch_point') or {x = 0, y = 0}
end
cc.TOUCHES_ONE_BY_ONE = cc.TOUCHES_ONE_BY_ONE or 0
cc.TOUCH_ALL_AT_ONCE = cc.TOUCH_ALL_AT_ONCE or 1
function cc.Node:setNodeEventEnabled() return self end
function cc.Node:registerScriptHandler() return self end
-- 原版 NodeExtend / UpdateNodeHelper 常用的 Label/Widget 样式方法
for _, __m in ipairs({
  'enableOutline','enableShadow','enableGlow','disableEffect','setFontName','setFontSize',
  'setFontColor','setTextColor','setColor','setTextHorizontalAlignment',
  'setTextVerticalAlignment','setString','setText','setTitleText','setTitleColor',
  'setTitleFontName','setTitleFontSize','setScale9Enabled','setCapInsets',
  'setBackGroundImage','setPressedState','setDisabledState','loadTexture','setSpriteFrame',
  'setTouchEnabled','setSwallowTouches','addTouchEventListener',
  'loadTextureNormal','loadTexturePressed','loadTextureDisabled','setBrightStyle',
  'setContentSize',
  'addClickEventListener','addEventListener','setChecked','setSelected','setBright',
  'setLayoutParameter','setLayoutType','setClippingEnabled','setScrollBarEnabled',
  'setBounceEnabled','setDirection','setInnerContainerSize','setItemMargin',
  'setAnchorPoint','setFlippedX','setFlippedY','setRotation','setRotationSkewX','setRotationSkewY',
  'setSkewX','setSkewY','setZOrder','setGlobalZOrder','setShaderProgram',
  'setBlendFunc','setPosition3D','setScale3D','setCameraMask',
  'getCapInsets','ignoreContentAdaptWithSize','setFlipX','setFlipY',
  'setCascadeOpacityEnabled','setCascadeColorEnabled','setOpacityModifyRGB',
  'setAdditionalTransform','setNormalizedPosition','setPhysicsBody',
  'clearRichElement','pushBackElement','removeAllElements','setPropagateTouchEvents',
  'setVerticalSpace','removeAllPages','addPage','insertPage','goToPage',
  'scrollToPercentHorizontal','scrollToPercentVertical',
  'setTextAreaSize','setCustomScrollThreshold','setUsingCustomScrollThreshold','setTouchMode',
  'setWidth','setHeight','setContentOffset','setContentOffsetInDuration','setClippingRegion',
  'setLineBreakWithoutSpace','setHorizontalAlignment','setVerticalAlignment',
  'retain','release','autoretain','autorelease','getReferenceCount'
}) do
  if not cc.Node[__m] then cc.Node[__m] = function(self) return self end end
end
-- Node 帧事件（EffectNode:play / MagicImg / 各类 scheduleUpdateWithPriorityLua 的真实驱动）
function cc.Node:__c_frame_start()
  if self.__cFrameHandle then return end
  local d = cc.Director:getInstance()
  self.__cFrameHandle = d:scheduleScriptFunc(function(dt)
    for _, lis in ipairs(self.__cFrameListeners or {}) do
      if lis.enable_ ~= false and type(lis.listener_) == 'function' then lis.listener_(dt) end
    end
  end, 0, false)
  if self.__cFrameHandle and d.__schedEntries then
    d.__schedEntries[self.__cFrameHandle].ownerNode = self
  end
end
function cc.Node:__c_frame_stop()
  if self.__cFrameHandle then
    cc.Director:getInstance():unscheduleScriptEntry(self.__cFrameHandle)
    self.__cFrameHandle = nil
  end
end
cc.Node.__c_scheduleUpdate = function(self) self:__c_frame_start() end
cc.Node.__c_unscheduleUpdate = function(self) self:__c_frame_stop() end
cc.Node.__c_addNodeEventListener = function(self, evt, hdl, tag, priority)
  self.__cIndex = (self.__cIndex or 0) + 1
  local lis = { index_ = self.__cIndex, listener_ = hdl, tag_ = tag,
    priority_ = priority or 0, enable_ = true, removed_ = false }
  if evt == cc.NODE_ENTER_FRAME_EVENT then
    self.__cFrameListeners = self.__cFrameListeners or {}
    self.__cFrameListeners[1] = lis
    self:__c_frame_start()
  else
    self.__cEventListeners = self.__cEventListeners or {}
    self.__cEventListeners[evt] = self.__cEventListeners[evt] or {}
    lis.evt = evt
    table.insert(self.__cEventListeners[evt], lis)
  end
  return self.__cIndex
end
cc.Node.__c_removeNodeEventListener = function(self, idx)
  for _, liss in pairs(self.__cEventListeners or {}) do
    for i, v in ipairs(liss) do
      if v.index_ == idx then table.remove(liss, i); return end
    end
  end
end
cc.Node.__c_removeNodeEventListenersByEvent = function(self, evt)
  if evt == cc.NODE_ENTER_FRAME_EVENT then
    self.__cFrameListeners = nil
    self:__c_frame_stop()
  elseif self.__cEventListeners then
    self.__cEventListeners[evt] = nil
  end
end
function cc.Node:scheduleUpdate() self:__c_frame_start(); return self end
function cc.Node:unscheduleUpdate() self:__c_frame_stop(); self.__cFrameListeners = nil; return self end
function cc.Node:scheduleUpdateWithPriorityLua(listener, priority)
  self:__c_frame_stop()
  self.__cFrameListeners = { { listener_ = listener, priority_ = priority or 0, enable_ = true } }
  self:__c_frame_start()
  return self
end
function cc.Node:schedule(fn, interval)
  if type(fn) ~= 'function' then return self end
  self.__cTimers = self.__cTimers or {}
  local h = cc.Director:getInstance():scheduleScriptFunc(function(dt)
    if self.__cTimers and self.__cTimers[fn] then fn(dt) end
  end, interval or 0, false)
  self.__cTimers[fn] = h
  return self
end
function cc.Node:scheduleOnce(fn, delay)
  if type(fn) ~= 'function' then return self end
  local d = cc.Director:getInstance()
  local h
  h = d:scheduleScriptFunc(function(dt)
    d:unscheduleScriptEntry(h)
    fn(dt)
  end, delay or 0, false)
  return self
end
function cc.Node:unschedule(fn)
  if self.__cTimers and fn then
    cc.Director:getInstance():unscheduleScriptEntry(self.__cTimers[fn])
    self.__cTimers[fn] = nil
  end
  return self
end
cc.Scene = cc.Scene or setmetatable({}, {__index = cc.Node})
function cc.Scene:create() return cc.Node.create(self) end
cc.Layer = cc.Layer or setmetatable({}, {__index = cc.Node})
function cc.Layer:create() return cc.Node.create(self) end
cc.LayerColor = cc.LayerColor or setmetatable({}, {__index = cc.Layer})
function cc.LayerColor:create(color, w, h)
  local n = cc.Node.create(self)
  n.class = 'LayerColor'
  if type(color) == 'table' then
    n.color = color
    n.opacity = color.a ~= nil and (color.a > 1 and color.a or color.a * 255) or 255
  end
  n.width, n.height = w or 640, h or 1138
  return n
end
function cc.Node:setTouchSwallowEnabled(v) self.swallow = v return self end
function cc.Node:setTexture(p) self.texture = __orig_resolve_texture(p); return self end
-- 原版 TopRoleInfo 等头像/遮罩使用 cc.ClippingNode：桥接层仅保留子节点与模板槽位
cc.ClippingNode = cc.ClippingNode or setmetatable({}, {__index = cc.Node})
function cc.ClippingNode:create(stencil)
  local n = cc.Node.create(self)
  n.class = 'ClippingNode'
  if stencil then n.stencil = stencil end
  return n
end
function cc.ClippingNode:setStencil(s)
  self.stencil = s
  if type(s) == 'table' then
    self.stencilTex = s.texture or ''
    self.stencilFrame = s.frameName or ''
    self.stencilX, self.stencilY = s.x or 0, s.y or 0
    self.stencilW, self.stencilH = s.width or 0, s.height or 0
    self.stencilAx, self.stencilAy = s.ax or 0, s.ay or 0
    self.inverted = self.inverted == true
  end
  if __orig_dom_sync then __orig_dom_sync(self) end
  return self
end
function cc.ClippingNode:setInverted(v) self.inverted = v == true; if __orig_dom_sync then __orig_dom_sync(self) end; return self end
function cc.ClippingNode:setAlphaThreshold(v) self.alphaThreshold = v; return self end
-- 原版环形进度条：桥接为承载进度贴图的节点，保留百分比状态
cc.PROGRESS_TIMER_TYPE_RADIAL = cc.PROGRESS_TIMER_TYPE_RADIAL or 1
cc.PROGRESS_TIMER_TYPE_BAR = cc.PROGRESS_TIMER_TYPE_BAR or 0
cc.ProgressTimer = cc.ProgressTimer or setmetatable({}, {__index = cc.Node})
function cc.ProgressTimer:create(sprite)
  local n = cc.Node.create(self)
  n.class = 'ProgressTimer'
  n.ax, n.ay = 0.5, 0.5 -- Cocos ProgressTimer 默认锚点 (0.5,0.5)
  if type(sprite) == 'table' then
    n.texture = sprite.texture
    n.width, n.height = sprite.width, sprite.height
    n.sprite = sprite
  end
  n.percentage = 0
  return n
end
function cc.ProgressTimer:setType(t) self.progressType = t; if __orig_dom_sync then __orig_dom_sync(self) end return self end
function cc.ProgressTimer:setPercentage(p) self.percentage = p; if __orig_dom_sync then __orig_dom_sync(self) end return self end
function cc.ProgressTimer:getPercentage() return self.percentage or 0 end
function cc.ProgressTimer:setMidpoint(x, y) self.midpoint = x; return self end
function cc.ProgressTimer:setBarChangeRate(x, y) self.barChangeRate = x; return self end
function cc.ProgressTimer:setReverseDirection(v) self.reverseDir = v; if __orig_dom_sync then __orig_dom_sync(self) end return self end
function cc.ProgressTimer:setSprite(s)
  self.sprite = s
  self.texture = s and s.texture or nil
  self.width, self.height = s and s.width, s and s.height
  return self
end
-- 原版 TabButtonsHelper:updateTabButtons 用 btnTemplate:clone() 复制页签模板
-- 复制时不能带上桥接层的 uid（lightuserdata 键）：否则所有克隆节点共用同一个 uid，
-- 多个页签在 DOM 里坍缩成一个（TabButtonsHelper 只创建出最后一个 Button_tab_5）。
local __orig_clone_skip = {
  parent = true, children = true, __byName = true,
  __entered = true, __cFrameHandle = true, __cFrameListeners = true,
  __orig_dom_scene_root = true, __node_event_handle__ = true,
}
function cc.Node:clone()
  local function copy(n)
    local c = setmetatable({}, getmetatable(n) or {__index = cc.Node})
    for k, v in pairs(n) do
      if type(k) ~= 'userdata' and not __orig_clone_skip[k] then c[k] = v end
    end
    c.children = {}
    for _, ch in ipairs(n.children or {}) do
      local cc2 = copy(ch); cc2.parent = c; c.children[#c.children + 1] = cc2
    end
    return c
  end
  return copy(self)
end
-- 原版 WListView / TableView 标准引擎类与常量
cc.size = cc.size or function(w, h) return {width = w or 0, height = h or 0} end
cc.SCROLLVIEW_DIRECTION_NONE = 0
cc.SCROLLVIEW_DIRECTION_HORIZONTAL = 1
cc.SCROLLVIEW_DIRECTION_VERTICAL = 2
cc.TABLEVIEW_FILL_TOPDOWN = 0
cc.TABLEVIEW_FILL_BOTTOMUP = 1
cc.TABLECELL_TOUCHED = 1
cc.TABLECELL_SIZE_FOR_INDEX = 2
cc.TABLECELL_SIZE_AT_INDEX = 3
cc.NUMBER_OF_CELLS_IN_TABLEVIEW = 4
cc.TableView = cc.TableView or setmetatable({}, {__index = cc.Node})
function cc.TableView:create(size)
  local n = cc.Node.create(self)
  n.width, n.height = (size and size.width) or 0, (size and size.height) or 0
  return n
end
function cc.TableView:setDelegate() return self end
function cc.TableView:setVerticalFillOrder(o) self.fillOrder = o return self end
function cc.TableView:registerScriptHandler(fn, h) self['handler_' .. tostring(h)] = fn return self end
function cc.TableView:reloadData()
  local fn = self['handler_' .. cc.NUMBER_OF_CELLS_IN_TABLEVIEW]
  if fn then self._cellCount = fn(self) or 0 end
  return self
end
-- 离线单机：原版 cc.XMLHttpRequest 网关探活不发真实网络请求
cc.XMLHTTPREQUEST_RESPONSE_STRING = 0
cc.XMLHttpRequest = cc.XMLHttpRequest or {}
function cc.XMLHttpRequest:new()
  local o = { readyState = 0, status = 0, response = '' }
  return setmetatable(o, {__index = cc.XMLHttpRequest})
end
function cc.XMLHttpRequest:open() return self end
function cc.XMLHttpRequest:send() return self end
function cc.XMLHttpRequest:registerScriptHandler(fn) self.handler = fn return self end
-- 原版 cc.FileUtils 默认搜索路径解析：裸资源名按 uiicon/icon 补齐扩展名与路径
function __orig_resolve_texture(p)
  if type(p) ~= 'string' or p == '' then return p end
  local q = string.sub(p, 1, 1) == '#' and string.sub(p, 2) or p
  -- 原版 G_Path.getBattleConfigImage('base', id..'.png') 指向 battle/base/，
  -- 实际法宝底座原图以 icon/instrument/<id>.png 入包（如主角脚下宝箱 99.png）
  local baseId = string.match(q, '^battle/base/(%d+)%.png$')
  if baseId then
    -- 原版包内确有 battle/base/<id>.png（人物脚下的祥云飞剑等法宝底座原画，200x150），
    -- 优先用原图；仅当缺失时才退回 icon/instrument/<id>.png（小图标占位）
    local s0 = __orig_image_size(q)
    if (s0.width or 0) > 0 then return q end
    local inst = 'icon/instrument/' .. baseId .. '.png'
    local s = __orig_image_size(inst)
    if (s.width or 0) > 0 then return inst end
  end
  if string.find(q, '/') or string.find(q, '%.') then return q end
  local full = 'newui/uiicon/icon/' .. q .. '.png'
  local s = __orig_image_size(full)
  if (s.width or 0) > 0 then return full end
  return q
end
local function __tex_size(p)
  if type(p) ~= 'string' or p == '' then return 0, 0 end
  local s = __orig_image_size(__orig_resolve_texture(p))
  return s.width or 0, s.height or 0
end
cc.Sprite = cc.Sprite or setmetatable({}, {__index = cc.Node})
function cc.Sprite:create(filename)
  local n = cc.Node.create(self)
  n.ax, n.ay = 0.5, 0.5 -- Cocos cc.Sprite 默认锚点
  if type(filename) == 'string' and filename ~= '' then
    n.texture = __orig_resolve_texture(filename)
  elseif type(filename) == 'table' and filename.path then
    n.texture = filename.path
  end
  n.width, n.height = __tex_size(n.texture)
  return n
end
function cc.Sprite:createWithSpriteFrameName(name)
  local n = cc.Node.create(self)
  n.ax, n.ay = 0.5, 0.5
  n.texture = name
  return n
end
cc.SpriteLighten = cc.SpriteLighten or setmetatable({}, {__index = cc.Sprite})
function cc.SpriteLighten:createWithSpriteFrameName(name)
  local n = cc.Node.create(self); n.ax, n.ay = 0.5, 0.5; n.frameName = name; return n
end
cc.Label = cc.Label or setmetatable({}, {__index = cc.Node})
-- 全站 Label / ccui.Text 排版依赖 getAutoRenderSize() 计算图标与文字间距
function cc.Node:getAutoRenderSize()
  local txt = (type(self.getString) == 'function' and self:getString()) or self.text or ''
  local w, h = __orig_label_metrics(txt, self.fontSize or 20)
  return {width = w, height = h}
end
-- Cocos cc.Label 继承自 cc.Sprite：默认锚点 (0.5,0.5)，内容尺寸随文案自动撑开
local function __orig_make_label(cls, txt, font, size, dimensions, textAlign)
  local n = cc.Node.create(cls)
  n.text = txt; n.font = font; n.fontSize = tonumber(size) or 20
  n.ax, n.ay = 0.5, 0.5
  n.width, n.height = __orig_label_metrics(txt, n.fontSize)
  if type(dimensions) == 'table' and ((dimensions.width or 0) ~= 0 or (dimensions.height or 0) ~= 0) then
    if (dimensions.width or 0) ~= 0 then n.width = dimensions.width end
    if (dimensions.height or 0) ~= 0 then n.height = dimensions.height end
    n.__fixedSize = true
  end
  if textAlign ~= nil then n.hAlign = textAlign end
  return n
end
function cc.Label:createWithTTF(txt, font, size, dimensions, textAlign)
  return __orig_make_label(self, txt, font, size, dimensions, textAlign)
end
function cc.Label:createWithSystemFont(txt, font, size, dimensions, textAlign)
  return __orig_make_label(self, txt, font, size, dimensions, textAlign)
end
function cc.Label:createWithBMFont(txt, font)
  local n = cc.Node.create(self); n.text = txt; n.font = font; n.fontSize = 20
  n.ax, n.ay = 0.5, 0.5
  n.width, n.height = __orig_label_metrics(txt, 20); return n
end
cc.DrawNode = cc.DrawNode or setmetatable({}, {__index = cc.Node})
function cc.DrawNode:create() return cc.Node.create(self) end
cc.DrawNode = cc.DrawNode or {}
cc.Layer = cc.Layer or {}
cc.SimpleAudioEngine = cc.SimpleAudioEngine or {}
function cc.SimpleAudioEngine:getInstance() return self end
function cc.SimpleAudioEngine:preloadEffect() end
function cc.SimpleAudioEngine:preloadMusic() end
function cc.SimpleAudioEngine:playEffect() return 0 end
function cc.SimpleAudioEngine:stopEffect() end
function cc.SimpleAudioEngine:stopAllEffects() end
function cc.SimpleAudioEngine:pauseEffect() end
function cc.SimpleAudioEngine:pauseAllEffects() end
function cc.SimpleAudioEngine:resumeEffect() end
function cc.SimpleAudioEngine:resumeAllEffects() end
function cc.SimpleAudioEngine:unloadEffect() end
function cc.SimpleAudioEngine:playBackgroundMusic() end
function cc.SimpleAudioEngine:stopBackgroundMusic() end
function cc.SimpleAudioEngine:playMusic() end
function cc.SimpleAudioEngine:stopMusic() end
function cc.SimpleAudioEngine:pauseMusic() end
function cc.SimpleAudioEngine:resumeMusic() end
function cc.SimpleAudioEngine:rewindMusic() end
function cc.SimpleAudioEngine:willPlayMusic() return false end
function cc.SimpleAudioEngine:isMusicPlaying() return false end
function cc.SimpleAudioEngine:getMusicVolume() return self.musicVolume or 1 end
function cc.SimpleAudioEngine:setMusicVolume(v) self.musicVolume = v end
function cc.SimpleAudioEngine:getEffectsVolume() return self.effectsVolume or 1 end
function cc.SimpleAudioEngine:setEffectsVolume(v) self.effectsVolume = v end
cc.Sprite = cc.Sprite or {}
cc.SpriteFrameCache = cc.SpriteFrameCache or {}
function cc.SpriteFrameCache:getInstance() return self end
function cc.SpriteFrameCache:addSpriteFrames(plist, image) return true end
function cc.SpriteFrameCache:removeSpriteFramesFromFile() end
function cc.SpriteFrameCache:getSpriteFrame() return nil end
cc.AnimationCache = cc.AnimationCache or {}
function cc.AnimationCache:getInstance() return self end
cc.ResolutionPolicy = cc.ResolutionPolicy or { EXACT_FIT=0, NO_BORDER=1, SHOW_ALL=2, FIXED_HEIGHT=3, FIXED_WIDTH=4, UNKNOWN=5 }
cc.GLViewImpl = cc.GLViewImpl or {}
function cc.GLViewImpl:createWithRect() return self end
function cc.GLViewImpl:getFrameSize() return {width = 640, height = 1138} end
function cc.GLViewImpl:setDesignResolutionSize() return self end
function cc.rect(x, y, w, h) return {x = x or 0, y = y or 0, width = w or 0, height = h or 0} end
-- cocos2d-x 标准 cc.p 向量函数（原版 Lua 有 4539 处 cc.p 调用）
function cc.p(x, y) if type(x) == 'table' then return {x = x.x or 0, y = x.y or 0} end return {x = x or 0, y = y or 0} end
function cc.pAdd(a, b) return {x = (a.x or 0) + (b.x or 0), y = (a.y or 0) + (b.y or 0)} end
function cc.pSub(a, b) return {x = (a.x or 0) - (b.x or 0), y = (a.y or 0) - (b.y or 0)} end
function cc.pMul(a, s) return {x = (a.x or 0) * s, y = (a.y or 0) * s} end
function cc.pDot(a, b) return (a.x or 0) * (b.x or 0) + (a.y or 0) * (b.y or 0) end
function cc.pCross(a, b) return (a.x or 0) * (b.y or 0) - (a.y or 0) * (b.x or 0) end
function cc.pLengthSQ(a) return cc.pDot(a, a) end
function cc.pLength(a) return math.sqrt(cc.pLengthSQ(a)) end
function cc.pGetLength(a) return cc.pLength(a) end
function cc.pGetDistance(a, b) return cc.pLength(cc.pSub(a, b)) end
function cc.pDistance(a, b) return cc.pGetDistance(a, b) end
function cc.pMidpoint(a, b) return {x = ((a.x or 0) + (b.x or 0)) / 2, y = ((a.y or 0) + (b.y or 0)) / 2} end
function cc.pNormalize(a) local l = cc.pLength(a); if l == 0 then return cc.p(0, 0) end return cc.pMul(a, 1 / l) end
function cc.pNeg(a) return cc.pMul(a, -1) end
function cc.pPerp(a) return {x = -(a.y or 0), y = a.x or 0} end
function cc.pRperp(a) return {x = a.y or 0, y = -(a.x or 0)} end
function cc.pLerp(a, b, t) return cc.pAdd(a, cc.pMul(cc.pSub(b, a), t)) end
function cc.pToAngleSelf(a) return math.atan2(a.y or 0, a.x or 0) end
function cc.pForAngle(a) return {x = math.cos(a), y = math.sin(a)} end
function cc.pFromSize(s) return {x = (s.width or 0) / 2, y = (s.height or 0) / 2} end
function cc.pGetAngle(a, b) return math.acos(math.max(-1, math.min(1, cc.pDot(cc.pNormalize(a), cc.pNormalize(b))))) end
function cc.pRotateByAngle(v, pivot, angle)
  local r = cc.pSub(v, pivot)
  local c, s = math.cos(angle), math.sin(angle)
  return cc.pAdd(pivot, {x = r.x * c - r.y * s, y = r.x * s + r.y * c})
end
sp = sp or {}
-- 原版 sp.Spine 节点：只记录骨骼名与动画状态，渲染由 Spine21Player 按原版 .skel/.atlas 驱动
sp.Spine = sp.Spine or setmetatable({}, {__index = cc.Node})
function sp.Spine:create(skelName, atlasName)
  local n = cc.Node.create(self)
  n.class = 'Spine'
  n.spineName = skelName
  n.spineWidth, n.spineHeight = 640, 1138
  return n
end
function sp.Spine:setToSetupPose() self.spineSetup = true; __orig_dom_sync(self); return self end
function sp.Spine:setAnimation(track, name, loop)
  self.spineTrack = track or 0
  self.spineAni = name
  self.spineLoop = loop ~= false
  __orig_dom_sync(self)
  return self
end
function sp.Spine:addAnimation(track, name, loop, delay)
  self.spineAni = name
  self.spineLoop = loop ~= false
  __orig_dom_sync(self)
  return self
end
function sp.Spine:clearTracks() self.spineCleared = true; __orig_dom_sync(self); return self end
function sp.Spine:setTimeScale(s) self.spineTimeScale = s; __orig_dom_sync(self); return self end
function sp.Spine:setSkin(name) self.spineSkin = name; __orig_dom_sync(self); return self end
function sp.Spine:getBone(name) return {x = 0, y = 0, rotation = 0} end
sp.SpineCache = sp.SpineCache or setmetatable({}, {__index = function() return function() end end})
function sp.SpineCache:getInstance() return self end
-- 返回 false 让原版 SpineCacheManager 走 addSpineAsync 分支，
-- 从而把原版传入的缓存缩放（如 KnightImg 0.47）记录并同步回调
function sp.SpineCache:isSpineLoaded() return false end
function sp.SpineCache:addSpine(path, scale, callback) return true end
sp.__spineCacheScale = sp.__spineCacheScale or {}
function sp.SpineCache:addSpineAsync(path, scale, callback)
  if type(scale) == 'number' and scale > 0 then sp.__spineCacheScale[path] = scale end
  if callback then callback(path) end
  return true
end
function sp.SpineCache:createSkeleton(path)
  local name = __orig_spine_resolve(path)
  if not name or name == '' then return nil end
  local n = sp.Spine:create(name)
  -- 原版 SpineCacheManager 的缓存缩放（如 KnightImg 的 0.47），供骨骼绘制等比缩放
  n.spineScale = sp.__spineCacheScale[path] or 1
  return n
end
ccui = ccui or {}
for _, __cls in ipairs({
  'Widget','Button','ImageView','Text','TextAtlas','TextField','RichText','Layout',
  'ScrollView','ListView','PageView','LoadingBar','Slider','CheckBox','Scale9Sprite',
  'SingleNode','HBox','VBox','RelativeBox','AbstractButton','TextBMFont'
}) do
  ccui[__cls] = ccui[__cls] or setmetatable({}, {__index = (__cls == 'Widget' and cc.Node or ccui.Widget)})
end
ccui.TextureResType = ccui.TextureResType or { localType = 0, plistType = 1 }
ccui.Helper = ccui.Helper or {}
function ccui.Helper:doLayout() end
function ccui.Helper:seekNodeByName(root, name)
  if not root then return nil end
  if root.name == name then return root end
  for _, c in ipairs(root.children or {}) do
    local r = ccui.Helper:seekNodeByName(c, name)
    if r then return r end
  end
  return nil
end
function ccui.Widget:setSwallowTouches(v) self.swallow = v return self end
function ccui.Widget:setTouchEnabled(v) self.touchEnabled = v return self end
function ccui.Widget:addTouchEventListener(fn) self.touchListener = fn return self end
function ccui.Widget:addClickEventListener(fn) self.clickListener = fn return self end
-- 原版 ccui.Button 三态贴图（normalData/pressedData/disabledData）：
-- TabButtonsHelper.setSelected 对选中页签依次 setEnabled(false) -> setBright(true) -> setBrightStyle(highlight)，
-- cocos2d-x Button 语义下最终显示 pressedData 贴图（img_com_tab_big01），取消选中 setBrightStyle(none) 不改变当前态
local function __orig_btn_apply(self)
  local st = rawget(self, '__btnState')
  if not st then return end
  local tex
  if st == 'pressed' then tex = self.texPressed
  elseif st == 'disabled' then tex = self.texDisabled
  else tex = self.texNormal end
  if type(tex) == 'string' and tex ~= '' then self.texture = tex end
  if __orig_dom_sync then __orig_dom_sync(self) end
end
function ccui.Widget:setEnabled(v)
  self.enabled = v ~= false
  if self.class == 'Button' then
    if self.enabled then
      self.__btnState = (self.brightStyle == 1 and self.bright ~= false) and 'pressed' or 'normal'
    else
      self.__btnState = 'disabled'
    end
    __orig_btn_apply(self)
  end
  return self
end
function ccui.Widget:setBright(v)
  self.bright = v ~= false
  if self.class == 'Button' then
    if self.bright then
      self.brightStyle = 0
      self.__btnState = 'normal'
    else
      self.__btnState = 'disabled'
    end
    __orig_btn_apply(self)
  end
  return self
end
function ccui.Widget:setBrightStyle(style)
  self.brightStyle = style
  if self.class == 'Button' then
    if self.bright ~= false then
      if style == 1 then self.__btnState = 'pressed'
      elseif style == 0 then self.__btnState = 'normal' end
      __orig_btn_apply(self)
    end
  end
  return self
end
function ccui.Widget:setTitleText(t) self.title = t return self end
function ccui.Widget:setString(t) return __orig_set_text(self, t, nil) end
-- 原版大量通过 getVirtualRenderer() 操作底层 Label/Scale9Sprite 渲染器；
-- 在引擎桥接层直接返回控件自身并补齐这些渲染器方法，不改业务 Lua
function ccui.Widget:getVirtualRenderer() return self end
function ccui.Widget:getSprite() return self end
function ccui.Widget:setState(s) self.state = s return self end
function ccui.Widget:setLineHeight(h) self.lineHeight = h return self end
function ccui.Widget:setLineBreakWithoutSpace(v) self.lineBreakWithoutSpace = v return self end
function ccui.Widget:setMaxLineWidth(w) self.maxLineWidth = w return self end
function cc.Node:getCascadeBoundingBox()
  return { x = self.x or 0, y = self.y or 0, width = self.width or 0, height = self.height or 0 }
end
function ccui.Widget:loadTexture(p)
  self.texture = type(p) == 'string' and __orig_resolve_texture(p) or p
  self.width, self.height = __tex_size(self.texture)
  return self
end
function ccui.Widget:loadTextureNormal(p)
  self.texture = type(p) == 'string' and __orig_resolve_texture(p) or p
  self.width, self.height = __tex_size(self.texture)
  return self
end
-- 原版 ccui 标准构造器：保留贴图参数与真实内容尺寸，供 getContentSize()/DOM 桥接使用
function ccui.Layout:create()
  local n = cc.Node.create(self); n.class = 'Layout'; return n
end
function ccui.ImageView:create(p, resType)
  local n = cc.Node.create(self)
  n.ax, n.ay = 0.5, 0.5
  n.class = 'ImageView'
  if type(p) == 'string' and p ~= '' then
    n.texture = __orig_resolve_texture(p)
    n.width, n.height = __tex_size(n.texture)
  end
  return n
end
function ccui.Button:create(normal, pressed, disabled, resType)
  local n = cc.Node.create(self)
  n.ax, n.ay = 0.5, 0.5
  n.class = 'Button'
  if type(normal) == 'string' and normal ~= '' then
    n.texture = __orig_resolve_texture(normal)
    n.width, n.height = __tex_size(n.texture)
  end
  return n
end
function ccui.Text:create(txt, font, size)
  local n = cc.Node.create(self)
  n.class = 'Text'; n.ax, n.ay = 0.5, 0.5
  n.text = tostring(txt == nil and '' or txt); n.font = font; n.fontSize = tonumber(size) or 20
  n.width, n.height = __orig_label_metrics(n.text, n.fontSize)
  return n
end
function ccui.TextBMFont:create(txt, font)
  local n = cc.Node.create(self)
  n.class = 'TextBMFont'; n.text = txt; n.font = font; n.fontSize = 20
  return n
end
-- 原版 CommonInputBox 等依赖 ccui.EditBox 输入控件
ccui.EditBox = ccui.EditBox or setmetatable({}, {__index = ccui.Widget})
function ccui.EditBox:create(size, bgUrl, ...)
  local n = cc.Node.create(self)
  n.class = 'EditBox'
  n.width = (type(size) == 'table' and size.width) or 200
  n.height = (type(size) == 'table' and size.height) or 40
  n.text = ''
  if type(bgUrl) == 'string' and bgUrl ~= '' then n.texture = __orig_resolve_texture(bgUrl) end
  return n
end
for _, __m in ipairs({'setFont','setPlaceholderFont','setFontColor','setPlaceHolder',
  'setPlaceholderFontColor','setInputMode','setReturnType','setMaxLength','setInputFlag',
  'setEditBoxDelegate','setPlaceholderText','registerScriptEditBoxHandler',
  'setEditBoxSize','setControlSize'}) do
  ccui.EditBox[__m] = function(self, a, b)
    if (__m == 'setEditBoxSize' or __m == 'setControlSize') and type(a) == 'number' then
      self.width, self.height = a, b
    end
    return self
  end
end
function ccui.EditBox:setText(v) self.text = tostring(v or ''); return self end
function ccui.EditBox:setString(v) self.text = tostring(v or ''); return self end
function ccui.EditBox:getText() return self.text or '' end
function ccui.EditBox:getString() return self.text or '' end
function ccui.ScrollView:create()
  local n = cc.Node.create(self); n.class = 'ScrollView'; return n
end
function ccui.ListView:create()
  local n = cc.Node.create(self); n.class = 'ListView'; return n
end
-- 原版 RichTextExtend 依赖的 ccui.RichElement* 标准类
ccui.RichElementText = ccui.RichElementText or {}
function ccui.RichElementText:create(tag, color, opacity, text, fontName, fontSize, outlineColor, outlineSize)
  return setmetatable({tag = tag, color = color, opacity = opacity, text = text,
    fontName = fontName, fontSize = fontSize,
    outlineColor = outlineColor, outlineSize = outlineSize}, {__index = ccui.RichElementText})
end
ccui.RichElementImage = ccui.RichElementImage or {}
function ccui.RichElementImage:create(tag, color, opacity, path, ...)
  return setmetatable({tag = tag, color = color, opacity = opacity, texture = path},
    {__index = ccui.RichElementImage})
end
ccui.RichElementCustomNode = ccui.RichElementCustomNode or {}
function ccui.RichElementCustomNode:create(tag, color, opacity, node, ...)
  return setmetatable({tag = tag, color = color, opacity = opacity, node = node},
    {__index = ccui.RichElementCustomNode})
end
-- ccui.LoadingBar 百分比：原版 TopBarWidget:_updateLevelView 等调用 setPercent(exp/needExp*100)
function cc.Node:setPercent(p)
  self.percent = tonumber(p) or 0
  if __orig_dom_sync then __orig_dom_sync(self) end
  return self
end
function cc.Node:getPercent() return self.percent or 100 end
-- 原版 ccui.RichText：按元素累加排版尺寸与纯文本，并把分段样式（颜色/字号/描边）输出给 DOM 桥接，
-- 供 CommonMovingHint 弹幕、聊天、公告等富文本使用（RichTextExtend.luac 负责按 JSON 创建 RichElement）
local function __rt_json_esc(s)
  s = tostring(s or '')
  s = s:gsub('\\\\', '\\\\\\\\'):gsub('"', '\\\\"'):gsub('\\r', ''):gsub('\\n', '\\\\n')
  return s
end
function ccui.RichText:create()
  local n = cc.Node.create(self)
  n.class = 'RichText'
  n.__rtEls = {}
  n.width, n.height = 0, 0
  return n
end
function ccui.RichText:clearRichElement()
  self.__rtEls = {}
  self.text = ''
  self.width, self.height = 0, 0
  self.rtJson = ''
  return self
end
function ccui.RichText:pushBackElement(el)
  local els = self.__rtEls or {}
  self.__rtEls = els
  table.insert(els, el)
  local w, h = 0, 0
  local txt, parts = {}, {}
  for i = 1, #els do
    local e = els[i]
    local fs = tonumber(e.fontSize) or 20
    if e.text and e.text ~= '' then
      local n = utf8.len(e.text) or #e.text
      w = w + n * fs
      if fs * 1.3 > h then h = math.ceil(fs * 1.3) end
      table.insert(txt, e.text)
      local c = e.color or {}
      local s = '{"t":"' .. __rt_json_esc(e.text) .. '","c":[' ..
        math.floor(tonumber(c.r) or 255) .. ',' .. math.floor(tonumber(c.g) or 255) .. ',' .. math.floor(tonumber(c.b) or 255) ..
        '],"fs":' .. fs
      local oc = e.outlineColor
      if oc then
        s = s .. ',"oc":[' .. math.floor(tonumber(oc.r) or 0) .. ',' .. math.floor(tonumber(oc.g) or 0) .. ',' .. math.floor(tonumber(oc.b) or 0) .. '],"os":' .. (tonumber(e.outlineSize) or 1)
      end
      parts[#parts + 1] = s .. '}'
    elseif e.texture then
      w = w + 20
      if 20 > h then h = 20 end
    end
  end
  self.text = table.concat(txt)
  self.width, self.height = w, h
  self.rtJson = '[' .. table.concat(parts, ',') .. ']'
  if __orig_dom_sync then __orig_dom_sync(self) end
  return self
end
function ccui.RichText:formatText() return self end
function ccui.RichText:getVirtualRendererSize() return {width = self.width or 0, height = self.height or 0} end
ufhelper = ufhelper or setmetatable({}, {
  __index = function() return function() return 0 end end
})
function cc.c3b(r, g, b) return {r = r or 0, g = g or 0, b = b or 0} end
function cc.c4b(r, g, b, a) return {r = r or 0, g = g or 0, b = b or 0, a = a or 255} end
function cc.c4f(r, g, b, a) return {r = r or 0, g = g or 0, b = b or 0, a = a or 1} end
cc.PLATFORM_OS_ANDROID = 3
cc.PLATFORM_OS_WINDOWS = 1
cc.PLATFORM_OS_MAC = 2
cc.PLATFORM_OS_IPHONE = 4
cc.PLATFORM_OS_IPAD = 5
LuaJavaBridge = LuaJavaBridge or {}
-- 离线 JNI 桩：与 Android 14 真机返回一致的设备/版本/网络信息，业务 Lua 不改
local __jniValues = {
  getAppVersion = VERSION_RES or '8.8.01',
  getPackageName = 'com.uuzu.snxyj',
  getDeviceType = 'Android AVD API34',
  getDeviceMemory = '4096',
  getDeviceCpu = '8',
  getMaxCpuFreq = '2400',
  getDeviceString = '{}',
  getUsedMemory = 0,
  hasNetwork = true,
}
function LuaJavaBridge.callStaticMethod(className, methodName, args, sig)
  if methodName == 'hasNetwork' then return true, true end
  if methodName == 'getUsedMemory' then return true, 0 end
  local v = __jniValues[methodName]
  if v == nil then v = '' end
  return true, v
end
function LuaJavaBridge.callJavaStaticMethod(...) return LuaJavaBridge.callStaticMethod(...) end
cc.Application = cc.Application or {}
function cc.Application:getInstance() return self end
function cc.Application:getVersion() return '8.8.01' end
function cc.Application:getTargetPlatform() return cc.PLATFORM_OS_ANDROID end
function cc.Application:getCurrentLanguage() return 'zh' end
cc.Director = cc.Director or {}
function cc.Director:getInstance() return self end
function cc.Director:getRunningScene()
  if not self.__runningScene then self.__runningScene = cc.Scene:create() end
  return self.__runningScene
end
-- 原版 G_ModuleDirector / display.replaceScene 场景栈：切场景时通知 DOM 桥接重挂
__orig_scene_changed = __orig_scene_changed or function() end
local function __orig_collect_tree(root, set, list)
  if not root or set[root] then return end
  set[root] = true
  list[#list + 1] = root
  for _, c in ipairs(root.children or {}) do __orig_collect_tree(c, set, list) end
end
function __orig_dispatch_node_event(n, name)
  local list = (n.__cEventListeners or {})[cc.NODE_EVENT]
  for _, lis in ipairs(list or {}) do
    if lis.enable_ ~= false and type(lis.listener_) == 'function' then
      pcall(lis.listener_, {name = name, target = n})
    end
  end
end
-- 原版 setNodeEventEnabled 在 NODE_EVENT 监听里回调 self:onEnter()/onExit()。
-- 本运行时未提供 Cocos 3.x 的 removeTouchEvent，框架走 flagNodeTouchInCocos=false 分支，
-- addNodeEventListener 的返回值被丢弃（__node_event_handle__ 恒为 nil），重复调用 setNodeEventEnabled
-- 会叠加多个监听（实测 ShopScene 4 个），每个都会再次调用 onEnter → 同一 CSB 被 addChild 多次，
-- 场景里出现多份重叠的 Layer（商城横幅/列表被上层副本盖住）。
-- Cocos 语义下 onEnter/onExit 每次进入/离开只回调一次：此处对同一节点的一次 enter/exit 去重，
-- 无论回调来自 NODE_EVENT 监听还是引擎直接调用，都只执行一次。
local function __orig_dispatch_node_lifecycle(n, evtName, methodName)
  local orig = rawget(n, methodName)
  local called = false
  if type(orig) == 'function' then
    rawset(n, methodName, function(self, ...)
      if called then return end
      called = true
      return orig(self, ...)
    end)
  end
  pcall(__orig_dispatch_node_event, n, evtName)
  if type(orig) == 'function' then
    if not called then
      called = true
      local ok, err = pcall(orig, n)
      if not ok then print('[node ' .. evtName .. '] ' .. tostring(err)) end
    end
    rawset(n, methodName, orig)
  end
end
function __orig_enter_tree(n)
  if n.__entered then return end
  n.__entered = true
  __orig_dispatch_node_lifecycle(n, 'enter', 'onEnter')
  for _, c in ipairs(n.children or {}) do __orig_enter_tree(c) end
end
-- Cocos2d-x 场景退出语义：旧场景的 onExit、帧监听、动作、触摸监听与调度器一并释放。
-- 缺了这一步会让旧场景的 scheduleUpdate 与事件监听持续向新场景追加节点，导致按钮重复触发甚至栈溢出。
function __orig_exit_tree(root, deep)
  if not root then return end
  local set, list = {}, {}
  __orig_collect_tree(root, set, list)
  for _, n in ipairs(list) do
    n.__entered = nil  -- 先清标志，避免 onExit 内 removeFromParent 触发递归 exit
    __orig_dispatch_node_lifecycle(n, 'exit', 'onExit')
  end
  for _, n in ipairs(list) do
    if n.__cFrameHandle then
      cc.Director:unscheduleScriptEntry(n.__cFrameHandle)
      n.__cFrameHandle = nil
    end
    n.__cFrameListeners = nil
    if __orig_stop_actions then __orig_stop_actions(n) end
  end
  local listeners = rawget(_G, '__orig_touch_listeners')
  if listeners then
    for i = #listeners, 1, -1 do
      local l = listeners[i]
      if type(l) == 'table' and l._node and set[l._node] then table.remove(listeners, i) end
    end
  end
  -- 原版 scheduleScriptFunc 回调闭包通常捕获 self/node；按 upvalue 识别属于旧场景树的调度项
  -- 仅在场景级退出时做全局扫描，普通节点移除不扫，避免虚拟时间回归下 O(N*M) 开销
  local debugLib = rawget(_G, 'debug')
  if deep and debugLib and debugLib.getupvalue then
    for k, e in pairs(cc.Director.__schedEntries or {}) do
      if type(e.fn) == 'function' then
        local kill = false
        for j = 1, 16 do
          local name, v = debugLib.getupvalue(e.fn, j)
          if name == nil then break end
          if type(v) == 'table' and set[v] then kill = true; break end
        end
        if kill then cc.Director.__schedEntries[k] = nil end
      end
    end
  end
end
cc.Director.__sceneStack = cc.Director.__sceneStack or {}
function cc.Director:runWithScene(scene) return self:replaceScene(scene) end
function cc.Director:replaceScene(scene)
  if not scene then return self end
  -- 原版 replaceScene 会销毁整个旧场景栈，不止当前 runningScene
  local olds = {}
  for _, old in ipairs(self.__sceneStack or {}) do
    if old ~= scene then olds[old] = true end
  end
  if self.__runningScene and self.__runningScene ~= scene then olds[self.__runningScene] = true end
  for old in pairs(olds) do __orig_exit_tree(old, true) end
  self.__runningScene = scene
  self.__sceneStack = {scene}
  -- 必须先重建 DOM 再触发 onEnter：onEnter 中 runAction 的 CallFunc 会绑定到当前 DOM 元素，
  -- 若先 enter 后 clear()，stage.innerHTML='' 会让动作目标脱离文档而被动作解释器丢弃
  -- （例如 MainMenuWidget:onEnter 的 0.15s performWithDelay 不执行，_enableClick 永为 false）。
  __orig_scene_changed(scene, 'replace')
  __orig_enter_tree(scene)
  -- 清理不属于新场景树的孤儿帧监听（原版 G_widgets 复用池/通知层节点的残留调度）
  local active, list = {}, {}
  __orig_collect_tree(scene, active, list)
  for k, e in pairs(self.__schedEntries or {}) do
    if e.ownerNode and not active[e.ownerNode] then self.__schedEntries[k] = nil end
  end
  return self
end
function cc.Director:pushScene(scene)
  if not scene then return self end
  self.__runningScene = scene
  self.__sceneStack = self.__sceneStack or {}
  table.insert(self.__sceneStack, scene)
  __orig_scene_changed(scene, 'push')
  __orig_enter_tree(scene)
  return self
end
function cc.Director:popScene()
  local s = self.__sceneStack or {}
  local old = s[#s]
  if #s > 1 then
    table.remove(s)
    if old then __orig_exit_tree(old) end
  end
  self.__runningScene = s[#s] or cc.Scene:create()
  __orig_scene_changed(self.__runningScene, 'pop')
  return self
end
function cc.Director:popToSceneStackLevel(level)
  local s = self.__sceneStack or {}
  while #s > level and #s > 1 do
    local old = table.remove(s)
    if old then __orig_exit_tree(old) end
  end
  self.__runningScene = s[#s] or cc.Scene:create()
  __orig_scene_changed(self.__runningScene, 'pop')
  return self
end
function cc.Director:setDisplayStats() end
cc.TextureCache = cc.TextureCache or {}
function cc.TextureCache:addImage(path)
  return setmetatable({path = path}, {__index = cc.TextureCache})
end
function cc.TextureCache:getContentSize()
  local p = type(self) == 'table' and self.path or nil
  if p and __orig_image_size then
    local s = __orig_image_size(p)
    if s and (s.width or 0) > 0 then return {width = s.width, height = s.height} end
  end
  return {width = 640, height = 1138}
end
function cc.TextureCache:unbindImageAsync() end
function cc.TextureCache:removeTextureForKey() end
function cc.TextureCache:addImageAsync(path, cb)
  local tex = cc.TextureCache:addImage(path)
  if cb then cb(tex) end
  return tex
end
function cc.Director:getTextureCache() return cc.TextureCache end
function cc.Director:getCachedTextureInfo() return '' end
function cc.Director:getScheduler() return self end
function cc.Director:setTimeScale(s) self.timeScale = s or 1 end
function cc.Director:getTimeScale() return self.timeScale or 1 end
function cc.Director:getNotificationNode()
  if not self.__notificationNode then self.__notificationNode = cc.Node:create() end
  return self.__notificationNode
end
cc.Scene.NOTIFY_LEVEL_TIPS = cc.Scene.NOTIFY_LEVEL_TIPS or 999
-- cc.Director 调度器：按真实时间驱动原版 scheduleScriptFunc / scheduler.scheduleGlobal
cc.Director.__schedEntries = cc.Director.__schedEntries or {}
cc.Director.__schedNext = cc.Director.__schedNext or 0
function cc.Director:scheduleScriptFunc(fn, interval, paused)
  if type(fn) ~= 'function' then return nil end
  self.__schedNext = (self.__schedNext or 0) + 1
  self.__schedEntries[self.__schedNext] = {
    fn = fn, interval = interval or 0, paused = paused == true, accum = 0
  }
  if __orig_sched_start then __orig_sched_start() end
  return self.__schedNext
end
function cc.Director:unscheduleScriptEntry(handle)
  if handle ~= nil then self.__schedEntries[handle] = nil end
end
function __orig_scheduler_step(dt)
  local d = cc.Director:getInstance()
  for _, e in pairs(d.__schedEntries or {}) do
    if not e.paused then
      if (e.interval or 0) <= 0 then
        e.fn(dt)
      else
        e.accum = (e.accum or 0) + dt
        if e.accum >= e.interval then
          local elapsed = e.accum
          e.accum = 0
          e.fn(elapsed)
        end
      end
    end
  end
end
function cc.Director:getActionManager() return cc.ActionManager end
function cc.Director:getOpenGLView() return nil end
function cc.Director:setOpenGLView() end
function cc.Director:getEventDispatcher() return cc.EventDispatcher end
cc.EventDispatcher = cc.EventDispatcher or {}
function cc.EventDispatcher:addEventListenerWithFixedPriority() end
function cc.EventDispatcher:addEventListenerWithSceneGraphPriority() end
function cc.EventDispatcher:removeEventListener() end
local function __eventStub(cls)
  cls = cls or {}
  setmetatable(cls, {__index = function() return function() end end})
  function cls:create() return setmetatable({}, {__index = cls}) end
  return cls
end
cc.EventListenerKeyboard = __eventStub(cc.EventListenerKeyboard)
cc.EventListenerCustom = __eventStub(cc.EventListenerCustom)
cc.EventListenerTouchOneByOne = __eventStub(cc.EventListenerTouchOneByOne)
cc.EventListenerTouchAllAtOnce = __eventStub(cc.EventListenerTouchAllAtOnce)
function cc.Director:getWinSize() return {width = 640, height = 1138} end
function cc.Director:getVisibleSize() return {width = 640, height = 1138} end
cc.FileUtils = cc.FileUtils or {}
function cc.FileUtils:getInstance() return self end
function cc.FileUtils:setPopupNotify() end
-- 由下方 __vfs 内存存档表接管，保证原版 storage.load/save 读写一致
function cc.FileUtils:isFileExist(p) return false end
function cc.FileUtils:isDirectoryExist() return true end
function cc.FileUtils:createDirectory() return true end
function cc.FileUtils:removeDirectory() return true end
function cc.FileUtils:removeFile() return true end
function cc.FileUtils:writeStringToFile() return true end
function cc.FileUtils:getStringFromFile() return '' end
function cc.FileUtils:getFileDataFromZip() return '' end
function cc.FileUtils:getSearchPaths() return {} end
function cc.FileUtils:setSearchPaths() end
function cc.FileUtils:addSearchPath() end
function cc.FileUtils:getWritablePath() return '' end
function cc.FileUtils:fullPathForFilename(p) return p end
-- 原版 ShaderUtils 灰度滤镜：浏览器 DOM 桥接不执行 GLSL，
-- 仅接住 GLProgram / GLProgramState / GLProgramCache 调用，避免业务 Lua 报 nil
cc.GLProgramCache = cc.GLProgramCache or {}
function cc.GLProgramCache:getInstance() return self end
function cc.GLProgramCache:getGLProgram(name) return nil end
function cc.GLProgramCache:addGLProgram(p, name) return self end
cc.GLProgram = cc.GLProgram or {}
function cc.GLProgram:create(v, f) return {} end
function cc.GLProgram:bindAttribLocation() return self end
function cc.GLProgram:link() return self end
function cc.GLProgram:updateUniforms() return self end
cc.GLProgramState = cc.GLProgramState or {}
function cc.GLProgramState:getOrCreateWithGLProgram(p) return p end
function cc.Node:setGLProgramState(s) return self end
device = device or { platform = 'android' }
DEBUG_FPS = false
VERSION_RES = VERSION_RES or '8.8.01'
VERSION_RUN = VERSION_RUN or 1010
-- cocos2d-x 注册的 C 侧 Lua 模块（离线桩，不修改业务 Lua）
package.preload = package.preload or {}
package.preload["zlib"] = function()
  local function identity()
    return function(s, ...) return s or '' end
  end
  return { deflate = identity, inflate = identity,
           compress = function(s) return s or '' end,
           uncompress = function(s) return s or '' end }
end
package.preload["protobuf"] = function()
  return { decode = function() return nil end, encode = function() return '' end,
           register = function() end, clear = function() end }
end
-- lpeg 为 C 侧 proto 解析器依赖；离线以预注册桩跳过 .proto 编译，不修改业务 Lua
package.preload["uf.pbc.parser"] = function()
  return { registerBuffer = function() end, registerFile = function() end }
end
package.preload["uf.pbc.protobuf"] = function()
  return { decode = function() return nil end, encode = function() return '' end,
           register = function() end, clear = function() end }
end
-- 原版 cc.Action 构造器：保留 Cocos 同名同参 API，生成动作描述符交给 CocosAction 解释器
__orig_dom_sync = __orig_dom_sync or function() end
__orig_run_action = __orig_run_action or function() end
__orig_stop_actions = __orig_stop_actions or function() end
__orig_lua_actions = __orig_lua_actions or {}
__lua_callfuncs = __lua_callfuncs or {}
__lua_callfunc_idx = __lua_callfunc_idx or 0
local function __act(t, ...)
  __lua_callfunc_idx = __lua_callfunc_idx + 1
  local o = { __actionType = t, __actionArgs = { ... }, __id = __lua_callfunc_idx }
  __orig_lua_actions[__lua_callfunc_idx] = o
  o.setTag = function(self, tag) self.__tag = tag; return self end
  o.getTag = function(self) return self.__tag end
  o.retain = function(self) return self end
  o.release = function(self) return self end
  return o
end
cc.Action = cc.Action or {}
for __name in ([[Sequence Spawn Repeat RepeatForever DelayTime CallFunc CallFuncN
  MoveTo MoveBy ScaleTo ScaleBy RotateTo RotateBy SkewTo SkewBy
  FadeIn FadeOut FadeTo TintTo TintBy Blink Show Hide ToggleVisibility
  RemoveSelf Place BezierTo BezierBy JumpTo JumpBy ProgressTo ProgressFromTo
  TargetedAction FlipX FlipY Reverse Speed EaseLinear EaseCircleActionInOut
  EaseSineIn EaseSineOut EaseSineInOut EaseExponentialIn EaseExponentialOut
  EaseExponentialInOut EaseBackIn EaseBackOut EaseBackInOut
  EaseBounceOut EaseBounceIn EaseBounceInOut EaseElasticOut EaseElasticIn
  EaseIn EaseOut EaseInOut]]):gmatch('%S+') do
  cc[__name] = { create = function(self, ...)
    if __name == 'CallFunc' or __name == 'CallFuncN' then
      local fn = select(1, ...)
      if type(fn) == 'function' then
        __lua_callfunc_idx = __lua_callfunc_idx + 1
        __lua_callfuncs[__lua_callfunc_idx] = { fn = fn, withNode = (__name == 'CallFuncN') }
        return __act('CallFunc', __lua_callfunc_idx)
      end
    end
    return __act(__name, ...)
  end }
end
cc.EaseLinear = { create = function(a) return a end }
function cc.Node:runAction(a)
  if a then __orig_dom_sync(self); __orig_run_action(self, a) end
  return a
end
function cc.Node:stopAllActions()
  __orig_stop_actions(self)
  return self
end
function cc.Node:stopAction(a)
  if a then __orig_stop_action(self, a) end
  return self
end
function cc.Node:stopActionByTag(t)
  __orig_stop_action_by_tag(self, t)
  return self
end
function cc.Node:getActionByTag(t)
  return __orig_get_action_by_tag(self, t)
end
function cc.Node:getNumberOfRunningActions()
  return __orig_get_action_count(self)
end
function cc.Node:getActions()
  return __orig_get_actions(self)
end
function cc.Node:runActionWithCallback(a, fn) return self:runAction(a) end
-- cc.Director:getActionManager():addAction(action, target, paused)
cc.ActionManager = cc.ActionManager or {}
function cc.ActionManager:addAction(action, target, paused)
  if action and target then
    __orig_dom_sync(target)
    __orig_run_action(target, action)
  end
  return action
end
function cc.ActionManager:removeAction(action, target)
  if action and target then __orig_stop_action(target, action) end
end
function cc.ActionManager:removeActionByTag(tag, target)
  if target then __orig_stop_action_by_tag(target, tag) end
end
function cc.ActionManager:getActionByTag(tag, target)
  if target then return __orig_get_action_by_tag(target, tag) end
  return nil
end
function cc.ActionManager:removeAllActionsFromTarget(target)
  if target then __orig_stop_actions(target) end
end
-- 包装 cc.Node 常用 setter，使原版 Lua 的节点操作实时同步到 DOM
for _, __m in ipairs({
  'setName','setPosition','setPositionX','setPositionY','setAnchorPoint','setScale',
  'setScaleX','setScaleY','setVisible','setOpacity','setContentSize','addChild',
  'removeChild','removeFromParent','removeAllChildren','setTag','setLocalZOrder'
}) do
  local __orig = cc.Node[__m]
  if __orig then
    cc.Node[__m] = function(self, ...)
      local __r = __orig(self, ...)
      __orig_dom_sync(self)
      return __r
    end
  end
end
for _, __m in ipairs({'setString','setText','setTitleText','loadTexture','setEnabled','setTouchEnabled'}) do
  local __orig = ccui.Widget[__m]
  if __orig then
    ccui.Widget[__m] = function(self, ...)
      local __r = __orig(self, ...)
      __orig_dom_sync(self)
      return __r
    end
  end
end
TopLevelLayer = TopLevelLayer or {}
function TopLevelLayer:getInstance() return self end
function TopLevelLayer:getTopLevelNode() return cc.Node:create() end
-- 浏览器无本地文件系统：io.open 离线内存桩（后续可桥接 localStorage 存档）
local __vfs = {}
io = io or {}
function io.open(path, mode)
  if mode == 'r' or mode == 'rb' then
    local content = __vfs[path]
    if not content then return nil, 'file not found' end
    local pos = 1
    return {
      read = function(_, fmt)
        if fmt == '*a' then return content end
        local line = string.match(string.sub(content, pos), '^([^\\n]*)')
        pos = pos + #line + 1
        return line ~= '' and line or nil
      end,
      close = function() end,
    }
  end
  if string.find(mode or '', 'a', 1, true) and __vfs[path] then
    __vfs[path] = __vfs[path] .. ''
  else
    __vfs[path] = ''
  end
  return {
    write = function(_, s)
      __vfs[path] = (__vfs[path] or '') .. tostring(s)
      return true
    end,
    close = function() return true end,
    flush = function() end,
  }
end
-- Lua 5.3 原生 io.close 只接受真实 FILE*，原版 framework io.writefile 传入内存桩表
local __orig_io_close = io.close
function io.close(f)
  if type(f) == 'table' and type(f.close) == 'function' then return f.close() end
  if __orig_io_close then return __orig_io_close(f) end
  return true
end
-- framework/platform/android.luac 把 io.readfile 指向 cc.HelperFunc:getFileData
cc.HelperFunc = cc.HelperFunc or {}
function cc.HelperFunc:getFileData(p)
  if p ~= nil and __vfs[p] ~= nil then return __vfs[p] end
  return self and cc.FileUtils:getInstance():getStringFromFile(p) or nil
end
-- 原版 storage.load 先查 cc.FileUtils:isFileExist，再调 io.readfile；
-- 只有内存 VFS 写过的文件存在，避免 asset 资源被误判为存档
function cc.FileUtils:isFileExist(p)
  return p ~= nil and __vfs[p] ~= nil
end
`;

  const SHIM_LUA = `
unpack = table.unpack or unpack
loadstring = load
table.getn = function(t) return #t end
-- Lua 5.1 -> 5.3：EventManager.luac:27 的 scheduleGlobal 回调依赖 table.foreach
table.foreach = function(t, fn)
  for k, v in pairs(t) do
    local r = fn(k, v)
    if r ~= nil then return r end
  end
end
string.gfind = string.gmatch
math.mod = math.fmod
math.pow = function(x, y) return x ^ y end
-- Lua 5.1/5.3 的 math.random 允许小数边界（按 int 截断取整）；5.4 对小数报错。
-- 原版 CommonMovingHint 等使用 math.random(display.top/3, display.top*2/3) 做弹幕纵坐标随机。
local __orig_math_random = math.random
function math.random(m, n)
  if m ~= nil then m = math.floor(m) end
  if n ~= nil then n = math.floor(n) end
  if m == nil then return __orig_math_random() end
  if n == nil then return __orig_math_random(m) end
  return __orig_math_random(m, n)
end
module = function(name, ...)
  local m = package.loaded[name] or {}
  package.loaded[name] = m
  _G[name] = m
  for _, opt in ipairs({...}) do
    if opt == package.seeall then setmetatable(m, {__index = _G}) end
  end
  return m
end
`;

  function create(opts) {
    opts = opts || {};
    const base = opts.base !== undefined ? opts.base : '../src_lua/';
    const L = lauxlib.luaL_newstate();
    lualib.luaL_openlibs(L);
    const stats = { modulesLoaded: 0, modulesFailed: 0, errors: [], bridgeCalls: [], loadedModules: [], missingNodes: [] };
    // CSB 节点名审计：资源版本差异导致找不到节点时记入 stats，返回安全空节点保证不崩
    const missingCb = (L) => {
      const a = lua.lua_isstring(L, 1) ? to_jsstring(lua.lua_tolstring(L, 1)) : '';
      const b = lua.lua_isstring(L, 2) ? to_jsstring(lua.lua_tolstring(L, 2)) : '';
      const k = a + ':' + b;
      if (!stats.missingNodes.includes(k)) stats.missingNodes.push(k);
      return 0;
    };
    lua.lua_pushcfunction(L, missingCb);
    lua.lua_setglobal(L, to_luastring('__orig_missing_node'));
    // 原版 Spine 路径形如 "spine/138001" / "spine/dress/138001_fore"，映射到 assets/spine/<name>.skel
    const spineResolve = (L) => {
      const p = lua.lua_isstring(L, 1) ? to_jsstring(lua.lua_tolstring(L, 1)) : '';
      const name = String(p || '').replace(/\\/g, '/').replace(/^.*\//, '').replace(/\.skel$/i, '').trim();
      lua.lua_pushstring(L, to_luastring(name));
      return 1;
    };
    lua.lua_pushcfunction(L, spineResolve);
    lua.lua_setglobal(L, to_luastring('__orig_spine_resolve'));
    // 原版 cc.Sprite / ccui.ImageView / ccui.Button 的 getContentSize 需要真实贴图尺寸
    const imageSize = (L) => {
      const p = lua.lua_isstring(L, 1) ? to_jsstring(lua.lua_tolstring(L, 1)) : '';
      const m = global.IMAGE_SIZE_MANIFEST || {};
      const norm = String(p || '').replace(/\\/g, '/').replace(/^#/, '').replace(/^\/+/, '');
      const hit = m[norm] || m['assets/' + norm] || m[norm.replace(/^assets\//, '')];
      lua.lua_newtable(L);
      lua.lua_pushstring(L, to_luastring('width')); lua.lua_pushnumber(L, hit ? hit[0] : 0); lua.lua_settable(L, -3);
      lua.lua_pushstring(L, to_luastring('height')); lua.lua_pushnumber(L, hit ? hit[1] : 0); lua.lua_settable(L, -3);
      return 1;
    };
    lua.lua_pushcfunction(L, imageSize);
    lua.lua_setglobal(L, to_luastring('__orig_image_size'));

    function doString(src, label) {
      const st = lauxlib.luaL_dostring(L, to_luastring(src));
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : '(non-string error)';
        lua.lua_pop(L, 1);
        if (label) stats.errors.push(label + ': ' + msg);
        return { ok: false, error: msg };
      }
      return { ok: true, value: lua.lua_gettop(L) > 0 && lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : null };
    }

    const jslog = (L) => {
      const n = lua.lua_gettop(L);
      const parts = [];
      for (let i = 1; i <= n; i++) {
        parts.push(lua.lua_isstring(L, i) ? to_jsstring(lua.lua_tolstring(L, i)) : lua.lua_typename(L, lua.lua_type(L, i)));
      }
      if (opts.onLog) opts.onLog(parts.join(' '));
      return 0;
    };
    lua.lua_pushcfunction(L, jslog);
    lua.lua_setglobal(L, to_luastring('__orig_lua_log'));
    doString('print = function(...) __orig_lua_log(...) end');
    doString(SHIM_LUA, 'shim');
    doString(BRIDGE_LUA, 'bridge');
    // 原版 WidgetExtend:addClickEventListenerEx（全站 949 处按钮）/ NetRequest /
    // HeartBeatService 依赖 ufhelper:getTickCount() 的毫秒时钟做 500ms 防抖；
    // 恒返回 0 会让 math.abs(curr - stamp) >= 500 永远为假，所有按钮点击被静默吞掉。
    const tickCountCb = () => { lua.lua_pushnumber(L, Date.now()); return 1; };
    lua.lua_getglobal(L, to_luastring('ufhelper'));
    lua.lua_pushcfunction(L, tickCountCb);
    lua.lua_setfield(L, -2, to_luastring('getTickCount'));
    lua.lua_pop(L, 1);

    const readFile = opts.readFile || ((url) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : null;
    });
    const loader = (L) => {
      const mod = to_jsstring(lua.lua_tolstring(L, 1));
      const rel = mod.replace(/\./g, '/');
      let url = base + rel + '.luac';
      let src = readFile(url);
      // 解包目录将原版 src/ 前缀平铺到根，兼容 require("src.xxx")
      if (!src && rel.startsWith('src/')) {
        url = base + rel.slice(4) + '.luac';
        src = readFile(url);
      }
      if (!src) {
        lua.lua_pushfstring(L, to_luastring('\n\tno original lua file ' + url));
        return 1;
      }
      const bytes = to_luastring(src);
      const st = lauxlib.luaL_loadbuffer(L, bytes, bytes.length, to_luastring('@' + url));
      if (st !== lua.LUA_OK) {
        const msg = to_jsstring(lua.lua_tolstring(L, -1));
        lua.lua_pushfstring(L, to_luastring('\n\tcompile error in ' + url + ': ' + msg));
        return 1;
      }
      stats.modulesLoaded++;
      stats.lastModule = mod;
      stats.loadedModules.push(mod);
      return 1;
    };
    lua.lua_pushcfunction(L, loader);
    lua.lua_setglobal(L, to_luastring('__orig_lua_loader'));
    doString('package.loaders = package.loaders or package.searchers; table.insert(package.loaders, 2, __orig_lua_loader)');

    // cc.FileUtils:getStringFromFile 桥接：让原版 EffectNode/配置表读到 assets/ 原版资源
    const readAsset = opts.readAsset || ((p) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', (opts.assetBase || '../assets/') + String(p || '').replace(/^\/+/, ''), false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : '';
    });
    const __orig_read_asset = (L) => {
      const p = to_jsstring(lua.lua_tolstring(L, 2));
      lua.lua_pushstring(L, to_luastring(readAsset(p) || ''));
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_read_asset);
    lua.lua_setglobal(L, to_luastring('__orig_read_asset'));
    doString('function cc.FileUtils:getStringFromFile(p) return __orig_read_asset(self, p) end');

    // cjson 桥接（C 模块 -> JS JSON）：原版 framework/json.luac 与 280 张配置表依赖
    const T = lua;
    function luaToJs(idx) {
      const t = T.lua_type(L, idx);
      if (t === T.LUA_TNIL || t === T.LUA_TNONE) return null;
      if (t === T.LUA_TBOOLEAN) return T.lua_toboolean(L, idx) === true;
      if (t === T.LUA_TNUMBER) return T.lua_tonumber(L, idx);
      if (t === T.LUA_TSTRING) return to_jsstring(T.lua_tolstring(L, idx));
      if (t === T.LUA_TTABLE) {
        const abs = T.lua_absindex(L, idx);
        const arr = [];
        const obj = {};
        let isArray = true, count = 0;
        T.lua_pushnil(L);
        while (T.lua_next(L, abs) !== 0) {
          const kt = T.lua_type(L, -2);
          let key;
          if (kt === T.LUA_TNUMBER) {
            key = T.lua_tonumber(L, -2);
            if (key !== Math.floor(key) || key < 1) isArray = false;
            count++;
          } else { isArray = false; key = to_jsstring(T.lua_tolstring(L, -2)); }
          const val = luaToJs(-1);
          if (isArray) arr[key - 1] = val; else obj[key] = val;
          T.lua_pop(L, 1);
        }
        return isArray && count > 0 ? arr : (isArray ? [] : obj);
      }
      return null;
    }
    function jsToLua(val) {
      if (val === null || val === undefined) { lua.lua_pushnil(L); return; }
      if (typeof val === 'boolean') { lua.lua_pushboolean(L, val); return; }
      if (typeof val === 'number') { lua.lua_pushnumber(L, val); return; }
      if (typeof val === 'string') { lua.lua_pushstring(L, to_luastring(val)); return; }
      if (Array.isArray(val)) {
        lua.lua_createtable(L, val.length, 0);
        val.forEach((v, i) => { jsToLua(v); lua.lua_rawseti(L, -2, i + 1); });
      } else if (typeof val === 'object') {
        lua.lua_createtable(L, 0, Object.keys(val).length);
        for (const k of Object.keys(val)) {
          lua.lua_pushstring(L, to_luastring(k));
          jsToLua(val[k]);
          lua.lua_rawset(L, -3);
        }
      }
    }
    const __orig_cjson = {
      null: {},
      encode: (L) => {
        const v = luaToJs(1);
        lua.lua_pushstring(L, to_luastring(JSON.stringify(v)));
        return 1;
      },
      decode: (L) => {
        const s = lua.lua_isstring(L, 1) ? to_jsstring(lua.lua_tolstring(L, 1)) : '';
        try { jsToLua(JSON.parse(s)); } catch { lua.lua_pushnil(L); }
        return 1;
      }
    };
    lua.lua_pushlightuserdata(L, __orig_cjson.null);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_null'));
    lua.lua_pushcfunction(L, __orig_cjson.encode);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_encode'));
    lua.lua_pushcfunction(L, __orig_cjson.decode);
    lua.lua_setglobal(L, to_luastring('__orig_cjson_decode'));
    doString('package.preload["cjson"] = function() return { encode = __orig_cjson_encode, decode = __orig_cjson_decode, null = __orig_cjson_null } end');

    // cc.FileUtils:getValueMapFromFile(plist)：解析原版 plist 的 frames 表供 EffectNode 使用
    const __orig_get_value_map = (L) => {
      const p = to_jsstring(lua.lua_tolstring(L, 2));
      const raw = readAsset(p) || '';
      const frames = {};
      const m = raw.match(/<key>frames<\/key>\s*<dict>([\s\S]*?)<\/dict>/);
      if (m) {
        const re = /<key>([^<]+)<\/key>/g;
        let k;
        while ((k = re.exec(m[1])) !== null) frames[k[1]] = true;
      }
      jsToLua({ frames });
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_get_value_map);
    lua.lua_setglobal(L, to_luastring('__orig_get_value_map'));
    doString('function cc.FileUtils:getValueMapFromFile(p) return __orig_get_value_map(self, p) end');

    // 原版 SpriteFrameCache / TexturePacker plist：让 EffectNode 等原版代码真实驱动 assets/effect 帧动画。
    // 只补齐引擎桥接，业务 Lua 一字不改；帧数据映射到图集子矩形，由 DOM 桥接按帧绘制。
    const spriteFrames = new Map();
    const plistLoaded = new Set();
    const assetBaseNorm = String(opts.assetBase || '../assets/').replace(/^\/+/, '').replace(/\/?$/, '/');
    const normAssetPath = (p) => String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').replace(/^assets\//, '');
    const __orig_frame_load = (L) => {
      const plist = to_jsstring(lua.lua_tolstring(L, 1));
      const imageArg = lua.lua_isstring(L, 2) ? to_jsstring(lua.lua_tolstring(L, 2)) : '';
      const key = normAssetPath(plist);
      if (plistLoaded.has(key)) { lua.lua_pushboolean(L, true); return 1; }
      const raw = readAsset(key);
      if (!raw) { lua.lua_pushboolean(L, false); return 1; }
      let img = normAssetPath(imageArg);
      const md = raw.match(/<key>metadata<\/key>\s*<dict>([\s\S]*?)<\/dict>/);
      if (!img && md) {
        const tm = md[1].match(/<key>textureFileName<\/key>\s*<string>([^<]+)<\/string>/);
        if (tm) img = tm[1].trim();
      }
      if (!img) img = key.replace(/\.plist$/i, '.png');
      if (!img.includes('/')) img = key.replace(/[^/]*$/, '') + img;
      img = normAssetPath(img);
      const m = global.IMAGE_SIZE_MANIFEST || {};
      const sz = m['assets/' + img] || m[img] || [0, 0];
      let body = raw.split('<key>metadata</key>')[0];
      // TexturePacker plist 顶层为 <key>frames</key><dict> ... </dict> 包裹，
      // 必须先跳过该包裹键，否则非贪婪正则会先把「frames」当成帧名吞掉每张 plist 的首帧
      // （单帧图集如 effect_knight_bless_condition_a 会整帧丢失 → 子特效全为空元素 0x0）
      const fw = body.indexOf('<key>frames</key>');
      if (fw >= 0) body = body.slice(fw + '<key>frames</key>'.length);
      const entryRe = /<key>([^<]+)<\/key>\s*<dict>([\s\S]*?)<\/dict>/g;
      const nums = (s) => { const o = []; const r = /-?\d+(?:\.\d+)?/g; let x; while ((x = r.exec(String(s || ''))) !== null) o.push(Number(x[0])); return o; };
      let e;
      while ((e = entryRe.exec(body)) !== null) {
        const fm = e[2].match(/<key>frame<\/key>\s*<string>([^<]+)<\/string>/);
        if (!fm) continue;
        const fn = nums(fm[1]);
        if (fn.length < 4) continue;
        const rm = e[2].match(/<key>rotated<\/key>\s*<(true|false)\s*\/>/);
        const om = e[2].match(/<key>offset<\/key>\s*<string>([^<]+)<\/string>/);
        const sm = e[2].match(/<key>sourceSize<\/key>\s*<string>([^<]+)<\/string>/);
        const cm = e[2].match(/<key>sourceColorRect<\/key>\s*<string>([^<]+)<\/string>/);
        const on = om ? nums(om[1]) : [0, 0];
        const sn = sm ? nums(sm[1]) : [fn[2], fn[3]];
        const cn = cm ? nums(cm[1]) : [0, 0, fn[2], fn[3]];
        spriteFrames.set(e[1].trim(), {
          frameName: e[1].trim(), url: assetBaseNorm + img,
          atlasW: sz[0], atlasH: sz[1],
          x: fn[0], y: fn[1], w: fn[2], h: fn[3],
          rotated: !!(rm && rm[1] === 'true'),
          ox: on[0] || 0, oy: on[1] || 0,
          sx: cn[0] || 0, sy: cn[1] || 0,
          sw: sn[0] || fn[2], sh: sn[1] || fn[3]
        });
      }
      plistLoaded.add(key);
      stats.plistsLoaded = plistLoaded.size;
      stats.framesLoaded = spriteFrames.size;
      lua.lua_pushboolean(L, true);
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_frame_load);
    lua.lua_setglobal(L, to_luastring('__orig_frame_load'));
    const __orig_frame_get = (L) => {
      const name = to_jsstring(lua.lua_tolstring(L, 1));
      const f = spriteFrames.get(name);
      if (!f) { lua.lua_pushnil(L); return 1; }
      jsToLua(f);
      return 1;
    };
    lua.lua_pushcfunction(L, __orig_frame_get);
    lua.lua_setglobal(L, to_luastring('__orig_frame_get'));
    doString(
      'function cc.SpriteFrameCache:addSpriteFrames(plist, image) return __orig_frame_load(plist, image or "") end; ' +
      'function cc.SpriteFrameCache:getSpriteFrame(name) ' +
      '  local f = __orig_frame_get(name or ""); ' +
      '  if f then f.release = f.release or function() end; f.retain = f.retain or function() end end; ' +
      '  return f end; ' +
      'function cc.Sprite:createWithSpriteFrame(frame) ' +
      '  local f = type(frame) == "string" and cc.SpriteFrameCache:getInstance():getSpriteFrame(frame) or frame; ' +
      '  local n = cc.Node.create(self); n.ax, n.ay = 0.5, 0.5; ' +
      '  if f then n.frame = f; n.frameName = f.frameName; n.texture = f.url; n.width = f.sw or f.w; n.height = f.sh or f.h ' +
      '  elseif type(frame) == "table" and frame.path then local s = __orig_image_size(frame.path); n.texture = frame.path; n.width, n.height = s.width or 0, s.height or 0 end; ' +
      '  return n end; ' +
      'function cc.Sprite:createWithSpriteFrameName(name) ' +
      '  local f = cc.SpriteFrameCache:getInstance():getSpriteFrame(name); ' +
      '  local n = cc.Node.create(self); n.ax, n.ay = 0.5, 0.5; ' +
      '  if f then n.frame = f; n.frameName = f.frameName; n.texture = f.url; n.width = f.sw or f.w; n.height = f.sh or f.h ' +
      '  else n.frameName = name; n.texture = name; local s = __orig_image_size(name); n.width, n.height = s.width or 0, s.height or 0 end; ' +
      '  return n end; ' +
      'function cc.Sprite:setSpriteFrame(frame) ' +
      '  local f = type(frame) == "string" and cc.SpriteFrameCache:getInstance():getSpriteFrame(frame) or frame; ' +
      '  if f then self.frame = f; self.frameName = f.frameName; self.texture = f.url; self.width = f.sw or f.w; self.height = f.sh or f.h; __orig_dom_sync(self) end; ' +
      '  return self end; ' +
      'function cc.SpriteLighten:createWithSpriteFrameName(name) return cc.Sprite:createWithSpriteFrameName(name) end; ' +
      'function cc.SpriteLighten:createWithSpriteFrame(frame) return cc.Sprite:createWithSpriteFrame(frame) end'
    );

    // 原版 cc.CSLoader:createNode 桥接：直接加载 csb_json/ 的原版节点树（P2 核心）
    const readCsb = opts.readCsb || ((url) => {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', url, false);
      xhr.send(null);
      return xhr.status === 200 ? xhr.responseText : null;
    });
    const csbCache = new Map();
    const docCache = new Map();
    function loadCsbDoc(csbPath) {
      const key = String(csbPath || '').replace(/\\/g, '/').replace(/^csb\//, '').replace(/\.csb$/i, '');
      if (docCache.has(key)) return docCache.get(key);
      const raw = readCsb((opts.csbBase || '../csb_json/') + key + '.json');
      if (!raw) { docCache.set(key, null); return null; }
      const doc = JSON.parse(raw);
      docCache.set(key, doc);
      return doc;
    }
    // 原版 Cocos Studio Widget layoutComponent 布局：
    // 严格复刻 cocos2d-x v3 UILayoutComponent::refreshLayout + CSLoader(WidgetReader)
    // 按字段顺序调用 setPositionPercentXEnabled / setPositionPercentX / setPercentWidthEnabled /
    // setPercentWidth / setStretchWidthEnabled / setHorizontalEdge / setLeftMargin... 的最终状态，
    // 再按 horizontalEdge/verticalEdge 的 None/Left/Right/Center(Top/Bottom/BothEdge) 分支计算。
    // 关键点：stretch 只认 stretch*Enabled 标志（verticalEdge=BothEdge 但未开 stretch 时走 else 分支：
    // 高度保持 CSB 设计值、位置 = parentSize * positionPercent）。主城 Panel_mid 即属此例：
    // 原版实测 y=1138*0.3854≈438.6、高 250（KnightScroll 位置由此决定），而非拉伸到 428。
    function resolveLayout(w, pw, ph) {
      const lc = w.layoutComponent || {};
      const pos = w.position || {}, sz = w.size || {}, anc = w.anchorPoint || {};
      const ax = anc.scaleX || 0, ay = anc.scaleY || 0;
      let x = pos.x || 0, y = pos.y || 0;
      let width = sz.width || 0, height = sz.height || 0;
      let usingPosX = !!lc.positionXPercentEnabled;
      let usingPosY = !!lc.positionYPercentEnabled;
      const ppx = lc.positionXPercent || 0, ppy = lc.positionYPercent || 0;
      let usingPctW = !!lc.sizeXPercentEnable;
      let usingPctH = !!lc.sizeYPercentEnable;
      const pctW = lc.sizeXPercent || 0, pctH = lc.sizeYPercent || 0;
      let usingStretchW = !!lc.stretchHorizontalEnabled;
      let usingStretchH = !!lc.stretchVerticalEnabled;
      let hEdge = String(lc.horizontalEdge || '');
      let vEdge = String(lc.verticalEdge || '');
      // setPositionPercentXEnabled / setPositionPercentYEnabled：为 true 时把对应 edge 复位为 None
      if (usingPosX) hEdge = '';
      if (usingPosY) vEdge = '';
      // setPositionPercentX / setPositionPercentY（同步刷新 margin）
      if (usingPosX) x = pw * ppx;
      if (usingPosY) y = ph * ppy;
      // setPercentWidthEnabled / setPercentHeightEnabled 与 setStretch*Enabled 互斥
      if (usingPctW) { usingStretchW = false; width = pw * pctW; }
      if (usingPctH) { usingStretchH = false; height = ph * pctH; }
      if (usingStretchW) usingPctW = false;
      if (usingStretchH) usingPctH = false;
      // setHorizontalEdge / setVerticalEdge：非 None 时关闭 positionPercent
      if (hEdge) usingPosX = false;
      if (vEdge) usingPosY = false;
      // setTop/Bottom/Left/RightMargin：以 CSB 存值为准
      const left = lc.leftMargin || 0, right = lc.rightMargin || 0;
      const top = lc.topMargin || 0, bottom = lc.bottomMargin || 0;
      // refreshLayout：水平
      if (!hEdge) {
        if (usingStretchW) { width = pw * pctW; x = left + ax * width; }
        else {
          if (usingPosX) x = pw * ppx;
          if (usingPctW) width = pw * pctW;
        }
      } else if (hEdge === 'LeftEdge') {
        if (usingPctW || usingStretchW) width = pw * pctW;
        x = left + ax * width;
      } else if (hEdge === 'RightEdge') {
        if (usingPctW || usingStretchW) width = pw * pctW;
        x = pw - (right + (1 - ax) * width);
      } else if (hEdge === 'BothEdge') {
        if (usingStretchW) { width = Math.max(0, pw - left - right); x = left + ax * width; }
        else {
          if (usingPctW) width = pw * pctW;
          x = pw * ppx;
        }
      }
      // refreshLayout：垂直
      if (!vEdge) {
        if (usingStretchH) { height = ph * pctH; y = bottom + ay * height; }
        else {
          if (usingPosY) y = ph * ppy;
          if (usingPctH) height = ph * pctH;
        }
      } else if (vEdge === 'TopEdge') {
        if (usingPctH || usingStretchH) height = ph * pctH;
        y = ph - (top + (1 - ay) * height);
      } else if (vEdge === 'BottomEdge') {
        if (usingPctH || usingStretchH) height = ph * pctH;
        y = bottom + ay * height;
      } else if (vEdge === 'BothEdge') {
        if (usingStretchH) { height = Math.max(0, ph - top - bottom); y = bottom + ay * height; }
        else {
          if (usingPctH) height = ph * pctH;
          y = ph * ppy;
        }
      }
      return { x, y, w: width, h: height };
    }
    function nodeToLua(n, depth, pw, ph) {
      depth = depth || 0;
      const o = n.options || {};
      const w = o.widgetOptions || o.nodeOptions || o;
      const pos = w.position || {}, sz = w.size || {}, sc = w.scale || {};
      const anc = w.anchorPoint || {}, rot = w.rotationSkew || {};
      const lay = resolveLayout(w, pw, ph);
      const lk = depth === 0 ? ph : lay.h;
      const fd = o.fileNameData || o.normalData || o.textureData || o.backGroundImageData || {};
      const lo = w.labelOptions || {};
      const ci = o.capInsets || w.capInsets || {};
      // 原版 CSB 文本字体：Text 用 fontResource.path（TTF），TextBMFont 用 fileNameData.path（.fnt）
      const fnt = (o.fontResource && o.fontResource.path) || (n.class === 'TextBMFont' ? (fd.path || '') : '') || '';
      const hasCap = ci && (ci.x || ci.y || ci.width || ci.height);
      const name = w.name || '';
      // 子节点布局的父尺寸 = 本节点布局后的实际尺寸（与 doLayout 递归一致）；
      // 根节点在 CSB 创建后被 Lua setContentSize(display.width, display.height)，故子节点按视口高度 ph 计算。
      const kids = (n.children || []).map(c => nodeToLua(c, depth + 1, lay.w, lk));
      // Cocos Studio ProjectNode：递归展开外链 CSB（原版 MainCity/TopRoleInfo 等均依赖）
      if (o.fileName && depth < 8) {
        const ref = loadCsbDoc(o.fileName);
        if (ref && ref.n) {
          const rs = (ref.n.options && ref.n.options.size) || {};
          const refW = rs.width || 0, refH = rs.height || 0;
          for (const c of (ref.n.children || [])) kids.push(nodeToLua(c, depth + 1, refW, refH));
        }
      }
      const isTextCls = (n.class === 'Text');
      // 原版 TextReader：isCustomSize=false 时 ignoreContentAdaptWithSize(true)，
      // Label 自动按文字排版尺寸撑开控件，并在控件中心绘制（DOM 侧据此居中排版文字）。
      const textAuto = isTextCls && !o.isCustomSize;
      return '{name=' + JSON.stringify(name) + ',class=' + JSON.stringify(n.class || 'Node') +
        ',x=' + lay.x + ',y=' + lay.y +
        ',width=' + lay.w + ',height=' + lay.h +
        ',sx=' + (sc.scaleX == null ? 1 : sc.scaleX) + ',sy=' + (sc.scaleY == null ? 1 : sc.scaleY) +
        ',ax=' + (anc.scaleX || 0) + ',ay=' + (anc.scaleY || 0) +
        ',rotation=' + (rot.rotationSkewX || 0) +
        ',rotY=' + (rot.rotationSkewY || 0) +
        // CSB 节点自带颜色（widgetOptions.color）：原版静态文本颜色（如顶栏等级 #ffde00）由此生效
        ',color=' + (w.color && typeof w.color === 'object'
          ? '{r=' + Math.round(w.color.r || 0) + ',g=' + Math.round(w.color.g || 0) + ',b=' + Math.round(w.color.b || 0) + '}'
          : 'nil') +
        ',alpha=' + (w.alpha == null ? 255 : w.alpha) +
        // ccui.LoadingBar 初始百分比（未调用 setPercent 时按 CSB 值显示）
        ',percent=' + (w.percent == null ? 100 : w.percent) +
        ',texture=' + JSON.stringify(fd.path || '') +
        ',texNormal=' + JSON.stringify((o.normalData && o.normalData.path) || '') +
        ',texPressed=' + JSON.stringify((o.pressedData && o.pressedData.path) || '') +
        ',texDisabled=' + JSON.stringify((o.disabledData && o.disabledData.path) || '') +
        ',text=' + JSON.stringify(lo.text || w.text || o.text || '') +
        ',font=' + JSON.stringify(fnt) +
        ',fontSize=' + (lo.fontSize || o.fontSize || 20) +
        ',hAlign=' + (lo.hAlignment == null ? (o.hAlignment || 0) : lo.hAlignment) +
        ',textAuto=' + (textAuto ? 'true' : 'false') +
        ',visible=' + (w.visible !== false) +
        ',scale9=' + ((o.scale9Enabled || w.scale9Enabled) ? 'true' : 'false') +
        ',capInsets=' + (hasCap ? '{x=' + (ci.x || 0) + ',y=' + (ci.y || 0) + ',w=' + (ci.width || 0) + ',h=' + (ci.height || 0) + '}' : 'nil') +
        ',children={' + kids.join(',') + '}}';
    }
    const csLoader = (L) => {
      const csbPath = to_jsstring(lua.lua_tolstring(L, 2));
      const key = String(csbPath || '').replace(/\\/g, '/').replace(/^csb\//, '').replace(/\.csb$/i, '');
      const url = (opts.csbBase || '../csb_json/') + key + '.json';
      let code = csbCache.get(key);
      if (!code) {
        const doc = loadCsbDoc(csbPath);
        if (!doc || !doc.n) {
          lua.lua_pushnil(L);
          return 1;
        }
        code = 'local __n = ' + nodeToLua(doc.n, 0, 640, 1138) + '\n' +
          'setmetatable(__n, {__index = ccui.Widget})\n' +
          'local __byName = {}\n' +
          'local function __walk(n) if n.name ~= "" and __byName[n.name] == nil then __byName[n.name] = n end for _, c in ipairs(n.children or {}) do setmetatable(c, {__index = ccui.Widget}); c.parent = n; __walk(c) end end\n' +
          '__walk(__n)\n' +
          'local __missing = {}\n' +
          'function __n:getSubNodeByName(k) ' +
          /* 静态快照缓存的子节点若已被 removeAllChildren/removeChild 摘除（如 TopBarWidget:_addLevelNode
             每次 _updateView 重建 NavigationLevelNode），必须失效后回退当前子树递归查找并重新缓存 */
          'local c = __byName[k]; if c then ' +
          'local p = c; local ok = false; for i = 1, 64 do if p == self then ok = true; break end; p = p.parent; if not p then break end end; ' +
          'if ok then return c end; __byName[k] = nil end ' +
          'local s = ccui.Helper:seekNodeByName(self, k); if s then __byName[k] = s; return s end ' +
          'if not __missing[k] then ' +
          '  local s = cc.Node:create(); s.name = k; s.width, s.height = 0, 0; __missing[k] = s ' +
          '  if __orig_missing_node then __orig_missing_node(__n.name or "", k) end ' +
          'end return __missing[k] end\n' +
          '__orig_dom_register(__n)\n' +
          'return __n';
        csbCache.set(key, code);
      }
      const st = lauxlib.luaL_dostring(L, to_luastring(code));
      if (st !== lua.LUA_OK) {
        const msg = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'csb error';
        lua.lua_pop(L, 1);
        lua.lua_pushfstring(L, to_luastring('CSLoader error ' + url + ': ' + msg));
        lua.lua_error(L);
      }
      return 1;
    };
    lua.lua_pushcfunction(L, csLoader);
    lua.lua_setglobal(L, to_luastring('__orig_cs_loader'));
    doString('cc.CSLoader = cc.CSLoader or {}; function cc.CSLoader:createNode(p) return __orig_cs_loader(self, p) end');

    // 原版 Lua cc.Action 描述符 -> CocosAction 解释器：让原版 runAction 直接驱动 DOM 动画
    function nodeUid(idx) {
      if (!global.__orig_dom_uid_key) return 0;
      const a = lua.lua_absindex(L, idx);
      lua.lua_pushlightuserdata(L, global.__orig_dom_uid_key);
      lua.lua_rawget(L, a);
      const u = lua.lua_isnumber(L, -1) ? lua.lua_tonumber(L, -1) : 0;
      lua.lua_pop(L, 1);
      return u || 0;
    }
    function luaFieldNum(idx, key, def) {
      const a = lua.lua_absindex(L, idx);
      lua.lua_getfield(L, a, to_luastring(key));
      const v = lua.lua_isnumber(L, -1) ? lua.lua_tonumber(L, -1) : def;
      lua.lua_pop(L, 1);
      return v;
    }
    // 原版 Lua 动作参数可能是 cc.p(x,y) / cc.c3b(r,g,b) / Bezier 控制点数组 / 目标节点
    function luaToJsArg(idx, depth) {
      if (depth > 24) return null;
      const a = lua.lua_absindex(L, idx);
      const t = lua.lua_type(L, a);
      if (t === lua.LUA_TNUMBER) return lua.lua_tonumber(L, a);
      if (t === lua.LUA_TSTRING) return to_jsstring(lua.lua_tolstring(L, a));
      if (t === lua.LUA_TBOOLEAN) return lua.lua_toboolean(L, a) === true;
      if (t === lua.LUA_TTABLE) {
        lua.lua_getfield(L, a, to_luastring('__actionType'));
        const at = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : '';
        lua.lua_pop(L, 1);
        if (at) return luaToAction(a, depth + 1, 0);
        lua.lua_getfield(L, a, to_luastring('children'));
        const isNode = lua.lua_istable(L, -1);
        lua.lua_pop(L, 1);
        if (isNode) return { __caUid: nodeUid(a) };
        const obj = {};
        lua.lua_pushnil(L);
        while (lua.lua_next(L, a) !== 0) {
          const kt = lua.lua_type(L, -2);
          let key;
          if (kt === lua.LUA_TNUMBER) key = lua.lua_tonumber(L, -2);
          else if (kt === lua.LUA_TSTRING) key = to_jsstring(lua.lua_tolstring(L, -2));
          else { lua.lua_pop(L, 1); continue; }
          obj[key] = luaToJsArg(-1, depth + 1);
          lua.lua_pop(L, 1);
        }
        return obj;
      }
      return null;
    }
    function luaToAction(idx, depth, targetUid) {
      if (depth > 24 || !global.CocosAction) return null;
      const a = lua.lua_absindex(L, idx);
      if (!lua.lua_istable(L, a)) return null;
      lua.lua_getfield(L, a, to_luastring('__actionType'));
      const type = lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : '';
      lua.lua_pop(L, 1);
      const CA = global.CocosAction;
      if (!type || !CA[type]) { console.warn('[luaToAction] unsupported', type); return null; }
      const args = [];
      lua.lua_getfield(L, a, to_luastring('__actionArgs'));
      if (lua.lua_istable(L, -1)) {
        const t = lua.lua_absindex(L, -1);
        const n = Math.min(32, lua.lua_rawlen(L, t));
        for (let i = 1; i <= n; i++) {
          lua.lua_rawgeti(L, t, i);
          args.push(luaToJsArg(-1, depth + 1));
          lua.lua_pop(L, 1);
        }
      }
      lua.lua_pop(L, 1);
      if (type === 'CallFunc') {
        const id = args[0];
        return CA.CallFunc(() => {
          lua.lua_getglobal(L, to_luastring('__lua_callfuncs'));
          lua.lua_rawgeti(L, -1, id);
          if (lua.lua_istable(L, -1)) {
            lua.lua_getfield(L, -1, to_luastring('withNode'));
            const withNode = lua.lua_toboolean(L, -1) === true;
            lua.lua_pop(L, 1);
            lua.lua_getfield(L, -1, to_luastring('fn'));
            lua.lua_remove(L, -2);
            if (lua.lua_isfunction(L, -1)) {
              let nargs = 0;
              if (withNode && targetUid) {
                lua.lua_getglobal(L, to_luastring('__orig_dom_refs'));
                lua.lua_rawgeti(L, -1, targetUid);
                lua.lua_remove(L, -2);
                nargs = 1;
              }
              const st = lua.lua_pcall(L, nargs, 0, 0);
              if (st !== lua.LUA_OK) {
                console.error('[CocosAction CallFunc]', lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'error');
                lua.lua_pop(L, 1);
              }
            } else lua.lua_pop(L, 1);
          } else lua.lua_pop(L, 1);
          lua.lua_pop(L, 1);
        });
      }
      return CA[type](...args);
    }
    function luaActionInfo(idx) {
      const a = lua.lua_absindex(L, idx);
      const luaId = luaFieldNum(a, '__id', 0);
      const tag = luaFieldNum(a, '__tag', null);
      return { luaId, tag };
    }
    function nodeEl(idx) {
      const uid = nodeUid(idx);
      return uid && global.__orig_dom_doms ? global.__orig_dom_doms.get(uid) : null;
    }
    function snapshotLuaNode(idx, el) {
      if (!el) return;
      el.__caLuaSnapshot = {
        x: luaFieldNum(idx, 'x', 0), y: luaFieldNum(idx, 'y', 0),
        sx: luaFieldNum(idx, 'sx', 1), sy: luaFieldNum(idx, 'sy', 1),
        rot: luaFieldNum(idx, 'rotation', 0), alpha: luaFieldNum(idx, 'alpha', 255),
      };
    }
    const runActionCb = (L) => {
      try {
        const uid = nodeUid(1);
        const el = nodeEl(1);
        const info = luaActionInfo(2);
        const tree = luaToAction(2, 0, uid);
        if (!tree) console.error('[runActionCb] no tree for', lua.lua_type(L, 2));
        if (!el) console.warn('[runActionCb] no el uid=', uid, 'type=', lua.lua_type(L, 2));
        if (el && tree) {
          snapshotLuaNode(1, el);
          global.CocosAction.run(el, tree, { tag: info.tag, luaId: info.luaId });
        }
      } catch (e) { console.error('[runActionCb]', e.stack || e); }
      return 0;
    };
    const stopActionsCb = (L) => {
      const el = nodeEl(1);
      if (el && global.CocosAction) global.CocosAction.stopAll(el);
      return 0;
    };
    const stopActionCb = (L) => {
      const el = nodeEl(1);
      const info = luaActionInfo(2);
      if (el && info.luaId && global.CocosAction) global.CocosAction.stopAction(el, { __caLuaId: info.luaId });
      return 0;
    };
    const stopActionByTagCb = (L) => {
      const el = nodeEl(1);
      const tag = lua.lua_isnumber(L, 2) ? lua.lua_tonumber(L, 2) : null;
      if (el && tag != null && global.CocosAction) global.CocosAction.stopActionByTag(el, tag);
      return 0;
    };
    const getActionByTagCb = (L) => {
      const el = nodeEl(1);
      const tag = lua.lua_isnumber(L, 2) ? lua.lua_tonumber(L, 2) : null;
      const h = el && tag != null && global.CocosAction ? global.CocosAction.getActionByTag(el, tag) : null;
      if (!h || !h.luaId) return 0;
      lua.lua_getglobal(L, to_luastring('__orig_lua_actions'));
      lua.lua_rawgeti(L, -1, h.luaId);
      lua.lua_remove(L, -2);
      return 1;
    };
    const getActionCountCb = (L) => {
      const el = nodeEl(1);
      lua.lua_pushnumber(L, el && global.CocosAction ? global.CocosAction.actions(el).length : 0);
      return 1;
    };
    const getActionsCb = (L) => {
      const el = nodeEl(1);
      const list = el && global.CocosAction ? global.CocosAction.actions(el) : [];
      lua.lua_createtable(L, list.length, 0);
      list.forEach((h, i) => {
        if (!h.luaId) return;
        lua.lua_getglobal(L, to_luastring('__orig_lua_actions'));
        lua.lua_rawgeti(L, -1, h.luaId);
        if (lua.lua_istable(L, -1)) {
          lua.lua_pushnumber(L, h.tag);
          lua.lua_setfield(L, -2, to_luastring('__tag'));
          lua.lua_rawseti(L, -3, i + 1);
          lua.lua_pop(L, 1); // __orig_lua_actions
        } else lua.lua_pop(L, 2);
      });
      return 1;
    };
    let schedTimer = null, lastSched = 0;
    function schedTick(dt) {
      lua.lua_getglobal(L, to_luastring('__orig_scheduler_step'));
      if (lua.lua_isfunction(L, -1)) {
        lua.lua_pushnumber(L, dt);
        const st = lua.lua_pcall(L, 1, 0, 0);
        if (st !== lua.LUA_OK) {
          console.error('[Scheduler]', lua.lua_isstring(L, -1) ? to_jsstring(lua.lua_tolstring(L, -1)) : 'error');
          lua.lua_pop(L, 1);
        }
      } else lua.lua_pop(L, 1);
    }
    const schedStartCb = () => {
      if (schedTimer) return 0;
      lastSched = performance.now();
      schedTimer = setInterval(() => {
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastSched) / 1000);
        lastSched = now;
        schedTick(dt);
      }, 16);
      return 0;
    };
    lua.lua_pushcfunction(L, schedStartCb);
    lua.lua_setglobal(L, to_luastring('__orig_sched_start'));
    lua.lua_pushcfunction(L, runActionCb);
    lua.lua_setglobal(L, to_luastring('__orig_run_action'));
    lua.lua_pushcfunction(L, stopActionsCb);
    lua.lua_setglobal(L, to_luastring('__orig_stop_actions'));
    lua.lua_pushcfunction(L, stopActionCb);
    lua.lua_setglobal(L, to_luastring('__orig_stop_action'));
    lua.lua_pushcfunction(L, stopActionByTagCb);
    lua.lua_setglobal(L, to_luastring('__orig_stop_action_by_tag'));
    lua.lua_pushcfunction(L, getActionByTagCb);
    lua.lua_setglobal(L, to_luastring('__orig_get_action_by_tag'));
    lua.lua_pushcfunction(L, getActionCountCb);
    lua.lua_setglobal(L, to_luastring('__orig_get_action_count'));
    lua.lua_pushcfunction(L, getActionsCb);
    lua.lua_setglobal(L, to_luastring('__orig_get_actions'));

    function requireModule(name) {
      const code = 'local ok, m = pcall(require, ' + JSON.stringify(name) + '); if ok then return type(m) else return "ERR:" .. tostring(m) end';
      const r = doString(code);
      if (!r.ok || (r.value && r.value.indexOf('ERR:') === 0)) {
        stats.modulesFailed++;
        stats.errors.push('require(' + name + '): ' + (r.error || r.value));
      }
      return r.value;
    }

    // setter 触发的 DOM 同步由 CocosAction / 点击 / 场景切换时机驱动，避免与动作插值竞争

    function applyOfflineStub() {
      const stubUrl = (opts.stubBase || '../runtime/') + 'offline-stub.lua';
      const code = readFile(stubUrl);
      return code ? doString(code, 'offline-stub') : { ok: false, error: 'offline stub not found' };
    }

    return { L, stats, doString, requireModule, applyOfflineStub, lua, lauxlib, to_luastring, to_jsstring };
  }

  global.OriginalLua = { create, BRIDGE_LUA, SHIM_LUA };
})(typeof window !== 'undefined' ? window : globalThis,
   typeof window === 'undefined' ? require('fengari') : null);
