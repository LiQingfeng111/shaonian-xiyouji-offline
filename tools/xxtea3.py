import struct
DELTA=0x9e3779b9; M=0xffffffff
def xxtea_dec_core(data,key16):
    if len(data)%4 or len(data)<8: return None
    n=len(data)//4
    k=list(struct.unpack('<4I',key16[:16]))
    v=list(struct.unpack('<%dI'%n,data))
    rounds=6+52//n
    s=(DELTA*rounds)&M
    y=v[0]
    while s:
        p=(s>>2)&3
        for q in range(n-1,0,-1):
            z=v[q-1]
            mx=(((z>>5^(y<<2))+((y>>3)^(z<<4)))^(((s^y)+(k[(p^q)&3]^z))))&M
            y=(v[q]-mx)&M; v[q]=y
        z=v[0]
        mx=(((z>>5^(y<<2))+((y>>3)^(z<<4)))^(((s^y)+(k[p&3]^z))))&M
        y=(v[0]-mx)&M; v[0]=y
        s=(s-DELTA)&M
    return struct.pack('<%dI'%n,*v)

key=b'27efb289-bc7f-3636-ae74-e747b1bea17c'
f=open(r'E:/桌面/少年西游记/rea_work/package.was','rb'); f.seek(0x4e); body=f.read(1368)
for skip in [0,4,8,12,16]:
    out=xxtea_dec_core(body[skip:],key[:16])
    if out is None: continue
    plen=struct.unpack_from('<I',out,0)[0] if len(out)>=4 else -1
    print('skip',skip,'len',len(out),'first_u32',plen,'head',out[:64].hex(' '),'ascii',out[:60])
