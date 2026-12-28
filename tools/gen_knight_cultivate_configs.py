# -*- coding: utf-8 -*-
"""从原版 app/cfg 抽取 14 页签神将培养的权威配置（data/knight-cultivate-configs.js）。

取证链路：
  AttributeConst.luac / attribute_info.luac  属性类型码（1生命 6攻击 7防御 / 13攻% 14防% 8血%）
  knight_halo_info        天命（TeamTianmingLayer）
  knight_awaken           觉醒（TeamAwakenLayer）
  knight_change_info      飞升（TeamFlyUpLayer）
  gold_knight_star        元魂/升星（TeamStarUpLayer）
  gold_swallow_info       吞噬（TeamSwallowLayer）
  wudao_info / wudao_node_info / wudao_tree_info  悟道（TeamWudao）
  practice_buddhism_info  修行（TeamPracticeLayer）
  knight_zhuling_info     炼魂/注灵（TeamZhuLingLayer）
  pulse_info / pulse_node_info  经脉（pulse/TeamPulseLayer）
  nirvana_task_info       涅槃（nirvana/TeamNirvanaLayer）
  sublimity_task_info     化境（sublimity/TeamSublimityLayer）
  refining_god_task_info  炼神（refiningGod/TeamRefiningGodLayer）
  parameter_info          全局参数（lvup_silver 等）
运行：python tools/gen_knight_cultivate_configs.py
"""
import os, re, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/knight-cultivate-configs.js')


def parse(name):
    p = os.path.join(CFG, name + '.luac')
    if not os.path.exists(p):
        return []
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
    return rows


def num(v):
    return v if isinstance(v, (int, float)) else 0


def attrs_of(r, prefix='attr_', count=4, tkey='type', vkey='size'):
    """字段形如 attr_type_1 / attr_size_1"""
    out = []
    for i in range(1, count + 1):
        t = num(r.get(prefix + tkey + '_' + str(i)))
        v = num(r.get(prefix + vkey + '_' + str(i)))
        if t and v:
            out.append([t, v])
    return out


def attrs_of_num(r, prefix='attr_', count=4, tkey='type', vkey='size'):
    """字段形如 attr_1_type / attr_1_size（knight_change_info / gold_swallow_info / knight_zhuling_info）"""
    out = []
    for i in range(1, count + 1):
        t = num(r.get(prefix + str(i) + '_' + tkey))
        v = num(r.get(prefix + str(i) + '_' + vkey))
        if t and v:
            out.append([t, v])
    return out


def compact(r, keys):
    return [r.get(k, '') for k in keys]


def main():
    cfg = {
        'source': 'app/cfg/*.luac (8.8.01) + app/const/AttributeConst.luac',
        'attrTypes': {'hp': 1, 'atk': 6, 'def': 7, 'hpPer': 8, 'atkPer': 13, 'defPer': 14, 'hurt': 15, 'defend': 16},
        'attrNames': {},
        'params': {},
    }
    for r in parse('attribute_info'):
        cfg['attrNames'][str(num(r.get('id')))] = r.get('cn_name', '')
    for r in parse('parameter_info'):
        k = r.get('key', '')
        if k in ('lvup_silver', 'tianming_max_level', 'knight_silver_factor', 'awaken_max_level'):
            cfg['params'][k] = r.get('content', '')

    # 3 天命：knight_halo_info（按等级）
    halo = {}
    for r in parse('knight_halo_info'):
        lv = num(r.get('level'))
        halo[str(lv)] = {
            'n': r.get('name', ''),
            'a': attrs_of(r, 'attr_', 4, 'type', 'value'),
            'ct': num(r.get('cost_type')), 'cv': num(r.get('cost_value')),
            'cs': num(r.get('cost_size_single')), 'gx': num(r.get('single_growth')),
            'need': num(r.get('levelup_value')),
        }
    cfg['halo'] = halo

    # 4 觉醒：knight_awaken（按 awaken_type.id -> level）
    awaken = {}
    for r in parse('knight_awaken'):
        aid = num(r.get('id'))
        lv = num(r.get('level'))
        awaken.setdefault(str(aid), {})[str(lv)] = {
            'a': attrs_of(r, 'awaken_', 3, 'type', 'value'),
            'coin': num(r.get('coin_cost')),
            'item': num(r.get('item_size_1')),
            'card': num(r.get('card_num')),
            'lv': num(r.get('need_lv')),
            'talent': num(r.get('talent_id')),
        }
    cfg['awaken'] = awaken

    # 5 飞升：knight_change_info（按初始神将 id -> level）
    change = {}
    for r in parse('knight_change_info'):
        kid, lv = num(r.get('id')), num(r.get('level'))
        change.setdefault(str(kid), {})[str(lv)] = {
            'n': r.get('name', ''), 'rank': num(r.get('rank')),
            'silver': num(r.get('sliver')), 'bid': num(r.get('change_id')),
            'big': num(r.get('is_big')),
            'attr': attrs_of_num(r, 'attr_', 3),
            'desc': r.get('description', ''),
        }
    cfg['change'] = change

    # 6 元魂/升星：gold_knight_star（按 knight_id -> star）
    gstar = {}
    for r in parse('gold_knight_star'):
        kid, star = num(r.get('knight_id')), num(r.get('star'))
        gstar.setdefault(str(kid), {})[str(star)] = {
            'silver': num(r.get('silver')), 'frag': num(r.get('fragment')),
            'atk': num(r.get('attack')), 'def': num(r.get('defence')), 'hp': num(r.get('hp')),
            'res': num(r.get('character_id')),
        }
    cfg['goldStar'] = gstar

    # 7 吞噬：gold_swallow_info（按 object -> level）
    swallow = {}
    for r in parse('gold_swallow_info'):
        obj, lv = num(r.get('object')), num(r.get('level'))
        swallow.setdefault(str(obj), {})[str(lv)] = {
            'star': num(r.get('star')), 'exp': num(r.get('exp')),
            'a': attrs_of_num(r, 'atrr_', 3, vkey='value'),
        }
    cfg['swallow'] = swallow

    # 8 悟道：wudao_info + wudao_node_info（按 tree -> node -> level）
    wudao = {}
    for r in parse('wudao_info'):
        wudao[str(num(r.get('tree')))] = {
            'kid': num(r.get('knight_id')), 'name': r.get('wudao_name', ''),
            'type': num(r.get('wudao_type')), 'desc': r.get('describe', ''),
            'nodes': {}
        }
    for r in parse('wudao_node_info'):
        tree = str(num(r.get('tree')))
        if tree not in wudao:
            wudao[tree] = {'kid': 0, 'name': '', 'type': 0, 'desc': '', 'nodes': {}}
        wudao[tree]['nodes'].setdefault(str(num(r.get('node'))), {})[str(num(r.get('level')))] = {
            'n': r.get('name', ''), 'task': r.get('task_txt', ''),
            'ct': num(r.get('sonsume_type_1')), 'cv': num(r.get('sonsume_value_1')),
            'cs': num(r.get('sonsume_size_1')),
            'a': attrs_of(r, 'attr_', 4),
        }
    cfg['wudao'] = wudao

    # 9 修行：practice_buddhism_info（按 id）
    cfg['practice'] = {}
    for r in parse('practice_buddhism_info'):
        cfg['practice'][str(num(r.get('id')))] = {
            'n': r.get('node_name', ''), 'desc': r.get('task_desc', ''),
            'dev': r.get('develop_desc', ''), 'drop': num(r.get('drop_id')),
            'dropNum': num(r.get('drop_num')), 'cond': num(r.get('condition_num')),
            'condType': num(r.get('condition_a')), 'size': num(r.get('node_size')),
            'a': attrs_of(r, 'attr_', 4),
            'cost': [[num(r.get('cost_type_' + str(i))), num(r.get('cost_value_' + str(i))),
                      num(r.get('cost_size_' + str(i)))] for i in (1, 2) if num(r.get('cost_size_' + str(i)))],
        }

    # 10 炼魂/注灵：knight_zhuling_info
    cfg['zhuling'] = {}
    for r in parse('knight_zhuling_info'):
        lv = num(r.get('level'))
        cfg['zhuling'][str(lv)] = {
            'needColor': num(r.get('need_color')), 'costColor': num(r.get('cost_color')),
            'a': attrs_of_num(r, 'attr_', 5), 'talent': attrs_of_num(r, 'talent_', 1),
            'limitStar': num(r.get('limit_star')), 'rankLv': num(r.get('rank_level')),
        }

    # 11 经脉：pulse_info + pulse_node_info
    pulse = {}
    for r in parse('pulse_info'):
        pulse[str(num(r.get('id')))] = {
            'n': r.get('pulse_name', ''), 'needLv': num(r.get('need_level')),
            'start': num(r.get('node_start_id')), 'num': num(r.get('node_num')),
            'reward': r.get('reward_desc', ''), 'percent': num(r.get('reward_percent')),
            'a': attrs_of(r, 'attr_', 2),
        }
    pnodes = {}
    for r in parse('pulse_node_info'):
        pnodes[str(num(r.get('id')))] = {
            'pid': num(r.get('pulse_id')), 'n': r.get('node_name', ''),
            'next': num(r.get('next_node')),
            'a': attrs_of(r, 'attr_', 3),
            'cost': [[num(r.get('cost_type_' + str(i))), num(r.get('cost_value_' + str(i))),
                      num(r.get('cost_size_' + str(i)))] for i in (1, 2) if num(r.get('cost_size_' + str(i)))],
        }
    cfg['pulse'] = {'chapters': pulse, 'nodes': pnodes}

    # 12/13/14 涅槃 / 化境 / 炼神：任务配置
    for key, tbl in (('nirvana', 'nirvana_task_info'), ('sublimity', 'sublimity_task_info'),
                     ('refiningGod', 'refining_god_task_info')):
        groups = {}
        for r in parse(tbl):
            g = str(num(r.get('task_group')))
            groups.setdefault(g, []).append({
                'id': num(r.get('id')), 'name': r.get('task_name', ''),
                'desc': r.get('task_desc', ''), 'type': num(r.get('task_type')),
                'ct': num(r.get('cost_type1')), 'cv': num(r.get('cost_value1')),
                'cn': num(r.get('cost_num1')),
                'a': attrs_of(r, 'attr_', 4),
            })
        cfg[key] = groups

    text = '/* 由 tools/gen_knight_cultivate_configs.py 从原版 app/cfg 自动生成，请勿手改 */\nwindow.KNIGHT_CULTIVATE_CONFIGS = ' + \
        json.dumps(cfg, ensure_ascii=False, separators=(',', ':')) + ';\n'
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(text)
    print('wrote', OUT, len(text), 'bytes')
    for k, v in cfg.items():
        if isinstance(v, dict):
            print(' ', k, len(v))
        elif isinstance(v, list):
            print(' ', k, len(v))


if __name__ == '__main__':
    main()
