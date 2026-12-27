from elftools.elf.elffile import ELFFile
from capstone import *
from collections import defaultdict
p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); e=ELFFile(f)
secs={s.name:s for s in e.iter_sections()}
syms={}
for sn in ['.dynsym','.symtab']:
    if sn in secs:
        for s in secs[sn].iter_symbols():
            if s['st_value'] and s.name: syms[s['st_value']]=s.name
plt=secs['.plt']; pltbase=plt['sh_addr']+0x20
rela=list(secs['.rela.plt'].iter_relocations()); symtab=e.get_section(secs['.rela.plt'].header['sh_link'])
pltname={pltbase+16*i:symtab.get_symbol(r['r_info_sym']).name for i,r in enumerate(rela)}
# also .rela.dyn absolute/relative relocs pointing to internal symbols
# find direct GOT references to FileStorage symbols via .rela.dyn (R_AARCH64_GLOB_DAT / ABS64)
dynrels=defaultdict(list)
for r in secs['.rela.dyn'].iter_relocations():
    sym=e.get_section(secs['.rela.dyn'].header['sh_link']).get_symbol(r['r_info_sym'])
    if sym.name: dynrels[r['r_offset']].append(sym.name)
text=secs['.text']; data=text.data(); base=text['sh_addr']
md=Cs(CS_ARCH_ARM64,CS_MODE_ARM)
insns=list(md.disasm(data,base))
keys=['FileStorage11setXXTEAKey','PackageFile10initialize','PackageFile8readFile','FileStorage11getFileData','LuaStack18setXXTEAKeyAndSign','FileStorage11mapPackFile','FileStorage14createPackFile','FileStorage17addFileToPackFile','FileStorage11getPackFile']
callers=defaultdict(list)
for i,ins in enumerate(insns):
    if ins.mnemonic=='bl' and ins.op_str.startswith('#'):
        t=int(ins.op_str[1:],0)
        nm=syms.get(t) or pltname.get(t,'')
        if nm:
            for k in keys:
                if k in nm: callers[(k,nm,t)].append((i,ins.address))
for (k,nm,t),lst in sorted(callers.items()):
    print('===',nm,hex(t),'calls',len(lst))
    for idx,addr in lst[:8]:
        print('  --- caller @',hex(addr))
        for j in range(max(0,idx-22),min(len(insns),idx+4)):
            q=insns[j]; print('   ','>>>' if j==idx else '   ',hex(q.address),q.mnemonic,q.op_str)
