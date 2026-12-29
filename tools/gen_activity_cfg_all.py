#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 app/cfg/*.luac 抽取 93 个活动场景 Lua 直接引用的全部配置表，
生成 data/activity-cfg-all.js（紧凑列式：fields + rows），供活动列表内容引擎逐字段按原版还原。

取证链：activity-csb-graph.js 的 93 场景 -> 同包 app/scenes/*.luac
        -> require("app.cfg.X") / G_ConfigHelper.get("X") -> app/cfg/X.luac record_X.<field> + _data
运行：python tools/gen_activity_cfg_all.py
"""
import ast
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app')
CFG = os.path.join(APP, 'cfg')
OUT = os.path.join(ROOT, 'data', 'activity-cfg-all.js')

EXTRA = ['monthlogin_award_info', 'monthlogin_task_info', 'shop_random_info', 'shop_info',
         'activity_top_button_info', 'common_activity_login', 'day_login_reward',
         'activity_random_info', 'bargain_shop_item', 'parameter_info']
FULL = set(EXTRA)
MAX_ROWS = 400


def parse(name):
    p = os.path.join(CFG, name + '.luac')
    if not os.path.exists(p):
        return None
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=\s*', text, re.M)
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    rows = []
    if m and fields:
        for line in m.group(1).splitlines():
            lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
            if not lm:
                continue
            try:
                vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
                while len(vals) < len(fields):
                    vals.append(None)
                rows.append([v if isinstance(v, (int, float, str, bool)) or v is None else str(v)
                             for v in vals[:len(fields)]])
            except Exception:
                pass
    return {'fields': fields, 'rows': rows} if rows else None


def main():
    s = open(os.path.join(ROOT, 'data', 'activity-csb-graph.js'), encoding='utf-8').read()
    graphs = json.loads(s[s.find('{'):s.rfind('}') + 1])['graphs']
    pkgs = sorted(set(g['luaScene'].split('.')[2] for g in graphs.values()))
    luas = []
    for root, dn, fn in os.walk(os.path.join(APP, 'scenes')):
        if os.path.basename(root) in pkgs:
            luas.extend(os.path.join(root, f) for f in fn if f.endswith('.luac'))
    tabs = set(EXTRA)
    existing = set(os.path.basename(p)[:-5] for p in os.listdir(CFG) if p.endswith('.luac'))
    for p in luas:
        t = open(p, encoding='utf-8', errors='replace').read()
        tabs.update(re.findall(r'(?:app\.cfg\.|G_ConfigHelper\.(?:get|find)\(\")([A-Za-z0-9_]+)', t))
    # 同时纳入运行时配置与依赖图显式引用的表，保证每个配方 table 都有真实行
    rt_s = open(os.path.join(ROOT, 'data', 'activity-runtime-configs.js'), encoding='utf-8').read()
    rt = json.loads(rt_s[rt_s.find('{'):rt_s.rfind('}') + 1])
    for ts in (rt.get('fnTables') or {}).values():
        tabs.update(ts)
    for g in graphs.values():
        tabs.update(g.get('configs') or [])
    tables = {}
    for name in sorted(tabs & existing):
        r = parse(name)
        if r:
            if name not in FULL and len(r['rows']) > MAX_ROWS:
                r['rows'] = r['rows'][:MAX_ROWS]
            r['truncated'] = len(r['rows']) >= MAX_ROWS and name not in FULL
            tables[name] = r
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('/* 由 tools/gen_activity_cfg_all.py 从原版 app/cfg/*.luac 生成，勿手改 */\n')
        f.write('window.ACTIVITY_CFG_ALL = ')
        json.dump(tables, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
        mini = os.path.join(ROOT, 'assets', 'newui', 'uiicon', 'miniicon')
        icons = sorted(x[:-4] for x in os.listdir(mini) if x.endswith('.png')) if os.path.isdir(mini) else []
        f.write('window.ACTIVITY_MINIICON_SET = ')
        json.dump(icons, f, separators=(',', ':'))
        f.write(';\n')
    rows = sum(len(v['rows']) for v in tables.values())
    print(f'generated {len(tables)} tables / {rows} rows -> {OUT} ({os.path.getsize(OUT)} bytes)')


if __name__ == '__main__':
    main()
