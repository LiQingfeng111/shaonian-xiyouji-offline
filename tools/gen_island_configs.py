#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 Lua 抽取主线副本「章节浮岛选择」界面所需配置。

取证来源：
  app/scenes/mission/islandcfg/Island*.luac        -> window.ISLANDCFG
  app/cfg/story_chapter.luac                       -> window.STORY_ISLANDS
  app/scenes/mission/missionBgCfg/Main.luac        -> window.MISSION_BG_MAIN
  csb/mission/MissionSelectDifficulty.csb          -> window.MISSION_TOP_TABS
"""
import ast
import glob
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app')
CSB = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'csb')


def fields_of(text, prefix):
    return re.findall(r'^' + prefix + r'\.(\w+)\s*=\s*[^-\n]*', text, re.M)


def parse_lua_table(text):
    """解析形如 {res = "x.png", x = "-4", ...} 的扁平 Lua 表。"""
    out = {}
    for k, v in re.findall(r'(\w+)\s*=\s*("[^"]*"|display\.DESIGN_HEIGHT|-?[\d.]+)', text):
        if v.startswith('"'):
            out[k] = json.loads(v)
        elif v == 'display.DESIGN_HEIGHT':
            # 原版 framework/display.luac：DESIGN_HEIGHT = aspectRatio > 2.1875 and aspectRatio*640 or 1400
            # 720x1280 (aspect 1.778) -> 1400
            out[k] = 1400
        else:
            out[k] = float(v) if '.' in v else int(v)
    return out


def parse_islands():
    islands = {}
    for p in sorted(glob.glob(os.path.join(APP, 'scenes', 'mission', 'islandcfg', 'Island*.luac'))):
        text = open(p, encoding='utf-8', errors='replace').read()
        name = os.path.basename(p).replace('.luac', '')
        pm = re.search(r'preUrl\s*=\s*"([^"]+)"', text)
        pre = pm.group(1) if pm else 'newui/mission/islandImages/' + name.lower() + '/'
        im = re.search(r'images\s*=\s*\{(.*?)\n\s*\}', text, re.S)
        if not im:
            continue
        imgs = []
        for lm in re.finditer(r'\{([^{}]*)\}', im.group(1)):
            d = parse_lua_table(lm.group(1))
            if d.get('res'):
                imgs.append(d)
        islands[name] = {'preUrl': pre, 'images': imgs}
    return islands


def parse_story_islands():
    p = os.path.join(APP, 'cfg', 'story_chapter.luac')
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = fields_of(text, 'record_story_chapter')
    idx_id = fields.index('id')
    idx_island = fields.index('island')
    idx_bg = fields.index('background')
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    out = {}
    for line in m.group(1).splitlines():
        lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
        if not lm:
            continue
        try:
            vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
        except Exception:
            continue
        if len(vals) > max(idx_id, idx_island, idx_bg):
            out[str(vals[idx_id])] = {'island': vals[idx_island], 'background': vals[idx_bg]}
    return out


def parse_main_bg():
    p = os.path.join(APP, 'scenes', 'mission', 'missionBgCfg', 'Main.luac')
    text = open(p, encoding='utf-8', errors='replace').read()
    pm = re.search(r'preUrl\s*=\s*"([^"]+)"', text)
    pre = pm.group(1) if pm else 'newui/mission/backgroundImages/main/'

    def parse_block(label):
        m = re.search(label + r'\s*=\s*\{(.*?)\n\s*\}', text, re.S)
        if not m:
            return []
        rows = []
        for lm in re.finditer(r'\{([^{}]*)\}', m.group(1)):
            d = parse_lua_table(lm.group(1))
            if d.get('res'):
                rows.append(d)
        return rows

    return {'preUrl': pre, 'background': parse_block('background'),
            'foreground': parse_block('foreground'),
            'foreEffects': parse_block('foreEffects')}


def parse_top_tabs():
    """按真机 13-mission.png 的 4 个可见页签，从 MissionSelectDifficulty.csb 取原版按钮/文字贴图。"""
    p = os.path.join(CSB, 'mission', 'MissionSelectDifficulty.csb')
    b = open(p, 'rb').read()
    ss = [s.decode('ascii') for s in re.findall(rb'[\x20-\x7e]{3,}', b)]
    # 顺序即 CSB 中按钮出现顺序（逆序），按真机从左到右：仙界/主线/阴阳/日常
    tabs = [
        {'name': 'Button_enter_fairyland', 'x': 86, 'label': '仙界副本',
         'normal': 'newui/common/img_btn_ctrl_mission17.png',
         'selected': 'newui/common/img_btn_ctrl_mission18.png',
         'title': 'newui/text/system/txt_sys_misson_title01.png', 'fn': 'FUNC_FAIRYLAND'},
        {'name': 'Button_enter_main', 'x': 242, 'label': '主线副本',
         'normal': 'newui/common/img_btn_ctrl_mission19.png',
         'selected': 'newui/common/img_btn_ctrl_mission20.png',
         'title': 'newui/text/system/txt_sys_misson_title02.png', 'fn': 'FUNC_MAIN_MISSION'},
        {'name': 'Button_enter_yinyang', 'x': 398, 'label': '阴阳副本',
         'normal': 'newui/common/img_btn_ctrl_mission19.png',
         'selected': 'newui/common/img_btn_ctrl_mission20.png',
         'title': 'newui/text/system/txt_sys_misson_title11.png', 'fn': 'FUNC_YINYANG_CHAPTER'},
        {'name': 'Button_enter_daily', 'x': 554, 'label': '日常副本',
         'normal': 'newui/common/img_btn_ctrl_mission21.png',
         'selected': 'newui/common/img_btn_ctrl_mission22.png',
         'title': 'newui/text/system/txt_sys_misson_title03.png', 'fn': 'FUNC_DAILY_DUNGEON'},
    ]
    # 校验原版 CSB 确实包含这些按钮与贴图路径
    for t in tabs:
        assert t['name'].encode() in b, t['name']
        assert t['normal'].encode() in b, t['normal']
        assert t['selected'].encode() in b, t['selected']
        assert t['title'].encode() in b, t['title']
    return tabs


def main():
    out = {
        'islands': parse_islands(),
        'storyIslands': parse_story_islands(),
        'bgMain': parse_main_bg(),
        'topTabs': parse_top_tabs(),
    }
    dst = os.path.join(ROOT, 'data', 'islandcfg.js')
    txt = '// 由 tools/gen_island_configs.py 从原版 Lua / CSB 自动生成（无手改）\n' + \
          'window.ISLANDCFG = ' + json.dumps(out['islands'], ensure_ascii=False, separators=(',', ':')) + ';\n' + \
          'window.STORY_ISLANDS = ' + json.dumps(out['storyIslands'], ensure_ascii=False, separators=(',', ':')) + ';\n' + \
          'window.MISSION_BG_MAIN = ' + json.dumps(out['bgMain'], ensure_ascii=False, separators=(',', ':')) + ';\n' + \
          'window.MISSION_TOP_TABS = ' + json.dumps(out['topTabs'], ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(dst, 'w', encoding='utf-8').write(txt)
    print('islands', len(out['islands']), 'storyIslands', len(out['storyIslands']),
          'bgLayers', len(out['bgMain']['background']), 'topTabs', len(out['topTabs']),
          'bytes', len(txt.encode('utf-8')))


if __name__ == '__main__':
    main()
