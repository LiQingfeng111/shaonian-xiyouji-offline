# -*- coding: utf-8 -*-
"""从原版 Lua + CSB 提取每个活动场景的真实点击点清单。

取证口径：
  - 场景/子层/Cell/Popup 的 .luac 中 getSubNodeByName / addClickEventListenerEx /
    handler(self, self.xxx) / _onClickXxx
  - 每个点击点记录：所属功能、Lua 文件、行号、节点名、回调名、行为线索、引用配置表
  - 输出 data/activity-click-points.js 与 TODO/1to1-parity/ACTIVITY-CLICK-POINTS.md
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, '..', 'rea_work', 'extracted', 'app')

NODE_RE = re.compile(r'getSubNodeByName\(\s*"([A-Za-z0-9_]+)"\s*\)')
CLICK_RE = re.compile(r'addClickEventListener|addNodeEventListener|onClick|_onClick|handler\(self\s*,\s*self\.([A-Za-z0-9_]+)\)')
BEHAVIOR = [
    ('刷新', r'refresh|Refresh|reset|Reset|random|Random'),
    ('购买', r'buy|Buy|purchase|Purchase|pay|Pay|shop|Shop'),
    ('领取', r'getAward|GetAward|claim|Claim|receive|Receive|collect|Collect|drawAward|DrawAward'),
    ('抽奖', r'draw|Draw|lottery|Lottery|rand|Rand|gacha|Gacha|roll|Roll'),
    ('兑换', r'exchange|Exchange|convert|Convert|redeem|Redeem'),
    ('跳转', r'enterEntranceByFuncId|G_ModuleEntranceHelper|goto|Goto|jump|Jump|switchScene|replaceScene'),
    ('弹窗', r'G_Popup\.newPopup|ConfirmAlert|showPopup|popup|Popup|Layer\.new'),
    ('签到', r'sign|Sign|login|Login'),
    ('任务', r'task|Task|mission|Mission|progress|Progress'),
    ('重置', r'reset|Reset|clean|Clean'),
    ('一键', r'all|All|oneKey|OneKey'),
    ('关闭', r'close|Close|back|Back|exit|Exit'),
    ('充值', r'recharge|Recharge|charge|Charge|vip|Vip'),
    ('分享', r'share|Share'),
    ('道具使用', r'useItem|UseItem|openGift|useProp'),
]


def lua_path(scene):
    parts = scene.split('.')
    if len(parts) < 3 or parts[0] != 'app' or parts[1] != 'scenes':
        return None
    return os.path.join(APP, 'scenes', *parts[2:]) + '.luac'


def scan_lua(path):
    if not path or not os.path.exists(path):
        return []
    lines = open(path, encoding='utf-8', errors='replace').read().splitlines()
    out = []
    last_node = ''
    for i, line in enumerate(lines):
        nm = NODE_RE.search(line)
        if nm:
            last_node = nm.group(1)
        if not CLICK_RE.search(line):
            continue
        ctx = '\n'.join(lines[max(0, i - 6): min(len(lines), i + 10)])
        # 从上下文找最近节点（优先 Button_/ProjectNode_）
        nodes = NODE_RE.findall(ctx)
        node = next((n for n in reversed(nodes) if n.startswith(('Button_', 'ProjectNode_', 'Image_', 'Panel_'))), last_node)
        cb = re.search(r'function\s+[\w.:]*([A-Za-z0-9_]+)\s*\(', '\n'.join(lines[i:i + 3]))
        cbname = cb.group(1) if cb else ''
        if not cbname:
            m2 = CLICK_RE.search(line)
            cbname = m2.group(1) if (m2 and m2.lastindex) else ''
        acts = [label for label, pat in BEHAVIOR if re.search(pat, ctx)]
        tabs = sorted(set(re.findall(r'(?:app\.cfg\.|G_ConfigHelper\.(?:get|find)\(\s*")([A-Za-z0-9_]+)', ctx)))
        out.append({
            'line': i + 1, 'node': node or '', 'callback': cbname,
            'actions': acts, 'tables': tabs,
            'snippet': line.strip()[:120]
        })
    return out


def main():
    s = open(os.path.join(ROOT, 'data', 'activity-csb-graph.js'), encoding='utf-8').read()
    G = json.loads(s[s.find('{'): s.rfind('}') + 1])['graphs']
    res = {}
    for fn, g in G.items():
        lua_files = []
        p = lua_path(g.get('luaScene', ''))
        if p:
            lua_files.append(p)
        # 同包场景目录内所有 Lua（含主层、Cell、Popup）
        d = os.path.dirname(p) if p else None
        if d and os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if f.endswith('.luac') and os.path.join(d, f) not in lua_files:
                    lua_files.append(os.path.join(d, f))
        # 按 CSB 名映射同名 Lua
        csb_dir = os.path.join(APP, 'scenes')
        for csb in ([g.get('main')] + g.get('sublayers', []) + g.get('cells', []) + g.get('popups', [])):
            if not csb:
                continue
            base = os.path.basename(csb)
            for cand in [os.path.join(os.path.dirname(p or csb_dir), base + '.luac'),
                         os.path.join(csb_dir, os.path.dirname(csb), base + '.luac')]:
                if os.path.exists(cand) and cand not in lua_files:
                    lua_files.append(cand)
        points = []
        for lf in lua_files:
            rel = os.path.relpath(lf, APP).replace('\\', '/')
            for pt in scan_lua(lf):
                pt['lua'] = rel
                points.append(pt)
        # 去重合并同节点同回调
        seen = set()
        uniq = []
        for pt in points:
            k = (pt['lua'], pt['node'], pt['callback'])
            if k in seen:
                continue
            seen.add(k)
            uniq.append(pt)
        res[fn] = {
            'fn': fn, 'name': g.get('name'), 'idx': g.get('idx'),
            'main': g.get('main'), 'luaScene': g.get('luaScene'),
            'configs': g.get('configs', []), 'points': uniq
        }
    out_js = os.path.join(ROOT, 'data', 'activity-click-points.js')
    with open(out_js, 'w', encoding='utf-8') as f:
        f.write('window.ACTIVITY_CLICK_POINTS = ')
        json.dump(res, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    total = sum(len(v['points']) for v in res.values())
    with open(os.path.join(ROOT, 'TODO', '1to1-parity', 'ACTIVITY-CLICK-POINTS.md'), 'w', encoding='utf-8') as f:
        f.write('# 原版活动点击点取证清单\n\n')
        f.write('取证源：`../rea_work/extracted/app/scenes/**/*.luac` + `data/activity-csb-graph.js`。\n')
        f.write('共 %d 个活动功能，%d 个点击点绑定。\n\n' % (len(res), total))
        f.write('| 功能 | 名称 | 原版主CSB | 点击点数 | 行为标签 | 配置表 |\n|---|---|---|---|---|---|\n')
        for fn, v in sorted(res.items(), key=lambda kv: kv[1]['idx'] or 999):
            acts = sorted(set(a for p in v['points'] for a in p['actions']))
            tabs = sorted(set(t for p in v['points'] for t in p['tables']))
            f.write('| %s | %s | `%s` | %d | %s | %s |\n' % (
                fn, v['name'], v['main'], len(v['points']),
                ','.join(acts) or '-', ','.join(tabs[:8]) or '-'))
    print('ACTIVITY_CLICK_POINTS', len(res), 'functions', total, 'points')


if __name__ == '__main__':
    main()
