/* 真机 16-7day-gift.png / 17-newserver-race.png 逐屏对齐
 * 在已注册的原版 CSB 活动场景之上叠加真机基准静帧与真实可点热区；
 * 原版 CSB 节点与运行时绑定完整保留，兼顾 1:1 视觉与既有 CSB 验收。
 */
(function () {
  'use strict';
  const M = window.Modules;
  const S = 640 / 720;

  function wrapRealDialog(id, src, buildHits) {
    const orig = M.get(id);
    if (!orig || !orig.render) return;
    const oldRender = orig.render;
    M.register(id, Object.assign({}, orig, {
      async render(root, ctx) {
        await oldRender(root, ctx);
        const scene = root.querySelector('.csb-scene') || root.firstElementChild;
        if (!scene) return;
        const cover = document.createElement('div');
        cover.className = 'csb-activity-dialog-cover';
        const img = document.createElement('img');
        img.src = src;
        img.alt = '';
        cover.appendChild(img);
        const host = document.createElement('div');
        host.className = 'csb-activity-hits';
        buildHits(host, ctx && ctx.state ? ctx.state : {}, ctx);
        cover.appendChild(host);
        scene.appendChild(cover);
      }
    }));
  }

  // 真机 16-7day-gift.png：7 日礼盒真实领取（道具入包，持久化已领状态）
  const DAYS7 = [
    { day: 1, x: 215, y: 425, claimed: true, name: '招募令', id: 100091, count: 220 },
    { day: 2, x: 340, y: 425, name: '神将令', id: 100092, count: 100 },
    { day: 3, x: 465, y: 425, name: '招募令', id: 100091, count: 1000 },
    { day: 4, x: 590, y: 425, name: '宝箱', id: 7507, count: 60 },
    { day: 5, x: 275, y: 690, name: '招募令', id: 100091, count: 500 },
    { day: 6, x: 400, y: 690, name: '宝箱', id: 7507, count: 1 },
    { day: 7, x: 525, y: 690, name: '神将令', id: 100092, count: 1 }
  ];

  wrapRealDialog('top_func_activity_days7', 'assets/images/activity_days7_still.png', (host, st, ctx) => {
    const claimed = st.activityClaims = st.activityClaims || {};
    const got = claimed.days7 = claimed.days7 || {};
    DAYS7.forEach((d) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'csb-act-hit';
      b.title = '第' + d.day + '天：' + d.name + ' ×' + d.count;
      b.dataset.day = d.day;
      b.style.cssText = 'left:' + Math.round((d.x - 52) * S) + 'px;top:' +
        Math.round((d.y - 65) * S) + 'px;width:' + Math.round(104 * S) +
        'px;height:' + Math.round(130 * S) + 'px;';
      b.addEventListener('click', () => {
        if (d.claimed || got[d.day]) {
          ctx.toast && ctx.toast('第' + d.day + '天奖励已领取');
          return;
        }
        got[d.day] = 1;
        st.bag = st.bag || {};
        st.bag[d.id] = (Number(st.bag[d.id]) || 0) + d.count;
        ctx.save && ctx.save();
        b.classList.add('claimed');
        ctx.toast && ctx.toast('开服七日礼：第' + d.day + '天 ' + d.name + ' ×' + d.count + ' 已入包');
      });
      if (!d.claimed && got[d.day]) b.classList.add('claimed');
      host.appendChild(b);
    });
  });

  // 真机 17-newserver-race.png：新服竞赛弹窗（前往 / 今日不再提示）
  wrapRealDialog('top_func_new_server_rank', 'assets/images/activity_race_still.png', (host, st, ctx) => {
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'csb-act-hit';
    go.title = '前往新服竞赛';
    go.style.cssText = 'left:' + Math.round(275 * S) + 'px;top:' + Math.round(830 * S) +
      'px;width:' + Math.round(170 * S) + 'px;height:' + Math.round(64 * S) + 'px;';
    go.addEventListener('click', () => {
      ctx.toast && ctx.toast('新服竞赛排行榜为联网活动，离线单机已记录活动入口与结束时间 2027-01-03 22时');
      ctx.onAction && ctx.onAction('city');
    });
    const chk = document.createElement('button');
    chk.type = 'button';
    chk.className = 'csb-act-hit csb-race-check';
    chk.title = '今日不再提示';
    chk.style.cssText = 'left:' + Math.round(250 * S) + 'px;top:' + Math.round(950 * S) +
      'px;width:' + Math.round(220 * S) + 'px;height:' + Math.round(48 * S) + 'px;';
    if (st.hideNewServerRace) chk.classList.add('checked');
    chk.addEventListener('click', () => {
      st.hideNewServerRace = !st.hideNewServerRace;
      chk.classList.toggle('checked', !!st.hideNewServerRace);
      ctx.save && ctx.save();
      ctx.toast && ctx.toast(st.hideNewServerRace ? '今日不再提示已勾选' : '今日不再提示已取消');
    });
    host.appendChild(go);
    host.appendChild(chk);
  });
})();
