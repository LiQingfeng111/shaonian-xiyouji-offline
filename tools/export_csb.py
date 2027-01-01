# -*- coding: utf-8 -*-
"""批量解析全部 .csb 为紧凑 JSON，供单机版原版布局渲染使用。"""
import os, sys, json, time, math
sys.path.insert(0, os.path.dirname(__file__))
import csb_parser as cp

SRC = r'E:/桌面/少年西游记/rea_work/extracted/csb'
# 官方热更包解包的 43 个 CSB 覆盖基础包同名文件（如 TeamMainLayer 新增破虚/凝道按钮）
HOTFIX = r'E:/桌面/少年西游记/rea_work/patch_extracted/csb'
OUT = r'E:/桌面/少年西游记/少年西游记-单机版/csb_json'

def prune(o):
    # 只裁剪空容器/空串/None：CSB 里 visible=false、alpha=0、scale=0 这类值
    # 是相对 flatbuffer 默认值的“非默认值”，丢掉会让运行时错用默认（例如隐藏节点被显示）。
    if isinstance(o, float) and not math.isfinite(o):
        return None
    if isinstance(o, dict):
        return {k: prune(v) for k, v in o.items()
                if v is not None and v != '' and v != {} and v != [] and k not in ('_off',)}
    if isinstance(o, list):
        return [prune(v) for v in o]
    return o

def main():
    t0 = time.time()
    files, ok, fail = 0, 0, 0
    errs = []
    sources = {}
    for dp, _, fns in os.walk(SRC):
        for fn in fns:
            if fn.endswith('.csb'):
                sources[os.path.relpath(os.path.join(dp, fn), SRC)] = os.path.join(dp, fn)
    if os.path.isdir(HOTFIX):
        for dp, _, fns in os.walk(HOTFIX):
            for fn in fns:
                if fn.endswith('.csb'):
                    rel = os.path.relpath(os.path.join(dp, fn), HOTFIX)
                    sources[rel] = os.path.join(dp, fn)
    for rel in sorted(sources):
        src = sources[rel]
        files += 1
        dst = os.path.join(OUT, os.path.splitext(rel)[0] + '.json')
        try:
            d = cp.parse_csb(src)
            if not d or 'nodes' not in d:
                raise ValueError('no nodeTree')
            doc = {'v': d.get('version'), 't': d.get('textures'), 'tp': d.get('texturePngs'), 'n': prune(d['nodes'])}
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, 'w', encoding='utf-8') as f:
                json.dump(doc, f, ensure_ascii=False, separators=(',', ':'))
            ok += 1
        except Exception as e:
            fail += 1
            if len(errs) < 15:
                errs.append((rel, str(e)))
    print('files', files, 'ok', ok, 'fail', fail, 'sec', round(time.time() - t0, 1))
    for e in errs:
        print('  ERR', e)

if __name__ == '__main__':
    main()
