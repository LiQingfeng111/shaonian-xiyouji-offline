#!/usr/bin/env python3
"""按需同步原版明文 Lua 入仓（P1）。
依赖清单由 `node tools/lua_probe.js --scan` 从完整启动链 + 369 入口场景 +
主城构造的真实 require 闭包导出到 .local/lua_deps.json。
只同步真正被原版代码加载的模块，不整包塞入 128MB 源码。
"""
import json
import os
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r'E:/桌面/少年西游记/rea_work/extracted'
DST = os.path.join(ROOT, 'src_lua')
DEPS = os.path.join(ROOT, '.local/lua_deps.json')


def main():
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
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if not os.path.isfile(dst) or os.path.getsize(dst) != os.path.getsize(src):
            shutil.copyfile(src, dst)
            n += 1
    print(f'synced={n} total={len(modules)} missing={len(missing)}')
    if missing:
        print('missing sample', missing[:10])
    return 0 if not missing else 1


if __name__ == '__main__':
    raise SystemExit(main())
