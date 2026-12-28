# -*- coding: utf-8 -*-
"""从 REA 提取的原版 app/cfg 表生成帮派/家园/仙灵/头衔/西游真经/三界逐鹿配置（data/social-configs.js）。

所有字段均按 Lua 原版 record_<table>.<field> 列顺序解析，不做臆造：
  guild_info / guild_fete_info / guild_activity_info / guild_skill
  home_building / home_building_cost / home_task
  soul_info / soul_lvup_info
  title_info / title_task_info
  story_chapter（月光宝盒/西游真经章节宝箱）
  threegroup_group_info / threegroup_task_info / threegroup_rank_info / threegroup_main_build
运行：python tools/gen_social_configs.py
"""
import re, os, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/social-configs.js')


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


def n(r, k, d=0):
    v = r.get(k, d)
    try:
        return int(v)
    except Exception:
        try:
            return float(v)
        except Exception:
            return d


def s(r, k, d=''):
    v = r.get(k, d)
    return '' if v is None else str(v)


def triplets(r, prefix, cnt=3):
    return [[n(r, prefix + 'type%d' % i), n(r, prefix + 'value%d' % i), n(r, prefix + 'size%d' % i)]
            for i in range(1, cnt + 1)]


# ---------- 帮派 ----------
guild_rows, _ = parse('guild_info')
fete_rows, _ = parse('guild_fete_info')
act_rows, _ = parse('guild_activity_info')
skill_rows, _ = parse('guild_skill')
param_rows, _ = parse('parameter_info')
guild = {
    'levels': [{
        'id': n(r, 'id'), 'level': n(r, 'level'), 'exp': n(r, 'exp'), 'number': n(r, 'number'),
        'fete': [n(r, 'fete_%d' % i) for i in range(1, 5)],
        'feteRewards': [[n(r, 'item_type_%d' % i), n(r, 'item_value_%d' % i), n(r, 'item_size_%d' % i)]
                        for i in range(1, 5)],
        'donate': n(r, 'donate'), 'warSignup': n(r, 'guildwar_signup_num')
    } for r in guild_rows],
    'fete': [{
        'id': n(r, 'id'), 'name': s(r, 'name'), 'icon': n(r, 'icon_id'), 'color': n(r, 'color'),
        'priceType': n(r, 'price_type'), 'priceValue': n(r, 'price_value'), 'priceSize': n(r, 'price_size'),
        'feteExp': n(r, 'fete_exp'), 'perContribution': n(r, 'per_contribution'),
        'guildExp': n(r, 'guild_exp'), 'guildTotalContribution': n(r, 'guild_total_contribution'),
        'critChance': n(r, 'crit_chance'), 'critMultiplier': n(r, 'crit_multiplier')
    } for r in fete_rows],
    'activities': [{
        'id': n(r, 'id'), 'activity': n(r, 'activity'), 'guildLevel': n(r, 'guild_level'),
        'startTime': n(r, 'start_time'), 'endTime': n(r, 'end_time'), 'day': s(r, 'day'),
        'picture': s(r, 'picture'), 'describe': s(r, 'describe')
    } for r in act_rows],
    'skills': [{
        'id': n(r, 'id'), 'lv': n(r, 'lv'), 'guildLv': n(r, 'limit_guild_lv'),
        'cost': n(r, 'guild_contribution_cost'), 'name': s(r, 'skill_name'),
        'value': n(r, 'skill_value'), 'moneyCost': n(r, 'money_cost'),
        'contributionCost': n(r, 'contribution_cost'), 'personLv': n(r, 'person_lv')
    } for r in skill_rows],
    'parameters': {s(r, 'key'): s(r, 'content') for r in param_rows}
}

# ---------- 家园 ----------
hb_rows, _ = parse('home_building')
hbc_rows, _ = parse('home_building_cost')
ht_rows, _ = parse('home_task')
homeland = {
    'buildings': [{
        'id': n(r, 'id'), 'buildingId': n(r, 'building_id'), 'name': s(r, 'name'),
        'level': n(r, 'level'), 'boom': n(r, 'boom_value'),
        'mainLv': n(r, 'main_building_lv'), 'playerLv': n(r, 'player_lv'), 'costExp': n(r, 'cost_exp'),
        'costs': triplets(r, 'cost_', 3), 'outputs': triplets(r, 'output_', 2),
        'attrs': [[n(r, 'attribute_type%d' % i), n(r, 'attribute_size%d' % i)] for i in range(1, 5)]
    } for r in hb_rows],
    'costs': [{
        'id': n(r, 'id'), 'type': n(r, 'type'), 'value': n(r, 'value'), 'exp': n(r, 'exp'),
        'buildId': n(r, 'build_id'), 'lvLimit': n(r, 'lv_limit'), 'order': n(r, 'order'),
        'quality': n(r, 'quality'), 'page': n(r, 'page'), 'isUse': n(r, 'is_use')
    } for r in hbc_rows],
    'tasks': [{
        'id': n(r, 'id'), 'name': s(r, 'name'), 'color': n(r, 'color'), 'desc': s(r, 'description'),
        'taskType': n(r, 'task_type'), 'taskValue': n(r, 'task_value'),
        'functionId': n(r, 'function_id'), 'icon': s(r, 'task_icon'),
        'masterRewards': triplets(r, 'master_reward_', 2), 'rewards': triplets(r, 'reward_', 2)
    } for r in ht_rows]
}

# ---------- 仙灵 ----------
si_rows, _ = parse('soul_info')
sl_rows, _ = parse('soul_lvup_info')
sr_rows, _ = parse('soul_rank_info')
soul = {
    'info': [{
        'id': n(r, 'id'), 'soulType': n(r, 'soul_type'), 'name': s(r, 'name'),
        'resId': n(r, 'res_id'), 'color': n(r, 'color'), 'soulExp': n(r, 'soul_exp'),
        'returnSilver': n(r, 'return_silver'), 'lvupId': n(r, 'soul_lvup_id'), 'rankId': n(r, 'soul_rank_id'),
        'attrs': [[n(r, 'base_attr%d_type' % i), n(r, 'base_attr%d_number' % i),
                   n(r, 'attr%d_lvup' % i), n(r, 'attr%d_rank' % i)] for i in range(1, 9)]
    } for r in si_rows],
    'lvup': {'%d_%d' % (n(r, 'id'), n(r, 'level')): n(r, 'exp') for r in sl_rows},
    'rank': [{
        'id': n(r, 'id'), 'level': n(r, 'level'), 'lvupLevel': n(r, 'lvup_level'), 'silver': n(r, 'silver'),
        'costs': [[n(r, 'type_%d' % i), n(r, 'value_%d' % i), n(r, 'size_%d' % i)] for i in range(1, 4)]
    } for r in sr_rows]
}

# ---------- 头衔 ----------
ti_rows, _ = parse('title_info')
tt_rows, _ = parse('title_task_info')
title = {
    'info': [{
        'id': n(r, 'id'), 'name': s(r, 'name'), 'resource': s(r, 'resource'),
        'effect': s(r, 'effect'), 'quality': n(r, 'quality'),
        'needPower': n(r, 'need_fight_power'), 'costTaskPoint': n(r, 'cost_task_point'),
        'needItemValue': n(r, 'need_item_value'), 'needItemSize': n(r, 'need_item_size'),
        'attrs': [[n(r, 'active_type_%d' % i), n(r, 'active_value_%d' % i)] for i in range(1, 9)]
    } for r in ti_rows],
    'tasks': [{
        'id': n(r, 'id'), 'taskType': n(r, 'task_type'), 'labelType': n(r, 'label_type'),
        'labelName': s(r, 'label_name'), 'requireType': n(r, 'require_type')
    } for r in tt_rows]
}

# ---------- 西游真经（月光宝盒） ----------
sc_rows, _ = parse('story_chapter')
moon = {
    'chapters': [{
        'id': n(r, 'id'), 'name': s(r, 'name'), 'starSum': n(r, 'star_sum'),
        'copperboxStar': n(r, 'copperbox_star'), 'silverboxStar': n(r, 'silverbox_star'),
        'goldboxStar': n(r, 'goldbox_star'),
        'copperDrop': n(r, 'copperbox_drop_id'), 'silverDrop': n(r, 'silverbox_drop_id'),
        'goldDrop': n(r, 'goldbox_drop_id'),
        'poetry1': s(r, 'poetry1'), 'poetry2': s(r, 'poetry2'), 'subtitle': s(r, 'subtitle')
    } for r in sc_rows]
}

# ---------- 三界逐鹿 ----------
tgg_rows, _ = parse('threegroup_group_info')
tgt_rows, _ = parse('threegroup_task_info')
tgr_rows, _ = parse('threegroup_rank_info')
tgb_rows, _ = parse('threegroup_main_build')
tgparam_rows, _ = parse('threegroup_parameter')
threegroup = {
    'groups': [{
        'group': n(r, 'group'), 'name': s(r, 'name'), 'spineId': n(r, 'spine_id'),
        'groupRes': s(r, 'group_res'), 'cardRes': s(r, 'card_res'),
        'slogan': s(r, 'slogan'), 'dailyTask': s(r, 'daily_task_name')
    } for r in tgg_rows],
    'tasks': [{
        'id': n(r, 'id'), 'system': n(r, 'task_system'), 'group': n(r, 'task_group'),
        'type': n(r, 'task_type'), 'value': n(r, 'task_value'), 'openDay': n(r, 'open_day'),
        'desc': s(r, 'desc1'), 'preId': n(r, 'pre_id'),
        'scoreType': n(r, 'score_type'), 'scoreLimit': n(r, 'score_limit'),
        'rewards': triplets(r, 'reward_', 3)
    } for r in tgt_rows],
    'ranks': [{
        'type': n(r, 'type'), 'id': n(r, 'id'), 'minRank': n(r, 'min_rank'), 'maxRank': n(r, 'max_rank'),
        'reward1': triplets(r, 'reward1_', 1)[0], 'reward3': triplets(r, 'reward3_', 1)[0],
        'reward4': triplets(r, 'reward4_', 1)[0],
        'rewards': [[n(r, 'reward1_type1'), n(r, 'reward1_value1'), n(r, 'reward1_size1')],
                    [n(r, 'reward_type2'), n(r, 'reward_value2'), n(r, 'reward_size2')],
                    [n(r, 'reward_type3'), n(r, 'reward_value3'), n(r, 'reward_size3')],
                    [n(r, 'reward_type4'), n(r, 'reward_value4'), n(r, 'reward_size4')]]
    } for r in tgr_rows],
    'mainBuild': [{
        'lv': n(r, 'lv'), 'needExp': n(r, 'need_exp'), 'reward': triplets(r, 'reward_', 1)[0]
    } for r in tgb_rows],
    'parameters': {s(r, 'key'): s(r, 'content') for r in tgparam_rows}
}

data = {'source': 'app/cfg/*.luac (8.8.01)', 'guild': guild, 'homeland': homeland,
        'soul': soul, 'title': title, 'moon': moon, 'threegroup': threegroup}
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 由 REA 提取的原版 app/cfg 表自动生成；运行 python tools/gen_social_configs.py\n')
    f.write('window.SOCIAL_CONFIGS = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')

print('guild levels', len(guild['levels']), 'fete', len(guild['fete']), 'activities', len(guild['activities']), 'skills', len(guild['skills']))
print('homeland buildings', len(homeland['buildings']), 'costs', len(homeland['costs']), 'tasks', len(homeland['tasks']))
print('soul info', len(soul['info']), 'lvup', len(soul['lvup']))
print('title info', len(title['info']), 'tasks', len(title['tasks']))
print('moon chapters', len(moon['chapters']))
print('threegroup groups', len(threegroup['groups']), 'tasks', len(threegroup['tasks']), 'ranks', len(threegroup['ranks']), 'mainBuild', len(threegroup['mainBuild']))
print('bytes', os.path.getsize(OUT))
