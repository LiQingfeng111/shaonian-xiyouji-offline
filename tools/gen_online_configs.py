# -*- coding: utf-8 -*-
"""从 REA 提取的原版 app/cfg 表生成联网玩法真实数据（data/online-configs.js）。

所有名称、图标、品质、奖励与等级门槛均来自原版配置表；离线单机只做等价交互映射，
不臆造服务器条目。运行：python tools/gen_online_configs.py
"""
import re, os, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
ASSETS = os.path.join(ROOT, '少年西游记-单机版/assets')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/online-configs.js')


def parse(name):
    p = os.path.join(CFG, name + '.luac')
    if not os.path.exists(p):
        return [], []
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=', text, re.M)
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


ICON_INDEX = {}
for base in ('icon', 'images'):
    for dp, _, fns in os.walk(os.path.join(ASSETS, base)):
        for fn in fns:
            if fn.endswith('.png') and fn not in ICON_INDEX:
                ICON_INDEX[fn] = 'assets/' + os.path.relpath(os.path.join(dp, fn), ASSETS).replace('\\', '/')


def pic(folder, ident, fallback=''):
    if ident is None or ident == '' or ident == '0':
        return fallback
    rel = 'icon/' + folder + '/' + str(ident) + '.png'
    if os.path.exists(os.path.join(ASSETS, rel)):
        return 'assets/' + rel
    return ICON_INDEX.get(str(ident) + '.png', '') or fallback


def miniicon(ident, fallback=''):
    if ident is None or ident == '' or ident == '0':
        return fallback
    rel = 'newui/uiicon/miniicon/' + str(ident) + '.png'
    if os.path.exists(os.path.join(ASSETS, rel)):
        return 'assets/' + rel
    return pic('item', ident, fallback)


def uiicon(name, fallback=''):
    if not name:
        return fallback
    rel = 'newui/uiicon/icon/' + str(name) + '.png'
    if os.path.exists(os.path.join(ASSETS, rel)):
        return 'assets/' + rel
    rel2 = 'newui/uiicon/miniicon/' + str(name) + '.png'
    if os.path.exists(os.path.join(ASSETS, rel2)):
        return 'assets/' + rel2
    return fallback


# 资源类型 -> 名称/图标（resource_manage + new_resource_info + item_info）
res_rows, _ = parse('resource_manage')
RES = {r.get('id'): r.get('name', '') for r in res_rows}
newres_rows, _ = parse('new_resource_info')
NEWRES = {r.get('id'): r for r in newres_rows}
item_rows, _ = parse('item_info')
ITEMS = {r.get('id'): r for r in item_rows}


def res_info(t, v):
    """把 (reward_type, reward_value) 解析为原版资源名与图标。"""
    t, v = int(t or 0), int(v or 0)
    if t == 1:
        return {'name': '银两', 'icon': 'assets/newui/uiicon/miniicon/100021.png'}
    if t == 2:
        return {'name': '元宝', 'icon': 'assets/newui/uiicon/miniicon/100011.png'}
    if t == 5:
        it = ITEMS.get(v, {})
        return {'name': it.get('name', '道具'), 'icon': pic('item', it.get('res_id'), 'assets/newui/uiicon/miniicon/100021.png')}
    if t == 35:
        nr = NEWRES.get(v, {})
        return {'name': nr.get('name', '资源'), 'icon': miniicon(nr.get('res_id'), 'assets/newui/uiicon/miniicon/100021.png')}
    return {'name': RES.get(t, '资源'), 'icon': 'assets/newui/uiicon/miniicon/100021.png'}


def reward_text(r, prefix='reward_'):
    parts = []
    for i in (1, 2, 3, 4):
        t = r.get(prefix + 'type' + str(i))
        v = r.get(prefix + 'value' + str(i))
        s = r.get(prefix + 'size' + str(i))
        if t and v and s:
            parts.append(res_info(t, v)['name'] + '×' + str(s))
    return ' + '.join(parts[:2])


out = {'source': 'app/cfg/*.luac (8.8.01)', 'resourceTypes': RES}

# 1. 宝物 treasure_info
tr_rows, _ = parse('treasure_info')
out['treasure'] = [
    {'id': r.get('id'), 'name': r['name'], 'color': r.get('color') or 1,
     'icon': pic('treasure', r.get('res_id')) or pic('instrument', r.get('res_id')) or miniicon(r.get('res_id')),
     'desc': r.get('description', ''), 'potential': r.get('potential', 0)}
    for r in tr_rows if r.get('name')
]

# 2. 道具图鉴 item_info（真实道具，按 order 排序取前 400 条有图标的）
out['items'] = [
    {'id': r.get('id'), 'name': r['name'], 'color': r.get('color') or 1,
     'icon': pic('item', r.get('res_id')), 'desc': r.get('description', ''),
     'sort': r.get('sort_type', 0), 'price': r.get('resource_price', '0')}
    for r in sorted(item_rows, key=lambda x: (x.get('order') or 99999, x.get('id') or 0))
    if r.get('name') and pic('item', r.get('res_id'))
][:400]

# 3. 炼化材料：item_info 中可掉落或带定价的材料（真实回收价值）
out['recycle'] = [
    {'id': r.get('id'), 'name': r['name'], 'color': r.get('color') or 1,
     'icon': pic('item', r.get('res_id')), 'price': r.get('resource_price', '0'),
     'desc': r.get('description', '')}
    for r in item_rows
    if r.get('name') and (r.get('is_drop') or str(r.get('resource_price', '0')).strip() not in ('', '0'))
    and pic('item', r.get('res_id')) and r.get('item_type') not in (3, 4)
][:120]

# 4. 日常任务 daily_reward_info（10000-14000 日常任务段）
daily_rows, _ = parse('daily_reward_info')
dt = []
for r in daily_rows:
    rid = r.get('id') or 0
    if not (10000 <= rid < 14000) or not r.get('name'):
        continue
    ri = res_info(r.get('reward_type1'), r.get('reward_value1'))
    nm = r['name'].replace('%d', str(r.get('require_value') or 0))
    dt.append({
        'id': rid, 'name': nm, 'desc': r.get('description', ''),
        'requireType': r.get('require_type', 0), 'requireValue': r.get('require_value', 0),
        'icon': uiicon(r.get('icon'), ri['icon']), 'color': r.get('color') or 5,
        'rewardName': ri['name'], 'rewardIcon': ri['icon'],
        'rewardSize': r.get('reward_size1', 0), 'rewardText': reward_text(r),
        'activePoints': r.get('active_points', 0)
    })
out['task'] = dt[:60]

# 5. 充值商品 recharge_info（离线按银两等价兑换，不接支付）
recharge_rows, _ = parse('recharge_info')
out['recharge'] = [
    {'id': r.get('id'), 'name': r.get('name') or ('商品' + str(r.get('id'))),
     'price': r.get('price', ''), 'gold': r.get('base_gold') or 0,
     'firstGold': r.get('first_reward_gold') or 0, 'vipExp': r.get('vip_exp') or 0,
     'icon': uiicon('icon_activity_enter02', 'assets/newui/uiicon/miniicon/100011.png')}
    for r in recharge_rows if r.get('id')
]

# 6. 神器/冒险 artifact_info（按 id 去重，同 id 多星级取最早一条）
art_rows, _ = parse('artifact_info')
seen_art = set()
adv = []
for r in art_rows:
    if not r.get('name') or not pic('artifact', r.get('icon')) or r.get('id') in seen_art:
        continue
    seen_art.add(r.get('id'))
    adv.append({'id': r.get('id'), 'name': r.get('name'), 'color': r.get('color') or 1,
                'star': r.get('star') or 1, 'icon': pic('artifact', r.get('icon')),
                'desc': r.get('description', '')})
out['adventure'] = adv

# 7. 仙灵 soul_info
soul_rows, _ = parse('soul_info')
out['soul'] = [
    {'id': r.get('id'), 'name': r.get('name'), 'color': r.get('color') or 1,
     'typeName': r.get('soul_type_name', ''),
     'icon': pic('soul_head', r.get('res_id')) or pic('soul_head', r.get('res2_id')),
     'silver': r.get('return_silver', 0)}
    for r in soul_rows if r.get('name') and (pic('soul_head', r.get('res_id')) or pic('soul_head', r.get('res2_id')))
]

# 8. 头衔 title_info
title_rows, _ = parse('title_info')
out['title'] = [
    {'id': r.get('id'), 'name': r.get('name'), 'quality': r.get('quality') or 1,
     'needPower': r.get('need_fight_power') or 0, 'costTaskPoint': r.get('cost_task_point') or 0,
     'power': (r.get('active_value_1') or 0) + (r.get('active_value_2') or 0),
     'icon': uiicon(r.get('resource'), 'assets/newui/uiicon/miniicon/6011.png')}
    for r in title_rows if r.get('name')
]

# 9. 帮派 guild_info + guild_activity_info
g_levels, _ = parse('guild_info')
g_acts, _ = parse('guild_activity_info')
lang_txt = open(os.path.join(ROOT, 'rea_work/extracted/app/lang/LangTemplate.luac'), encoding='utf-8', errors='replace').read()
guild_lang = dict(re.findall(r'language\["([^"]+)"\]\s*=\s*"([^"]*)"', lang_txt))
out['guild'] = {
    'levels': [{'level': r.get('level'), 'exp': r.get('exp'), 'number': r.get('number'), 'donate': r.get('donate', 0)}
               for r in g_levels if r.get('level')],
    'activities': [{'id': r.get('id'), 'activity': r.get('activity'), 'guildLevel': r.get('guild_level', 1),
                    'time': r.get('start_time'), 'endTime': r.get('end_time'), 'day': r.get('day', ''),
                    'desc': r.get('describe', ''),
                    'name': r.get('describe') or guild_lang.get('lang_guild_activity_button', '帮派活跃')}
                   for r in g_acts]
}

# 10. 家园 home_building + home_task
hb_rows, _ = parse('home_building')
ht_rows, _ = parse('home_task')
out['homeland'] = {
    'buildings': [{'id': r.get('id'), 'buildingId': r.get('building_id'), 'name': r.get('name'),
                   'level': r.get('level'), 'boom': r.get('boom_value', 0),
                   'cost': r.get('cost_size1', 0), 'output': r.get('output_size1', 0)}
                  for r in hb_rows if r.get('name')],
    'tasks': [{'id': r.get('id'), 'name': r.get('name'), 'color': r.get('color') or 1,
               'desc': (r.get('description', '') % (r.get('task_value') or 0)) if '%' in str(r.get('description', '')) else r.get('description', ''),
               'value': r.get('task_value', 0),
               'icon': uiicon(r.get('task_icon'), 'assets/newui/uiicon/miniicon/100021.png'),
               'reward': reward_text(r, 'master_reward_') or reward_text(r)}
              for r in ht_rows if r.get('name')]
}

# 11. 三界逐鹿 threegroup_group_info / threegroup_task_info / threegroup_rank_info
ggrp, _ = parse('threegroup_group_info')
gtask, _ = parse('threegroup_task_info')
grank, _ = parse('threegroup_rank_info')
out['threegroup'] = {
    'groups': [{'group': r.get('group'), 'name': r.get('name'), 'slogan': r.get('slogan', ''),
                'dailyTask': r.get('daily_task_name', ''),
                'icon': 'assets/newui/uiicon/icon/' + str(r.get('group_res')) + '.png'}
               for r in ggrp],
    'tasks': [{'id': r.get('id'), 'name': r.get('desc1') or r.get('desc3') or r.get('desc4', ''),
               'value': r.get('task_value', 0), 'reward': reward_text(r)}
              for r in gtask if r.get('desc1') or r.get('desc3') or r.get('desc4')],
    'ranks': [{'type': r.get('type'), 'id': r.get('id'), 'min': r.get('min_rank'), 'max': r.get('max_rank'),
               'reward': reward_text(r, 'reward_type2'.replace('reward_type2', 'reward_')) or
                         str(r.get('reward_size2', 0)) + ' 奖励'}
              for r in grank]
}

# 12. 西游真经 story_chapter（宝箱星数来自原版配置）
sc_rows, _ = parse('story_chapter')
out['moon'] = [
    {'id': r.get('id'), 'name': r.get('name'), 'starSum': r.get('star_sum', 0),
     'copperboxStar': r.get('copperbox_star', 0), 'silverboxStar': r.get('silverbox_star', 0),
     'goldboxStar': r.get('goldbox_star', 0), 'poetry1': r.get('poetry1', ''), 'poetry2': r.get('poetry2', '')}
    for r in sc_rows if r.get('name')
]

# 13. 顶部活动菜单（MainCityConfig.TOPMENU 已单独存在于 data/maincity-topmenu.js）

js = '// 由 REA 提取的原版配置表自动生成（app/cfg/*.luac，真实服务器配置数据）\n' \
     'window.ONLINE_CONFIGS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT, 'w', encoding='utf-8').write(js)
for k, v in out.items():
    if isinstance(v, list):
        print(k, len(v))
    elif isinstance(v, dict):
        print(k, {a: len(b) for a, b in v.items()})
    else:
        print(k, str(v)[:60])
print('written', OUT, len(js))
