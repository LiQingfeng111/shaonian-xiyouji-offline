from elftools.elf.elffile import ELFFile
from capstone import *
import sys,re
p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); e=ELFFile(f)
secs={s.name:s for s in e.iter_sections()}
syms={}
for sn in ['.dynsym','.symtab']:
    if sn in secs:
        for s in secs[sn].iter_symbols():
            if s['st_value'] and s.name: syms[s['st_value']]=s.name
# sorted symbol starts for function boundary
addrs=sorted(syms.keys())
def addr2off(a):
    for s in secs.values():
        if s['sh_type']!='SHT_NOBITS' and s['sh_addr'] and s['sh_addr']<=a<s['sh_addr']+s['sh_size']:
            return s['sh_offset']+a-s['sh_addr']
    return None
def cstr(a):
    o=addr2off(a)
    if o is None: return None
    f.seek(o); b=f.read(100)
    return b.split(b'\0',1)[0].decode('utf-8','replace')
md=Cs(CS_ARCH_ARM64,CS_MODE_ARM)
def disasm_func(start,maxins=500):
    # find end at next symbol address
    end=min([a for a in addrs if a>start]+[start+maxins*4])
    o=addr2off(start); f.seek(o); d=f.read(min(end,start+maxins*4)-start)
    print(f'===== FUNC {syms.get(start,"?")} @ {hex(start)} size={len(d)} =====')
    inslist=list(md.disasm(d,start))
    pages={}
    for i in inslist:
        line=f'{i.address:08x}  {i.mnemonic:8s} {i.op_str}'
        sym=syms.get(int(i.op_str.lstrip('#'),0),None) if i.op_str.startswith('#') else None
        if sym: line+='  ; '+sym[:130]
        print(line)
        if i.mnemonic=='adrp':
            r,a=i.op_str.split(','); pages[r.strip()]=int(a.strip().lstrip('#'),0)
        elif i.mnemonic in ('add','ldr') and ',' in i.op_str:
            op2=i.op_str.split(',',1)[1]; m=re.search(r'\b(x\d+)\b',op2)
            if m and m.group(1) in pages:
                mi=re.search(r'#(0x[0-9a-fA-F]+|\d+)',op2)
                if mi:
                    a=pages[m.group(1)]+int(mi.group(1),0)
                    s=cstr(a)
                    if s and len(s)>2 and all(32<=ord(c)<127 for c in s):
                        print(f'    ; STR {hex(a)} = "{s[:120]}"')
for a in [int(x,16) for x in sys.argv[1:]]:
    disasm_func(a)
