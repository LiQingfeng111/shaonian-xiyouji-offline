#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 app/cfg 与 AdventureNewConfig.luac 抽取副本与冒险运行时配置。

生成 data/mission-configs.js：
  stages   : story_stage_info 5245 关（10 槽掉落、体力消耗、次数、宝箱、后置关卡、 monster_team_id）
  chapters : story_chapter 730 章（星级宝箱门槛与 drop_id）
  roles    : role_info（按等级的 pve_exp / pve_money / power_recover）
  adventure: AdventureNewConfig.layerbuilding（4 页签 × 建筑 → functionId）
"""
import ast
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG_DIR = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app', 'cfg')
APP_DIR = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app')


def parse_array_table(name):
    """解析 _data = { [n] = {...}, } 与 record_*.字段= 位置索引表。"""
    p = os.path.join(CFG_DIR, name + '.luac')
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=\s*[^-\n]*', text, re.M)
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    if not m:
        raise RuntimeError('no _data in ' + name)
    rows = []
    for line in m.group(1).splitlines():
        lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
        if not lm:
            continue
        try:
            vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
        except Exception:
            continue
        rows.append(dict(zip(fields, vals)))
    return rows


def num(v, default=0):
    try:
        if v is None or v == '':
            return default
        return int(float(str(v).strip()))
    except Exception:
        return default


def main():
    stages_rows = parse_array_table('story_stage_info')
    chapter_rows = parse_array_table('story_chapter')
    role_rows = parse_array_table('role_info')

    stages = {}
    for r in stages_rows:
        sid = num(r.get('id'))
        if not sid:
            continue
        drops = []
        for i in range(1, 11):
            t = num(r.get('item%d_type' % i))
            v = num(r.get('item%d_value' % i))
            s = num(r.get('item%d_size' % i))
            if t and s:
                drops.append([t, v, s])
        stages[str(sid)] = [
            r.get('name') or '', num(r.get('chapter_id')), num(r.get('cost')),
            num(r.get('wave')), num(r.get('challenge_num'), 99), num(r.get('box_id')),
            num(r.get('next_id')), num(r.get('type')), num(r.get('energy')),
            num(r.get('monster_team_id')), drops
        ]

    chapters = {}
    for r in chapter_rows:
        cid = num(r.get('id'))
        if not cid:
            continue
        chapters[str(cid)] = [
            r.get('name') or '', num(r.get('need_level')), num(r.get('star_sum')),
            num(r.get('copperbox_star')), num(r.get('silverbox_star')), num(r.get('goldbox_star')),
            num(r.get('copperbox_drop_id')), num(r.get('silverbox_drop_id')), num(r.get('goldbox_drop_id'))
        ]

    roles = {}
    for r in role_rows:
        lv = num(r.get('level'))
        if not lv:
            continue
        roles[str(lv)] = [num(r.get('pve_exp')), num(r.get('pve_money')), num(r.get('power_recover')),
                          num(r.get('daily_reward_lv_para'))]

    # 解析 AdventureNewConfig.luac 的 layerbuilding（4 页签 × 6 建筑）
    adv_text = open(os.path.join(APP_DIR, 'scenes', 'adventureNew', 'AdventureNewConfig.luac'),
                    encoding='utf-8', errors='replace').read()
    fn_const = open(os.path.join(APP_DIR, 'const', 'FunctionConst.luac'),
                    encoding='utf-8', errors='replace').read()
    fn_map = dict(re.findall(r'G_FunctionConst\.(FUNC_\w+)\s*=\s*(\d+)', fn_const))
    # 有些常量使用 FunctionConst.XXX = n
    fn_map.update(dict(re.findall(r'FunctionConst\.(FUNC_\w+)\s*=\s*(\d+)', fn_const)))

    adv = {}
    lines = adv_text.splitlines()
    start = next((i for i, l in enumerate(lines) if 'AdventureNewConfig.layerbuilding' in l), -1)
    if start >= 0:
        # 找到 layerbuilding 结束（下一处顶层 AdventureNewConfig. 定义）
        end = next((i for i in range(start + 1, len(lines))
                    if lines[i].startswith('AdventureNewConfig.') or lines[i].startswith('return ')), len(lines))
        blocks = {}
        cur = None
        for i in range(start + 1, end):
            tm = re.match(r'^    \[(\d+)\]\s*=\s*\{', lines[i])
            if tm:
                cur = int(tm.group(1))
                blocks[cur] = []
                continue
            if cur is not None:
                cm = re.match(r'^        \[\d+\]\s*=\s*\{(?:--(.*))?', lines[i])
                if cm:
                    comment = (cm.group(1) or '').strip()
                    blocks[cur].append({'comment': comment})
                fm = re.search(r'funcId\s*=\s*G_FunctionConst\.(\w+)', lines[i])
                if fm and blocks[cur]:
                    blocks[cur][-1]['fnName'] = fm.group(1)
                    blocks[cur][-1]['funcId'] = num(fn_map.get(fm.group(1), 0))
                im = re.search(r'img\s*=\s*"([^"]+)"', lines[i])
                if im and blocks[cur]:
                    blocks[cur][-1]['img'] = im.group(1)
                tm2 = re.search(r'titleImg\s*=\s*"([^"]+)"', lines[i])
                if tm2 and blocks[cur]:
                    blocks[cur][-1]['titleImg'] = tm2.group(1)
                bm = re.search(r'buildName\s*=\s*"([^"]+)"', lines[i])
                if bm and blocks[cur]:
                    blocks[cur][-1]['buildName'] = bm.group(1)
        for tab, items in blocks.items():
            adv[str(tab)] = [
                [x.get('funcId', 0), x.get('fnName', ''), x.get('img', ''),
                 x.get('titleImg', ''), x.get('comment', ''), x.get('buildName', '')]
                for x in items if x.get('fnName') and x.get('img')
            ]

    out = {
        'stages': stages,
        'chapters': chapters,
        'roles': roles,
        'adventure': adv
    }
    dst = os.path.join(ROOT, 'data', 'mission-configs.js')
    txt = '// 由 tools/gen_mission_configs.py 从原版 app/cfg 自动生成（无手改）\n' \
          'window.MISSION_CONFIGS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(dst, 'w', encoding='utf-8').write(txt)
    print('stages', len(stages), 'chapters', len(chapters), 'roles', len(roles),
          'adventure tabs', len(adv), 'buildings', sum(len(v) for v in adv.values()),
          'bytes', len(txt.encode('utf-8')))
    for k, v in adv.items():
        print('  tab', k, '->', [(x[1], x[2]) for x in v])


if __name__ == '__main__':
    main()
