# -*- coding: utf-8 -*-
"""从原版 app/cfg/function_level_info.luac 生成浏览器可用的解锁门槛表。

字段顺序来自原版 record_function_level_info 声明：
  function_id, level, super_level, vip, vip_level, show_level,
  icon, name, description, can_jump, comment, is_show_lvup, is_guide, pri_grade
对应 FunctionCheck.funcIsOpened / funcIsVisible / getFunctionDesc 的权威数据。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, '..', 'rea_work', 'extracted', 'app', 'cfg', 'function_level_info.luac')
OUT = os.path.join(ROOT, 'data', 'function-level-info.js')

FIELDS = ['function_id', 'level', 'super_level', 'vip', 'vip_level', 'show_level',
          'icon', 'name', 'description', 'can_jump', 'comment',
          'is_show_lvup', 'is_guide', 'pri_grade']


def lua_str(s):
    return s[1:-1].replace('\\"', '"').replace('\\\\', '\\')


def parse(text):
    rows = {}
    for m in re.finditer(r'^\s*\[(\d+)\]\s*=\s*\{([^}]*)\},', text, re.M):
        idx = int(m.group(1))
        body = m.group(2)
        parts = [p.strip() for p in re.split(r',(?=(?:[^"]*"[^"]*")*[^"]*$)', body) if p.strip()]
        if len(parts) < 14:
            continue
        rec = {}
        for i, k in enumerate(FIELDS):
            v = parts[i]
            if v.startswith('"'):
                rec[k] = lua_str(v)
            else:
                try:
                    rec[k] = int(v)
                except ValueError:
                    rec[k] = float(v) if '.' in v else v
        rows[str(rec['function_id'])] = rec
    return rows


def main():
    text = open(SRC, encoding='utf-8', errors='replace').read()
    rows = parse(text)
    # 按开启等级分组的解锁预告（is_show_lvup 或 can_jump 的功能）
    unlocks = {}
    for fid, r in rows.items():
        if r['level'] > 1 and (r['is_show_lvup'] or r['can_jump']):
            unlocks.setdefault(r['level'], []).append({
                'id': r['function_id'], 'name': r['name'],
                'icon': r['icon'], 'desc': r['description'], 'comment': r['comment'],
                'vip': r['vip'], 'vip_level': r['vip_level']
            })
    data = {
        'source': 'app/cfg/function_level_info.luac',
        'fields': FIELDS,
        'total': len(rows),
        'byId': rows,
        'unlocksByLevel': unlocks,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('window.FUNCTION_LEVEL_INFO = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('FUNCTION_LEVEL_INFO', len(rows), 'unlock levels', len(unlocks),
          'max level', max(r['level'] for r in rows.values()))

    # 原版角色升级经验曲线 app/cfg/role_info.luac: {id, level, experience, ...}
    rsrc = os.path.join(ROOT, '..', 'rea_work', 'extracted', 'app', 'cfg', 'role_info.luac')
    rtext = open(rsrc, encoding='utf-8', errors='replace').read()
    curve = {}
    for m in re.finditer(r'^\s*\[(\d+)\]\s*=\s*\{([^}]*)\},', rtext, re.M):
        parts = [p.strip() for p in m.group(2).split(',')]
        if len(parts) < 3:
            continue
        lv, exp = int(parts[1]), int(parts[2])
        curve[str(lv)] = exp
    out_role = os.path.join(ROOT, 'data', 'role-level-info.js')
    with open(out_role, 'w', encoding='utf-8') as f:
        f.write('window.ROLE_LEVEL_INFO = ')
        json.dump({'source': 'app/cfg/role_info.luac', 'expToNext': curve}, f, separators=(',', ':'))
        f.write(';\n')
    print('ROLE_LEVEL_INFO', len(curve), 'levels, max', max(map(int, curve)) if curve else 0)


if __name__ == '__main__':
    main()
