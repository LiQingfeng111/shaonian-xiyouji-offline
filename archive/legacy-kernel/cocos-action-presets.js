/* 原版通用动画库 1:1 直译（带源码行号溯源）
 * 来源：
 *   app/popup/PopupAction.luac
 *   app/common/UpdateAniHelper.luac
 *   framework/cocos2dx/ActionEx.luac (cca)
 * 每个函数保留原版参数、时长、缓动与调用顺序；不得引入自创曲线。
 */
(function (global) {
  'use strict';
  const CA = global.CocosAction;
  if (!CA) throw new Error('cocos-action.js must be loaded first');
  const { Sequence, Spawn, Repeat, RepeatForever, DelayTime, CallFunc, MoveTo, MoveBy,
    ScaleTo, RotateBy, FadeIn, FadeOut, FadeTo, BezierTo, EaseBackOut, EaseExponentialIn,
    EaseExponentialOut, EaseSineOut, EaseBounceOut } = CA;

  // ---- PopupAction.luac ----
  const PopupAction = {
    // PopupAction.luac:8-15 通用信息飘字动画
    tipAction() {
      return Sequence(
        Spawn(MoveBy(0.15, 0, 40), FadeIn(0.15)),
        DelayTime(0.8),
        Spawn(MoveBy(0.4, 0, 100), FadeOut(0.4))
      );
    },
    // PopupAction.luac:19-33 通用弹出提示框动画
    // position 为 Cocos 坐标 {x,y}；offset = display.cx/cy - position
    popupAction(position, scale) {
      const dst = { x: 320, y: 480 }; // display.cx, display.cy (640x960 设计分辨率)
      const p = position || dst;
      const offset = { x: dst.x - p.x, y: dst.y - p.y };
      const duration = 0.3;
      return EaseBackOut(Spawn(
        ScaleTo(duration, scale == null ? 1 : scale),
        MoveBy(duration, offset.x, offset.y),
        FadeIn(duration / 2)
      ));
    },
    // PopupAction.luac:37-48 左侧拉出弹窗提示动画（聊天）
    popupSineActionNoScale(position) {
      const dst = { x: 320, y: 480 };
      const p = position || dst;
      const offset = { x: dst.x - p.x, y: dst.y - p.y };
      const duration = 0.3;
      return Spawn(EaseSineOut(MoveBy(duration, offset.x, offset.y)), FadeIn(0.1));
    },
    // PopupAction.luac:52-62 弹出提示框退回动画
    popupBackAction(position) {
      const dst = position || { x: 320, y: 480 };
      const duration = 0.2;
      return EaseExponentialIn(Spawn(
        ScaleTo(duration, 0), MoveTo(duration, dst.x, dst.y), FadeOut(duration)
      ));
    },
    // PopupAction.luac:66-72 通用领取奖励 icon 动画
    awardSummaryIconAction() {
      return Sequence(
        EaseBounceOut(Spawn(ScaleTo(0.4, 1), FadeIn(0.4))),
        DelayTime(0.8),
        Spawn(MoveBy(0.4, 0, 100), FadeOut(0.4))
      );
    },
    // PopupAction.luac:76-83 通用领取奖励 icon 名称动画
    awardSummaryIconNameAction() {
      return Sequence(
        DelayTime(0.2),
        EaseBounceOut(Spawn(ScaleTo(0.4, 1), FadeIn(0.4))),
        DelayTime(0.6),
        Spawn(MoveBy(0.4, 0, 100), FadeOut(0.4))
      );
    },
  };

  // ---- UpdateAniHelper.luac ----
  const UpdateAniHelper = {
    LEFT_TO_RIGHT: 'left_to_right',
    RIGHT_TO_LEFT: 'right_to_left',
    BOTTOM_TO_TOP: 'bottom_to_top',
    // UpdateAniHelper.luac:25-55 贝塞尔入场
    addBezierShow(node, params, callback) {
      if (!node) return;
      params = params || {};
      const lastScale = CA.baseOf(node).sx;
      const startPos = params.startPos || { x: 0, y: 0 };
      const endPos = params.endPos || { x: 0, y: 0 };
      const point = params.point || { x: 100, y: 100 };
      node.style.visibility = 'visible';
      CA.setBase(node, { x: startPos.x, y: startPos.y, sx: 0, sy: 0 });
      const bezier = [startPos, { x: startPos.x - point.x, y: startPos.y + point.y }, endPos];
      const action1 = Spawn(ScaleTo(0.35, lastScale), EaseSineOut(BezierTo(0.35, bezier[0], bezier[1], bezier[2])));
      return CA.run(node, callback ? Sequence(action1, CallFunc(() => callback(node))) : action1);
    },
    // UpdateAniHelper.luac:68-88 跳跃入场（宝箱）
    addJumpShow(node, param, callback) {
      if (!node) return;
      const lastScale = CA.baseOf(node).sx;
      const p = CA.baseOf(node);
      const actionBox1 = MoveTo(0.2, p.x, p.y + 150);
      const actionBox2 = EaseBackOut(MoveTo(0.2, p.x, p.y));
      const seq = Sequence(actionBox1, actionBox2);
      const actionBox = Spawn(ScaleTo(0.35, lastScale), seq);
      return CA.run(node, callback ? Sequence(actionBox, CallFunc(() => callback(node))) : actionBox);
    },
    // UpdateAniHelper.luac:92-102 抖动效果
    runShakeActon(node, params) {
      if (!node) return;
      params = params || {};
      const angle = params.angle || 10, delay = params.delay || 0.08;
      return CA.run(node, RepeatForever(Sequence(
        RotateBy(delay, -angle), RotateBy(delay * 2, angle * 2), RotateBy(delay, -angle)
      )));
    },
    // UpdateAniHelper.luac:106-116 呼吸缩放效果
    runScaleActon(node, params) {
      if (!node) return;
      CA.stopAll(node);
      params = params || {};
      const scale = params.scale || 0.25, delay = params.delay || 0.4;
      return CA.run(node, RepeatForever(Sequence(
        ScaleTo(delay, 1 + scale), ScaleTo(delay / 2, 1)
      )));
    },
    // UpdateAniHelper.luac:130-164 EaseBounceOut 出场
    runAppearAction(node, params, callback) {
      if (!node) return;
      params = params || {};
      const b = CA.baseOf(node);
      const width = parseFloat(node.style.width) || 0, height = parseFloat(node.style.height) || 0;
      let moveX = 0, moveY = 0;
      if (params.type === UpdateAniHelper.LEFT_TO_RIGHT) moveX = params.x != null ? params.x : width;
      else if (params.type === UpdateAniHelper.RIGHT_TO_LEFT) moveX = -(params.x != null ? params.x : width);
      else if (params.type === UpdateAniHelper.BOTTOM_TO_TOP) moveY = params.y != null ? params.y : height;
      else moveX = width;
      const easeBounce = EaseBounceOut(MoveBy(1, moveX, moveY));
      return CA.run(node, callback ? Sequence(easeBounce, CallFunc(() => callback(node))) : easeBounce);
    },
    runAppearActionLeft(node) { return UpdateAniHelper.runAppearAction(node, { type: UpdateAniHelper.LEFT_TO_RIGHT }); },
    runAppearActionRight(node) { return UpdateAniHelper.runAppearAction(node, { type: UpdateAniHelper.RIGHT_TO_LEFT }); },
    runAppearActionBottom(node) { return UpdateAniHelper.runAppearAction(node, { type: UpdateAniHelper.BOTTOM_TO_TOP }); },
  };

  // ---- ActionEx.luac (cca) 全局短码，供后续从 Lua 自动转译时直接调用 ----
  global.cca = Object.assign(global.cca || {}, {
    breathe: CA.breathe, seq: CA.seq, spawn: CA.spawn, rep: CA.rep,
    loop: CA.loop, repeatForever: CA.RepeatForever, delay: CA.delay,
    callFunc: CA.CallFunc, cb: CA.CallFunc,
    scaleTo: CA.ScaleTo, scaleBy: CA.ScaleBy, moveTo: CA.MoveTo, moveBy: CA.MoveBy,
    rotateTo: CA.RotateTo, rotateBy: CA.RotateBy, skewTo: CA.SkewTo, skewBy: CA.SkewBy,
    fadeIn: CA.FadeIn, fadeOut: CA.FadeOut,
    fadeTo: (dt, opacity) => CA.FadeTo(dt, opacity * 255),
    show: CA.Show, hide: CA.Hide, removeSelf: CA.RemoveSelf,
    backOut: CA.EaseBackOut, exponentialOut: CA.EaseExponentialOut,
    sineOut: CA.EaseSineOut, bounceOut: CA.EaseBounceOut,
  });

  // ---- 主城 MainCityLayer.luac 参数化动作（严格按原版行号） ----
  const MainCityAni = {
    // MainCityLayer.luac:1090-1096 _flipArrow(bool)
    flipArrow(el, bool) {
      return CA.run(el, CA.RotateTo(0.2, bool ? 180 : 0));
    },
    // MainCityLayer.luac:1114-1126 _openMore(bool)
    openMore(el, bool, onClosed) {
      if (bool) {
        el.style.display = '';
        el.style.visibility = 'visible';
        return CA.run(el, EaseBackOut(ScaleTo(0.3, 1)));
      }
      return CA.run(el, Sequence(
        EaseExponentialOut(ScaleTo(0.2, 0)),
        CallFunc(() => {
          el.style.display = 'none';
          if (onClosed) onClosed();
        })
      ));
    },
    // MainCityLayer.luac:311-323 _setExclusiveEventPanelVisible(bool)
    openExclusive(el, bool, onClosed) {
      if (bool) {
        el.style.display = '';
        el.style.visibility = 'visible';
        return CA.run(el, EaseBackOut(ScaleTo(0.3, 1)));
      }
      return CA.run(el, Sequence(
        EaseExponentialOut(ScaleTo(0.2, 0)),
        CallFunc(() => {
          el.style.display = 'none';
          if (onClosed) onClosed();
        })
      ));
    },
    // MainCityLayer.luac:1234-1244 / 1298-1308 气泡弹出并停留 3 秒后收起
    popMod(el, onHide) {
      return CA.run(el, Sequence(
        ScaleTo(0.4, 1.05),
        ScaleTo(0.1, 1),
        DelayTime(3),
        ScaleTo(0.4, 0.1),
        CallFunc(() => { el.style.display = 'none'; if (onHide) onHide(); })
      ));
    },
    // MainCityLayer.luac:2117-2140 常驻提示气泡：每 3 秒弹出一次
    repeatHint(el, shouldShow, onHide) {
      const sFunc = CallFunc(() => {
        if (!shouldShow || shouldShow()) el.style.display = '';
      });
      const rFunc = CallFunc(() => {
        el.style.display = 'none';
        if (onHide) onHide();
      });
      CA.setBase(el, { sx: 0.1, sy: 0.1 });
      return CA.run(el, RepeatForever(Sequence(
        sFunc, ScaleTo(0.4, 1.05), ScaleTo(0.1, 1),
        DelayTime(3), ScaleTo(0.4, 0.1), rFunc, DelayTime(3)
      )));
    },
  };

  global.CocosPresets = { PopupAction, UpdateAniHelper, MainCityAni };
})(window);
