"""从官方热更解包目录同步 UI Spine 到 assets/spine/（L1 可重建资源）。

用法:
  python tools/sync_hotfix_spine.py [patch_extracted_spine_dir]
默认源: E:/桌面/少年西游记/rea_work/patch_extracted/spine
原始来源: 官方 patch.was（见 artifacts-manifest.md），用 node tools/extract_patch_was.js 解包。
"""
import os, shutil, sys, hashlib

DEFAULT = r'E:/桌面/少年西游记/rea_work/patch_extracted/spine'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, 'assets', 'spine')

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
    if not os.path.isdir(src):
        raise SystemExit('热更 Spine 解包目录不存在: ' + src + '\n请先解包官方 patch.was')
    os.makedirs(DST, exist_ok=True)
    n = size = 0
    for d, _, fs in os.walk(src):
        for f in fs:
            a = os.path.join(d, f)
            b = os.path.join(DST, os.path.relpath(a, src))
            os.makedirs(os.path.dirname(b), exist_ok=True)
            if not (os.path.exists(b) and os.path.getsize(b) == os.path.getsize(a)):
                shutil.copy2(a, b)
            n += 1
            size += os.path.getsize(a)
    print('SYNC hotfix spine files=%d bytes=%d dst=%s' % (n, size, DST))

if __name__ == '__main__':
    main()
