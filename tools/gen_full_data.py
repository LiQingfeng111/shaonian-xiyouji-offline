# -*- coding: utf-8 -*-
"""从 REA 全量提取的原版配置表生成单机版完整数据（无截断、真实资源映射）。"""
import re, os, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
ASSETS = os.path.join(ROOT, '少年西游记-单机版/assets')
OUT_CORE = os.path.join(ROOT, '少年西游记-单机版/data/game-data.js')
OUT_BOOK = os.path.join(ROOT, '少年西游记-单机版/data/handbook-data.js')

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

def asset_exists(rel):
    return os.path.exists(os.path.join(ASSETS, rel))

# 全量资源名索引，用于同 ID 跨目录兜底（同 ID 在原包中多为同一形象）
ICON_INDEX = {}
for base in ('icon', 'images'):
    for dp, _, fns in os.walk(os.path.join(ASSETS, base)):
        for fn in fns:
            if fn.endswith('.png') and fn not in ICON_INDEX:
                ICON_INDEX[fn] = 'assets/' + os.path.relpath(os.path.join(dp, fn), ASSETS).replace('\\', '/')

def fallback_by_name(ident):
    if ident is None or ident == '' or ident == '0':
        return ''
    return ICON_INDEX.get(str(ident) + '.png', '')

def pic(folder, ident, fallback=''):
    if ident is None or ident == '' or ident == '0':
        return fallback
    rel = 'icon/' + folder + '/' + str(ident) + '.png'
    if asset_exists(rel):
        return 'assets/' + rel
    return fallback_by_name(ident) or fallback

def imgpic(folder, ident, fallback=''):
    if ident is None or ident == '' or ident == '0':
        return fallback
    rel = 'images/' + folder + '/' + str(ident) + '.png'
    if asset_exists(rel):
        return 'assets/' + rel
    return fallback_by_name(ident) or fallback

# ---------- 角色表现表：真实资源链 res_id -> icon_id ----------
perf_rows, _ = parse('character_performance')
perf = {}
for r in perf_rows:
    rid = r.get('id')
    if rid:
        perf[rid] = {
            'icon': str(r.get('icon_id') or ''),
            'ui': str(r.get('ui_character') or ''),
            'voice': str(r.get('UI_voice') or ''),
            'attack': str(r.get('attack_voice') or ''),
        }

def hero_icon_by_res(res_id):
    p = perf.get(res_id)
    if p and p['icon']:
        s = pic('knight', p['icon'])
        if s:
            return s, p['icon']
    s = pic('knight', res_id)
    if s:
        return s, str(res_id)
    return '', ''

# ---------- 全量章节 / 关卡 ----------
ch_rows, _ = parse('story_chapter')
chapters = []
for c in ch_rows:
    if not c.get('name'):
        continue
    chapters.append({
        'id': c.get('id'), 'name': c['name'],
        'need_level': c.get('need_level', 1), 'star_sum': c.get('star_sum', 0),
        'title': c.get('title', ''), 'poetry1': c.get('poetry1', ''),
        'poetry2': c.get('poetry2', ''), 'subtitle': c.get('subtitle', ''),
        'background': c.get('background', ''), 'bgm': c.get('bgm', ''),
    })

st_rows, _ = parse('story_stage_info')
stages = []
for s in st_rows:
    if not s.get('name'):
        continue
    res = s.get('res_id')
    ic, ic_id = hero_icon_by_res(res)
    stages.append([
        s.get('id'), s['name'], s.get('chapter_id'), s.get('type', 1),
        s.get('cost', 5) or 5, s.get('wave', 1), res, ic_id,
        s.get('color', 1), s.get('energy', 0) or 0,
    ])

# ---------- 全量神将 + 权威头像映射 ----------
rank_rows, _ = parse('knight_rank_info')
rank_by_knight = {}
for r in rank_rows:
    kid, rank, res = r.get('knight_id'), r.get('knight_rank', 999), r.get('res_id')
    if kid is None:
        continue
    cur = rank_by_knight.get(kid)
    if cur is None or (rank or 0) < cur[0]:
        rank_by_knight[kid] = (rank or 0, res)

draw_rows, _ = parse('knight_draw_info')
draw_by_knight = {r.get('knight_id'): r.get('knight_icon') for r in draw_rows if r.get('knight_id')}

k_rows, _ = parse('knight_info')
heroes = []
hero_icon_miss = 0
for k in k_rows:
    nm = k.get('name', '')
    kid = k.get('knight_id')
    if not nm or kid is None:
        continue
    rank, res = rank_by_knight.get(kid, (0, None))
    ic, ic_id = hero_icon_by_res(res)
    if not ic:
        ic = pic('knight', draw_by_knight.get(kid))
    if not ic:
        ic = 'assets/icon/knight/1001.png'
        hero_icon_miss += 1
    heroes.append({
        'id': kid, 'name': nm, 'sex': k.get('sex', 0), 'group': k.get('group', 0),
        'color': k.get('color', 1), 'potential': k.get('potential', 0),
        'feature': k.get('feature', ''), 'job': str(k.get('job', '') or ''),
        'description': k.get('description', ''), 'skill_value': k.get('skill_value', 0),
        'res_id': res, 'icon': ic, 'icon_id': ic_id,
        'is_tujian': k.get('is_show_tujian', 0),
    })

# 图鉴/神将谱按原版口径去重：同名多品质变体保留「图鉴收录优先、其次基础形态」
by_name = {}
for h in heroes:
    prev = by_name.get(h['name'])
    key = (h['is_tujian'] or 0, -h['id'])
    if prev is None or key > (prev['is_tujian'] or 0, -prev['id']):
        by_name[h['name']] = h
heroes_unique = sorted(by_name.values(), key=lambda h: (-(h['potential'] or 0), -(h['color'] or 0), h['id']))

sk_rows, _ = parse('skill_info')
skill_names = {}
for s in sk_rows:
    nm = s.get('name', '')
    if nm and nm not in ('0', '砍', '刺', '棒'):
        skill_names[s.get('id')] = nm

core = {
    'version': '8.8.01',
    'source': 'Juvenile Journey to West-8.8.01-com.ywh.sxbt4.x7sy.apk / assets/package.was / app/cfg(965 tables)',
    'icon_chain': 'knight_rank_info.res_id -> character_performance.icon_id -> icon/knight/<icon_id>.png',
    'chapters': chapters,
    'stages': stages,
    'stage_fields': ['id', 'name', 'chapter_id', 'type', 'cost', 'wave', 'res_id', 'icon_id', 'color', 'energy'],
    'heroes': heroes,
    'heroes_unique': heroes_unique,
    'perf': perf,
    'skills': skill_names,
}
with open(OUT_CORE, 'w', encoding='utf-8') as f:
    f.write('// 由 REA 全量提取的原版配置表自动生成（无截断）\n')
    f.write('window.GAME_DATA = ' + json.dumps(core, ensure_ascii=False, separators=(',', ':')) + ';\n')

# ---------- 全量图鉴（按原版各类图鉴配置表） ----------
def collect(cfg, name_key, icon_fn, color_key='color', desc_key='description', name_filter=None):
    rows, _ = parse(cfg)
    out = []
    for r in rows:
        nm = r.get(name_key)
        if not nm or str(nm) == '0':
            continue
        if name_filter and not name_filter(r):
            continue
        ic = icon_fn(r)
        out.append({
            'n': str(nm), 'i': ic,
            'c': r.get(color_key, 1) or 1,
            'd': str(r.get(desc_key, '') or '')[:180],
        })
    return out

handbook = [
    {'key': 'knight', 'name': '神将图鉴', 'entries': [
        {'n': h['name'], 'i': h['icon'], 'c': h['color'], 'd': (h['feature'] or h['description'] or '')[:180]}
        for h in heroes_unique]},
    {'key': 'knightCard', 'name': '神将魂卡', 'entries': collect('knight_card_info', 'name',
        lambda r: pic('knight', r.get('icon')), desc_key='description')},
    {'key': 'pet', 'name': '神兽图鉴', 'entries': collect('pet_info', 'name',
        lambda r: imgpic('pet', r.get('res_id')))},
    {'key': 'starKnight', 'name': '星君图鉴', 'entries': collect('star_knight_info', 'name',
        lambda r: pic('knight', r.get('res_id')), desc_key='feature')},
    {'key': 'equipment', 'name': '装备图鉴', 'entries':
        collect('equipment_coldgold_lvup', 'name',
            lambda r: imgpic('equipment', str(2 + int(r.get('level') or 0)) + str(int(r.get('id') or 1001) % 10) + '001')) +
        collect('equipment_goldname', 'name',
            lambda r: imgpic('equipment', r.get('icon')), desc_key='description')},
    {'key': 'instrument', 'name': '法宝图鉴', 'entries': collect('instrument_info', 'name',
        lambda r: pic('instrument', r.get('res_id')))},
    {'key': 'dress', 'name': '时装图鉴', 'entries': collect('dress_info', 'name',
        lambda r: pic('dress', r.get('res_id')) or imgpic('dress', r.get('res_id')))},
    {'key': 'item', 'name': '道具图鉴', 'entries': collect('item_info', 'name',
        lambda r: pic('item', r.get('res_id')), desc_key='description')},
    {'key': 'rune', 'name': '符文图鉴', 'entries': collect('rune_info', 'name',
        lambda r: pic('rune', r.get('rune_icon')))},
    {'key': 'artifact', 'name': '神器图鉴', 'entries': collect('artifact_info', 'name',
        lambda r: pic('artifact', r.get('icon')), desc_key='description')},
    {'key': 'treasure', 'name': '秘宝图鉴', 'entries': collect('secret_treasure_info', 'name',
        lambda r: imgpic('treasure', str(r.get('icon') or '').split('_')[-1]))},
    {'key': 'soul', 'name': '神魂图鉴', 'entries': collect('soul_info', 'name',
        lambda r: pic('soul_head', r.get('res_id')))},
    {'key': 'magic', 'name': '法术图鉴', 'entries': collect('magic_info', 'name',
        lambda r: pic('magic', r.get('magic_icon')), desc_key='description')},
    {'key': 'wing', 'name': '神翼图鉴', 'entries': collect('wing_info', 'name',
        lambda r: pic('wing', r.get('res_id')))},
    {'key': 'dressHead', 'name': '时装头像图鉴', 'entries': collect('dress_new_draw', 'name',
        lambda r: pic('dress_head', r.get('res_id')))},
]
handbook = [c for c in handbook if c['entries']]

with open(OUT_BOOK, 'w', encoding='utf-8') as f:
    f.write('// 由 REA 全量提取的原版图鉴配置表自动生成\n')
    f.write('window.HANDBOOK_DATA = ' + json.dumps(handbook, ensure_ascii=False, separators=(',', ':')) + ';\n')

print('chapters', len(chapters), 'stages', len(stages), 'heroes', len(heroes), 'heroes_unique', len(heroes_unique), 'perf', len(perf), 'skills', len(skill_names))
print('hero icon fallback', hero_icon_miss)
print('handbook categories', len(handbook), 'total entries', sum(len(c['entries']) for c in handbook))
for c in handbook:
    print('  ', c['name'], len(c['entries']))
