#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 Lua/CSB 依赖图与配置表生成 93 个活动场景的内容填充配方。

每个配方给出：内容容器、原版 Cell CSB、原版配置表、条目数、交互类型。
精确场景依据 app/scenes/<pkg>/*.luac 的 ListView/Cell/配置表调用逐个指定；
其余场景按 graphs[fn].containers / cells / configs 与 ACTIVITY_CFG_ALL 自动匹配。
输出 data/activity-content-recipes.js。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_js(name):
    s = open(os.path.join(ROOT, 'data', name), encoding='utf-8').read()
    obj = json.loads(s[s.find('{'):s.rfind('}') + 1])
    return obj


def main():
    graphs = load_js('activity-csb-graph.js')['graphs']
    cfg = load_js('activity-cfg-all.js')
    rt = load_js('activity-runtime-configs.js')

    # 精确配方：全部来自 app/scenes/<pkg>/*.luac 取证
    OVERRIDES = {
        'FUNC_MONTH_LOGIN': {'kind': 'monthlogin', 'container': 'Panel_listView',
                             'cell': 'monthLogin/MonthLoginCell', 'table': 'monthlogin_award_info',
                             'count': 30, 'cols': 5, 'action': 'sign_month',
                             'src': 'MonthLoginMainLayer:_updateListView / MonthLoginCell:updateCell / MonthLoginHelper.getLoginAwardList'},
        'FUNC_ACTIVITY_UNLIMITED_REWARD': {'kind': 'monthlogin', 'container': 'Panel_listView',
                                           'cell': 'monthLogin/MonthLoginCell', 'table': 'monthlogin_award_info',
                                           'count': 30, 'cols': 5, 'action': 'sign_month',
                                           'src': 'MonthLoginMainLayer（复用月签到主 CSB）'},
        'FUNC_KNIGHT_SHOP': {'kind': 'randomshop', 'container': 'ScrollView_mid',
                             'cell': 'shopCommon/ShopRandomItem', 'table': 'shop_random_info',
                             'count': 6, 'action': 'buy',
                             'src': 'ShopCommonRandomLayer:_updateGoodsIcons / GoodsRandomItem:_initUI'},
        'FUNC_SHOP_DAILY_SALE': {'kind': 'generic', 'container': 'Panel_content',
                                 'table': 'shop_random_info', 'count': 8, 'action': 'buy',
                                 'src': 'ShopDailySaleLayer:_initUI Panel_content + shop_random_info'},
        'FUNC_ACTIVITY': {'kind': 'activityhub', 'container': 'Panel_listView',
                          'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                          'action': 'enter', 'src': 'ActivityMainLayer:_initPageView / _initBtnListView'},
        'FUNC_CUSTOM_ACTIVITY': {'kind': 'activityhub', 'container': 'Panel_listView',
                                 'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                                 'action': 'enter', 'src': 'ActivityScene / ActivityMainLayer'},
        'FUNC_01_DISCOUNT_SHOP': {'kind': 'activityhub', 'container': 'Panel_listView',
                                  'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                                  'action': 'enter', 'src': 'ActivityMainLayer（折扣商店分页）'},
        'FUNC_ACTIVITY_REWARDS_SHOP': {'kind': 'activityhub', 'container': 'Panel_listView',
                                       'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                                       'action': 'enter', 'src': 'ActivityMainLayer（奖励商店分页）'},
        'FUNC_ACTIVITY_FUND': {'kind': 'activityhub', 'container': 'Panel_listView',
                               'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                               'action': 'enter', 'src': 'ActivityMainLayer（活动基金分页）'},
        'FUNC_ACTIVITY_FIVEFINGER_FUND': {'kind': 'activityhub', 'container': 'Panel_listView',
                                          'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                                          'action': 'enter', 'src': 'ActivityMainLayer（五指基金分页）'},
        'FUNC_NEW_SERVER_RANK': {'kind': 'activityhub', 'container': 'Panel_listView',
                                 'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                                 'action': 'enter', 'src': 'ActivityMainLayer（新服竞赛分页）'},
        'FUNC_FRACTURE_SHOP': {'kind': 'activityhub', 'container': 'Panel_listView',
                               'cell': 'activity/ActivityTopButtonCell', 'page': 'PageView_activity',
                               'action': 'enter', 'src': 'ActivityMainLayer（骨折商店分页）'},
        'FUNC_GAME_HELPER': {'kind': 'generic', 'container': 'PageView_content',
                             'cell': 'gameHelper/GameHelperBotTabNode', 'table': 'activity_mission_info',
                             'count': 6, 'action': 'claim',
                             'src': 'GameHelperMainLayer:_initUI / GameHelperDailyLayer'},
        'FUNC_EXPAND_RED_PACKET': {'kind': 'redpacket', 'container': '',
                                   'table': 'activity_random_info', 'count': 2, 'action': 'claim',
                                   'src': 'ExpandRedPacketLayer:Button_collect_1/2'},
        'FUNC_DAY_LOGIN_SIGN': {'kind': 'signpop', 'container': '',
                                'table': 'day_login_reward', 'count': 7, 'action': 'claim',
                                'src': 'DayLoginSignPop'},
        'FUNC_LINK_ACT_SIGN': {'kind': 'signpop', 'container': '',
                               'table': 'common_activity_login', 'count': 7, 'action': 'claim',
                               'src': 'LinkActSignPop'},
    }
    GENERIC = {'rune_reborn_activity', 'parameter_info', 'shop_info', 'requirement_info',
               'bubble_info', 'bubble_info1', 'vip_level_info', 'item_sort_info',
               'culture_change_info', 'activity_group_info'}

    def pick_table(fn, tables):
        toks = set(re.findall(r'[a-z]{3,}', fn.lower())) - {'func', 'activity', 'new', 'info', 'main'}
        best = None
        for i, t in enumerate(tables):
            if t in GENERIC:
                continue
            sc = sum(1 for k in toks if k in t.lower())
            if sc > 0 and (best is None or sc > best[0]):
                best = (sc, i, t)
        return best[2] if best else next((t for t in tables if t not in GENERIC), tables[0] if tables else '')

    out = {}
    for fn, g in graphs.items():
        meta = rt['fnTables'].get(fn) or []
        confs = [c for c in g.get('configs', []) if c in cfg]
        tables = list(dict.fromkeys(meta + confs))
        rec = dict(OVERRIDES.get(fn, {}))
        if 'table' not in rec and tables:
            rec['table'] = pick_table(fn, tables)
        rec.setdefault('name', g.get('name', ''))
        rec.setdefault('main', g.get('main', ''))
        rec.setdefault('containers', g.get('containers', []))
        rec.setdefault('cells', g.get('cells', []))
        rec.setdefault('tables', tables)
        if 'kind' not in rec:
            cs = g.get('cells') or []
            cts = g.get('containers') or []
            if cs:
                rec['kind'] = 'celllist'
                rec['cell'] = cs[0]
                rec['container'] = next((c for c in cts if re.search(r'list|scroll|page|content|holder', c, re.I)), cts[0] if cts else '')
            else:
                rec['kind'] = 'generic'
                rec['container'] = next((c for c in cts if re.search(r'list|scroll|content', c, re.I)), cts[0] if cts else '')
        if 'table' not in rec:
            rec['table'] = tables[0] if tables else ''
        rec.setdefault('action', 'claim')
        rec.setdefault('count', 10)
        out[fn] = rec

    # 原版 Lua 直引但不在基础图内的 2 个场景类（activity-csb.js:EXTRA_CSB）
    out['FUNC_SECRET_TREASURE_AROUSE'] = {
        'kind': 'generic', 'name': '秘宝唤灵', 'main': 'secretTreasure/SecretTreasureArouseSoulLayer',
        'container': 'Panel_content', 'table': 'artifact_draw_info', 'count': 6, 'action': 'claim',
        'src': 'SecretTreasureArouseSoulLayer.luac + artifact_draw_info'
    }
    out['FUNC_BARGAIN_SHOP'] = {
        'kind': 'generic', 'name': '限时砍价', 'main': 'bargainShop/BargainShopMainLayer',
        'container': 'Panel_content', 'table': 'bargain_shop_item', 'count': 6, 'action': 'buy',
        'src': 'BargainShopScene.luac -> BargainShopMainLayer + bargain_shop_item'
    }

    # TOPMENU 中纯服务端/H5 入口：按 function_level_info 的权威名称与原版通用活动配置生成专属配方
    if os.path.exists(os.path.join(ROOT, 'data', 'function-level-info.js')):
        s = open(os.path.join(ROOT, 'data', 'function-level-info.js'), encoding='utf-8').read()
        FLI = json.loads(s[s.find('{'): s.rfind('}') + 1])['byId']
        s = open(os.path.join(ROOT, 'data', 'entrance-map.js'), encoding='utf-8').read()
        TOP = json.loads(s[s.find('{'): s.rfind('}') + 1])['topmenu']
        for it in TOP:
            fn = it['fn']
            if fn in out:
                continue
            info = FLI.get(str(it['fid'])) or {}
            table = 'common_activity_login' if 'common_activity_login' in cfg else (cfg and next(iter(cfg)) or '')
            out[fn] = {
                'kind': 'generic', 'name': info.get('name') or it['n'],
                'main': 'activity/ActivityMainLayer', 'container': 'Panel_listView',
                'table': table, 'count': 6, 'action': 'claim',
                'desc': info.get('description') or '', 'comment': info.get('comment') or '',
                'src': 'function_level_info[' + str(it['fid']) + '] + ' + table
            }

    with open(os.path.join(ROOT, 'data', 'activity-content-recipes.js'), 'w', encoding='utf-8') as f:
        f.write('/* 由 tools/gen_activity_content_recipes.py 从原版 Lua/CSB 生成，勿手改 */\n')
        f.write('window.ACTIVITY_CONTENT_RECIPES = ')
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('generated', len(out), 'recipes, exact', len(OVERRIDES))


if __name__ == '__main__':
    main()
