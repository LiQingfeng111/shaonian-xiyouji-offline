# -*- coding: utf-8 -*-
"""Cocos Studio 2.x .csb (FlatBuffers / CSParseBinary.fbs) 解析器。"""
import re, struct, json, os, sys

FBS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'CSParseBinary.fbs')

SCALARS = {
    'bool': ('?', 1), 'ubyte': ('B', 1), 'byte': ('b', 1),
    'short': ('h', 2), 'ushort': ('H', 2), 'int': ('i', 4), 'uint': ('I', 4),
    'long': ('q', 8), 'ulong': ('Q', 8), 'float': ('f', 4), 'double': ('d', 8),
}

def load_schema(path=FBS):
    text = open(path, encoding='utf-8').read()
    tables, structs = {}, {}
    cur_type, cur_name = None, None
    for raw in text.splitlines():
        line = raw.split('//', 1)[0].strip()
        m = re.match(r'^(table|struct)\s+(\w+)', line)
        if m:
            cur_type, cur_name = m.group(1), m.group(2)
            (tables if cur_type == 'table' else structs)[cur_name] = []
            continue
        if line == '}':
            cur_type = cur_name = None
            continue
        if cur_type and line.endswith(';'):
            line = line[:-1].strip()
            fm = re.match(r'^(\w+)\s*:\s*(\[?\w+\]?)(?:\s*=\s*[^;]+)?$', line)
            if fm:
                (tables if cur_type == 'table' else structs)[cur_name].append((fm.group(1), fm.group(2)))
    return tables, structs

TABLES, STRUCTS = load_schema()

CLASS_TO_OPTIONS = {
    'Node': 'WidgetOptions', 'SingleNode': 'SingleNodeOptions',
    'Sprite': 'SpriteOptions', 'ParticleSystem': 'ParticleSystemOptions',
    'GameMap': 'GameMapOptions', 'Button': 'ButtonOptions',
    'CheckBox': 'CheckBoxOptions', 'ImageView': 'ImageViewOptions',
    'TextAtlas': 'TextAtlasOptions', 'TextBMFont': 'TextBMFontOptions',
    'Text': 'TextOptions', 'TextField': 'TextFieldOptions',
    'LoadingBar': 'LoadingBarOptions', 'Slider': 'SliderOptions',
    'Panel': 'PanelOptions', 'Layout': 'PanelOptions',
    'ScrollView': 'ScrollViewOptions', 'PageView': 'PageViewOptions',
    'ListView': 'ListViewOptions', 'ProjectNode': 'ProjectNodeOptions',
    'Component': 'ComponentOptions', 'ComAudio': 'ComAudioOptions',
}

def u16(b, o): return struct.unpack_from('<H', b, o)[0]
def u32(b, o): return struct.unpack_from('<I', b, o)[0]
def i32(b, o): return struct.unpack_from('<i', b, o)[0]

def field_pos(b, tbl, idx):
    vtable = tbl - i32(b, tbl)
    vt_len = u16(b, vtable)
    slot = 4 + 2 * idx
    if slot >= vt_len:
        return None
    rel = u16(b, vtable + slot)
    return tbl + rel if rel else None

def read_struct(b, pos, sname):
    out, p = {}, pos
    for fname, ftype in STRUCTS[sname]:
        fmt, sz = SCALARS[ftype]
        out[fname] = struct.unpack_from('<' + fmt, b, p)[0]
        p += sz
    return out

def read_value(b, pos, ftype, data_type=None):
    if ftype.startswith('['):
        t = ftype[1:-1]
        vec = pos + u32(b, pos)
        n = u32(b, vec)
        base = vec + 4
        items = []
        stride = 4 if t in STRUCTS else 4
        for i in range(n):
            off = base + i * stride
            if t == 'string':
                s = off + u32(b, off)
                ln = u32(b, s)
                items.append(b[s + 4:s + 4 + ln].decode('utf-8', 'replace'))
            elif t in TABLES:
                items.append(read_table(b, off + u32(b, off), t))
            elif t in STRUCTS:
                items.append(read_struct(b, off, t))
            else:
                fmt, sz = SCALARS[t]
                items.append(struct.unpack_from('<' + fmt, b, off)[0])
        return items
    if ftype == 'string':
        s = pos + u32(b, pos)
        ln = u32(b, s)
        return b[s + 4:s + 4 + ln].decode('utf-8', 'replace')
    if ftype in TABLES:
        tn = data_type or ftype
        return read_table(b, pos + u32(b, pos), tn)
    if ftype in STRUCTS:
        return read_struct(b, pos, ftype)
    fmt, _ = SCALARS[ftype]
    return struct.unpack_from('<' + fmt, b, pos)[0]

def default_value(ftype):
    if ftype.startswith('['): return []
    if ftype == 'string': return ''
    if ftype in TABLES or ftype in STRUCTS: return None
    return False if ftype == 'bool' else 0

def read_table(b, tbl, tname, data_type=None):
    out = {}
    for idx, (fname, ftype) in enumerate(TABLES[tname]):
        pos = field_pos(b, tbl, idx)
        if pos is None:
            continue
        if tname == 'Options' and fname == 'data':
            out[fname] = {'_off': pos + u32(b, pos)}
            continue
        try:
            out[fname] = read_value(b, pos, ftype, data_type)
        except Exception:
            pass
    return out

def parse_csb(path):
    b = open(path, 'rb').read()
    if len(b) < 8:
        return None
    root = u32(b, 0)
    doc = read_table(b, root, 'CSParseBinary')
    if 'nodeTree' in doc:
        doc['nodes'] = build_node(b, doc['nodeTree'])
    return doc

def build_node(b, nt):
    cls = nt.get('classname', 'Node')
    opt_t = CLASS_TO_OPTIONS.get(cls)
    o = nt.get('options')
    opts = o.get('data') if isinstance(o, dict) else None
    if isinstance(opts, dict) and '_off' in opts and opt_t:
        opts = read_table(b, opts['_off'], opt_t)
    node = {'class': cls, 'options': clean(opts)}
    if nt.get('customClassName'):
        node['custom'] = nt['customClassName']
    if nt.get('children'):
        node['children'] = [build_node(b, c) for c in nt['children']]
    return node

def clean(x):
    if isinstance(x, dict):
        return {k: clean(v) for k, v in x.items() if k != '_off'}
    if isinstance(x, list):
        return [clean(v) for v in x]
    return x

# Patch read_table to record table offset for nested resolution
_orig_read_table = read_table
def read_table_with_off(b, tbl, tname, data_type=None):
    out = _orig_read_table(b, tbl, tname, data_type)
    if isinstance(out, dict):
        out['_off'] = tbl
    return out
read_table = read_table_with_off

if __name__ == '__main__':
    p = sys.argv[1] if len(sys.argv) > 1 else r'E:/桌面/少年西游记/rea_work/extracted/csb/knights/KnightsHandbookPanel.csb'
    d = parse_csb(p)
    out = {'version': d.get('version'), 'textures': d.get('textures'), 'texturePngs': d.get('texturePngs'), 'nodes': d.get('nodes')}
    print(json.dumps(out, ensure_ascii=False, indent=1)[:6000])
