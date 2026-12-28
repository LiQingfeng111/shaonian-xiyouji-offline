# -*- coding: utf-8 -*-
"""从 REA 提取的原版 app/cfg 表生成包裹/炼化台真实配置（data/pack-recycle-configs.js）。

权威链路：
- app/cfg/item_info.luac      : item_type / item_value / is_fixed_gift / box_id / resource_price / tips
- app/cfg/drop_info.luac      : type_i / value_i / min_num_i / max_num_i（12 槽，1000 表示嵌套掉落）
- app/cfg/box_info.luac       : choice_type_i / choice_value_i / choice_size_i（3 选 1 / 多选 1）
- app/cfg/item_sort_info.luac : function_type=1 为包裹内分类
- app/cfg/item_compose_info.luac / resource_manage.luac / new_resource_info.luac
- app/const/CommonConst.luac  : COMMON_CONST_DROP_ITEM_MAX = 12
- app/const/ItemConst.luac    : ITEM_TYPE_* 常量
- app/const/RecycleConst.luac : MAX_RECYCLE_NUM = 5 / MAX_RECYCLE_NUM_TEN = 10

运行：python tools/gen_pack_recycle_configs.py
"""
import os, re, ast, json

ROOT = r'E:/桌面/少年西游记'
CFG = os.path.join(ROOT, 'rea_work/extracted/app/cfg')
ASSETS = os.path.join(ROOT, '少年西游记-单机版/assets')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/pack-recycle-configs.js')


def parse(name):
    p = os.path.join(CFG, name + '.luac')
    if not os.path.exists(p):
        return {}, []
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=', text, re.M)
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    out = {}
    if m:
        for line in m.group(1).splitlines():
            lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
            if lm:
                try:
                    vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
                    d = dict(zip(fields, vals))
                    if 'id' in d:
                        out[d['id']] = d
                except Exception:
                    pass
    return out, fields


ICON_INDEX = {}
for base in ('icon', 'images'):
    for dp, _, fns in os.walk(os.path.join(ASSETS, base)):
        for fn in fns:
            if fn.endswith('.png') and fn not in ICON_INDEX:
                ICON_INDEX[fn] = 'assets/' + os.path.relpath(os.path.join(dp, fn), ASSETS).replace('\\', '/')


def icon_of(res_id):
    if res_id in (None, '', 0, '0'):
        return ''
    rel = 'icon/item/%s.png' % res_id
    if os.path.exists(os.path.join(ASSETS, rel)):
        return 'assets/' + rel
    return ICON_INDEX.get('%s.png' % res_id, '')


ITEMS, _ = parse('item_info')
DROPS, _ = parse('drop_info')
BOXES, _ = parse('box_info')
SORTS, _ = parse('item_sort_info')
RES, _ = parse('resource_manage')
NEWRES, _ = parse('new_resource_info')
COMPOSE, _ = parse('item_compose_info')

MAX_DROP = 12  # CommonConst.COMMON_CONST_DROP_ITEM_MAX

# 1. 道具表：仅导出有真实图标或存在定价/掉落/宝箱关联的条目，保证每件可显示
items = {}
for id, r in sorted(ITEMS.items()):
    ic = icon_of(r.get('res_id'))
    price = str(r.get('resource_price', '0') or '0').strip()
    is_gift = bool(r.get('item_value')) and r.get('item_type') in (1, 22, 53, 105, 40, 48, 81, 2001, 2002, 3108, 400)
    if not ic and not price not in ('', '0') and not r.get('box_id') and not is_gift:
        continue
    d = [r.get('name', ''), int(r.get('item_type') or 0), int(r.get('item_value') or 0),
         int(r.get('sort_type') or 0), int(r.get('res_id') or 0), int(r.get('color') or 1),
         price, int(r.get('is_fixed_gift') or 0), int(r.get('box_id') or 0),
         int(r.get('function_id') or 0), int(r.get('button_type') or 0), int(r.get('is_drop') or 0),
         (r.get('tips') or '')[:80], (r.get('description') or '')[:140], ic]
    items[id] = d

# 2. 掉落库：按 item_info.item_value 递归收集（1000 为嵌套掉落）
drop_ids = set()
for r in ITEMS.values():
    if r.get('item_value') and r.get('item_type') in (1, 22, 53, 105, 40, 48, 81, 2001, 2002, 3108, 400, 3):
        drop_ids.add(int(r['item_value']))

drops = {}
def collect_drop(did, depth=0):
    if did in drops or depth > 4:
        return
    cfg = DROPS.get(did)
    if not cfg:
        return
    arr = []
    for i in range(1, MAX_DROP + 1):
        t = int(cfg.get('type_%d' % i) or 0)
        if t <= 0:
            continue
        v = int(cfg.get('value_%d' % i) or 0)
        mn = int(cfg.get('min_num_%d' % i) or 0)
        mx = int(cfg.get('max_num_%d' % i) or mn)
        if t == 1000:
            collect_drop(v, depth + 1)
            arr.append([t, v, mn, mx])
        else:
            arr.append([t, v, mn, mx])
    drops[did] = arr
    for a in arr:
        if a[0] == 1000:
            collect_drop(a[1], depth + 1)

for did in sorted(drop_ids):
    collect_drop(did)

# 3. 宝箱选择库
box_ids = {int(r['box_id']) for r in ITEMS.values() if r.get('box_id')}
boxes = {}
for bid in sorted(box_ids):
    cfg = BOXES.get(bid)
    if not cfg:
        continue
    arr = []
    for i in range(1, 4):
        t = int(cfg.get('choice_type_%d' % i) or 0)
        if t > 0:
            arr.append([t, int(cfg.get('choice_value_%d' % i) or 0), int(cfg.get('choice_size_%d' % i) or 0)])
    boxes[bid] = arr

# 4. 可炼化材料（resource_price 以元宝计价），按原版 item_info 顺序
recycle = [id for id, r in sorted(ITEMS.items())
           if str(r.get('resource_price', '0') or '0').strip() not in ('', '0')
           and int(r.get('item_type') or 0) not in (3, 4) and icon_of(r.get('res_id'))]

out = {
    'source': 'app/cfg/item_info, drop_info, box_info, item_sort_info, item_compose_info, resource_manage',
    'maxDropSlots': MAX_DROP,
    'items': items,
    'drops': drops,
    'boxes': boxes,
    'sort': {k: [v.get('name', ''), int(v.get('function_type') or 0)] for k, v in SORTS.items()},
    'res': {str(k): v.get('name', '') for k, v in RES.items()},
    'newRes': {str(k): v.get('name', '') for k, v in NEWRES.items()},
    'compose': [[k, int(r.get('item_type') or 0), int(r.get('item_value') or 0), int(r.get('item_size') or 0),
                 int(r.get('need_item_type') or 0), int(r.get('need_item_value') or 0), int(r.get('need_item_size') or 0),
                 int(r.get('cost_type') or 0), int(r.get('cost_value') or 0), int(r.get('cost_size') or 0)]
                for k, r in sorted(COMPOSE.items())],
    'recycle': recycle,
}

with open(OUT, 'w', encoding='utf-8') as f:
    f.write('// 由 REA 提取的原版配置表自动生成（app/cfg/*.luac），不可手改\n')
    f.write('window.PACK_RECYCLE_CONFIGS = ')
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    f.write(';\n')

print('items=%d drops=%d boxes=%d recycle=%d compose=%d size=%.2fMB' % (
    len(items), len(drops), len(boxes), len(recycle), len(out['compose']), os.path.getsize(OUT) / 1048576))
