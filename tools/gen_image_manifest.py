#!/usr/bin/env python3
"""生成原版图片尺寸清单（PNG/JPEG/mask 封装头），供 ccui.ImageView/Button:getContentSize 精确桥接。"""
import json
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')
OUT = os.path.join(ROOT, 'data', 'image-size-manifest.js')


def png_size(b):
    if len(b) < 24 or b[:8] != b'\x89PNG\r\n\x1a\n':
        return None
    return struct.unpack('>II', b[16:24])


def jpg_size(b):
    if len(b) < 4 or b[:2] != b'\xff\xd8':
        return None
    i = 2
    while i + 9 < len(b):
        if b[i] != 0xFF:
            i += 1
            continue
        marker = b[i + 1]
        if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        ln = struct.unpack('>H', b[i + 2:i + 4])[0]
        if ln < 2 or i + 2 + ln > len(b):
            return None
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                      0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h, w = struct.unpack('>HH', b[i + 5:i + 9])
            return (w, h)
        i += 2 + ln
    return None


def size_of(path):
    with open(path, 'rb') as f:
        b = f.read(131072)
    if b[:4] == b'mask' and len(b) > 12:
        b = b[12:]
    return png_size(b) or jpg_size(b)


def main():
    manifest = {}
    for root, _, files in os.walk(ASSETS):
        for fn in files:
            if not fn.lower().endswith(('.png', '.jpg', '.jpeg')):
                continue
            p = os.path.join(root, fn)
            rel = os.path.relpath(p, ROOT).replace('\\', '/')
            try:
                sz = size_of(p)
            except OSError:
                continue
            if sz and sz[0] > 0 and sz[1] > 0:
                manifest[rel] = list(sz)
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('window.IMAGE_SIZE_MANIFEST = ')
        json.dump(manifest, f, separators=(',', ':'), ensure_ascii=False)
        f.write(';\n')
    print('IMAGE SIZE MANIFEST', len(manifest), '->', OUT)


if __name__ == '__main__':
    main()
