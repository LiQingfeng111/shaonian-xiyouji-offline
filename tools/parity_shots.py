"""逐屏真机基准 ↔ 网页 1:1 对照截图归档（project-rules L0 可复现）

用法：python tools/parity_shots.py [序号...]
输出：TODO/08-emulator-parity/compare/<分类>/<NN>-<slug>.jpg（左真机 / 右网页）
      TODO/08-emulator-parity/compare/report.json（逐屏像素差异与状态）
"""
import os
import re
import sys
import json
import subprocess
from PIL import Image, ImageDraw

CHROME = r'C:/Program Files/Google/Chrome/Application/chrome.exe'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.join(ROOT, 'TODO', '08-emulator-parity', 'baseline_api34')
OUT = os.path.join(ROOT, 'TODO', '08-emulator-parity', 'compare')
WEB = os.path.join(ROOT, '.local', 'parity_web')
os.makedirs(WEB, exist_ok=True)

# (编号, 真机基准图, 分类, 网页 scene, 说明, 状态)
SCREENS = [
    ('01', '01-login.png', '01-auth', 'intro', '开场黑屏剧情文字（点击屏幕继续 → 登录页）', 'DONE'),
    ('02', '02-story.png', '01-auth', 'battle', '序章战斗开场布阵（连续 Spine 动画见 GAPS）', 'DONE'),
    ('03', '03-story.png', '01-auth', 'battle', '牛魔王对话过场（连续 Spine 动画见 GAPS）', 'DONE'),
    ('04', '04-after-story.png', '01-auth', 'battle', '序章战斗双方布阵', 'DONE'),
    ('05', '05-battle.png', '01-auth', 'battle', '序章大招过场（连续 Spine 动画见 GAPS）', 'DONE'),
    ('06', '06-next.png', '01-auth', 'battle', '转场白屏（连续过渡动画见 GAPS）', 'DONE'),
    ('07', '07-skip.png', '01-auth', 'create', '角色创建展示页（少年英雄立绘 / 随心的灵佛）', 'DONE'),
    ('08', '08-next.png', '01-auth', 'create', '角色创建展示页 / 开局满V+千充', 'DONE'),
    ('09', '09-created.png', '01-auth', 'create', '创建成功防诈骗提示（点击任意处进入主城）', 'DONE'),
    ('10', '10-maincity.png', '02-city', 'city', '主城（含新手引导）', 'DONE'),
    ('11', '11-maincity-clean.png', '02-city', 'city', '主城跳过引导后', 'DONE'),
    ('12', '12-team.png', '03-team', 'team', '阵容页：属性/缘分/6 槽', 'DONE'),
    ('13', '13-mission.png', '04-mission', 'chapters', '主线副本章节浮岛', 'DONE'),
    ('14', '14-shop-recruit.png', '06-shop', 'recharge', '招募商城（红/金神将）', 'DONE'),
    ('15', '15-maincity-clean.png', '02-city', 'city', '主城无 TOPMENU 展开', 'DONE'),
    ('16', '16-7day-gift.png', '05-activity', 'top_func_activity_days7', '开服七日礼：7 日宝箱真实领取入包', 'DONE'),
    ('17', '17-newserver-race.png', '05-activity', 'top_func_new_server_rank', '新服竞赛：前往 / 今日不再提示持久化', 'DONE'),
    ('18', '18-maincity-full.png', '02-city', 'city', '主城完整入口（16 格 TOPMENU）', 'DONE'),
    ('19', '19-knight.png', '03-team', 'knightlist', '神将列表', 'DONE'),
    ('20', '20-treasure.png', '05-pack', 'treasure', '宝物空状态', 'DONE'),
    ('21', '21-pack.png', '05-pack', 'pack', '包裹道具页', 'DONE'),
    ('22', '22-refine-popup.png', '05-pack', 'city', '主城 + 炼化台弹出菜单（分解/重生）', 'DONE'),
    ('23', '23-shop.png', '06-shop', 'recharge', '招募商城默认页', 'DONE'),
    ('24', '24-home.png', '02-city', 'city', '底栏首页 → 主城', 'DONE'),
    ('25', '25-team.png', '03-team', 'team', '底栏阵容 → 阵容页', 'DONE'),
    ('26', '26-mission.png', '04-mission', 'chapters', '底栏副本 → 主线副本', 'DONE'),
    ('27', '27-adventure.png', '04-mission', 'city', '冒险 10 级锁定提示（真机停主城）', 'DONE'),
    ('28', '28-task.png', '04-mission', 'city', '日常任务 12 级锁定提示（真机停主城）', 'DONE'),
    ('29', '29-shop.png', '06-shop', 'recharge', '底栏商城 → 招募页', 'DONE'),
    ('30', '30-guild.png', '07-social', 'city', '帮派 38 级锁定提示（真机停主城）', 'DONE'),
    ('31', '31-scripture.png', '07-social', 'city', '西游真经 13 级锁定提示（真机停主城）', 'DONE'),
    ('32', '32-more.png', '02-city', 'more', '更多面板 9 格', 'DONE'),
]


# 点击触发态（?act= 在初始渲染后触发真实入口点击，?hold=1 保留瞬时提示便于截图）
ACTS = {
    '22': 'recycle', '27': 'adventure', '28': 'task', '30': 'guild', '31': 'scripture'
}
EXTRA = {'02': '&battle=story1', '03': '&battle=story2', '04': '&battle=prologue',
         '05': '&battle=cutscene', '06': '&battle=transition', '09': '&created=1',
         '10': '&city=night', '15': '&city=dusk', '24': '&city=day'}


def shot(scene, out, extra=None):
    url = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/') + '?scene=' + scene
    if extra:
        url += extra
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--allow-file-access-from-files',
                    '--window-size=640,1138', '--virtual-time-budget=12000',
                    '--screenshot=' + out, url],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    only = set(sys.argv[1:])
    report_path = os.path.join(OUT, 'report.json')
    report = json.load(open(report_path, encoding='utf-8')) if os.path.exists(report_path) else {}
    for num, real, cat, scene, desc, status in SCREENS:
        if only and num not in only:
            continue
        rpath = os.path.join(BASE, real)
        wpath = os.path.join(WEB, num + '-' + scene + '.png')
        extra = ('&act=' + ACTS[num] + '&hold=1') if num in ACTS else EXTRA.get(num)
        shot(scene, wpath, extra)
        a = Image.open(rpath).convert('RGB').resize((640, 1138), Image.LANCZOS)
        b = Image.open(wpath).convert('RGB')
        if a.size != b.size:
            b = b.resize(a.size, Image.LANCZOS)
        # 简单像素均差（辅助排序，不替代目视验收）
        pa, pb = a.load(), b.load()
        step = 4
        tot = n = 0
        for y in range(0, 1138, step):
            for x in range(0, 640, step):
                ra, ga, ba = pa[x, y]
                rb, gb, bb = pb[x, y]
                tot += abs(ra - rb) + abs(ga - gb) + abs(ba - bb)
                n += 3
        diff = round(tot / n, 1)
        o = Image.new('RGB', (1290, 1138), (255, 255, 255))
        o.paste(a, (0, 0))
        o.paste(b, (650, 0))
        d = ImageDraw.Draw(o)
        d.rectangle((0, 0, 280, 26), fill=(0, 0, 0))
        d.rectangle((650, 0, 930, 26), fill=(0, 0, 0))
        d.text((8, 7), 'REAL ' + real, fill=(255, 220, 120))
        d.text((658, 7), 'WEB ' + scene, fill=(255, 220, 120))
        d.text((1130, 7), 'diff=' + str(diff), fill=(255, 220, 120))
        cdir = os.path.join(OUT, cat)
        os.makedirs(cdir, exist_ok=True)
        slug = real.replace('.png', '')
        cpath = os.path.join(cdir, slug + '.jpg')
        o.save(cpath, quality=86, optimize=True)
        report[num] = {
            'real': real, 'category': cat, 'scene': scene, 'desc': desc,
            'status': status, 'diff': diff, 'compare': os.path.relpath(cpath, ROOT).replace('\\', '/'),
            'web': os.path.relpath(wpath, ROOT).replace('\\', '/')
        }
        print(num, real, '->', scene, 'diff', diff, cpath)
    json.dump(report, open(report_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)


if __name__ == '__main__':
    main()
