from elftools.elf.elffile import ELFFile
from capstone import *
import struct,sys,re
p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); e=ELFFile(f)
secs={s.name:s for s in e.iter_sections()}
syms={}
for sn in ['.dynsym','.symtab']:
    if sn in secs:
        for s in secs[sn].iter_symbols():
            if s['st_value'] and s.name: syms[s['st_value']]=s.name
def off2addr(off):
    for s in secs.values():
        if s['sh_type']!='SHT_NOBITS' and s['sh_offset']<=off<s['sh_offset']+s['sh_size']:
            return s['sh_addr']+off-s['sh_offset']
    return None
def addr2off(a):
    for s in secs.values():
        if s['sh_type']!='SHT_NOBITS' and s['sh_addr'] and s['sh_addr']<=a<s['sh_addr']+s['sh_size']:
            return s['sh_offset']+a-s['sh_addr']
    return None
def cstr(a):
    o=addr2off(a)
    if o is None: return None
    f.seek(o); b=f.read(120)
    return b.split(b'\0',1)[0].decode('utf-8','replace')
md=Cs(CS_ARCH_ARM64,CS_MODE_ARM); md.detail=True
def dump(center,before=50,after=15):
    start=center-4*before; o=addr2off(start); f.seek(o); d=f.read(4*(before+after))
    print('===== WINDOW around',hex(center),'start',hex(start),'=====')
    for i in md.disasm(d,start):
        mark='>>>' if i.address==center else '   '
        line=f'{mark} {i.address:08x}  {i.mnemonic:8s} {i.op_str}'
        if i.mnemonic in ('adrp','adr','ldr','add'):
            # try resolve adrp + add / ldr literal
            pass
        sym=syms.get(int(i.op_str.lstrip('#'),0),None) if i.op_str.startswith('#') else None
        if sym: line+='  ; '+sym[:120]
        print(line)
    # scan for adrp/add pairs to compute string addresses
    inslist=list(md.disasm(d,start))
    pages={}
    for i in inslist:
        if i.mnemonic=='adrp':
            r,addr=i.op_str.split(',')
            pages[r.strip()]=int(addr.strip().lstrip('#'),0)
        elif i.mnemonic in ('add','ldr') and ',' in i.op_str:
            # find base reg in second operand
            op2=i.op_str.split(',',1)[1]
            m=re.search(r'\b(x\d+)\b',op2)
            if m and m.group(1) in pages:
                imm=0
                mi=re.search(r'#(0x[0-9a-fA-F]+|\d+)',op2)
                if mi: imm=int(mi.group(1),0)
                a=pages[m.group(1)]+imm
                s=cstr(a)
                if s and all(32<=ord(c)<127 or c in '\n\t' for c in s) and len(s)>3:
                    print(f'    STR {hex(a)}: {s[:160]}')
for addr in [int(x,16) for x in sys.argv[1:]]: dump(addr)
