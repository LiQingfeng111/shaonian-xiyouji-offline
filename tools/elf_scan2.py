from elftools.elf.elffile import ELFFile
from capstone import *
import struct
p=r'E:/桌面/少年西游记/rea_work/libcocos2dlua.so'
f=open(p,'rb'); elf=ELFFile(f)
sections={s.name:s for s in elf.iter_sections()}
syms={}
for sn in ['.dynsym','.symtab']:
    if sn in sections:
        for s in sections[sn].iter_symbols():
            if s['st_value'] and s.name: syms[s['st_value']]=s.name
# relocations
relmap={}
for s in elf.iter_sections():
    if s.header['sh_type'] in ('SHT_RELA','SHT_REL'):
        for r in s.iter_relocations():
            symtab=elf.get_section(s.header['sh_link'])
            sym=symtab.get_symbol(r['r_info_sym'])
            if r['r_offset'] and sym.name and r['r_offset'] not in relmap:
                relmap[r['r_offset']]=sym.name
print('relocs',len(relmap))
text=sections['.text']; data=text.data(); base=text['sh_addr']
md=Cs(CS_ARCH_ARM64,CS_MODE_ARM); md.detail=True
insns=list(md.disasm(data,base))
# plt stubs: find adrp+x16+br or b to got
stub_target={}
for i,ins in enumerate(insns):
    if ins.address in relmap:
        pass
# map GOT slot -> symbol; find stubs that load GOT slot then br x16
for i,ins in enumerate(insns):
    if ins.mnemonic=='br' and ins.op_str.startswith('#'):
        reg=ins.op_str[1:]
        # look back up to 6 insns for ldr reg, [x17/got]
        for j in range(max(0,i-6),i):
            q=insns[j]
            if q.mnemonic=='ldr' and reg in q.op_str and '[' in q.op_str:
                # compute adrp page + add
                got=None
                page=0
                for k in range(max(0,j-4),j):
                    if insns[k].mnemonic=='adrp':
                        parts=insns[k].op_str.split(',')
                        try: page=int(parts[1].strip(),0)
                        except: pass
                    if insns[k].mnemonic=='add' and q.op_str.split(']')[0].split(',')[-1].strip() in insns[k].op_str:
                        pass
                # simpler: parse ldr literal / adrp+ldr
                m=__import__('re').search(r'#(0x[0-9a-f]+)',q.op_str)
                if m:
                    got=int(m.group(1),0)
                    if got in relmap: stub_target[ins.address]=relmap[got]
print('stub targets',len(stub_target))
for a,n in list(stub_target.items())[:10]: print(' ',hex(a),n[:100])

keys=['FileStorage11setXXTEAKey','PackageFile10initialize','PackageFile8readFile','FileStorage11getFileData','LuaStack18setXXTEAKeyAndSign']
callers={}
for i,ins in enumerate(insns):
    if ins.mnemonic=='bl' and ins.op_str.startswith('#'):
        t=int(ins.op_str[1:],0)
        nm=syms.get(t) or stub_target.get(t) or ''
        for k in keys:
            if k in nm: callers.setdefault((k,nm),[]).append((i,ins.address))
for (k,nm),lst in callers.items():
    print('===',k,nm,'calls',len(lst))
    for idx,addr in lst[:6]:
        print('  at',hex(addr))
        for j in range(max(0,idx-25),min(len(insns),idx+5)):
            q=insns[j]; print('   ','>>>' if j==idx else '   ',hex(q.address),q.mnemonic,q.op_str)
