# -*- coding: utf-8 -*-
"""从原版 app/cfg/knight_card_info.luac 与 knight_cardteam_info.luac 生成三界（魂卡）图鉴前端数据。"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app', 'cfg')
ASSETS = os.path.join(ROOT, 'assets')


def parse_rows(path):
    s = open(path, encoding='utf-8').read()
    rows = {}
    for m in re.finditer(r'^\s*\[(\d+)\]\s*=\s*\{(.*?)\},', s, re.M):
        idx = int(m.group(1))
        parts = []
        for p in re.findall(r'"([^"]*)"|(-?\d+(?:\.\d+)?)', m.group(2)):
            parts.append(p[0] if p[0] != '' else p[1])
        rows[idx] = parts
    return rows


def main():
    info = parse_rows(os.path.join(CFG, 'knight_card_info.luac'))
    team = parse_rows(os.path.join(CFG, 'knight_cardteam_info.luac'))

    cards = {}
    for cid, r in sorted(info.items()):
        # id, name, color, rare, icon, psyche, type1, value1, size1, type2, value2, size2, description
        icon = int(r[4] or 0)
        fullpic = 'assets/images/knight/%d.png' % icon if os.path.exists(
            os.path.join(ASSETS, 'images', 'knight', '%d.png' % icon)) else ''
        iconpic = 'assets/icon/knight/%d.png' % icon if os.path.exists(
            os.path.join(ASSETS, 'icon', 'knight', '%d.png' % icon)) else ''
        cards[cid] = {
            'id': cid, 'n': r[1], 'c': int(r[2] or 0), 'r': int(r[3] or 0),
            'icon': icon, 'i': iconpic, 'p': fullpic, 'd': r[12] if len(r) > 12 else ''
        }

    teams = []
    chapters = {}
    for tid, r in sorted(team.items()):
        # id, name, page, card1..card5, attr_type, value
        cards_ids = [int(r[k] or 0) for k in range(3, 8) if int(r[k] or 0) > 0]
        page = int(r[2] or 1)
        chapters[page] = chapters.get(page, 0) + 1
        teams.append({
            'id': tid, 'n': r[1], 'page': page, 'cards': cards_ids,
            'attr': int(r[8] or 0), 'value': int(r[9] or 0)
        })

    out = {
        'cards': cards,
        'teams': teams,
        'chapters': [{'page': p, 'count': chapters.get(p, 0),
                      'title': 'assets/newui/text/system/txt_sys_title_knightcard_hoodbook%02d.png' % p}
                     for p in sorted(chapters)]
    }
    dst = os.path.join(ROOT, 'data', 'knight-card-handbook.js')
    with open(dst, 'w', encoding='utf-8') as f:
        f.write('/* 原版 knight_card_info / knight_cardteam_info 配置表自动生成 */\n')
        f.write('window.KNIGHT_CARD_HANDBOOK = ')
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('cards=%d teams=%d chapters=%d fullpic=%d -> %s' % (
        len(cards), len(teams), len(out['chapters']),
        sum(1 for c in cards.values() if c['p']), dst))


if __name__ == '__main__':
    main()
