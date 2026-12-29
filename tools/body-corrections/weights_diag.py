import numpy as np
from collections import Counter, defaultdict
from geom import Body
B=Body('/workspace/taz-fitness/public/anatomy/body.fitted.glb')
I=B.I; P=B.P
# boundary loops
E=np.sort(np.vstack([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),axis=1)
u,cnt=np.unique(E,axis=0,return_counts=True); be=u[cnt==1]
adj=defaultdict(list)
for a,b in be: adj[a].append(b); adj[b].append(a)
seen=set(); loops=[]
for v in adj:
    if v in seen: continue
    st=[v]; comp=[]
    while st:
        x=st.pop()
        if x in seen: continue
        seen.add(x); comp.append(x); st+=[y for y in adj[x] if y not in seen]
    loops.append(comp)
L=[l for l in loops if len(l)==80 and P[l].mean(0)[0]<0][0]
# vertex adjacency over all triangles (for rings)
nbr=defaultdict(set)
for t in I:
    for k in range(3):
        nbr[t[k]].add(t[(k+1)%3]); nbr[t[k]].add(t[(k+2)%3])
ring0=set(L); ring1=set()
for v in ring0: ring1|=nbr[v]
ring1-=ring0
ring2=set()
for v in ring1: ring2|=nbr[v]
ring2-=ring0|ring1
# torso verts within 30mm of ring
from scipy.spatial import cKDTree
torso=np.where(B.armw<1e-6)[0]
d,_=cKDTree(P[L]).query(P[torso])
near=torso[d<0.030]
def dom(v):
    k=np.argsort(-B.W[v])[:2]
    return [(B.jointnames[int(B.J[v,i])],round(float(B.W[v,i]),2)) for i in k]
def report(name,verts):
    top=Counter(); w1=[]
    acc=defaultdict(float)
    for v in verts:
        k=int(np.argmax(B.W[v])); top[B.jointnames[int(B.J[v,k])]]+=1
        w1.append(B.W[v,k])
        for i in range(4): acc[B.jointnames[int(B.J[v,i])]]+=B.W[v,i]
    n=len(verts)
    print('%-22s n=%3d  dominant joint: %s'%(name,n,dict(top.most_common(6))))
    print('%-22s mean top-1 weight %.2f  | mean weight per joint: %s'%('',np.mean(w1),
        {k:round(v/n,2) for k,v in sorted(acc.items(),key=lambda x:-x[1])[:8]}))
report('armhole ring',L)
report('arm shell ring +1',sorted(ring1))
report('arm shell ring +2',sorted(ring2))
report('torso within 30mm',near)
print()
print('per-vertex, ring (first 12):')
for v in L[:12]:
    print('  v%5d %s  weights %s'%(v,np.round(P[v],2).tolist(),dom(v)))
print('per-vertex, arm ring +1 (first 8):')
for v in sorted(ring1)[:8]:
    print('  v%5d %s  weights %s'%(v,np.round(P[v],2).tolist(),dom(v)))
print('per-vertex, torso near (first 8):')
for v in near[:8]:
    print('  v%5d %s  weights %s'%(v,np.round(P[v],2).tolist(),dom(v)))
