# -*- coding: utf-8 -*-
"""从原版 app/cfg 表生成阵容玩法权威数据（data/team-knights.js）。

取证来源：
  knight_rank_info.luac   攻防血基础/成长、等级上限、突破消耗、res_id
  knight_exp_info.luac    升级经验模板
  association_info.luac   缘分组合与激活描述
  character_performance.luac  UI 形象字段
运行：python tools/gen_team_knights.py
"""
import re, ast, os, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/team-knights.js')
ASSETS = os.path.join(ROOT, '少年西游记-单机版/assets')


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


def num(v):
    return v if isinstance(v, (int, float)) else 0


def main():
    rank_rows, _ = parse('knight_rank_info')
    exp_rows, _ = parse('knight_exp_info')
    ass_rows, _ = parse('association_info')
    perf_rows, _ = parse('character_performance')
    ki_rows, _ = parse('knight_info')

    ranks = {}
    for r in rank_rows:
        kid = num(r.get('knight_id'))
        rk = num(r.get('knight_rank'))
        if not kid:
            continue
        ranks.setdefault(str(kid), {})[str(rk)] = {
            'rk': rk, 'lv': num(r.get('level_limit')), 'n': r.get('name', ''),
            'res': num(r.get('res_id')),
            'a': num(r.get('base_attack')), 'd': num(r.get('base_defense')), 'h': num(r.get('base_hp')),
            'da': num(r.get('develop_attack')), 'dd': num(r.get('develop_defense')), 'dh': num(r.get('develop_hp')),
            'money': num(r.get('cost_money')), 'card': num(r.get('cost_card')),
            'm1': num(r.get('material_size_1')), 'm2': num(r.get('material_size_2'))
        }

    exps = {}
    for r in exp_rows:
        t, lv = str(num(r.get('type'))), str(num(r.get('level')))
        exps.setdefault(t, {})[lv] = num(r.get('exp'))

    ass = {}
    for r in ass_rows:
        kid = num(r.get('knight_id'))
        if not kid:
            continue
        ass.setdefault(str(kid), []).append({
            'id': num(r.get('id')), 'name': r.get('name', ''),
            'desc': r.get('description', ''), 'type': num(r.get('info_type')),
            'req': [num(r.get('info_value_' + str(i))) for i in range(1, 6) if num(r.get('info_value_' + str(i)))],
            'at': [num(r.get('type_' + str(i))) for i in (1, 2)],
            'av': [num(r.get('value_' + str(i))) for i in (1, 2)]
        })

    perf = {}
    for r in perf_rows:
        i = num(r.get('id'))
        if i:
            perf[str(i)] = {
                'icon': str(r.get('icon_id', '')), 'ui': str(r.get('ui_character', '')),
                'draw': str(r.get('bg_draw', '')), 'shift': num(r.get('shift'))
            }

    portraits = {}
    for fn in os.listdir(os.path.join(ASSETS, 'images', 'knight')):
        if fn.endswith('.png'):
            portraits[os.path.splitext(fn)[0]] = 1

    kn = {}
    for r in ki_rows:
        kid = num(r.get('knight_id'))
        if not kid:
            continue
        kn[str(kid)] = {
            'id': kid, 'color': num(r.get('color')), 'type': num(r.get('type')),
            'potential': num(r.get('potential')), 'exp_type': num(r.get('exp_type')),
            'max_rank': num(r.get('max_rank')), 'base_rank': num(r.get('base_rank')),
            'unite': num(r.get('unite_knight')),
            'ass': [num(r.get('association_' + str(i))) for i in range(1, 22) if num(r.get('association_' + str(i)))],
            'awaken_type': num(r.get('awaken_type')),
            'instrument': num(r.get('instrument')),
            'feature': r.get('feature', ''), 'job': r.get('job', '')
        }

    data = {
        'source': 'app/cfg/knight_rank_info + knight_exp_info + association_info + character_performance + knight_info (8.8.01)',
        'knights': kn, 'ranks': ranks, 'exp': exps, 'associations': ass, 'performance': perf,
        'portraits': portraits
    }
    js = '/* 原版配置表自动生成：阵容属性 / 突破 / 经验 / 缘分 */\nwindow.TEAM_KNIGHTS = ' + \
        json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(OUT, 'w', encoding='utf-8').write(js)
    print('written', OUT, len(js), 'bytes;', len(kn), 'knights,', len(ranks), 'rank groups,',
          len(ass), 'association groups,', len(exps), 'exp templates')


if __name__ == '__main__':
    main()
