#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从原版 app/cfg 抽取任务 / 商城 / 首充 / VIP 配置 → data/task-shop-configs.js"""
import ast
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CFG_DIR = os.path.join(os.path.dirname(ROOT), 'rea_work', 'extracted', 'app', 'cfg')


def parse(name):
    p = os.path.join(CFG_DIR, name + '.luac')
    text = open(p, encoding='utf-8', errors='replace').read()
    fields = re.findall(r'^record_\w+\.(\w+)\s*=', text, re.M)
    m = re.search(r'_data\s*=\s*\{(.*?)\n\s*\}', text, re.S)
    if not m:
        raise RuntimeError('no _data in ' + name)
    out = []
    for line in m.group(1).splitlines():
        lm = re.match(r'\s*\[\d+\]\s*=\s*(\{.*\})\s*,?\s*$', line)
        if not lm:
            continue
        try:
            vals = ast.literal_eval('[' + lm.group(1)[1:-1].rstrip().rstrip(',') + ']')
        except Exception:
            continue
        out.append(dict(zip(fields, vals)))
    return out


def num(v, d=0):
    try:
        if v is None or v == '':
            return d
        return int(float(str(v).strip()))
    except Exception:
        return d


def rewards(r, prefix='reward_', count=4):
    return [[num(r.get(prefix + 'type' + str(i))), num(r.get(prefix + 'value' + str(i))),
             num(r.get(prefix + 'size' + str(i)))]
            for i in range(1, count + 1) if num(r.get(prefix + 'type' + str(i))) and num(r.get(prefix + 'size' + str(i)))]


def main():
    daily_rows = parse('daily_reward_info')
    ach_rows = parse('achievement_info')
    recharge_rows = parse('recharge_info')
    first_rows = parse('first_recharge_info')
    fixed_rows = parse('shop_fixed_info')
    shop_rows = parse('shop_info')
    vip_rows = parse('vip_level_info')
    func_level_rows = parse('function_level_info')

    # system_type=1 日常任务（require_type=101 为活跃积分宝箱，单列）
    daily = []
    boxes = []
    for r in daily_rows:
        st = num(r.get('system_type'))
        rt = num(r.get('require_type'))
        if st != 1:
            continue
        rw = rewards(r)
        if rt == 101:
            boxes.append([num(r.get('id')), num(r.get('require_value')), r.get('name') or '', rw])
        elif num(r.get('active_points')) > 0 or num(r.get('active_exp')) > 0:
            daily.append([num(r.get('id')), r.get('name') or '', r.get('description') or '',
                          num(r.get('function_id')), rt, num(r.get('require_value')),
                          num(r.get('level_min')), num(r.get('level_max')),
                          num(r.get('active_exp')), num(r.get('active_points')),
                          num(r.get('order')), r.get('icon') or '', num(r.get('color')), rw])
    daily.sort(key=lambda x: (x[10], x[0]))
    boxes.sort(key=lambda x: x[1])

    achievement = []
    for r in ach_rows:
        achievement.append([num(r.get('id')), num(r.get('function_id')), r.get('name') or '',
                            num(r.get('show_area')), num(r.get('pre_id')),
                            num(r.get('requirement_id')), num(r.get('order')),
                            r.get('icon') or '', num(r.get('color')), rewards(r)])

    recharge = []
    for r in recharge_rows:
        if num(r.get('base_gold')) <= 0:
            continue
        recharge.append([num(r.get('id')), r.get('name') or '', str(r.get('price') or ''),
                         num(r.get('base_gold')), num(r.get('first_reward_gold')),
                         num(r.get('normal_reward_gold')), num(r.get('vip_exp')),
                         num(r.get('card_type')), num(r.get('last_day')), num(r.get('day_gold')),
                         rewards(r)])

    first_recharge = [[num(r.get('id')), rewards(r, 'award_', 4)] for r in first_rows]

    shop_fixed = []
    for r in fixed_rows:
        if str(r.get('is_true')) != '1':
            continue
        shop_fixed.append([num(r.get('id')), num(r.get('shop_id')), num(r.get('tab')),
                           num(r.get('type')), num(r.get('value')), num(r.get('size')),
                           num(r.get('cost_price')), num(r.get('pre_price')),
                           num(r.get('price_type')), num(r.get('price_value')), num(r.get('price')),
                           num(r.get('level_min')), num(r.get('level_max')),
                           [[num(r.get('extra_type' + str(i))), num(r.get('extra_value' + str(i))),
                             num(r.get('extra_size' + str(i)))]
                            for i in range(1, 4) if num(r.get('extra_type' + str(i)))]])

    shop_info = [[num(r.get('shop_id')), r.get('shop_name') or '', num(r.get('shop_type')),
                  num(r.get('auto_refresh_time')), r.get('refresh_time1') or '',
                  num(r.get('refresh_mask')), num(r.get('refresh_cost_type1')),
                  num(r.get('refresh_cost_value1')), num(r.get('refresh_cost_type2')),
                  num(r.get('refresh_cost_value2')), num(r.get('function_id'))]
                 for r in shop_rows]

    vip = [[num(r.get('level')), num(r.get('low_value')), str(r.get('function_direction') or '')]
           for r in vip_rows]
    func_level = {str(num(r.get('id'))): num(r.get('level')) for r in func_level_rows if r.get('id')}

    out = {'daily': daily, 'boxes': boxes, 'achievement': achievement, 'recharge': recharge,
           'firstRecharge': first_recharge, 'shopFixed': shop_fixed, 'shopInfo': shop_info,
           'vip': vip, 'funcLevel': func_level}
    dst = os.path.join(ROOT, 'data', 'task-shop-configs.js')
    txt = '// 由 tools/gen_task_shop_configs.py 从原版 app/cfg 自动生成（勿手改）\n' \
          'window.TASK_SHOP_CONFIGS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(dst, 'w', encoding='utf-8').write(txt)
    print('daily', len(daily), 'boxes', len(boxes), 'achievement', len(achievement),
          'recharge', len(recharge), 'firstRecharge', len(first_recharge),
          'shopFixed', len(shop_fixed), 'shopInfo', len(shop_info), 'vip', len(vip),
          'bytes', len(txt.encode('utf-8')))
    print('daily sample', daily[0])
    print('box sample', boxes[0])
    print('recharge sample', recharge[0])
    print('shopFixed sample', shop_fixed[0])


if __name__ == '__main__':
    main()
