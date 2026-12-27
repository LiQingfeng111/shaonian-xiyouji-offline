import struct,hashlib,zlib
DELTA=0x9e3779b9; M=0xffffffff
def xxtea_dec(data,key16,big_endian=False):
    if len(data)%4 or len(data)<8: return None
    fmt='>4I' if big_endian else '<4I'
    k=list(struct.unpack(fmt,key16[:16]))
    v=list(struct.unpack(('>%dI' if big_endian else '<%dI')%(len(data)//4),data))
    n=len(v)-1; s=(DELTA*n)&M; y=v[0]
    while s:
        p=(s>>2)&3
        for q in range(n,0,-1):
            z=v[q-1]; mx=(((z>>5^(y<<2))+((y>>3)^(z<<4)))^(((s^y)+(k[(p^q)&3]^z))))&M
            y=(v[q]-mx)&M; v[q]=y
        z=v[0]; mx=(((z>>5^(y<<2))+((y>>3)^(z<<4)))^(((s^y)+(k[p&3]^z))))&M
        y=(v[0]-mx)&M; v[0]=y; s=(s-DELTA)&M
    return struct.pack(('>%dI' if big_endian else '<%dI')%len(v),*v)

key=b'27efb289-bc7f-3636-ae74-e747b1bea17c'
f=open(r'E:/桌面/少年西游记/rea_work/package.was','rb'); f.seek(0x4e); body=f.read(1368-16)
# derive candidates
cands={}
cands['uuid16']=key[:16]
cands['uuid_last16']=key[-16:]
cands['md5_raw']=hashlib.md5(key).digest()
cands['md5_hex16']=hashlib.md5(key).hexdigest()[:16].encode()
cands['sha1_raw']=hashlib.sha1(key).digest()[:16]
cands['fold_xor']=bytes(a^b for a,b in zip(key[:16],key[16:32]))
fold=bytearray(16)
for i in range(len(key)): fold[i%16]^=key[i]
cands['fold_mod16']=bytes(fold)
# key as 36 bytes -> k[0..3] folded into 4 uint32 by shifting bytes by (i%4)*8 using i%16
cands['first16_be']=key[:16]
# also try key with dashes removed
nd=key.replace(b'-',b'')
cands['nodash16']=nd[:16]; cands['nodash_md5']=hashlib.md5(nd).digest()

def score(b):
    if not b: return -1
    printable=sum(32<=c<127 or c in (9,10,13) for c in b[:120])/min(120,len(b))
    bonus=0
    for pat in [b'--',b'local ',b'function',b'\x1bLJ',b'\x78\x9c',b'\x78\xda',b'\x89PNG',b'{',b'--[[']:
        if b.startswith(pat): bonus+=20
        elif pat in b[:100]: bonus+=5
    return bonus+printable*5

res=[]
for nm,k in cands.items():
    for be in (False,True):
        for skip in (0,4):
            out=xxtea_dec(body[skip:],k,be)
            if out: res.append((score(out),nm,be,skip,out[:48]))
for r in sorted(res,reverse=True)[:12]: print(round(r[0],1),r[1],'be',r[2],'skip',r[3],r[4].hex(' '),r[4][:30])
