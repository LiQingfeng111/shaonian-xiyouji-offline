from elftools.elf.elffile import ELFFile
from capstone import *
import struct, re

p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); elf=ELFFile(f)
print('machine',elf.header['e_machine'],'type',elf.header['e_type'])
sections={s.name:s for s in elf.iter_sections()}
# collect symbols
syms={}
for secname in ['.dynsym','.symtab']:
    if secname in sections:
        sec=sections[secname]
        for sym in sec.iter_symbols():
            if sym['st_value'] and sym.name:
                syms[sym['st_value']]=sym.name
print('symbols',len(syms))
text=sections['.text']; data=text.data(); base=text['sh_addr']
print('text addr',hex(base),'len',len(data))

def addr2off(a):
    for s in sections.values():
        if s['sh_addr'] and s['sh_addr']<=a<s['sh_addr']+s['sh_size'] and s['sh_type']!='SHT_NOBITS':
            return a-s['sh_addr']+s['sh_offset']
    return None

def read_bytes(a,n):
    o=addr2off(a)
    if o is None: return b''
    f.seek(o); return f.read(n)

md=Cs(CS_ARCH_ARM64,CS_MODE_ARM); md.detail=True
targets=[a for a,n in syms.items() if any(k in n for k in ['FileStorage11setXXTEAKey','FileStorage11getFileData','PackageFile10initialize','PackageFile8readFile','LuaStack18setXXTEAKeyAndSign','FileStorage11mapPackFile'])]
print('targets:',[(hex(a),syms[a]) for a in targets])

calls={a:[] for a in targets}
insns=list(md.disasm(data,base))
for i,ins in enumerate(insns):
    if ins.mnemonic=='bl':
        op=ins.op_str
        if op.startswith('#'):
            try: t=int(op[1:],0)
            except: continue
            if t in calls: calls[t].append((i,ins.address))
for t,lst in calls.items():
    print('CALLS to',syms[t],hex(t),'count',len(lst))
    for idx,addr in lst[:10]:
        print('  caller insn',hex(addr),'idx',idx)
        # print surrounding instructions
        for j in range(max(0,idx-30),min(len(insns),idx+8)):
            q=insns[j]
            mark='>>>' if j==idx else '   '
            extra=''
            # resolve adrp/add literal strings
            if q.mnemonic in ('adrp','add'):
                for k in (j,j+1,j+2):
                    if k>=len(insns): break
                    pass
            print('  ',mark,hex(q.address),q.mnemonic,q.op_str)
