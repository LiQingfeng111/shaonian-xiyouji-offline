# -*- coding: utf-8 -*-
"""从原版 ModuleEntranceHelper.luac + 场景 Lua 生成 functionId -> 原版场景/CSB 权威表。

取证链路：
  app/common/ModuleEntranceHelper.luac : getEntranceByFuncId 分支条件 -> require("app.scenes.X")
  app/scenes/<pkg>/<Class>.luac        : G_Url:getCSB("Name","pkg")
  csb_json/<pkg>/<Name>.json           : CSB 真实存在性校验
输出：data/entrance-map.js
"""
import os, re, json

ROOT = r'E:/桌面/少年西游记'
APP = os.path.join(ROOT, 'rea_work/extracted/app')
OUT = os.path.join(ROOT, '少年西游记-单机版/data/entrance-map.js')
CSB_JSON = os.path.join(ROOT, '少年西游记-单机版/csb_json')

HELPER = os.path.join(APP, 'common/ModuleEntranceHelper.luac')
lines = open(HELPER, encoding='utf-8', errors='replace').read().splitlines()
end_idx = next((i for i, l in enumerate(lines) if 'ModuleEntranceHelper.ENTRACES' in l), len(lines))
lines = lines[:end_idx]

HEADER_RE = re.compile(r'^\s*(if|elseif)\s+funcId\s*==')
FN_RE = re.compile(r'G_FunctionConst\.([A-Z0-9_]+)')
REQ_RE = re.compile(r'require\(\s*"(app\.scenes\.[A-Za-z0-9_.]+)"\s*\)')
MOD_RE = re.compile(r'local\s+mod\s*=\s*"(app\.scenes\.[A-Za-z0-9_.]+)"')
GETCSB_RE = re.compile(r'G_Url:get(?:Pop)?CSB\(\s*"([^"]+)"\s*(?:,\s*"([^"]+)")?\s*\)')
DIRECT_CSB_RE = re.compile(r'"csb/([A-Za-z0-9_/]+)\.csb"')
TAG_RE = re.compile(r'setFirstShowTag\(\s*FixedShopConfigConst\.([A-Z0-9_]+)')

# 切分条件分支
branches = []
i = 0
while i < len(lines):
    if HEADER_RE.match(lines[i]):
        cond = []
        j = i
        while j < len(lines) and not re.search(r'\bthen\b', lines[j]):
            cond.append(lines[j])
            j += 1
        if j < len(lines):
            cond.append(lines[j])  # 包含 then 行
        fns = []
        for cl in cond:
            fns.extend(FN_RE.findall(cl))
        body = []
        k = j + 1
        while k < len(lines) and not HEADER_RE.match(lines[k]):
            body.append(lines[k])
            k += 1
        branches.append((i + 1, fns, '\n'.join(body)))
        i = k
    else:
        i += 1

MAP = {}
for lineno, fns, body in branches:
    if not fns:
        continue
    scenes = []
    for pat in (REQ_RE, MOD_RE):
        for m in pat.findall(body):
            if m not in scenes:
                scenes.append(m)
    is_pop = bool(re.search(r'\bisPop\s*=\s*true', body))
    is_layer = bool(re.search(r'\bisLayer\s*=\s*true', body))
    tags = TAG_RE.findall(body)
    for fn in fns:
        MAP[fn] = {
            'fn': fn,
            'line': lineno,
            'luaScene': scenes[0] if scenes else None,
            'allScenes': scenes,
            'isPop': is_pop,
            'isLayer': is_layer,
            'shopTag': tags[0] if tags else None,
        }

# 场景 -> 主 CSB
scene_csb_cache = {}

def scene_csb(scene, depth=0):
    if not scene or scene in scene_csb_cache:
        return scene_csb_cache.get(scene)
    parts = scene.split('.')
    pkg = parts[2] if len(parts) > 3 else ''
    cls = parts[-1]
    p = os.path.join(APP, 'scenes', *parts[2:]) + '.luac'
    result = None
    if os.path.exists(p):
        txt = open(p, encoding='utf-8', errors='replace').read()
        code = '\n'.join(l for l in txt.splitlines() if not l.lstrip().startswith('--'))
        cands = []
        csb_refs = [(n, s or pkg) for n, s in GETCSB_RE.findall(code)]
        for relp in DIRECT_CSB_RE.findall(code):
            d, n = os.path.split(relp)
            csb_refs.append((n, d))
        for name, sub in csb_refs:
            sub = sub or pkg
            rel = os.path.join(CSB_JSON, *sub.split('/'), name + '.json')
            if not os.path.exists(rel):
                rel2 = os.path.join(CSB_JSON, pkg, name + '.json')
                if os.path.exists(rel2):
                    sub = pkg
                    rel = rel2
            if os.path.exists(rel):
                score = 0
                if any(k in name for k in ('MainLayer', 'MainScene', 'Layer', 'Popup', 'Scene', 'Panel')):
                    score += 10
                if any(k in name for k in ('Cell', 'Item', 'Node', 'Btn', 'Tab')):
                    score -= 8
                if name == cls:
                    score += 5
                if sub == pkg:
                    score += 2
                cands.append((score, sub + '/' + name))
        if cands:
            cands.sort(reverse=True)
            result = cands[0][1]
        # Scene 类通常只 addChild 一个 MainLayer，跟随一层 require
        if not result and depth < 2:
            subs = [m for m in REQ_RE.findall(code) if m.endswith('Layer') or m.endswith('Popup')]
            if subs:
                stem = cls.replace('Scene', '')
                subs.sort(key=lambda s: (stem.lower() in s.lower(), 'MainLayer' in s), reverse=True)
                for s in subs:
                    hit = scene_csb(s, depth + 1)
                    if hit:
                        result = hit
                        break
    scene_csb_cache[scene] = result
    return result

# ShopCommonScene 按 shopId 精细解析到真实商店 Layer
SHOP_CONST = {}
sc_path = os.path.join(APP, 'const/ShopConst.luac')
if os.path.exists(sc_path):
    for k, val in re.findall(r'ShopConst\.([A-Z0-9_]+)\s*=\s*(\d+)', open(sc_path, encoding='utf-8', errors='replace').read()):
        SHOP_CONST[k] = int(val)
SHOP_CASES = []
scs_path = os.path.join(APP, 'scenes/shopCommon/ShopCommonScene.luac')
if os.path.exists(scs_path):
    scs_txt = open(scs_path, encoding='utf-8', errors='replace').read()
    cur_consts = []
    for l in scs_txt.splitlines():
        if re.search(r'\b(?:if|elseif)\s+shopId\s*==', l):
            cur_consts = re.findall(r'ShopConst\.([A-Z0-9_]+)', l)
        m = re.search(r'layer\s*=\s*require\("(app\.scenes\.[^"]+)"\)', l)
        if m and cur_consts:
            SHOP_CASES.append((cur_consts, m.group(1)))
            cur_consts = []

def resolve_shop(body):
    m = re.search(r'shopCommon\.ShopCommonScene"\)\.new\(\s*([^,)]+)', body)
    if not m:
        return None
    arg = m.group(1).strip()
    sid = int(arg) if arg.isdigit() else SHOP_CONST.get(arg.split('.')[-1])
    if sid is None:
        return None
    for consts, layer in SHOP_CASES:
        if any(SHOP_CONST.get(c) == sid for c in consts):
            return scene_csb(layer)
    return scene_csb('app.scenes.shopCommon.ShopCommonRandomLayer')

for fn, v in MAP.items():
    v['csb'] = scene_csb(v['luaScene']) or next(
        (scene_csb(s) for s in v['allScenes'][1:] if scene_csb(s)), None)
    if v['luaScene'] == 'app.scenes.shopCommon.ShopCommonScene':
        # 从对应条件分支重新取正文以解析 shopId
        for _, fns, body in branches:
            if fn in fns and 'ShopCommonScene' in body:
                hit = resolve_shop(body)
                if hit:
                    v['csb'] = hit
                    break

# TOPMENU 交叉引用
top_path = os.path.join(ROOT, '少年西游记-单机版/data/maincity-topmenu.js')
top_txt = open(top_path, encoding='utf-8').read()
TOP = json.loads(top_txt[top_txt.index('['):top_txt.rindex(']') + 1])

out = {
    'source': 'app/common/ModuleEntranceHelper.luac:getEntranceByFuncId',
    'totalFunctions': len(MAP),
    'totalScenes': len(set(v['luaScene'] for v in MAP.values() if v['luaScene'])),
    'map': MAP,
    'topmenu': TOP,
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf-8') as f:
    f.write('/* 由 tools/gen_entrance_map.py 从原版 Lua 生成，勿手改 */\n')
    f.write('window.ENTRANCE_MAP = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

# 统计报告
top_hit = [t for t in TOP if t['fn'] in MAP and MAP[t['fn']]['csb']]
top_fn_hit = [t for t in TOP if t['fn'] in MAP]
print('functions:', len(MAP), 'scenes:', out['totalScenes'])
print('TOPMENU:', len(TOP), 'fn命中:', len(top_fn_hit), 'CSB命中:', len(top_hit))
for t in TOP:
    m = MAP.get(t['fn']) or {}
    print('  [%3d] %-32s %-12s -> %-52s %s' % (
        t['i'], t['fn'], t['n'], (m.get('luaScene') or '-').replace('app.scenes.', ''), m.get('csb') or '-'))
