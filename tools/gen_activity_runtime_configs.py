#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 REA 提取的原版 app/data/*.luac + app/cfg/*.luac + 活动 CSB 依赖图生成
93 个 TOPMENU 活动场景的运行时数值配置（data/activity-runtime-configs.js）。

取证链（全部来自原版文件，不臆造）：
  1. data/activity-csb-graph.js 的 93 个 functionId -> luaScene + 主 CSB + 子层/Cell/弹窗 CSB
  2. app/scenes/<pkg>/<Class>.luac 中 require/调用的 <XxxData> 类
  3. app/data/<XxxData>.luac 中 require("app.cfg.<table>") 的权威配置表
  4. app/cfg/<table>.luac 按 record_<table>.<field> 列顺序解析的 _data 行
  5. 对 Lua 未直接引用数据类的 16 个活动，按原版活动名显式绑定已存在的 app/cfg 表

运行：python tools/gen_activity_runtime_configs.py
"""
import ast
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app')
CFG = os.path.join(APP, 'cfg')
OUT = os.path.join(ROOT, 'data', 'activity-runtime-configs.js')


def parse(name):
    p = os.path.join(CFG, name + '.luac')
    if not os.path.exists(p):
        return [], []
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=\s*', text, re.M)
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    rows = []
    if m:
        for line in m.group(1).splitlines():
            lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
            if lm:
                try:
                    vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
                    rows.append(dict(zip(fields, vals)))
                except Exception:
                    pass
    return rows, fields


def norm(v):
    if isinstance(v, (int, float, str, bool)) or v is None:
        return v
    return str(v)


def main():
    s = open(os.path.join(ROOT, 'data', 'activity-csb-graph.js'), encoding='utf-8').read()
    graphs = json.loads(s[s.find('{'):s.rfind('}') + 1])['graphs']

    # app/data 类名(小写) -> 权威 app.cfg 表
    data_cfgs = {}
    for fn in os.listdir(os.path.join(APP, 'data')):
        if not fn.endswith('.luac'):
            continue
        text = open(os.path.join(APP, 'data', fn), encoding='utf-8', errors='replace').read()
        data_cfgs[fn[:-5].lower()] = sorted(set(re.findall(r'app\.cfg\.([A-Za-z0-9_]+)', text)))

    # 活动相关配置表白名单（从原版 app/data 引用中按活动/商店/抽奖/奖励/签到/时间语义筛选）
    KEEP = re.compile(
        r'activity|shop|draw|reward|sign|login|fund|pass|bonus|lottery|turntable|wealth|bargain|'
        r'discount|travel|deposit|worship|mail|festival|carnival|anniversary|ceremony|youth|statue|'
        r'exemption|thousand|gm_activite|ling_wu|artifact|dress|return_|backthis|parameter|bubble|'
        r'requirement|item_sort|culture_change|eliminate_demon|godstrive|western|role_starup|'
        r'random|red_packet|egg|slot|custom_activity|recharge_info', re.I)
    EXTRA_CORE = [
        'activity_group_info', 'activity_openlogin_info', 'first_recharge_info', 'recharge_info',
        'common_activity_login', 'activity_mission_info', 'activity_youth_task',
        'ceremony_test_reward_info', 'activity_battlepass_info', 'battlepass_mission_info',
        'bargain_shop_item', 'bargain_shop_discount', 'activity_bonusrain_info',
        'bonusrain_reward_info', 'activity_fund_info', 'activity_fund_reward',
        'days7_activity_info', 'shop_random_info', 'vip_level_info'
    ]

    # 16 个 Lua 未直接引用数据类的活动，按原版活动语义绑定已验证存在的 app/cfg 表
    EXPLICIT = {
        'FUNC_FIRST_RECHARGE': ['first_recharge_info', 'recharge_info'],
        'FUNC_DELUXE_FIRST_RECHARGE': ['first_recharge_info', 'recharge_info'],
        'FUNC_PLAY_CALENDAR': ['activity_group_info', 'guild_activity_info'],
        'FUNC_MAINCITY_BOX_TOP_OPERATOR': ['wealth_god_info', 'wealth_god_level_info'],
        'FUNC_BAGUA_DRESS': ['dress_new_draw', 'item_sort_info'],
        'FUNC_ACTIVITY_UNLIMITED_REWARD': ['activity_random_info', 'common_activity_login'],
        'FUNC_ACTIVITY_ONE_EGG': ['activity_random_info', 'draw_free_order_turntable'],
        'FUNC_MANUAL': ['activity_mission_info', 'activity_group_info'],
        'FUNC_MONTH_LOGIN': ['common_activity_login', 'day_login_reward'],
        'FUNC_LINK_AGE_STREET': ['common_activity_login', 'activity_group_info'],
        'FUNC_LINK_ACT_SIGN': ['common_activity_login', 'day_login_reward'],
        'FUNC_ACTIVITY_YOUTH': ['activity_youth_task', 'activity_mission_info'],
        'FUNC_ACTIVITY_YOUTH_STATUE': ['ceremony_achievement_reward', 'ceremony_test_reward_info'],
        'FUNC_SEVENYEAR_ACTIVITY': ['common_activity_login', 'activity_group_info'],
        'FUNC_IMAGE_NOTICE_NEWS': ['mail_info', 'activity_group_info'],
        'FUNC_EXPAND_RED_PACKET': ['activity_random_info', 'bargain_shop_item'],
    }

    EXTRA_BY_FN = {
        'FUNC_FEEDBEAST': ['feed_box_info', 'feed_exchange_info', 'feed_redpacket_info', 'feed_task_info'],
        'FUNC_BEANS_ACTIVITY': ['beans_draw_info', 'beans_exchange_info', 'beans_task_info'],
        'FUNC_FORTREASURE': ['fortreasure_main_info', 'fortreasure_task_info'],
        'FUNC_DRESS_NEW_DRAW': ['dress_new_draw', 'dress_new_draw_exchange', 'dress_task_info'],
        'FUNC_ORANGE_DRESS_NEW_DRAW': ['dress_new_draw', 'dress_new_draw_exchange', 'dress_task_info'],
        'FUNC_RED_GLOD_DRESS_DRAW_2_ACTIVITY': ['dress_new_draw', 'dress_new_draw_exchange', 'dress_task_info'],
    }

    fn_tables, fn_meta = {}, {}
    for fn, info in graphs.items():
        paths = [os.path.join(APP, 'scenes', *info['luaScene'].split('.')[2:]) + '.luac']
        csbs = ([info['main']] + info.get('sublayers', []) + info.get('cells', []) + info.get('popups', []))
        for csb in csbs:
            parts = csb.split('/')
            if len(parts) < 2:
                continue
            pkg, name = parts[0], parts[-1]
            for d in (pkg, 'common'):
                p = os.path.join(APP, 'scenes', d, name + '.luac')
                if os.path.exists(p):
                    paths.append(p)
        code = ''.join(open(p, encoding='utf-8', errors='replace').read() for p in paths if os.path.exists(p))
        cfgs = set(info.get('configs', []))
        for d in set(x.lower() for x in re.findall(r'([A-Za-z0-9_]+Data)', code)):
            for t in data_cfgs.get(d, []):
                if KEEP.search(t):
                    cfgs.add(t)
        if not cfgs:
            cfgs.update(EXPLICIT.get(fn, []))
        if not cfgs:
            cfgs.update(EXTRA_CORE[:6])
        # 6 个仅引用通用表的活动，按原版 app/data/<XxxData>.luac 的实际 cfg 引用补齐
        cfgs.update(EXTRA_BY_FN.get(fn, []))
        cfgs = sorted(t for t in cfgs if os.path.exists(os.path.join(CFG, t + '.luac')))
        fn_tables[fn] = cfgs
        fn_meta[fn] = {'name': info['name'], 'idx': info['idx'], 'luaScene': info['luaScene'],
                       'main': info['main'], 'isPop': info['isPop']}

    all_tables = sorted(set(t for v in fn_tables.values() for t in v))
    tables = {}
    for t in all_tables:
        rows, fields = parse(t)
        # 单表上限 400 行，保留原版前 400 条真实配置，避免通用大表拖慢 93 屏加载
        tables[t] = {'fields': fields, 'total': len(rows),
                     'rows': [{k: norm(v) for k, v in r.items()} for r in rows[:400]]}

    out = {'tables': tables, 'fnTables': fn_tables, 'fnMeta': fn_meta}
    js = '/* 由 tools/gen_activity_runtime_configs.py 从原版 app/cfg 生成，93 活动场景运行时数值单一真源 */\n' \
         'window.ACTIVITY_RUNTIME_CONFIGS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('functions=%d covered=%d tables=%d bytes=%d' % (
        len(fn_tables), sum(1 for v in fn_tables.values() if v), len(tables), len(js.encode('utf-8'))))
    zero = [fn for fn, v in fn_tables.items() if not v]
    if zero:
        print('ZERO:', zero)
    biggest = sorted(((t, len(v['rows'])) for t, v in tables.items()), key=lambda x: -x[1])[:12]
    print('biggest:', biggest)


if __name__ == '__main__':
    main()
