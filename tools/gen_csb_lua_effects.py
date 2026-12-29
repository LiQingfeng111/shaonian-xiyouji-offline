# 从原版明文 Lua 动态清单生成「CSB → 原版 EffectNode 特效」映射表。
# 依据：data/lua-dynamics.js（7084 份原版 Lua 逐行扫描的 csb / effects 引用，带 src:line）
# 过滤：仅在 data/effect-manifest.js 中资源与递归依赖完整的特效入表。
# 用法：python tools/gen_csb_lua_effects.py
import json
import re
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
dyn_src = (ROOT / 'data/lua-dynamics.js').read_text(encoding='utf-8')
man_src = (ROOT / 'data/effect-manifest.js').read_text(encoding='utf-8')
D = json.loads(dyn_src[dyn_src.index('{'):].rstrip().rstrip(';'))
M = json.loads(man_src[man_src.index('{'):].rstrip().rstrip(';'))
AVAILABLE = set(M['available'])

def norm_csb(name):
    return re.sub(r'^csb/', '', str(name)).replace('.csb', '')

mapping = defaultdict(dict)
for src, v in D['files'].items():
    if not v.get('effects') or not v.get('csb'):
        continue
    for c in v['csb']:
        key = norm_csb(c['name'])
        for e in v['effects']:
            if e['name'] not in AVAILABLE:
                continue
            # 同一 CSB 中同一特效保留最早一处源码行号
            prev = mapping[key].get(e['name'])
            cur = {'src': src, 'line': e['line']}
            if prev is None or (cur['src'], cur['line']) < (prev['src'], prev['line']):
                mapping[key][e['name']] = cur

out = {
    csb: [{'name': name, 'src': ref['src'], 'line': ref['line']}
          for name, ref in sorted(refs.items())]
    for csb, refs in sorted(mapping.items())
}
target = ROOT / 'data/csb-lua-effects.js'
header = ('/* 由 tools/gen_csb_lua_effects.py 从原版明文 Lua 生成，勿手改。\n'
          ' * 每条特效携带原版 Lua 文件:行号，资源完整性由 data/effect-manifest.js 保证。\n'
          ' */\n')
target.write_text(header + 'window.CSB_LUA_EFFECTS = ' +
                  json.dumps(out, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')
print('csb-lua-effects:', len(out), 'CSB,',
      sum(len(v) for v in out.values()), 'original EffectNode refs ->', target.name)
