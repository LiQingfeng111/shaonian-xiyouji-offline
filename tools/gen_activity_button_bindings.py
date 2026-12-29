# -*- coding: utf-8 -*-
"""从原版活动 Lua 提取「CSB 按钮节点 -> 原版回调 -> 行为类别」绑定表。

取证模式覆盖原版三种按钮绑定写法：
  1. UpdateButtonHelper.updateNormalButton/updateBigButton(node, {desc=..., callback=handler(self,self._onXxx)})
  2. self._csbNode:updateButton("Button_x", handler(self,self._onXxx))
  3. local btn = ...getSubNodeByName("Button_x"); btn:addClickEventListenerEx(function(sender) ... end)

输出 data/activity-button-bindings.js，供 activity-content.js 逐点接入真实行为。
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(ROOT, '..', 'rea_work', 'extracted', 'app')

# 原版回调名/上下文 -> 离线行为类别（按 ActionBehavior 内核分派）
ACTION_RULES = [
    ('draw10', r'open_ten|ten_draw|draw_ten|draw10|_onTen|batch_draw|lottery_ten|open_10'),
    ('draw1', r'open_one|one_draw|draw_one|draw1|_onOne|lottery|draw_card|onDraw|open_1'),
    ('refresh', r'refresh|Refresh|reset_shop|resetShop'),
    ('autobuy', r'auto|Auto|fast_buy|quick_buy'),
    ('buy', r'buy|Buy|purchase|Purchase|onPacketClicked|onBuyClick'),
    ('collect', r'collect|Collect|getAward|GetAward|claim|Claim|receive|Receive|onGetBtn|oneKey|OneKey|RunClick|award|Reward|Button_get'),
    ('task', r'task|Task|mission|Mission'),
    ('shop', r'shop|Shop|exchange|Exchange|redeem|Redeem|mall|Mall'),
    ('log', r'log|Log|record|Record|history|History'),
    ('preview', r'preview|Preview|award|Ticket'),
    ('help', r'help|Help|rule|Rule|tip|Tip|ticket|TicketNum'),
    ('recharge', r'recharge|Recharge|charge|Charge|vip|Vip'),
    ('battle', r'fight|Fight|battle|Battle|challenge|Challenge|start|Start'),
    ('guide', r'guider|Guider|goto|Goto|jump|Jump|enterEntranceByFuncId'),
    ('prev', r'left|Left|prev|Prev|last|Last'),
    ('next', r'right|Right|next|Next'),
    ('close', r'close|Close|back|Back|exit|Exit'),
]

VAR_RE = re.compile(r'local\s+([A-Za-z_]\w*)\s*=.*?getSubNodeByName\(\s*"([A-Za-z0-9_]+)"\s*\)')
UPDATE_VAR_RE = re.compile(r'(?:Update(?:Node)?Helper\.\w*Button\w*|updateButton)\(\s*([A-Za-z_]\w*)')
UPDATE_NAME_RE = re.compile(r'updateButton\(\s*"([A-Za-z0-9_]+)"\s*,\s*handler\(\s*self\s*,\s*self\.([A-Za-z0-9_]+)\s*\)')
CALLBACK_RE = re.compile(r'callback\s*=\s*handler\(\s*self\s*,\s*self\.([A-Za-z0-9_]+)\s*\)')
CLICK_VAR_RE = re.compile(r'([A-Za-z_]\w*):addClickEventListenerEx\s*\(')
DESC_RE = re.compile(r'desc\s*=\s*(?:G_lang\.get\(\s*)?"([^"]+)"')


def classify(cb, ctx=''):
    for act, pat in ACTION_RULES:
        if re.search(pat, cb):
            return act
    for act, pat in ACTION_RULES:
        if re.search(pat, ctx):
            return act
    return ''


def lua_path(scene):
    parts = scene.split('.')
    if len(parts) < 3 or parts[0] != 'app' or parts[1] != 'scenes':
        return None
    return os.path.join(APP, 'scenes', *parts[2:]) + '.luac'


def scan(path):
    """行级严格绑定：var -> node，紧随其后的 callback 才算该节点点击行为。"""
    if not path or not os.path.exists(path):
        return []
    lines = open(path, encoding='utf-8', errors='replace').read().splitlines()
    out = []
    var_map = {}
    cur_var = None
    for i, line in enumerate(lines):
        m = VAR_RE.search(line)
        if m:
            var_map[m.group(1)] = m.group(2)
            cur_var = m.group(1)
            continue
        m = UPDATE_NAME_RE.search(line)
        if m:
            out.append({'node': m.group(1), 'callback': m.group(2),
                        'action': classify(m.group(2)), 'desc': '', 'line': i + 1})
            continue
        m = UPDATE_VAR_RE.search(line)
        if m:
            cur_var = m.group(1)
            continue
        m = CALLBACK_RE.search(line)
        if m and cur_var and var_map.get(cur_var):
            cb = m.group(1)
            act = classify(cb, '\n'.join(lines[max(0, i - 6):i + 1]))
            out.append({'node': var_map[cur_var], 'callback': cb,
                        'action': act, 'desc': '', 'line': i + 1})
            cur_var = None
            continue
        m = CLICK_VAR_RE.search(line)
        if m and var_map.get(m.group(1)):
            ctx = '\n'.join(lines[i + 1: min(len(lines), i + 8)])
            cb = ''
            f = re.search(r'self[:.]_?(on[A-Za-z0-9_]+)\s*\(', ctx)
            if f:
                cb = f.group(1)
            out.append({'node': var_map[m.group(1)], 'callback': cb,
                        'action': classify(cb, ctx), 'desc': '', 'line': i + 1})
    # 仅保留可点击节点名，且去掉无行为的
    return [b for b in out if b['action'] and
            re.match(r'^(Button_|ProjectNode_|Btn|Panel_touch|Image_btn)', b['node'])]


# 原版 Lua 直引场景 / 非 getSubNodeByName 写法的强证据补充
EXTRA = {
    'FUNC_EXPAND_RED_PACKET': {
        'BtnRedPacket_1': {'action': 'draw1', 'callback': 'onPacketClicked(REWARD_TYPE_1)',
                           'lua': 'app/scenes/expandRedPacket/ExpandRedPacketMainLayer.luac', 'line': 72},
        'BtnRedPacket_2': {'action': 'draw10', 'callback': 'onPacketClicked(REWARD_TYPE_2)',
                           'lua': 'app/scenes/expandRedPacket/ExpandRedPacketMainLayer.luac', 'line': 79},
        'Button_collect_1': {'action': 'collect', 'callback': 'onCollectClicked',
                             'lua': 'app/scenes/expandRedPacket/ExpandRedPacketMainLayer.luac', 'line': 95},
        'Button_collect_2': {'action': 'collect', 'callback': 'onCollectClicked',
                             'lua': 'app/scenes/expandRedPacket/ExpandRedPacketMainLayer.luac', 'line': 117},
        'BtnHelp': {'action': 'help', 'callback': '_onHelpClick',
                    'lua': 'app/scenes/expandRedPacket/ExpandRedPacketMainLayer.luac', 'line': 62},
    },
    'FUNC_BARGAIN_SHOP': {
        'Button_help': {'action': 'help', 'callback': '_onHelpClick',
                        'lua': 'app/scenes/bargainShop/BargainShopMainLayer.luac', 'line': 139},
        'Button_task': {'action': 'task', 'callback': '_onTaskBtnClick',
                        'lua': 'app/scenes/bargainShop/BargainShopMainLayer.luac', 'line': 143},
        'ProjectNode_discount': {'action': 'shop', 'callback': '_onClickDiscountBtn',
                                 'lua': 'app/scenes/bargainShop/BargainShopMainLayer.luac', 'line': 152},
        'Button_toget': {'action': 'collect', 'callback': '_onToGetClick',
                         'lua': 'app/scenes/bargainShop/BargainShopMainLayer.luac', 'line': 155},
    },
    'FUNC_SECRET_TREASURE_AROUSE': {
        'ProjectNode_preview': {'action': 'preview', 'callback': '_openPack',
                                'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 100},
        'ProjectNode_convert': {'action': 'shop', 'callback': '_openExchange',
                                'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 106},
        'ProjectNode_backpack': {'action': 'collect', 'callback': '_onPackageClick',
                                 'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 114},
        'ProjectNode_shop': {'action': 'shop', 'callback': '_onShopClick',
                             'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 122},
        'Node_btn_one': {'action': 'draw1', 'callback': '_onOneDropClick',
                         'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 132},
        'Node_btn_ten': {'action': 'draw10', 'callback': '_onTenDropClick',
                         'lua': 'app/scenes/secretTreasure/SecretTreasureArouseSoulLayer.luac', 'line': 154},
    },
}


def main():
    s = open(os.path.join(ROOT, 'data', 'activity-csb-graph.js'), encoding='utf-8').read()
    G = json.loads(s[s.find('{'): s.rfind('}') + 1])['graphs']
    csb_js = open(os.path.join(ROOT, 'data', 'csb-list.js'), encoding='utf-8').read()
    CSB = set(re.findall(r'"([A-Za-z0-9_/]+\.csb)"', csb_js))
    res = {}
    for fn, g in G.items():
        p = lua_path(g.get('luaScene', ''))
        files = []
        if p and os.path.exists(p):
            files.append(p)
            d = os.path.dirname(p)
            for f in sorted(os.listdir(d)):
                if f.endswith('.luac') and os.path.join(d, f) not in files:
                    files.append(os.path.join(d, f))
        # 按主 CSB / 子层 / Cell 名补同名 Lua
        for csb in ([g.get('main')] + g.get('embeds', []) + g.get('sublayers', []) +
                    g.get('cells', []) + g.get('popups', [])):
            if not csb:
                continue
            base = os.path.basename(csb)
            for d in [os.path.dirname(p) if p else '', os.path.join(APP, 'scenes')]:
                cand = os.path.join(d, base + '.luac')
                if os.path.exists(cand) and cand not in files:
                    files.append(cand)
        binds = {}
        for lf in files:
            rel = os.path.relpath(lf, APP).replace('\\', '/')
            for b in scan(lf):
                # 同一节点优先保留有明确 callback 的强绑定
                prev = binds.get(b['node'])
                if not prev or (not prev['callback'] and b['callback']):
                    b['lua'] = rel
                    binds[b['node']] = b
        res[fn] = binds
    for fn, extra in EXTRA.items():
        res.setdefault(fn, {}).update(extra)
    out = os.path.join(ROOT, 'data', 'activity-button-bindings.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('window.ACTIVITY_BUTTON_BINDINGS = ')
        json.dump(res, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    total = sum(len(v) for v in res.values())
    acts = {}
    for v in res.values():
        for b in v.values():
            acts[b['action']] = acts.get(b['action'], 0) + 1
    print('ACTIVITY_BUTTON_BINDINGS', len(res), 'functions', total, 'bindings', acts)


if __name__ == '__main__':
    main()
