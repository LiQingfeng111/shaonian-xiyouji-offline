# -*- coding: utf-8 -*-
"""从 REA 提取的原版 app/cfg 表生成神兽/法术/神符/宝物配置（data/collect-configs.js）。

覆盖 pet_info / pet_exp_info / pet_addition / pet_swallow_info /
magic_info / magic_lvup_info / magic_star_info /
rune_info / rune_lvup_info / rune_advance_info /
treasure_info / treasure_lvup_info / treasure_purify_info。
所有名称、成长、消耗与图标路径均取自原版配置与 Url.luac，运行：python tools/gen_collect_configs.py
"""
import re, os, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
ASSETS = os.path.join(ROOT, '少年西游记-单机版/assets')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/collect-configs.js')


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


def num(v, d=0):
    try:
        return int(float(v))
    except Exception:
        return d


def exists(path):
    return bool(path) and os.path.exists(os.path.join(ASSETS, path))


pet_rows, _ = parse('pet_info')
pet_exp, _ = parse('pet_exp_info')
pet_add, _ = parse('pet_addition')
pet_swallow, _ = parse('pet_swallow_info')
magic_rows, _ = parse('magic_info')
magic_lvup, _ = parse('magic_lvup_info')
magic_star, _ = parse('magic_star_info')
rune_rows, _ = parse('rune_info')
rune_lvup, _ = parse('rune_lvup_info')
rune_adv, _ = parse('rune_advance_info')
treasure_rows, _ = parse('treasure_info')
treasure_lvup, _ = parse('treasure_lvup_info')
treasure_purify, _ = parse('treasure_purify_info')

# Url:getImage_pet / getIcon_magic / getIcon_rune / Path.getTreasureIcon
pet = []
for r in pet_rows:
    pid = num(r.get('id'))
    rid = num(r.get('res_id'))
    # Url:getImage_pet(icon_id) -> images/pet/<id>.png；基础包 48 张原图按 pet_info.id 命名
    icon = 'assets/images/pet/%d.png' % pid
    if not exists('images/pet/%d.png' % pid):
        icon = 'assets/images/pet/%d.png' % rid
    if not exists('images/pet/%d.png' % rid) and not exists('images/pet/%d.png' % pid):
        icon = 'assets/icon/magic/%d.png' % rid if exists('icon/magic/%d.png' % rid) else icon
    pet.append({
        'id': num(r.get('id')), 'rank': num(r.get('rank')), 'name': r.get('name') or '',
        'color': num(r.get('color')), 'icon': icon,
        'atk': num(r.get('base_attack')), 'def': num(r.get('base_defence')),
        'hp': num(r.get('base_hp')), 'dAtk': num(r.get('develop_attack')),
        'dDef': num(r.get('develop_defence')), 'dHp': num(r.get('develop_hp')),
        'addId': num(r.get('addition_id')), 'expType': num(r.get('upgrade_exp')),
        'advItem': num(r.get('advance_item_cost')), 'advFrag': num(r.get('advance_fragment_cost')),
        'advSilver': num(r.get('advance_silver_cost')), 'desc': r.get('description') or ''
    })

petExp = {}
for r in pet_exp:
    petExp['%d_%d' % (num(r.get('level')), num(r.get('type')))] = num(r.get('exp'))

# pet_addition: [id, level, item_cost, halo_rate, type_11, value_11, ... type_52, value_52]
petAddition = []
for r in pet_add:
    row = [num(r.get('id')), num(r.get('level')), num(r.get('item_cost')), num(r.get('halo_rate'))]
    for slot in (11, 12, 21, 22, 31, 32, 41, 42, 51, 52):
        row.append(num(r.get('type_%d' % slot)))
        row.append(num(r.get('value_%d' % slot)))
    petAddition.append(row)

# pet_swallow_info: [level, star, exp, color, atrr_1_type, atrr_1_value, ...]
petSwallow = []
for r in pet_swallow:
    row = [num(r.get('level')), num(r.get('star')), num(r.get('exp')), num(r.get('color'))]
    for i in (1, 2, 3, 4):
        row.append(num(r.get('atrr_%d_type' % i)))
        row.append(num(r.get('atrr_%d_value' % i)))
    petSwallow.append(row)

magic = []
for r in magic_rows:
    ic = num(r.get('magic_icon'))
    magic.append({
        'id': num(r.get('id')), 'name': r.get('name') or '', 'color': num(r.get('color')),
        'icon': 'assets/icon/magic/%d.png' % ic, 'lvupId': num(r.get('lvup_id')),
        'starId': num(r.get('star_id')), 'fragId': num(r.get('fragment_id')),
        'desc': r.get('description') or ''
    })
magicLvup = {}
for r in magic_lvup:
    magicLvup['%d_%d' % (num(r.get('id')), num(r.get('level')))] = num(r.get('exp'))
magicStar = {}
for r in magic_star:
    magicStar['%d_%d' % (num(r.get('id')), num(r.get('level')))] = [
        num(r.get('fragment')), num(r.get('silver')), num(r.get('energy')),
        num(r.get('attack')), num(r.get('defense')), num(r.get('hp')),
        num(r.get('develop_attack')), num(r.get('develop_defense')), num(r.get('develop_hp'))
    ]

rune = []
for r in rune_rows:
    ic = num(r.get('rune_icon'))
    icon = 'assets/icon/rune/%d.png' % ic
    if not exists('icon/rune/%d.png' % ic):
        icon = 'assets/images/rune/%d.png' % ic
    rune.append({
        'id': num(r.get('id')), 'name': r.get('name') or '', 'color': num(r.get('color')),
        'icon': icon, 'atk': num(r.get('attack')), 'def': num(r.get('defense')),
        'hp': num(r.get('hp')), 'dAtk': num(r.get('develop_attack')),
        'dDef': num(r.get('develop_defense')), 'dHp': num(r.get('develop_hp')),
        'lvupId': num(r.get('lvup_id')), 'starId': num(r.get('star_id')),
        'fragId': num(r.get('fragment_id')), 'desc': r.get('description') or ''
    })
runeLvup = {}
for r in rune_lvup:
    runeLvup['%d_%d' % (num(r.get('id')), num(r.get('level')))] = num(r.get('exp'))
runeAdvance = {}
for r in rune_adv:
    row = []
    for i in (1, 2, 3):
        row.append(num(r.get('attr_type%d' % i)))
        row.append(num(r.get('attr_value%d' % i)))
    row.append(num(r.get('exp')))
    for i in (1, 2):
        row.append(num(r.get('every_cost_type%d' % i)))
        row.append(num(r.get('every_cost_value%d' % i)))
        row.append(num(r.get('every_cost_size%d' % i)))
    runeAdvance['%d_%d' % (num(r.get('id')), num(r.get('advance')))] = row

treasure = []
for r in treasure_rows:
    rid = num(r.get('res_id'))
    icon = 'assets/icon/treasure/%d.png' % rid
    if not exists('icon/treasure/%d.png' % rid):
        icon = 'assets/images/treasure/%d.png' % rid
    treasure.append({
        'id': num(r.get('id')), 'name': r.get('name') or '', 'color': num(r.get('color')),
        'icon': icon, 'potential': num(r.get('potential')), 'resId': rid,
        'exp': num(r.get('treasure_exp')), 'strLevel': num(r.get('initial_strength_level')),
        'str': [[num(r.get('strength_type_%d' % i)), num(r.get('strength_value_%d' % i)),
                 num(r.get('strength_growth_%d' % i))] for i in (1, 2, 3)],
        'purLevel': num(r.get('initial_purify_level')),
        'pur': [[num(r.get('purify_type_%d' % i)), num(r.get('purify_value_%d' % i)),
                 num(r.get('purify_growth_%d' % i))] for i in (1, 2)],
        'desc': r.get('description') or ''
    })
treasureLvup = {}
for r in treasure_lvup:
    treasureLvup['%d_%d' % (num(r.get('level')), num(r.get('color')))] = num(r.get('exp'))
treasurePurify = {}
for r in treasure_purify:
    row = [num(r.get('cost_card'))]
    for i in (1, 2, 3):
        row.append(num(r.get('cost_type_%d' % i)))
        row.append(num(r.get('cost_value_%d' % i)))
        row.append(num(r.get('cost_size_%d' % i)))
    treasurePurify['%d_%d' % (num(r.get('purify_level')), num(r.get('color')))] = row

DATA = {
    'pet': pet, 'petExp': petExp, 'petAddition': petAddition, 'petSwallow': petSwallow,
    'magic': magic, 'magicLvup': magicLvup, 'magicStar': magicStar,
    'rune': rune, 'runeLvup': runeLvup, 'runeAdvance': runeAdvance,
    'treasure': treasure, 'treasureLvup': treasureLvup, 'treasurePurify': treasurePurify
}
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 由 tools/gen_collect_configs.py 从原版 app/cfg 自动生成（勿手改）\n')
    f.write('window.COLLECT_CONFIGS = ' + json.dumps(DATA, ensure_ascii=False, separators=(',', ':')) + ';\n')

print('pet', len(pet), 'petExp', len(petExp), 'petAddition', len(petAddition), 'petSwallow', len(petSwallow))
print('magic', len(magic), 'magicLvup', len(magicLvup), 'magicStar', len(magicStar))
print('rune', len(rune), 'runeLvup', len(runeLvup), 'runeAdvance', len(runeAdvance))
print('treasure', len(treasure), 'treasureLvup', len(treasureLvup), 'treasurePurify', len(treasurePurify))
print('bytes', os.path.getsize(OUT))
