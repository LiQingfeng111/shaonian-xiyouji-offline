#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成 TODO/reference/index.html：把模拟器实机、原版 CSB 布局、当前 Web 截图按界面分类索引。"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TODO = ROOT / 'TODO'
OUT = TODO / 'reference' / 'index.html'
OUT.parent.mkdir(parents=True, exist_ok=True)

GROUPS = [
    ('01-login', '01 · 登录 / 健康忠告'),
    ('02-create-role', '02 · 创角'),
    ('03-main-city', '03 · 主城'),
    ('04-heroes', '04 · 神将 / 养成'),
    ('05-chapters', '05 · 主线副本'),
    ('06-handbook', '06 · 三界图鉴'),
    ('07-battle', '07 · 战斗'),
    ('08-emulator-parity', '08 · 模拟器实机 / 逐屏审计'),
    ('09-entrance-mapping', '09 · 玩法入口 / 原版 Cell'),
]

def kind(name):
    if name.startswith('original-emulator-') or name.startswith('emulator-'):
        return 'emulator', '实机'
    if name.startswith(('original-csb-', 'csb-', 'original-presentation-')):
        return 'original', '原版'
    return 'current', '当前'

def section_html():
    parts = []
    for folder, title in GROUPS:
        d = TODO / folder / 'screenshots'
        if not d.exists():
            continue
        files = sorted(d.glob('*.png'))
        if not files:
            continue
        by_kind = {'emulator': [], 'original': [], 'current': []}
        for f in files:
            k, _ = kind(f.name)
            by_kind[k].append(f)
        cards = []
        for k, label in [('emulator', '模拟器实机'), ('original', '原版 CSB / 取证'), ('current', '当前网页实现')]:
            if not by_kind[k]:
                continue
            cards.append(f'<h3 class="k-{k}">{label} <span>{len(by_kind[k])}</span></h3><div class="grid">')
            for f in by_kind[k]:
                rel = f.relative_to(ROOT).as_posix()
                cards.append(
                    f'<a class="card" href="../{rel}" target="_blank" title="{html.escape(f.name)}">'
                    f'<img loading="lazy" src="../{rel}" alt="{html.escape(f.name)}">'
                    f'<b>{html.escape(f.name)}</b></a>'
                )
            cards.append('</div>')
        parts.append(f'<section id="{folder}"><h2>{title}</h2>{"".join(cards)}</section>')
    return '\n'.join(parts)

report_path = TODO / 'visual-audit-report.json'
summary = ''
if report_path.exists():
    rep = json.loads(report_path.read_text(encoding='utf-8'))
    counts = {k: len(v) for k, v in rep['scenes'].items()}
    summary = f'<p class="summary">视觉审计问题总数 <b>{rep["total"]}</b> · ' + \
        ' · '.join(f'{k}={v}' for k, v in counts.items()) + '</p>'

page = f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>逐屏对照索引 · 少年西游记 8.8.01</title>
<style>
body{{margin:0;background:#121018;color:#f2e6cc;font:14px/1.6 'Microsoft YaHei',sans-serif}}
header{{position:sticky;top:0;z-index:10;background:#1c1726;border-bottom:1px solid #7c5c30;padding:14px 24px}}
h1{{margin:0;font-size:22px;color:#ffd98a}} h2{{margin:24px 0 10px;font-size:18px;color:#ffe2a0;border-left:4px solid #c79a4b;padding-left:10px}}
h3{{margin:14px 0 6px;font-size:13px;color:#b8d8ff}} h3 span{{opacity:.6}}
.k-emulator{{color:#ff9d8a}} .k-original{{color:#9fe0a8}} .k-current{{color:#ffd98a}}
nav{{margin-top:8px;display:flex;flex-wrap:wrap;gap:8px}} nav a{{color:#e8c989;text-decoration:none;font-size:12px;border:1px solid #6b4f2c;border-radius:4px;padding:2px 8px}}
nav a:hover{{background:#3b2b1a}} main{{padding:0 24px 60px}}
.summary{{font-size:12px;color:#c8b48e;background:#241d2c;border:1px solid #5c4529;border-radius:6px;padding:8px 12px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}}
.card{{display:block;background:#1d1824;border:1px solid #4a3a28;border-radius:6px;padding:6px;color:#e8d9b8;text-decoration:none}}
.card:hover{{border-color:#d7a85c;transform:translateY(-1px)}}
.card img{{display:block;width:100%;height:210px;object-fit:contain;background:#0b0910;border-radius:3px}}
.card b{{display:block;margin-top:4px;font-size:10px;word-break:break-all;font-weight:normal}}
</style>
</head>
<body>
<header>
  <h1>逐屏对照索引 · 少年西游记 8.8.01</h1>
  {summary}
  <nav>{''.join(f'<a href="#{f}">{t}</a>' for f, t in GROUPS)}</nav>
</header>
<main>
{section_html()}
</main>
</body>
</html>
'''
OUT.write_text(page, encoding='utf-8')
print('WROTE', OUT)
