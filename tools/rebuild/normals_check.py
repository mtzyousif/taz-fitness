import json,struct,sys
import numpy as np
from collections import defaultdict
p=sys.argv[1]
b=open(p,'rb').read(); off=12; js=None; bin_=None
while off<len(b):
    ln,ty=struct.unpack_from('<II',b,off); c=b[off+8:off+8+ln]
    if ty==0x4E4F534A: js=json.loads(c)
    elif ty==0x004E4942: bin_=c
    off+=8+ln
def acc(i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
    n={'VEC3':3,'SCALAR':1}[a['type']]; ct={5126:('f',4),5125:('I',4),5123:('H',2)}[a['componentType']]
    st=bv.get('byteOffset',0)+a.get('byteOffset',0)
    return np.array([struct.unpack_from('<'+ct[0]*n,bin_,st+k*n*ct[1]) for k in range(a['count'])])
P=[];N=[];T=[];base=0
for m in js['meshes']:
    for pr in m['primitives']:
        P.append(acc(pr['attributes']['POSITION'])); N.append(acc(pr['attributes']['NORMAL']))
        idx=[x[0] for x in acc(pr['indices'])]
        T+=[(idx[i]+base,idx[i+1]+base,idx[i+2]+base) for i in range(0,len(idx),3)]
        base+=len(P[-1])
P=np.vstack(P); N=np.vstack(N); T=np.array(T)
ln=np.linalg.norm(N,axis=1); print('normal lengths: min %.4f max %.4f (unit = 1.0)'%(ln.min(),ln.max()))
# 1. split vertices: same position, different index -> do their normals agree?
pos={}
for i,q in enumerate(P):
    pos.setdefault((round(q[0],6),round(q[1],6),round(q[2],6)),[]).append(i)
split=[v for v in pos.values() if len(v)>1]
print('unique positions %d, positions with %d split copies total'%(len(pos),sum(len(v)-1 for v in split)))
worst=0.0; hard=0
for v in split:
    ns=N[v]
    for a in range(len(ns)):
        for bb in range(a+1,len(ns)):
            d=float(np.degrees(np.arccos(np.clip(ns[a]@ns[bb],-1,1))))
            worst=max(worst,d)
            if d>5: hard+=1
print('split copies: worst normal disagreement %.2f deg; pairs disagreeing by more than 5 deg: %d'%(worst,hard))
# 2. edge normal continuity across the welded surface
key={}; remap=[]
for q in P:
    k=(round(q[0],6),round(q[1],6),round(q[2],6))
    if k not in key: key[k]=len(key)
    remap.append(key[k])
U=np.array([list(k) for k in key]); T2=np.array([[remap[a],remap[c],remap[e]] for a,c,e in T])
T2=T2[(T2[:,0]!=T2[:,1])&(T2[:,1]!=T2[:,2])&(T2[:,0]!=T2[:,2])]
# average normal per unique position (copies should agree)
acc_n=np.zeros_like(U); cnt=np.zeros(len(U))
for i,ri in enumerate(remap): acc_n[ri]+=N[i]; cnt[ri]+=1
UN=acc_n/cnt[:,None]; UN/=np.linalg.norm(UN,axis=1,keepdims=True)
E=np.unique(np.sort(np.vstack([T2[:,[0,1]],T2[:,[1,2]],T2[:,[2,0]]]),axis=1),axis=0)
d=np.degrees(np.arccos(np.clip((UN[E[:,0]]*UN[E[:,1]]).sum(1),-1,1)))
print('edge normal jump across the welded surface: median %.2f deg, p99 %.2f, p99.9 %.2f, max %.2f'%(np.median(d),np.percentile(d,99),np.percentile(d,99.9),d.max()))
print('edges with a normal jump over 45 deg: %d of %d'%((d>45).sum(),len(d)))
