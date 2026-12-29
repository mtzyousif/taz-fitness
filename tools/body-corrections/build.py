import numpy as np, json, struct, hashlib
from geom import Body
import write_glb as W
B=W.B
Q=np.load('Q.npy'); N2=np.load('N2.npy')
src=B.glb; j=B.j
# split chunks
off=12; chunks=[]
while off<len(src):
    cl,ct=struct.unpack_from('<II',src,off); chunks.append((ct,off+8,cl)); off+=8+cl
js_bytes=src[chunks[0][1]:chunks[0][1]+chunks[0][2]]
bin_bytes=bytearray(src[chunks[1][1]:chunks[1][1]+chunks[1][2]])
# patch POSITION (bufferView 0) and NORMAL (bufferView 1)
bv0=j['bufferViews'][0]; bv1=j['bufferViews'][1]
pos=Q.astype('<f4').tobytes(); nrm=N2.astype('<f4').tobytes()
assert len(pos)==bv0['byteLength'] and len(nrm)==bv1['byteLength']
bin_bytes[bv0['byteOffset']:bv0['byteOffset']+len(pos)]=pos
bin_bytes[bv1['byteOffset']:bv1['byteOffset']+len(nrm)]=nrm
# update accessor 0 min/max to the new float32 bounds
Qf=Q.astype('<f4')
j['accessors'][0]['min']=[float(Qf[:,k].min()) for k in range(3)]
j['accessors'][0]['max']=[float(Qf[:,k].max()) for k in range(3)]
newjs=json.dumps(j,separators=(',',':')).encode('utf-8')
pad=(4-len(newjs)%4)%4; newjs+=b' '*pad
binpad=(4-len(bin_bytes)%4)%4; bin_bytes+=b'\x00'*binpad
total=12+8+len(newjs)+8+len(bin_bytes)
out=bytearray()
out+=struct.pack('<III',0x46546C67,2,total)
out+=struct.pack('<II',len(newjs),0x4E4F534A)+newjs
out+=struct.pack('<II',len(bin_bytes),0x004E4942)+bytes(bin_bytes)
open('/workspace/taz-fitness/public/anatomy/body.fitted.glb','wb').write(bytes(out))
print('written',total,'bytes (was',len(src),')')
