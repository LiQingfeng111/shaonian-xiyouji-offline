#!/usr/bin/env python3
"""同步原版明文 Lua 入仓（P1/P2）。
默认按依赖闭包同步；`--all` 同步解包目录全部明文 Lua（约 60MB），
避免运行时按需 require 时因闭包遗漏出现模块不存在。
"""
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r'E:/桌面/少年西游记/rea_work/extracted'
DST = os.path.join(ROOT, 'src_lua')
DEPS = os.path.join(ROOT, '.local/lua_deps.json')


def sync_one(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if not os.path.isfile(dst) or os.path.getsize(dst) != os.path.getsize(src):
        shutil.copyfile(src, dst)
        return 1
    return 0


def sync_all():
    n = 0
    total = 0
    for root, _, files in os.walk(SRC):
        for fn in files:
            if not fn.endswith('.luac'):
                continue
            total += 1
            src = os.path.join(root, fn)
            dst = os.path.join(DST, os.path.relpath(src, SRC))
            n += sync_one(src, dst)
    print(f'ALL synced={n} total={total}')
    return 0


def main():
    if '--all' in sys.argv:
        return sync_all()
    with open(DEPS, encoding='utf-8') as f:
        modules = json.load(f)
    n = 0
    missing = []
    for mod in modules:
        rel = mod.replace('.', '/') + '.luac'
        src = os.path.join(SRC, rel)
        dst = os.path.join(DST, rel)
        # 解包目录将原版 src/ 前缀平铺到根，与 runtime 的 loader 映射保持一致
        if not os.path.isfile(src) and rel.startswith('src/'):
            rel = rel[4:]
            src = os.path.join(SRC, rel)
            dst = os.path.join(DST, rel)
        if not os.path.isfile(src):
            missing.append(mod)
            continue
        n += sync_one(src, dst)
    print(f'synced={n} total={len(modules)} missing={len(missing)}')
    if missing:
        print('missing sample', missing[:10])
    return 0 if not missing else 1


if __name__ == '__main__':
    raise SystemExit(main())
