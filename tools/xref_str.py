from elftools.elf.elffile import ELFFile
from capstone import *
import sys,re
p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); e=ELFFile(f); secs={s.name:s for s in e.iter_sections()}
syms={s['st_value']:s.name for s in secs['.dynsym'].iter_symbols() if s['st_value']}
def addr2off(a):
    for s in secs.values():
        if s['sh_type']!='SHT_NOBITS' and s['sh_addr'] and s['sh_addr']<=a<s['sh_addr']+s['sh_size']:
            return s['sh_offset']+a-s['sh_addr']
target=int(sys.argv[1],16)
md=Cs(CS_ARCH_ARM64,CS_MODE_ARM)
text=secs['.text']; data=text.data(); base=text['sh_addr']
page=target&~0xfff; off=target&0xfff
insns=list(md.disasm(data,base))
hits=[]
for i,ins in enumerate(insns):
    if ins.mnemonic=='adrp' and ins.op_str.startswith('#'):
        pg=int(ins.op_str[1:],0)
        if pg==page:
            for j in range(i+1,min(len(insns),i+12)):
                q=insns[j]
                if q.mnemonic=='add' and f'#{off}' in q.op_str:
                    hits.append((i,j,ins.reg_name(ins.operands[0].reg)))
                    break
print('xref count',len(hits))
for i,j,reg in hits[:20]:
    print('=== ADRP @',hex(insns[i].address),'ADD @',hex(insns[j].address),'reg',reg)
    for k in range(max(0,i-12),min(len(insns),j+12)):
        q=insns[k]; line=f'{">>>" if i<=k<=j else "   "} {q.address:08x} {q.mnemonic:8s} {q.op_str}'
        s=syms.get(int(q.op_str.lstrip('#'),0),None) if q.op_str.startswith('#') else None
        if s: line+=' ; '+s[:110]
        print(line)
