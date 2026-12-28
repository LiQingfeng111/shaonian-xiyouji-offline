#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 Lua + CSB JSON 生成 93 个 TOPMENU 活动场景的完整 CSB 依赖图与注入规则。

取证链（全部来自 REA 提取的原版文件，不臆造）：
  app/common/ModuleEntranceHelper.luac  -> functionId -> luaScene / isPop
  app/scenes/<pkg>/<Class>.luac         -> G_Url:getCSB / "csb/..." / require(*Layer|*Cell|*Pop)
  csb_json/<pkg>/<Name>.json            -> ProjectNode.fileName 嵌入子 CSB / 容器节点
输出 data/activity-csb-graph.js，供 modules/pages/activity-csb.js 与 tools/topmenu_audit.html 使用。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app')
CSB = os.path.join(ROOT, 'csb_json')

GETCSB_RE = re.compile(r'G_Url:get(?:Pop)?CSB\(\s*["\']([^"\']+)["\']\s*(?:,\s*["\']([^"\']+)["\'])?\s*\)')
DIRECT_RE = re.compile(r'["\']csb/([^"\']+)\.csb["\']')
REQ_RE = re.compile(r'require\s*\(\s*["\'](app\.(?:scenes|cfg)\.[^"\']+)["\']\s*\)')
ADDPAGE_RE = re.compile(r'(?:self\.)?([A-Za-z0-9_]+)\s*:\s*addPage\s*\(\s*require\s*\(\s*["\']app\.scenes\.[^"\']+\.([A-Za-z0-9_]+)["\']\s*\)\s*\.new\(\)')
ADDCHILD_RE = re.compile(r'(?:self\.)?([A-Za-z0-9_]+)\s*:\s*addChild\s*\(\s*require\s*\(\s*["\']app\.scenes\.[^"\']+\.([A-Za-z0-9_]+)["\']\s*\)\s*\.new\(\)')
NODEVAR_RE = re.compile(r'(?:local\s+|self\.)([A-Za-z0-9_]+)\s*=\s*[^=\n]*?getSubNodeByName\s*\(\s*["\']([^"\']+)["\']\s*\)')
CELL_RE = re.compile(r'require\s*\(\s*["\']app\.scenes\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)["\']\s*\)\s*\.new\(')


def norm(p):
    s = str(p or '').replace('\\', '/')
    s = re.sub(r'^csb/', '', s)
    return re.sub(r'\.csb$', '', s, flags=re.I)


def csb_exists(name, sub=''):
    for c in ([sub + '/' + name] if sub else []) + [name, 'common/' + name]:
        if os.path.exists(os.path.join(CSB, c + '.json')):
            return c
    return None


def lua_file(scene):
    return os.path.join(APP, 'scenes', *scene.split('.')[2:]) + '.luac'


def read_lua(scene):
    p = lua_file(scene)
    return open(p, encoding='utf-8', errors='replace').read() if os.path.exists(p) else ''


def classify(q, info):
    """按原版 CSB 文件名语义归类：Pop/Popup -> popups, Cell/Node -> cells, 其余 -> sublayers。"""
    base = q.split('/')[-1]
    if re.search(r'Pop(up)?$', base):
        bucket = 'popups'
    elif re.search(r'(Cell|ItemNode|TabNode|ListNode)$', base):
        bucket = 'cells'
    else:
        bucket = 'sublayers'
    if q != info['main'] and q not in info[bucket]:
        info[bucket].append(q)


def main():
    em = json.loads(re.search(r'window\.ENTRANCE_MAP\s*=\s*(\{.*\});?\s*$',
                              open(os.path.join(ROOT, 'data', 'entrance-map.js'), encoding='utf-8').read(), re.S).group(1))
    csl = set(json.loads(re.search(r'window\.CSB_LIST\s*=\s*(\[.*\]);?\s*$',
                                   open(os.path.join(ROOT, 'data', 'csb-list.js'), encoding='utf-8').read(), re.S).group(1)))
    top = em['topmenu']
    registered = [t for t in top if (em['map'].get(t['fn']) or {}).get('csb') in csl]
    graph = {}
    scene_code = {}

    for t in registered:
        fn = t['fn']
        m = em['map'][fn]
        main_csb = m['csb']
        scene = m['luaScene']
        code = scene_code.setdefault(scene, read_lua(scene))
        pkg = main_csb.split('/')[0]
        info = {
            'fn': fn, 'name': t['n'], 'idx': t['i'], 'luaScene': scene,
            'isPop': bool(m.get('isPop')), 'main': main_csb,
            'embeds': [], 'sublayers': [], 'cells': [], 'popups': [],
            'containers': [], 'mountRules': [], 'configs': []
        }

        # 1) 主 CSB 递归嵌入子层（csb-render.js 自动挂载，记录供审计校验）
        seen = set()
        def walk_embed(csb_path):
            if csb_path in seen or csb_path not in csl:
                return
            seen.add(csb_path)
            p = os.path.join(CSB, csb_path + '.json')
            if not os.path.exists(p):
                return
            def walk_node(n):
                o = n.get('options', {})
                f = o.get('fileName')
                if f:
                    q = norm(f)
                    if q in csl:
                        if q not in info['embeds']:
                            info['embeds'].append(q)
                        walk_embed(q)
                for c in n.get('children', []):
                    walk_node(c)
            walk_node(json.load(open(p, encoding='utf-8'))['n'])
        walk_embed(main_csb)

        # 2) 收集同包场景类（Scene + 其 require 的 Layer/Cell/Pop 类）
        reqs = REQ_RE.findall(code)
        layer_scenes = [scene]
        for r in reqs:
            if r.startswith('app.scenes.' + pkg + '.'):
                layer_scenes.append(r)
        var_map = {}
        for ls in layer_scenes:
            lc = '\n'.join(l for l in scene_code.setdefault(ls, read_lua(ls)).splitlines()
                           if not l.lstrip().startswith('--'))
            lpkg = ls.split('.')[2] if len(ls.split('.')) > 2 else pkg
            for name, sub in GETCSB_RE.findall(lc):
                q = csb_exists(name, sub or lpkg) or csb_exists(name, pkg)
                if q and q in csl:
                    classify(q, info)
            for name in DIRECT_RE.findall(lc):
                q = norm(name)
                if q in csl:
                    classify(q, info)
            for v, node in NODEVAR_RE.findall(lc):
                var_map[v] = node
            # 精确的 addPage / addChild 规则：容器变量 -> 原版 CSB
            for var, cls in ADDPAGE_RE.findall(lc) + ADDCHILD_RE.findall(lc):
                q = csb_exists(cls, lpkg) or csb_exists(cls, pkg) or (lpkg + '/' + cls)
                if q in csl and var in var_map:
                    rule = {'target': var_map[var], 'csb': q, 'kind': 'sublayer'}
                    if rule not in info['mountRules']:
                        info['mountRules'].append(rule)
            for spkg, cls in CELL_RE.findall(lc):
                q = spkg + '/' + cls
                if q in csl and re.search(r'(Cell|Node)$', cls):
                    classify(q, info)
            for c in re.findall(r'require\s*\(\s*["\']app\.cfg\.([^"\']+)["\']', lc):
                if c not in info['configs']:
                    info['configs'].append(c)

        # 3) 主 CSB 的真实容器/按钮节点
        doc = json.load(open(os.path.join(CSB, main_csb + '.json'), encoding='utf-8'))
        def walk_widget(n, parent=''):
            o = n.get('options', {})
            w = o.get('widgetOptions') or o.get('nodeOptions') or o
            nm = w.get('name', '')
            cls = n.get('class', '')
            path = parent + '/' + nm if parent else nm
            if cls in ('ListView', 'TableView', 'PageView', 'ScrollView') or \
               (cls in ('Panel', 'Layout') and re.search(r'(list|content|holder|page|scroll|tab)', nm, re.I)):
                if nm and nm not in info['containers']:
                    info['containers'].append(nm)
            for c in n.get('children', []):
                walk_widget(c, path)
        walk_widget(doc['n'])
        graph[fn] = info

    out = {
        'source': 'app/common/ModuleEntranceHelper.luac + app/scenes/*.luac + csb_json/*.json',
        'total': len(graph),
        'graphs': graph
    }
    with open(os.path.join(ROOT, 'data', 'activity-csb-graph.js'), 'w', encoding='utf-8') as f:
        f.write('/* 由 tools/gen_activity_csb.py 从原版 Lua + CSB 生成，勿手改 */\n')
        f.write('window.ACTIVITY_CSB_GRAPH = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

    for key in ('embeds', 'sublayers', 'cells', 'popups', 'configs', 'containers', 'mountRules'):
        print('%-11s total=%4d scenes=%3d' % (key, sum(len(v[key]) for v in graph.values()),
                                              sum(bool(v[key]) for v in graph.values())))
    for fn in ('FUNC_GAME_HELPER', 'FUNC_ACTIVITY_DAYS7', 'FUNC_RECHARGE'):
        v = graph[fn]
        print(' ', fn, 'sub=', v['sublayers'][:3], 'cells=', v['cells'][:3], 'pop=', v['popups'][:3],
              'containers=', v['containers'][:5], 'rules=', v['mountRules'][:3])


if __name__ == '__main__':
    main()
