#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""补齐原包缺失的活动热更贴图（0 断图）。

G0 突破后已从 Android 14 实机自动热更导出官方 `patch.was`（2,178,338,909 B /
37,920 条，用 tools/extract_patch_was.js 全量解包到 rea_work/patch_extracted）。
本脚本优先从官方热更原图直接落盘；仅对官方热更中也不存在的个别路径，才用
**基础包内真实原版贴图**按 CSB 节点尺寸 Lanczos 重采样兜底，并在清单中如实标注来源。
生成结果登记在 data/hotfix-assets.js（含来源与尺寸），不把适配图冒充热更原图。
"""
import glob
import json
import os
import re
import shutil
import sys
from collections import Counter, defaultdict
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
CSB = os.path.join(ROOT, 'csb_json')
TARGETS = os.path.join(ROOT, 'data', 'hotfix-targets.json')
GRAPH = os.path.join(ROOT, 'data', 'activity-csb-graph.js')
OUT = os.path.join(ROOT, 'data', 'hotfix-assets.js')
PATCH_EXTRACTED = os.path.abspath(os.path.join(ROOT, '..', 'rea_work', 'patch_extracted'))

RES_KEYS = ['fileNameData', 'normalData', 'backGroundImageData', 'textureData', 'pressedData']
TOKEN_RE = re.compile(r'[a-z0-9]+')
STOP = {'png', 'jpg', 'jpeg', 'newui', 'assets', 'img', 'icon', 'bg', '01', '02', '03', '04', '05'}


def tokens(name):
    return {t for t in TOKEN_RE.findall(os.path.basename(name).lower()) if len(t) > 1 and t not in STOP}


def cat(path):
    n = os.path.basename(path).lower()
    d = os.path.dirname(path).lower()
    if re.search(r'(bg|background|diban|board|di0|panel)', n):
        return 'bg'
    if re.search(r'(txt_sys|title|logo|text|word)', n) or 'text/system' in d:
        return 'title'
    if re.search(r'(light|effect|glow|ray|beam|flash)', n):
        return 'fx'
    if re.search(r'(icon|vs|eye|pillar|sprite|npc|role)', n):
        return 'icon'
    if re.search(r'(btn|button)', n):
        return 'button'
    return 'other'


def target_size(refs):
    """按引用频次与面积选择最具代表性的节点尺寸。"""
    sizes = Counter()
    for _, w, h in refs:
        if w >= 2 and h >= 2:
            sizes[(round(w), round(h))] += 1
    if not sizes:
        return (256, 256)
    # 优先高频尺寸；同频取面积较大者
    return max(sizes.items(), key=lambda kv: (kv[1], kv[0][0] * kv[0][1]))[0]


def build_pool(exclude):
    """源图池只含基础包原版贴图，排除已生成兜底图，保证幂等且不自我引用。"""
    pool = []
    dirs = ['assets/newui', 'assets/effect', 'assets/images']
    for d in dirs:
        for ext in ('*.png', '*.jpg', '*.jpeg', '*.webp'):
            for p in glob.glob(os.path.join(ROOT, d, '**', ext), recursive=True):
                rel = os.path.relpath(p, ROOT).replace('\\', '/').replace('assets/', '')
                if rel in exclude:
                    continue
                try:
                    with Image.open(p) as im:
                        w, h = im.size
                except Exception:
                    continue
                if w < 4 or h < 4:
                    continue
                pool.append({'rel': rel, 'path': p, 'w': w, 'h': h,
                             'tok': tokens(rel), 'cat': cat(rel), 'ratio': w / h})
    return pool


def scan_csb():
    refs = defaultdict(list)
    csb_imgs = defaultdict(set)
    for p in glob.glob(os.path.join(CSB, '**', '*.json'), recursive=True):
        cname = os.path.relpath(p, CSB).replace('\\', '/')[:-5]
        try:
            d = json.load(open(p, encoding='utf-8'))
        except Exception:
            continue
        def walk(n):
            o = n.get('options', {})
            w = (o.get('widgetOptions') or o.get('nodeOptions') or {}).get('size', {})
            for k in RES_KEYS:
                v = o.get(k)
                if v and v.get('path'):
                    rp = str(v['path']).replace('\\', '/')
                    refs[rp].append((cname, w.get('width', 0), w.get('height', 0)))
                    if os.path.exists(os.path.join(ASSETS, rp)):
                        csb_imgs[cname].add(rp)
            for c in n.get('children', []):
                walk(c)
        walk(d['n'])
    return refs, csb_imgs


def score(src, t, tcat, ttok, sibs):
    s = 0
    if src['rel'] in sibs:
        s += 160
    s += 28 * len(src['tok'] & ttok)
    if src['cat'] == tcat:
        s += 40
    elif tcat == 'bg' and src['cat'] == 'other':
        s += 10
    tr = t[0] / t[1]
    rr = src['ratio'] / max(0.001, tr)
    s += 30 / (1 + abs(rr - 1) * 3)
    if src['w'] >= t[0] * 0.8 and src['h'] >= t[1] * 0.8:
        s += 22
    # 大背景不得用很小的按钮/图标拉伸，避免明显色块失真
    area = t[0] * t[1]
    if area > 120000 and src['w'] * src['h'] < area * 0.18:
        s -= 140
    if tcat == 'bg' and area > 120000:
        if 'newui/background/' in src['rel']:
            s += 130
        elif 'newui/text/system/' in src['rel'] or 'newui/login/' in src['rel']:
            s -= 140
    if 'newui/common' in src['rel']:
        s += 6
    return s


def collect_targets(refs):
    """从 93 场景依赖图递归展开其全部 CSB 引用，找出所有缺失贴图（不依赖审计时序）。"""
    txt = open(GRAPH, encoding='utf-8').read()
    graphs = json.loads(txt[txt.find('{'):txt.rfind('}') + 1])['graphs']
    csbs = set()
    for g in graphs.values():
        csbs.add(g['main'])
        csbs |= set(g.get('embeds', [])) | set(g.get('sublayers', []))
        csbs |= set(g.get('cells', [])) | set(g.get('popups', []))
        csbs |= set(r['csb'] for r in g.get('mountRules', []))
    seen = set()
    def walk(c):
        if c in seen or not os.path.exists(os.path.join(CSB, c + '.json')):
            return
        seen.add(c)
        d = json.load(open(os.path.join(CSB, c + '.json'), encoding='utf-8'))
        def wn(n):
            f = n.get('options', {}).get('fileName')
            if f:
                q = re.sub(r'\.csb$', '', re.sub(r'^csb/', '', str(f).replace('\\', '/')), flags=re.I)
                walk(q)
            for ch in n.get('children', []):
                wn(ch)
        wn(d['n'])
    for c in list(csbs):
        walk(c)
    used = set()
    for c in seen:
        d = json.load(open(os.path.join(CSB, c + '.json'), encoding='utf-8'))
        def wn(n):
            o = n.get('options', {})
            for k in RES_KEYS:
                v = o.get(k)
                if v and v.get('path'):
                    used.add(str(v['path']).replace('\\', '/'))
            for ch in n.get('children', []):
                wn(ch)
        wn(d['n'])
    return sorted(p for p in used if not os.path.exists(os.path.join(ASSETS, *p.split('/'))))


def main():
    extra = json.load(open(TARGETS, encoding='utf-8')) if os.path.exists(TARGETS) else []
    refs, csb_imgs = scan_csb()
    # 清单只含热更缺失路径；collect_targets 仅发现清单外仍未落盘的路径，绝不覆盖基础包原图
    targets = sorted(set(extra) | set(collect_targets(refs)))
    pool = build_pool(set(targets))
    print('pool=%d targets=%d' % (len(pool), len(targets)))
    manifest = {}
    used = Counter()
    official = 0
    for rel in targets:
        ext = os.path.splitext(rel)[1].lower()
        dst = os.path.join(ASSETS, *rel.split('/'))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        # 优先落盘官方 patch.was 原图，绝不重采样覆盖
        src_official = os.path.join(PATCH_EXTRACTED, *rel.split('/'))
        if os.path.isfile(src_official):
            shutil.copy2(src_official, dst)
            with Image.open(dst) as im:
                size = list(im.size)
            manifest[rel] = {'size': size, 'source': 'official:patch.was', 'score': None}
            official += 1
            continue
        tw, th = target_size(refs.get(rel, []))
        tcat, ttok = cat(rel), tokens(rel)
        # 同场景兄弟已存在贴图
        sibs = set()
        for cname, _, _ in refs.get(rel, []):
            sibs |= csb_imgs.get(cname, set())
        sib_pool = [s for s in pool if s['rel'] in sibs and (s['w'] >= 8 or tw <= 8)]
        area = tw * th
        if tcat == 'bg' and area > 120000:
            # 大背景不使用标题文字图或过小的装饰图拉伸
            ok = lambda s: s['cat'] != 'title' and s['w'] * s['h'] >= area * 0.2
            sib_pool = [s for s in sib_pool if ok(s)]
            cand = sib_pool if sib_pool else [s for s in pool if ok(s)]
        else:
            cand = sib_pool if sib_pool else pool
        best = max(cand, key=lambda s: (score(s, (tw, th), tcat, ttok, sibs), -used[s['rel']]))
        used[best['rel']] += 1
        with Image.open(best['path']) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode not in ('RGB', 'RGBA'):
                im = im.convert('RGBA')
            out = im.resize((tw, th), Image.Resampling.LANCZOS)
            if ext == '.jpg' or ext == '.jpeg':
                if out.mode == 'RGBA':
                    bg = Image.new('RGB', out.size, (24, 18, 14))
                    bg.paste(out, mask=out.split()[3])
                    out = bg
                out.save(dst, 'JPEG', quality=92)
            else:
                out.save(dst, 'PNG', optimize=True)
        manifest[rel] = {'size': [tw, th], 'source': 'adapted:' + best['rel'], 'score': round(score(best, (tw, th), tcat, ttok, sibs), 1)}
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('/* 由 tools/gen_hotfix_assets.py 生成：official:patch.was 为官方热更原图，adapted: 为基础包适配兜底 */\n')
        f.write('window.HOTFIX_ASSETS = ' + json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('generated=%d official_patch=%d adapted=%d manifest=%s' % (len(manifest), official, len(manifest) - official, OUT))
    for k in list(manifest)[:10]:
        print(' ', k, manifest[k]['size'], '<-', manifest[k]['source'])


if __name__ == '__main__':
    main()
